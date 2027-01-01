import { AutoConfig, AutoTokenizer, env, PreTrainedModel, Tensor, type PreTrainedTokenizer, type ProgressInfo } from '@huggingface/transformers';
import { MODELS } from '../shared/models';
import { together } from '../shared/together';
import { fetchTimbre } from './timbre';
import { hasRoom, UNPACKED, withUnpacked } from './unpacked';

type Tensors = Record<string, Tensor>;
interface CacheShape {
  readonly num_layers: number;
  readonly num_heads: number;
  readonly head_dim: number;
}
interface VoiceConfig {
  readonly voice_dim: number;
  readonly latent_dim: number;
  readonly frame_rate: number;
  readonly eos_threshold: number;
  readonly temperature: number;
  readonly flow_lm: CacheShape;
  readonly mimi_decoder: CacheShape & { readonly conv_states: Readonly<Record<string, readonly number[]>> };
}
type Graph = (inputs: Tensors) => Promise<Tensors>;
interface Unigram {
  byte_fallback?: boolean;
  tokens_to_ids: ReadonlyMap<string, number>;
  encode(tokens: string[]): string[];
}

const { repo, revision } = MODELS.voice;
const WORDS_THAT_NEED_A_TAIL = 4;
/** Turning two frames into sound at once is quicker than one after the other. With three the speaker might look too late to stop between words. */
const FRAMES_AT_ONCE = 2;
const WEIGHTS = 'flow_lm_q4f16.onnx_data';

const size = (dims: readonly number[]): number => dims.reduce((a, b) => a * b, 1);
const floats = (dims: number[], data?: Float32Array): Tensor => new Tensor('float32', data ?? new Float32Array(size(dims)), dims);
const integers = (values: readonly number[], dims: number[]): Tensor => new Tensor('int64', BigInt64Array.from(values, BigInt), dims);
const inARow = (frames: readonly Tensor[], width: number): Tensor => floats([1, frames.length, width], Float32Array.from(frames.flatMap(({ data }) => [...(data as Float32Array)])));
const normalRandom = (): number => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

const emptyCache = ({ num_layers, num_heads, head_dim }: CacheShape): Tensors =>
  Object.fromEntries(Array.from({ length: num_layers }, (_, i) => ['key', 'value'].map((k) => [`past_key_values.${i}.${k}`, floats([1, num_heads, 0, head_dim])] as const)).flat());

/** Every `present` output goes back in as the matching `past` input. */
const nextState = (outputs: Tensors): Tensors =>
  Object.fromEntries(Object.entries(outputs).filter(([name]) => name.startsWith('present')).map(([name, t]) => [name.replace('present.', 'past_key_values.').replace('present_', 'past_'), t]));

/** This vocabulary spells unknown characters byte by byte, which the tokenizer does not do by itself. */
function spellUnknownPieces(tokenizer: PreTrainedTokenizer): void {
  const model = (tokenizer as unknown as { _tokenizer: { model: Unigram } })._tokenizer.model;
  if (model.byte_fallback) return;
  const encode = model.encode.bind(model);
  model.encode = (tokens) =>
    encode(tokens).flatMap((piece) => {
      if (model.tokens_to_ids.has(piece)) return [piece];
      const bytes = Array.from(new TextEncoder().encode(piece), (b) => `<0x${b.toString(16).toUpperCase().padStart(2, '0')}>`);
      return bytes.every((b) => model.tokens_to_ids.has(b)) ? bytes : [piece];
    });
}

/**
 * A small streaming text-to-speech model: words in, 160 ms of sound out at a time.
 * It runs on the processor on purpose. The graphics card is busy drawing the world, and
 * waiting in that queue several times per piece made speech four times slower than talking.
 */
export class Phonon {
  private constructor(
    private readonly config: VoiceConfig,
    private readonly tokenizer: PreTrainedTokenizer,
    private readonly flow: Graph,
    private readonly decoder: Graph,
    private readonly speaker: Tensors,
  ) {}

  static async load(progress: (info: ProgressInfo) => void): Promise<Phonon> {
    const config = await AutoConfig.from_pretrained(repo, { revision });
    const shape = (config as unknown as { readonly phonon: VoiceConfig }).phonon;
    const tokenizer = await AutoTokenizer.from_pretrained(repo, { revision, progress_callback: progress });
    spellUnknownPieces(tokenizer);
    const shared = { config, revision, device: 'wasm', progress_callback: progress } as const;
    const open = async (name: string): Promise<Graph> => (await PreTrainedModel.from_pretrained(repo, { ...shared, model_file_name: name, dtype: 'q4f16' })) as unknown as Graph;
    const openUnpacked = async (): Promise<Graph> => {
      env.fetch = withUnpacked(env.fetch, self.location.href);
      // Otherwise the runtime would notice what the first steps do, and pack everything again.
      const session_options = { externalData: [{ path: WEIGHTS, data: `onnx/${WEIGHTS}` }], extra: { session: { disable_quant_qdq: '1' } } };
      return (await PreTrainedModel.from_pretrained(repo, { ...shared, model_file_name: UNPACKED, dtype: 'fp32', session_options })) as unknown as Graph;
    };
    const openQuickest = (): Promise<Graph> => openUnpacked().catch((error: unknown) => {
      console.warn('The voice stays packed, which makes it slower.', error);
      return open('flow_lm');
    });
    const flow = await (hasRoom(navigator) ? openQuickest() : open('flow_lm'));
    const decoder = await open('mimi_decoder');
    const voice = await fetchTimbre({ caches: globalThis.caches, fetch: (url) => fetch(url) });
    const start = nextState(await flow(flowInputs(shape, emptyCache(shape.flow_lm), { voice_latents: floats([1, shape.voice_dim, voice.length / shape.voice_dim], voice) })));
    return new Phonon(shape, tokenizer, flow, decoder, start);
  }

  /** Keep each call to about one sentence. */
  async *speak(sentence: string, stopped: () => boolean): AsyncGenerator<Float32Array> {
    const { config, decoder } = this;
    let codec: Tensors = { past_offset: integers([0], [1]), ...emptyCache(config.mimi_decoder), ...this.silence() };
    for await (const frames of together(this.frames(sentence, stopped), FRAMES_AT_ONCE)) {
      const decoded = await decoder({ latent: inARow(frames, config.latent_dim), ...codec });
      codec = nextState(decoded);
      yield Float32Array.from(decoded.audio.data as Float32Array);
    }
  }

  /** What the sentence will sound like, 80 ms at a time and not yet as sound. */
  private async *frames(sentence: string, stopped: () => boolean): AsyncGenerator<Tensor> {
    const { config, flow } = this;
    const ids = this.tokenizer.encode(sentence, { add_special_tokens: false });
    let state = nextState(await flow(flowInputs(config, this.speaker, { text_ids: integers(ids, [1, ids.length]) })));
    let latent = floats([1, 1, config.latent_dim], new Float32Array(config.latent_dim).fill(NaN));
    const tail = sentence.split(' ').length <= WORDS_THAT_NEED_A_TAIL ? 3 : 1;
    const most = Math.ceil((ids.length / 3 + 2) * config.frame_rate);
    let left = Infinity;
    for (let frame = 0; frame < most && left >= 0 && !stopped(); frame++) {
      const step = await flow(flowInputs(config, state, { latent, noise: this.noise() }));
      [state, latent] = [nextState(step), step.latent_out];
      yield latent;
      if (left === Infinity && Number(step.eos_logit.data[0]) > config.eos_threshold) left = tail;
      left--;
    }
  }

  private silence(): Tensors {
    return Object.fromEntries(Object.entries(this.config.mimi_decoder.conv_states).map(([name, dims]) => [name, floats([...dims])]));
  }

  private noise(): Tensor {
    const { latent_dim, temperature } = this.config;
    return floats([1, latent_dim], Float32Array.from({ length: latent_dim }, () => normalRandom() * Math.sqrt(temperature)));
  }
}

const flowInputs = (config: VoiceConfig, past: Tensors, given: Tensors): Tensors => ({
  text_ids: integers([], [1, 0]),
  voice_latents: floats([1, config.voice_dim, 0]),
  latent: floats([1, 0, config.latent_dim]),
  noise: floats([1, config.latent_dim]),
  num_speakers: integers([1], [1]),
  duration_delta: floats([1]),
  ...past,
  ...given,
});
