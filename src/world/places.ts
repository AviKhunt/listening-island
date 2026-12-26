import { Vector3 } from 'three';
import { lerp, TAU, wrapDelta } from '../shared/math';
import { isStandable, POND, type Spot } from './shell';
import type { Place } from './state';

export interface Viewpoint {
  readonly stand: Spot;
  /** What to look at from there. Nothing means Mossback, who is never quite still. */
  readonly look: Vector3 | null;
}

/** Where each place looks its best. */
export const VIEWPOINTS: Readonly<Record<Place, Viewpoint>> = {
  pond: { stand: { x: 18.5, z: -8.6 }, look: new Vector3(8, 9, -28) },
  tree: { stand: { x: 8, z: 8 }, look: new Vector3(0, 22, 15) },
  face: { stand: { x: 0, z: -30 }, look: null },
};

/** What to look at from a place. Nothing means Mossback, who is all a narrow picture has room for at the pond. */
export const sightOf = (place: Place, narrow: boolean): Vector3 | null => (narrow && place === 'pond' ? null : VIEWPOINTS[place].look);

/** Metres between looks at the ground ahead. */
const STRIDE = 0.3;
/** How wide a berth the way round gives the pond, in radii of the pond. */
const BERTH = 1.28;
/** Radians between corners on the way round. */
const CORNER = 0.35;

function isDry(from: Spot, to: Spot): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / STRIDE);
  return Array.from({ length: Math.max(0, steps - 1) }, (_, i) => (i + 1) / steps).every((t) => isStandable(lerp(from.x, to.x, t), lerp(from.z, to.z, t)));
}

const angleAbout = ({ x, z }: Spot): number => Math.atan2((z - POND.z) / POND.rz, (x - POND.x) / POND.rx);
const besidePond = (angle: number): Spot => ({ x: POND.x + Math.cos(angle) * POND.rx * BERTH, z: POND.z + Math.sin(angle) * POND.rz * BERTH });

/** Cuts every corner that can be cut without getting wet. */
function straighten(from: Spot, way: readonly Spot[]): readonly Spot[] {
  const next = Math.max(0, way.findLastIndex((spot) => isDry(from, spot)));
  return next >= way.length - 1 ? way.slice(-1) : [way[next], ...straighten(way[next], way.slice(next + 1))];
}

/** How to walk somewhere: straight there, or round the pond by the shorter side. */
export function wayTo(from: Spot, to: Spot): readonly Spot[] {
  if (isDry(from, to)) return [to];
  const start = angleAbout(from);
  const turn = wrapDelta(start, angleAbout(to), TAU);
  const corners = Math.max(1, Math.ceil(Math.abs(turn) / CORNER));
  const round = Array.from({ length: corners + 1 }, (_, i) => besidePond(start + (turn * i) / corners));
  return straighten(from, [...round, to]);
}
