import { Vector3, type PerspectiveCamera } from 'three';
import { NAME_FONT, photograph } from '../play/photograph';
import { Play, type Playground } from '../play/play';
import { DrawingBoard } from '../ui/drawing';
import { PictureCard } from '../ui/picture';
import { pitchFor } from '../world/drawing';
import { isNight, type World } from '../world/state';
import type { Graphics } from './graphics';
import type { Guide } from './guide';
import type { Hands } from './hands';
import { describePicture } from './picture';
import type { Sound } from './sound';
import type { Stage } from './stage';
import type { Timeline } from './timeline';
import type { Views } from './views';
import type { Walker } from './walker';

/** Long enough for it to smile and hold still, and for the visitor to look up first. */
const [POSE_SECONDS, LOOKING_UP_SECONDS] = [1.4, 2.4];
const HOLDS_STILL = 4;
/** How far up to look for a picture of something written, which always hangs in the same place. */
const WRITTEN_PITCH = 0.5;
/** Somewhere far out on a line of sight. */
const FAR = 100;
const NEEDED_FONTS = [`500 40px ${NAME_FONT}`, '400 20px "Alegreya Sans"'];

/** The island as it is, for playing on it. */
export interface Grounds {
  readonly graphics: Graphics;
  readonly stage: Stage;
  readonly camera: PerspectiveCamera;
  readonly guide: Guide;
  readonly walker: Walker;
  readonly views: Views;
  readonly timeline: Timeline;
  readonly hands: Hands;
}

/** What only the app knows, or can do. */
export interface Host extends Pick<Playground, 'say' | 'hush' | 'grant' | 'changed' | 'mayPlay' | 'hasTime' | 'failed' | 'overheard'> {
  sound(): Sound | null;
  /** Gives the keyboard somewhere to go on from, if it has lost its place. */
  goOn(): void;
  world(): World;
}

/** Lays everything out for playing. `elements` belong in front of the picture. */
export function playOn(grounds: Grounds, host: Host): { readonly play: Play; readonly elements: readonly HTMLElement[] } {
  const { graphics, stage, camera, guide, walker, views, timeline, hands } = grounds;
  const screen = graphics.renderer.domElement;
  const card = new PictureCard(() => host.goOn());
  /** How far up there is something in the stars that belongs on a picture. Null if there is nothing to see. */
  const pitchOfStars = (): number | null => {
    const { starDrawing, starText, realm, hour } = host.world();
    if (views.flying || (realm !== 'space' && !isNight(hour))) return null;
    if (starDrawing && starDrawing.length > 0) return pitchFor(starDrawing, (camera.fov * Math.PI) / 360);
    return starText ? WRITTEN_PITCH : null;
  };
  const board: DrawingBoard = new DrawingBoard({
    done: (drawing) => void play.drawn(drawing),
    cancel: () => play.givenUp(),
    lookingAt: (x, y) => {
      // It watches what somebody draws.
      hands.follow(x, y);
      const { x: dx, y: dy, z: dz } = hands.towards(x, y);
      return [dx, dy, dz];
    },
    placeOf: (direction) => {
      const at = new Vector3(...direction).multiplyScalar(FAR).add(camera.position).project(camera);
      if (at.z > 1) return null;
      const { left, top, width, height } = screen.getBoundingClientRect();
      return { x: left + ((at.x + 1) / 2) * width, y: top + ((1 - at.y) / 2) * height };
    },
  });
  const play: Play = new Play({
    say: (text) => host.say(text),
    hush: () => host.hush(),
    grant: (wishes) => host.grant(wishes),
    changed: () => host.changed(),
    mayPlay: () => host.mayPlay(),
    failed: (reason) => host.failed(reason),
    overheard: (text) => host.overheard(text),
    putAway: () => card.element.close(),
    hasTime: () => host.hasTime(),
    board,
    chance: Math.random,
    watchSky: () => guide.lookUp(Infinity),
    lookBack: () => walker.lookBack(),
    pose: async () => {
      const pitch = pitchOfStars();
      if (pitch !== null) guide.lookUp(HOLDS_STILL, pitch);
      stage.creature?.feel('delighted');
      stage.creature?.lookAt(camera.position, HOLDS_STILL);
      const fonts = NEEDED_FONTS.map((font) => document.fonts.load(font).catch((error: unknown) => console.warn('The name is written in a different hand.', error)));
      await Promise.all([timeline.wait(pitch === null ? POSE_SECONDS : LOOKING_UP_SECONDS), ...fonts]);
    },
    photograph: async () => {
      if (graphics.renderer.getContext().isContextLost()) throw new Error('The graphics card has lost the picture.');
      // What is on a canvas can only be read until the browser has shown it, so it is drawn once more.
      graphics.render(camera, stage);
      const head = stage.creature?.gazePoint().project(camera);
      const isInSight = head !== undefined && Math.abs(head.x) < 1 && head.z < 1;
      card.show(photograph(screen, { middle: (isInSight ? (head.x + 1) / 2 : 0.5) * screen.width, keepsTop: pitchOfStars() !== null }, location.host), describePicture(host.world(), true));
    },
    enjoy: (bliss, side) => {
      const { creature } = stage;
      if (creature) [creature.bliss, creature.handSide] = [bliss, side];
      const sound = host.sound();
      if (sound) sound.ambience.bliss = bliss;
    },
  });
  return { play, elements: [board.element, card.element] };
}
