import { Vector2, Vector3 } from 'three';
import { smoothstep } from '../shared/math';

export interface Ring {
  readonly centre: Vector3;
  /** Towards the nape. */
  readonly up: Vector3;
  readonly side: Vector3;
  /** Which way the neck curves here, measured along up and side, in 1/metres. */
  readonly bend: Vector2;
}

/** How much each point of a curve counts at `t`, by de Casteljau's rule. */
const sharesAt = (t: number, points: number): readonly number[] =>
  Array.from({ length: points - 1 }).reduce<readonly number[]>((shares) => [...shares, 0].map((own, i) => own * (1 - t) + (shares[i - 1] ?? 0) * t), [1]);

const blend = (points: readonly Vector3[], shares: readonly number[]): Vector3 =>
  points.reduce((sum, point, i) => sum.addScaledVector(point, shares[i]), new Vector3());

const slideOnto = (v: Vector3, tangent: Vector3): Vector3 => v.clone().addScaledVector(tangent, -v.dot(tangent)).normalize();

/**
 * Follows a curve from shell to skull and gives every ring of the neck an
 * orientation. Rings are carried along without spinning, and whatever twist is
 * left over at the head is spread through the middle, as a swan's neck does.
 */
export function traceSpine(points: readonly Vector3[], upAtShell: Vector3, upAtSkull: Vector3, count: number): Ring[] {
  const at = Array.from({ length: count }, (_, i) => i / (count - 1));
  const steps = points.slice(1).map((point, i) => point.clone().sub(points[i]));
  const centres = at.map((t) => blend(points, sharesAt(t, points.length)));
  const tangents = at.map((t) => blend(steps, sharesAt(t, steps.length)).normalize());

  const carried: Vector3[] = [slideOnto(upAtShell, tangents[0])];
  for (let i = 1; i < count; i++) carried.push(slideOnto(carried[i - 1], tangents[i]));

  const last = tangents[count - 1];
  const wanted = slideOnto(upAtSkull, last);
  const from = carried[count - 1];
  const twist = Math.atan2(new Vector3().crossVectors(from, wanted).dot(last), from.dot(wanted));

  return centres.map((centre, i) => {
    const tangent = tangents[i];
    const up = carried[i].clone().applyAxisAngle(tangent, twist * smoothstep(0.06, 0.62, at[i])).normalize();
    const side = new Vector3().crossVectors(up, tangent).normalize();
    const before = tangents[Math.max(0, i - 1)];
    const after = tangents[Math.min(count - 1, i + 1)];
    const span = centres[Math.max(0, i - 1)].distanceTo(centres[Math.min(count - 1, i + 1)]) || 1;
    const curl = new Vector3().subVectors(after, before).divideScalar(span);
    return { centre, up, side, bend: new Vector2(curl.dot(up), curl.dot(side)) };
  });
}
