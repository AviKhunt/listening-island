import { syllablesIn } from '../voice/murmur';
import { SPOKEN_SYLLABLE } from '../voice/speaker';
import { h } from './dom';

/** Words appear a little ahead of the voice, never behind it. */
const SECONDS_PER_SYLLABLE = SPOKEN_SYLLABLE * 0.86;
const BREATH_SECONDS = 0.24;

/** The words of a sentence, which appear one after another at the pace they are spoken. */
export function spoken(sentence: string): readonly (HTMLElement | string)[] {
  let at = 0;
  return sentence.split(' ').flatMap((word) => {
    const span = h('span', {}, word);
    span.style.animationDelay = `${at.toFixed(2)}s`;
    at += Math.max(1, syllablesIn(word)) * SECONDS_PER_SYLLABLE + (/[.,!?…]$/.test(word) ? BREATH_SECONDS : 0);
    return [span, ' '];
  });
}
