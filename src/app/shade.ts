import { Vector3 } from 'three';
import { lerp, smoothstep } from '../shared/math';

/** The middle of everything that throws a shadow. */
export const SHADOW_CENTRE: Readonly<Vector3> = new Vector3(0, 2, -9);
/** Metres in every direction: enough for what is seen from the shell, and enough for the whole turtle with its neck stretched out. */
const [NEARBY, ALL_OF_IT] = [56, 84];
/** How far away the eye is at the edge of the shell, and where it begins to see all of the turtle. */
const [EDGE, AWAY] = [49, 55];

/** How far from the middle shadows are drawn. Anything beyond is lit as if nothing stood in the light, and shows a hard edge. */
export const shadowReach = (eye: Vector3): number => lerp(NEARBY, ALL_OF_IT, smoothstep(EDGE, AWAY, eye.distanceTo(SHADOW_CENTRE)));
