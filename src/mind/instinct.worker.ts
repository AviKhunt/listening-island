import { pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';
import type { Port } from '../shared/helper';
import { MODELS } from '../shared/models';
import { tally, useOwnRuntime } from '../shared/runtime';
import { serve } from '../shared/serve';
import { closest, EXAMPLES, type Known, type Meaning, type Remark } from './meaning';

let measure: FeatureExtractionPipeline | null = null;
let known: readonly Known[] = [];

/** One at a time, because in company the same words come out slightly different. */
async function vectorOf(text: string): Promise<readonly number[]> {
  if (!measure) throw new Error('This has not been loaded.');
  const output = await measure([text], { pooling: 'mean', normalize: true });
  const [vector] = output.tolist() as number[][];
  return vector;
}

serve<Remark, Meaning>(
  {
    async load(progress) {
      useOwnRuntime(MODELS.instinct);
      const { repo, revision } = MODELS.instinct;
      measure = await pipeline('feature-extraction', repo, { revision, dtype: 'q8', device: 'wasm', progress_callback: tally(MODELS.instinct, progress) });
      const examples: Known[] = [];
      for (const { meaning, text } of EXAMPLES) examples.push({ meaning, vector: await vectorOf(text) });
      known = examples;
    },
    async *answer({ text, asking }) {
      yield closest(await vectorOf(text), known, asking);
    },
  },
  self as unknown as Port,
);
