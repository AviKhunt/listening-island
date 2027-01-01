import type { Keepsakes } from '../world/keepsakes';
import { apply, applyAll, describeWorld, hush, initialWorld, MAX_SAPLINGS, type Wish, type World } from '../world/state';
import type { Headset } from '../xr/headset';
import type { Guide } from './guide';

const STAR_FONT = '700 68px "Alegreya Sans"';

export interface WishEvents {
  headset(): Headset;
  /** The world is different now. */
  changed(): void;
  /** What there is to see has changed because somebody asked for it. */
  seen(now: string): void;
}

/** What the world is like, and the only place where that changes. */
export class Wishes {
  world: World = initialWorld;

  constructor(private readonly guide: Guide, private readonly keepsakes: Keepsakes, private readonly events: WishEvents) {}

  /** Makes wishes come true, and shows the visitor where to look. */
  async grant(wishes: readonly Wish[]): Promise<void> {
    const text = wishes.find((w) => w.kind === 'write')?.text;
    // The stars trace the letters of a font, which has to be here first.
    if (text) await document.fonts.load(STAR_FONT, text).catch((error: unknown) => console.warn('Writing in a different hand.', error));
    const trees = Math.min(wishes.filter((w) => w.kind === 'grow').length, MAX_SAPLINGS - this.world.saplings);
    if (trees > 0) this.guide.plant(trees, this.keepsakes.places);
    const visit = wishes.find((w) => w.kind === 'visit');
    if (visit) this.guide.visit(visit.place, this.events.headset());
    const trip = wishes.find((w) => w.kind === 'travel');
    if (trip && trip.realm !== this.world.realm) this.guide.setOut(this.world.realm, trip.realm);
    if (wishes.some((w) => w.kind === 'summon' && w.wonder === 'whale' && w.on)) void this.guide.watchWhale();
    const before = describeWorld(this.world);
    this.light(wishes);
    const now = describeWorld(this.world);
    if (now !== before) this.events.seen(now);
  }

  /** Changes the sky without a word, because somebody is speaking or has their hands full. */
  light(wishes: readonly Wish[]): void {
    if (wishes.length > 0) this.become(applyAll(this.world, wishes));
  }

  /** Nothing is going on any more that could draw attention to itself. */
  hush(): void {
    this.become(hush(this.world));
  }

  /** What was written in the stars is often a name. */
  clearStars(): void {
    this.become(apply(this.world, { kind: 'write', text: '' }));
  }

  private become(world: World): void {
    this.world = world;
    this.events.changed();
  }
}
