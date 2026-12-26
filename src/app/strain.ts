import type { Shelf } from '../mind/memory';
import { lighter, QUALITIES, type Quality } from './quality';

const KEY = 'mossback.strain';
const LIGHTER_AND_LIGHTER: readonly Quality['name'][] = ['high', 'medium', 'low', 'simple'];

/** Remembers, for as long as the tab is open, how much was too much for the graphics card. */
export class Strain {
  constructor(private readonly tab: Shelf) {}

  /** Whether the card has given up in this tab before. */
  get recent(): boolean {
    return this.tooMuch() !== null;
  }

  gaveUp(at: Quality['name']): void {
    try {
      this.tab.setItem(KEY, at);
    } catch (error) {
      console.warn('This browser would not remember that it was too much.', error);
    }
  }

  /** What to ask for now, given what the device would normally get. */
  ease(usual: Quality['name']): Quality['name'] {
    const tooMuch = this.tooMuch();
    if (tooMuch === null || usual === 'headset') return usual;
    const most = lighter(tooMuch);
    return LIGHTER_AND_LIGHTER.indexOf(most) > LIGHTER_AND_LIGHTER.indexOf(usual) ? most : usual;
  }

  private tooMuch(): Quality['name'] | null {
    const kept = this.tab.getItem(KEY);
    return kept !== null && Object.hasOwn(QUALITIES, kept) ? (kept as Quality['name']) : null;
  }
}
