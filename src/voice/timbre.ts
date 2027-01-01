import { MODEL_CACHE, MODELS } from '../shared/models';

export interface Surroundings {
  readonly caches: Pick<CacheStorage, 'open'> | undefined;
  readonly fetch: (url: string) => Promise<Response>;
}

/** It can be heard all the same, like the rest of the model. */
const notKept = (error: unknown): void => console.warn('This browser would not keep the voice.', error);

/** Without a connection, whoever has heard it before goes on hearing the voice they know. */
async function formerFrom(shelf: Cache | undefined, addressOf: (file: string) => string): Promise<Float32Array | null> {
  for (const file of MODELS.voice.before) {
    const kept = await shelf?.match(addressOf(file));
    if (kept) return new Float32Array(await kept.arrayBuffer());
  }
  return null;
}

/** The sound of its voice. The library does not know this file, so it is put beside the others of the model by hand. */
export async function fetchTimbre({ caches, fetch }: Surroundings): Promise<Float32Array> {
  const { repo, revision, apart: [timbre] } = MODELS.voice;
  const addressOf = (file: string): string => `https://huggingface.co/${repo}/resolve/${revision}/${file}`;
  const url = addressOf(timbre);
  const shelf = (await caches?.open(MODEL_CACHE).catch(notKept)) ?? undefined;
  const kept = await shelf?.match(url);
  if (kept) return new Float32Array(await kept.arrayBuffer());
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`The voice could not be downloaded (${response.status}).`);
    await shelf?.put(url, response.clone()).catch(notKept);
    return new Float32Array(await response.arrayBuffer());
  } catch (error) {
    const former = await formerFrom(shelf, addressOf);
    if (former) return former;
    throw error;
  }
}
