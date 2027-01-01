import { Vector3 } from 'three';
import { HEIGHTS } from '../world/passage';
import { sightOf, VIEWPOINTS, wayTo } from '../world/places';
import { ELEVATION } from '../world/starwriting';
import type { Spot } from '../world/shell';
import type { Place, Realm } from '../world/state';
import type { Headset } from '../xr/headset';
import type { Stage } from './stage';
import type { Timeline } from './timeline';
import type { Views } from './views';
import type { Walker } from './walker';

const LOOK_UP_SECONDS = 9.5;
const STARS_AWAY = 100;
const WHALE_RISES = new Vector3(-58, 12, -104);
const WHALE_CROSSES = new Vector3(-30, 24, -108);
const WHALE_RISES_SECONDS = 4;
const WATCHING_SECONDS = 7;
const SETTING_OUT_SECONDS = 2.2;
const ADMIRING_SECONDS = 5;
const TREE_AHEAD = 6;
/** Looking this far below its eyes leaves room under its face for what it says. */
const BELOW_EYES = new Vector3(0, -3.5, 0);

/** Turns heads at the right moment, Mossback's and the visitor's, so that nobody misses what they wished for. */
export class Guide {
  constructor(private readonly stage: Stage, private readonly walker: Walker, private readonly views: Views, private readonly timeline: Timeline) {}

  /** To the part of the sky where the stars are gathering, or as far up as somebody asks for. */
  lookUp(seconds = LOOK_UP_SECONDS, high = ELEVATION - 0.1): void {
    const { eye } = this.walker;
    const at = new Vector3(eye.x, eye.y + Math.sin(high) * STARS_AWAY, eye.z - Math.cos(high) * STARS_AWAY);
    this.stage.creature?.lookAt(at, Math.min(seconds, LOOK_UP_SECONDS) * 0.8);
    if (!this.views.flying) this.walker.glance(at, seconds);
  }

  /** She breaks the clouds to one side a few seconds after she is called. */
  async watchWhale(): Promise<void> {
    await this.timeline.wait(WHALE_RISES_SECONDS);
    this.stage.creature?.lookAt(WHALE_RISES, WATCHING_SECONDS);
    if (!this.views.flying) this.walker.glance(WHALE_CROSSES, WATCHING_SECONDS);
  }

  /** Mossback looks where it is about to swim: up for the stars, down for the deep. */
  setOut(from: Realm, to: Realm): void {
    this.stage.creature?.lookAt(new Vector3(this.walker.eye.x, HEIGHTS[to] > HEIGHTS[from] ? 70 : -60, -60), SETTING_OUT_SECONDS);
  }

  /** Shows the visitor to a place: on foot, or in a blink for anyone who would rather not be moved. */
  visit(place: Place, headset: Headset): void {
    const { stand } = VIEWPOINTS[place];
    const look = sightOf(place, this.views.narrow && !headset.present);
    const view = (): Vector3 => look ?? this.stage.creature?.gazePoint().add(BELOW_EYES) ?? WHALE_RISES;
    if (headset.present) headset.visit(stand, view());
    else if (this.views.still) {
      this.walker.place(stand.x, stand.z);
      this.walker.behold(view());
    } else this.walker.visit(wayTo(this.walker.eye, stand), view);
  }

  /** Grows trees in the open grass nearest to where the visitor is looking, but not on top of any flowers. */
  plant(count: number, flowers: readonly Spot[]): void {
    const { stage, walker, views } = this;
    const near = walker.eye.clone().addScaledVector(walker.ahead(), TREE_AHEAD);
    const planted = Array.from({ length: count }, () => {
      const spot = stage.clearing(near, [walker.eye, ...flowers]);
      if (spot) stage.forest.sprout(spot);
      return spot;
    }).filter((spot) => spot !== null);
    walker.trunks = stage.forest.trunks;
    if (views.flying || planted.length === 0) return;
    const middle = planted.reduce<Vector3>((sum, { x, z }) => sum.add(new Vector3(x, 0, z)), new Vector3()).divideScalar(planted.length);
    walker.face(middle.setY(walker.eye.y), ADMIRING_SECONDS);
  }
}
