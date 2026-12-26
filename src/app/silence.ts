import { syllablesIn } from '../voice/murmur';
import { SPOKEN_SYLLABLE } from '../voice/speaker';
import type { Timeline } from './timeline';

const BREATH_SECONDS = 0.8;

/** Keeps the pace of speech when there is no sound at all, so the captions can still be read. */
export async function sayQuietly(sentences: AsyncIterable<string>, timeline: Timeline, onSentence: (text: string) => void): Promise<string> {
  const said: string[] = [];
  for await (const sentence of sentences) {
    said.push(sentence);
    onSentence(sentence);
    await timeline.wait(syllablesIn(sentence) * SPOKEN_SYLLABLE + BREATH_SECONDS);
  }
  return said.join(' ');
}
