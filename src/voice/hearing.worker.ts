import { pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
import type { Port } from '../shared/helper';
import { MODELS } from '../shared/models';
import { tally, useOwnRuntime } from '../shared/runtime';
import { serve } from '../shared/serve';

const RATE = 16000;
/** People say at most about six word pieces a second. Anything beyond that is the model repeating itself. */
const PIECES_PER_SECOND = 6.5;

let recognise: AutomaticSpeechRecognitionPipeline | null = null;

serve<Float32Array, string>(
  {
    async load(progress) {
      useOwnRuntime(MODELS.hearing);
      const { repo, revision } = MODELS.hearing;
      recognise = await pipeline('automatic-speech-recognition', repo, { revision, dtype: 'q8', device: 'wasm', progress_callback: tally(MODELS.hearing, progress) });
      await recognise(new Float32Array(RATE));
    },
    async *answer(sound) {
      if (!recognise) throw new Error('Hearing has not been loaded.');
      const result = await recognise(sound, { max_new_tokens: Math.ceil((sound.length / RATE) * PIECES_PER_SECOND) + 4 });
      yield (Array.isArray(result) ? result.map((r) => r.text).join(' ') : result.text).trim();
    },
  },
  self as unknown as Port,
);
