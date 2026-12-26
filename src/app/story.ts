import { Vector3 } from 'three';
import type { Ambience } from '../audio/ambience';
import type { Score } from '../audio/score';
import { lerp, smoothstep } from '../shared/math';
import type { Stage } from './stage';
import type { Timeline } from './timeline';
import type { Views } from './views';
import type { Walker } from './walker';

export interface Awakening {
  readonly stage: Stage;
  readonly timeline: Timeline;
  readonly walker: Walker;
  readonly views: Views;
  readonly ambience: Ambience | null;
  readonly score: Score | null;
}

const HORIZON = new Vector3(0, 7, -50);
/** A little below its eyes, so that they rest in the upper part of the picture and its words leave its mouth free. */
const FACE = new Vector3(0, 7.5, -50);
const SHAKING_SECONDS = 9;
const SWELLING_SECONDS = 3;
const RISING_SECONDS = 6.4;
/** The swell falls away from its head between these heights. */
const BREAKS_THROUGH = -1;
const STANDS_CLEAR = 10.5;
/** Clouds left leaning against its neck afterwards, as a share of the swell. */
const LEFT_BEHIND = 0.12;

/** The island hears you. The ground shakes, the clouds swell, and something raises its head. */
export async function awaken({ stage, timeline, walker, views, ambience, score }: Awakening): Promise<void> {
  const { creature } = stage;
  if (!creature) throw new Error('Nothing has been sculpted yet, so nothing can wake.');
  await timeline.wait(0.6);
  score?.awaken(SHAKING_SECONDS + 2);
  void timeline.tween(SHAKING_SECONDS, (t) => {
    const strength = smoothstep(0, 0.35, t) * (1 - smoothstep(0.7, 1, t));
    views.shake = strength * 0.075;
    if (ambience) ambience.rumble = strength;
  });
  walker.face(HORIZON, 4);
  await timeline.wait(0.9);
  stage.flock.startle(HORIZON, 1);
  void timeline.tween(SHAKING_SECONDS, (t) => (stage.nestled = 1 - smoothstep(0, 1, t)));
  // The first half of the climb is hidden, so it can be quick. The half you see should feel heavy.
  await timeline.tween(SWELLING_SECONDS, (t) => {
    stage.breach = smoothstep(0, 1, t);
    creature.rise = smoothstep(0, 1, t) / 2;
  });
  walker.face(FACE, 8);
  void timeline.tween(RISING_SECONDS * 2, () => (stage.breach = lerp(1, LEFT_BEHIND, smoothstep(BREAKS_THROUGH, STANDS_CLEAR, creature.headAt.y))));
  await timeline.tween(RISING_SECONDS, (t) => (creature.rise = (1 + t) / 2));

  creature.stance = 'listening';
  await timeline.wait(0.4);
  creature.feel('sleepy');
  await timeline.wait(1.5);
  score?.flourish();
  score?.start();
  creature.feel('surprised');
  creature.lookAt(new Vector3(-16, 10, -20), 1);
  await timeline.wait(1.6);
  creature.feel('curious');
  await timeline.wait(0.8);
}
