import { describeWorld, type World } from '../world/state';

const FACE_TO_FACE = 'It is the back of a turtle as big as a hill, who has raised its head out of the clouds to look at you.';
const FROM_OUTSIDE = 'You are looking down at the whole turtle from the air, with the island on its back.';

/** The picture in words, for anyone who cannot see it. Before it wakes, nobody is told what the island really is. */
export function describePicture(world: World, awake: boolean): string {
  const scene = `The island: ${describeWorld(world)}.`;
  if (!awake) return scene;
  return `${scene} ${world.view === 'fly' ? FROM_OUTSIDE : FACE_TO_FACE}`;
}
