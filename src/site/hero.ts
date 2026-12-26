import { type Motion, watch } from './motion';
import { Reel } from './reel';

export interface HeroFilms {
  /** The island turns out to be a turtle. Plays once. */
  readonly waking: string;
  /** What it does from then on, without a seam. */
  readonly resting: string;
}

/** The same limit as in the style sheet and in the page. */
const TALL = '(max-aspect-ratio: 1/1)';

/** The first picture of the page: an island, until it wakes. */
export class Hero {
  private reel: Reel | null = null;
  private seen = false;
  private refused = false;
  private readonly tall = matchMedia(TALL);

  constructor(private readonly view: HTMLElement, private readonly films: Readonly<Record<'wide' | 'tall', HeroFilms>>, private readonly motion: Motion) {
    if (!motion.moving) this.showAwake();
    motion.listen(() => this.update());
    // Whoever turns their phone has seen it wake already.
    this.tall.addEventListener('change', () => {
      this.reel?.pause();
      this.view.querySelectorAll('video').forEach((film) => film.remove());
      this.reel = this.resting();
      this.update();
    });
    watch(view, (seen) => {
      this.seen = seen;
      this.update();
    });
  }

  private get chosen(): HeroFilms {
    return this.films[this.tall.matches ? 'tall' : 'wide'];
  }

  private update(): void {
    if (this.refused) return;
    if (!this.motion.moving || !this.seen) {
      this.reel?.pause();
      return;
    }
    this.reel ??= this.waking();
    void this.run(this.reel);
  }

  private async run(reel: Reel): Promise<void> {
    if (await reel.play()) return;
    this.refused = true;
    reel.element.remove();
    this.showAwake();
  }

  private waking(): Reel {
    const next = this.resting();
    const reel = new Reel(this.chosen.waking, {
      loops: false,
      onEnd: () => {
        this.reel = next;
        this.update();
      },
    });
    next.element.before(reel.element);
    return reel;
  }

  private resting(): Reel {
    const reel = new Reel(this.chosen.resting, { loops: true });
    this.view.append(reel.element);
    return reel;
  }

  /** The page brings two stills. Nobody should miss the turtle because nothing moves. */
  private showAwake(): void {
    const [tall, wide] = this.view.querySelectorAll('source');
    tall.media = TALL;
    wide.media = 'all';
  }
}
