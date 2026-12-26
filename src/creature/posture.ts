import { Vector3, type Matrix4 } from 'three';
import { clamp, lerp, smoothstep, TAU, wrapDelta } from '../shared/math';
import { SHOULDER } from './anatomy';
import { NAPE } from './skull';

/** Where the head is going, and which way it will face. */
export interface Aim {
  readonly at: Vector3;
  readonly yaw: number;
  readonly pitch: number;
}

export interface Posture {
  /** 0 stretched ahead, swimming .. 1 turned back to someone standing on the shell. */
  readonly turned: number;
  /** 0 hidden beneath the clouds .. 1 fully risen. */
  readonly rise: number;
  readonly clock: number;
}

/** Where the head waits before anyone has said a word. */
export const HIDEOUT: Readonly<Vector3> = new Vector3(0, -58, -58);

const angleTo = (from: Vector3, to: Vector3): { yaw: number; pitch: number } => {
  const d = new Vector3().subVectors(to, from);
  return { yaw: Math.atan2(d.x, d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
};

/** Head beside the shell, turned back to face someone standing on it. */
function listening(visitor: Vector3, target: Vector3): Aim {
  const back = clamp((visitor.z + 24) / 42);
  const at = new Vector3(clamp(visitor.x * 0.5, -15, 15), 9.4 + (visitor.y - 9.5) * 0.55 + back * 5, -50.5 + back * 7);
  const { yaw, pitch } = angleTo(at, target);
  return { at, yaw: clamp(yaw, -1.5, 1.5) * 0.9, pitch: clamp(pitch, -0.5, 0.6) * 0.8 };
}

/** Head stretched forward, swimming, but turned towards whoever is watching. */
function swimming(target: Vector3, clock: number): Aim {
  const at = new Vector3(Math.sin(clock * 0.13) * 2.4, -1.2 + Math.sin(clock * 0.31) * 0.9, -73);
  const { yaw, pitch } = angleTo(at, target);
  const off = clamp(wrapDelta(Math.PI, yaw, TAU), -1.25, 1.25);
  return { at: at.add(new Vector3(Math.sin(off) * -5, 0, (1 - Math.cos(off)) * 3)), yaw: Math.PI + off * 0.82, pitch: clamp(pitch, -0.4, 0.5) * 0.7 };
}

/** The visitor stands in one place and may point at another, which is the `target`. */
export function aim(visitor: Vector3, target: Vector3, { turned, rise, clock }: Posture): Aim {
  const near = listening(visitor, target);
  const far = swimming(target, clock);
  const deep = 1 - smoothstep(0, 1, rise);
  // Swings round to one side instead of passing through its own shell.
  const arc = Math.sin(turned * Math.PI);
  return {
    at: far.at.lerp(near.at, turned).add(new Vector3(arc * 11, arc * 5, -arc * 6)).lerp(HIDEOUT, deep),
    yaw: lerp(far.yaw, near.yaw, turned),
    pitch: lerp(near.pitch, -0.3, deep) * turned + far.pitch * (1 - turned),
  };
}

/**
 * What pulls the neck into shape between shell and skull. Two points belong to
 * the shell, as [height, distance ahead], and two to the head, as [distance
 * behind, height]. They were chosen by search, so that no posture bends the
 * neck more tightly than it is thick.
 */
interface Pull {
  readonly shell: readonly [readonly [number, number], readonly [number, number]];
  readonly head: readonly [readonly [number, number], readonly [number, number]];
}
const AHEAD: Pull = { shell: [[-6, -29], [-8, -40]], head: [[24.5, -2], [4, 0]] };
/** Dives under the rim and comes up behind the head in a wide bend. */
const BACK: Pull = { shell: [[-6, -36.5], [-24, -44.5]], head: [[11.3, -22], [9.4, -4.4]] };

/** The points of a curve from the shell to the back of the head, whose place is given as a matrix. */
export function neckPath(head: Matrix4, turned: number): Vector3[] {
  const at = new Vector3().setFromMatrixPosition(head);
  const nape = new Vector3(0, NAPE.y, NAPE.z).applyMatrix4(head);
  const ahead = new Vector3(0, 0, 1).transformDirection(head);
  const sunk = clamp((-at.y - 6) / 40);
  const between = (part: keyof Pull, i: 0 | 1): readonly [number, number] => [
    lerp(AHEAD[part][i][0], BACK[part][i][0], turned),
    lerp(AHEAD[part][i][1], BACK[part][i][1], turned),
  ];
  const behind = (i: 0 | 1): Vector3 => {
    const [distance, height] = between('head', i);
    return nape.clone().addScaledVector(ahead, -distance * (1 - sunk * 0.5)).add(new Vector3(0, height, 0));
  };
  const [[y1, z1], [y2, z2]] = [between('shell', 0), between('shell', 1)];
  return [
    new Vector3(SHOULDER.x, SHOULDER.y, SHOULDER.z),
    new Vector3(0, y1, z1),
    new Vector3(at.x * 0.1, y2 - sunk * 8, z2 + sunk * 8),
    behind(0),
    behind(1),
    nape,
  ];
}
