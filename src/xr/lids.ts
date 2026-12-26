import type { Timeline } from '../app/timeline';
import { smoothstep } from '../shared/math';

const [SHUT_SECONDS, OPEN_SECONDS] = [0.14, 0.24];
const ARRIVAL_SECONDS = 2.2;

/** How dark it is before the eyes of someone in a headset. It clears slowly when they arrive, and a blink hides a jump. */
export class Lids {
  /** Whether a blink is under way. */
  blinking = false;
  private arrival = 0;
  private lid = 0;

  constructor(private readonly timeline: Timeline) {}

  /** 0..1 */
  get dark(): number {
    return Math.max(this.arrival, this.lid);
  }

  /** Whether nothing at all can be seen. */
  get shut(): boolean {
    return this.dark >= 1;
  }

  close(): void {
    this.arrival = 1;
    this.lid = 0;
    this.blinking = false;
  }

  open(): Promise<void> {
    return this.timeline.tween(ARRIVAL_SECONDS, (t) => (this.arrival = 1 - smoothstep(0, 1, t)));
  }

  /** Does something while nobody can see it, unless they are blinking already. */
  async blink(unseen: () => void): Promise<void> {
    if (this.blinking) return;
    this.blinking = true;
    await this.timeline.tween(SHUT_SECONDS, (t) => (this.lid = t));
    unseen();
    await this.timeline.tween(OPEN_SECONDS, (t) => (this.lid = 1 - t));
    this.blinking = false;
  }
}
