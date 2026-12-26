import type { Port } from '../shared/helper';
import { MODELS } from '../shared/models';
import { tally, useOwnRuntime } from '../shared/runtime';
import { serve } from '../shared/serve';
import { Phonon } from './phonon';
import { forTheEar } from './pronounce';

let voice: Phonon | null = null;

serve<string, Float32Array>(
  {
    async load(progress) {
      useOwnRuntime(MODELS.voice);
      voice = await Phonon.load(tally(MODELS.voice, progress));
      // The first words are slow to make, so they are better said to nobody.
      for await (const _ of voice.speak('Hm.', () => false));
    },
    async *answer(sentence, stopped) {
      if (!voice) throw new Error('The voice has not been loaded.');
      yield* voice.speak(forTheEar(sentence), stopped);
    },
  },
  self as unknown as Port,
);
