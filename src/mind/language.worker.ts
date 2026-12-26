import { InterruptableStoppingCriteria, pipeline, TextStreamer, type TextGenerationPipeline } from '@huggingface/transformers';
import { Channel } from '../shared/channel';
import type { Port } from '../shared/helper';
import { MODELS } from '../shared/models';
import { tally, useOwnRuntime } from '../shared/runtime';
import { serve } from '../shared/serve';
import type { Message } from './persona';

const LONGEST_ANSWER = 80;

let write: TextGenerationPipeline | null = null;

type Piece = { readonly text: string } | { readonly done: true } | { readonly error: unknown };

serve<readonly Message[], string>(
  {
    async load(progress) {
      useOwnRuntime(MODELS.mind);
      const { repo, revision } = MODELS.mind;
      write = await pipeline('text-generation', repo, { revision, dtype: 'q4f16', device: 'webgpu', progress_callback: tally(MODELS.mind, progress) });
      // The first answer compiles the shaders, so it is better given to nobody.
      await write([{ role: 'user', content: 'Hello' }], { max_new_tokens: 1 });
    },
    async *answer(messages, stopped) {
      if (!write) throw new Error('The language model has not been loaded.');
      const pieces = new Channel<Piece>();
      const brake = new InterruptableStoppingCriteria();
      const streamer = new TextStreamer(write.tokenizer, { skip_prompt: true, skip_special_tokens: true, callback_function: (text) => pieces.put({ text }) });
      const writing = write([...messages], {
        max_new_tokens: LONGEST_ANSWER, do_sample: true, temperature: 0.6, top_p: 0.9, repetition_penalty: 1.08, streamer, stopping_criteria: brake,
      }).then(() => pieces.put({ done: true }), (error: unknown) => pieces.put({ error }));
      try {
        while (!stopped()) {
          const piece = await pieces.take();
          if ('error' in piece) throw piece.error;
          if ('done' in piece) return;
          yield piece.text;
        }
      } finally {
        brake.interrupt();
        await writing;
      }
    },
  },
  self as unknown as Port,
);
