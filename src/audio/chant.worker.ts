import { chant, SONG } from './chant';

// Singing is worked out here so that the picture never stops for it.
const sound = chant(SONG);
self.postMessage(sound, { transfer: [sound.buffer as ArrayBuffer] });
