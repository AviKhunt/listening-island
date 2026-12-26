import { spoken } from '../ui/spoken';
import { type Motion, watch } from './motion';
import { Reel } from './reel';

/** A window onto the island. The sentence that is chosen decides what can be seen, even without this program. It adds the movement and the voice. */
export class Skies {
  private reels: ReadonlyMap<string, Reel> = new Map();
  private seen = false;

  constructor(private readonly form: HTMLFormElement, private readonly films: Readonly<Record<string, string>>, private readonly motion: Motion) {
    form.addEventListener('change', () => {
      this.answer();
      this.update();
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    motion.listen(() => this.update());
    watch(form, (seen) => {
      this.seen = seen;
      this.update();
    });
  }

  private get chosen(): string {
    return String(new FormData(this.form).get('sky') ?? '');
  }

  private figureOf(sky: string): Element | null {
    return this.form.querySelector(`[data-sky="${sky}"]`);
  }

  private update(): void {
    const { chosen } = this;
    const moves = this.motion.moving && this.seen;
    this.reels.forEach((reel, sky) => (sky !== chosen || !moves) && reel.pause());
    if (moves) void this.reelFor(chosen)?.play();
  }

  private reelFor(sky: string): Reel | null {
    const known = this.reels.get(sky);
    if (known) return known;
    const picture = this.figureOf(sky)?.querySelector('img');
    if (!picture || !this.films[sky]) return null;
    const reel = new Reel(this.films[sky], { loops: true });
    picture.after(reel.element);
    this.reels = new Map([...this.reels, [sky, reel]]);
    return reel;
  }

  private answer(): void {
    const place = this.figureOf(this.chosen)?.querySelector('.said-by-mossback');
    const aloud = this.form.querySelector('[role=status]');
    if (!place || !aloud) return;
    const words = (place.textContent ?? '').trim();
    place.replaceChildren(...spoken(words));
    aloud.textContent = `Mossback says: ${words}`;
  }
}
