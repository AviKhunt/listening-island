import type { Notice } from '../ui/notice';
import type { Abilities } from './abilities';

const OFFER_SECONDS = 40;
const TIP = 'The turtle likes to be stroked. Drag anywhere else to look around.';
const TIP_SECONDS = 9;

const SUGGESTIONS = {
  voice: { why: 'The turtle is humming because its voice has not been downloaded. It speaks real words once it has.', label: 'Download voice' },
  mind: { why: 'The turtle only knows so many things by heart. With a language model running on your own graphics card, it can talk about anything.', label: 'Download it' },
} as const;
type Offered = keyof typeof SUGGESTIONS;

/** Suggests downloads in quiet moments: each one once, one at a time, and the voice before anything else. */
export class Offers {
  private made: ReadonlySet<Offered> = new Set();
  private missedMind = false;
  private hasIntroduced = false;

  constructor(private readonly abilities: Pick<Abilities, 'view' | 'fetch' | 'megabytesFor'>, private readonly notice: Notice) {}

  /** For somebody who is here for the first time. Once is enough. */
  introduce(): void {
    if (this.hasIntroduced || this.notice.waiting) return;
    this.hasIntroduced = true;
    this.notice.show(TIP, TIP_SECONDS);
  }

  /** Somebody asked something that a language model would have answered better. */
  puzzled(): void {
    this.missedMind = true;
  }

  /** `audible` says whether a voice could be heard at all. */
  make(audible: boolean): void {
    if (this.notice.waiting) return;
    const next = audible && this.isOpen('voice') ? 'voice' : this.missedMind && this.isOpen('mind') ? 'mind' : null;
    if (!next) return;
    this.made = new Set([...this.made, next]);
    const { why, label } = SUGGESTIONS[next];
    this.notice.offer(why, { label: `${label}, ${this.abilities.megabytesFor(next)} MB`, act: () => void this.abilities.fetch(next) }, OFFER_SECONDS, true);
  }

  private isOpen(name: Offered): boolean {
    const view = this.abilities.view().find((a) => a.name === name);
    return view?.state === 'off' && view.blocked === null && !this.made.has(name);
  }
}
