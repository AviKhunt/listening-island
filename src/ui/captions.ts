import { h } from './dom';
import { Chronicle } from './herald';
import { spoken } from './spoken';

const LINGER_SECONDS = 3.2;
/** Sentences a screen reader can go back over. */
const KEPT = 6;

/** What there is to read while it sings. */
export const SONG = '♪ A slow, low song without words. ♪';

/** Mossback's words, appearing at the pace they are spoken. */
export class Captions {
  readonly element: HTMLElement;
  private readonly words: HTMLElement;
  private readonly visitor: HTMLElement;
  /** Screen readers get whole sentences, not one word at a time. */
  private readonly aloud = new Chronicle('What the turtle says', KEPT);
  private fading: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.visitor = h('p', { class: 'said-by-visitor', dir: 'auto' });
    this.words = h('p', { class: 'said-by-mossback', attrs: { 'aria-hidden': 'true' } });
    this.element = h('div', { class: 'captions' }, this.visitor, this.words, this.aloud.element);
  }

  say(sentence: string): void {
    clearTimeout(this.fading);
    this.words.classList.remove('is-fading');
    this.words.replaceChildren(...spoken(sentence));
    this.aloud.tell(sentence.replaceAll('♪', '').trim());
  }

  /** What the visitor said, so they can see they were understood. */
  hear(text: string): void {
    this.visitor.textContent = text;
    this.visitor.classList.remove('is-fading');
    this.words.classList.add('is-fading');
  }

  /** Lets the last words stay for a moment, then clears the view. */
  settle(): void {
    clearTimeout(this.fading);
    this.fading = setTimeout(() => {
      this.words.classList.add('is-fading');
      this.visitor.classList.add('is-fading');
    }, LINGER_SECONDS * 1000);
  }

  clear(): void {
    clearTimeout(this.fading);
    [this.words, this.visitor].forEach((place) => place.replaceChildren());
    this.aloud.clear();
  }

  /** Without captions there is only the voice, so nothing is read out over it either. */
  setVisible(visible: boolean): void {
    this.element.classList.toggle('is-hidden', !visible);
    this.aloud.element.hidden = !visible;
  }
}
