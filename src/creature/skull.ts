import type { Box } from '../sculpt/mesher';
import { capsule, ellipsoid, smax, smin, sphere } from '../sculpt/sdf';
import { clamp } from '../shared/math';

/**
 * The head, in metres, facing +z with the middle of the skull at the origin.
 * Upper skull and lower jaw are separate solids so the jaw can swing.
 */
export const EYE = { x: 2.92, y: 1.72, z: 3.35, radius: 1.78, yaw: 0.5, pitch: 0.02 } as const;
/** The jaw turns about an axis through here. */
export const HINGE = { y: -1.0, z: -0.6 } as const;
/** Where the neck enters the back of the skull. */
export const NAPE = { y: -0.9, z: -4.6 } as const;

export const HEAD_BOX: Box = { min: [-6.6, -7.2, -8.6], max: [6.6, 6.6, 10.6] };
export const JAW_BOX: Box = { min: [-5, -6.2, -3.6], max: [5, 0.6, 10] };

const MOUTH_TIP = 8.7;
const MOUTH_CORNER = 1.1;

/** Height of the line where the lips meet: level at the beak, curling up at the corners. */
export function lipLine(z: number): number {
  const back = clamp((MOUTH_TIP - z) / (MOUTH_TIP - MOUTH_CORNER), 0, 1.25);
  return -2.12 + 0.1 * back + 1.75 * back ** 1.65;
}

/** Skull, snout, cheeks and throat before anything is carved out of them. */
function mass(ax: number, y: number, z: number): number {
  const cranium = ellipsoid(ax, y - 1.05, z + 1.8, 4.7, 4.3, 5.7);
  const forehead = ellipsoid(ax, y - 1.75, z - 1.25, 3.85, 2.95, 3.9);
  const snout = ellipsoid(ax, y + 0.85, z - 4.9, 2.75, 2.1, 3.95);
  const nose = ellipsoid(ax, y + 0.62, z - 7.35, 1.62, 1.42, 1.65);
  const cheek = ellipsoid(ax - 2.75, y + 1.5, z - 0.6, 2.15, 2.1, 3.2);
  const throat = ellipsoid(ax, y + 2.2, z + 2.9, 4.0, 3.2, 4.4);
  let d = smin(cranium, forehead, 1.7);
  d = smin(d, snout, 1.9);
  d = smin(d, nose, 1.4);
  d = smin(d, cheek, 1.5);
  return smin(d, throat, 1.8);
}

/** Brows, bags under the eyes and the horny rim of the beak. */
function features(d: number, ax: number, y: number, z: number): number {
  // The brow slopes down towards the outside, which is what makes a face look kind.
  let out = smin(d, capsule(ax, y, z, 1.0, 2.95, 4.55, 2.85, 3.3, 4.25, 0.3, 0.42), 1.5);
  out = smin(out, capsule(ax, y, z, 2.85, 3.3, 4.25, 4.75, 2.1, 2.3, 0.42, 0.36), 1.5);
  out = smin(out, capsule(ax, y, z, 1.9, -0.42, 5.4, 3.7, -0.5, 3.9, 0.26, 0.42), 0.8);
  out = smin(out, capsule(ax, y, z, 3.7, -0.5, 3.9, 4.85, 0.5, 1.7, 0.42, 0.32), 0.8);
  // Upper lip: from the beak's point back to the corner of the smile.
  out = smin(out, capsule(ax, y, z, 0, -1.85, 8.5, 1.85, -1.62, 6.9, 0.42, 0.4), 0.6);
  out = smin(out, capsule(ax, y, z, 1.85, -1.62, 6.9, 2.95, -0.98, 4.2, 0.4, 0.42), 0.6);
  out = smin(out, capsule(ax, y, z, 2.95, -0.98, 4.2, 4.1, -0.02, 1.2, 0.42, 0.36), 0.6);
  return smin(out, capsule(ax, y, z, 0, -1.2, 8.45, 0, -2.42, 8.55, 0.7, 0.24), 0.7);
}

/** The hollow of the mouth, in each half. Used both to carve it and to colour it. */
export const palate = (x: number, y: number, z: number): number => ellipsoid(x, y + 1.85, z - 3.6, 2.45, 1.3, 4.5);
const trough = (x: number, y: number, z: number): number => ellipsoid(x, y + 1.6, z - 3.1, 2.3, 1.15, 4.3);
const tongue = (x: number, y: number, z: number): number => ellipsoid(x, y + 2.55 - 0.1 * Math.abs(x), z - 2.7, 1.75, 0.55, 3.5);
export const mouthFloor = (x: number, y: number, z: number): number => Math.min(trough(x, y, z), tongue(x, y, z));

export function upperHead(x: number, y: number, z: number): number {
  const ax = Math.sqrt(x * x + 0.02);
  let d = features(mass(ax, y, z), ax, y, z);
  // The space the jaw closes into. It stops at the corners, where the cheeks take over.
  const hook = 0.42 * Math.max(0, 1 - ax * 1.2) * clamp((z - 7.4) / 0.9);
  const below = smax(y - lipLine(z) + hook, MOUTH_CORNER - z, 0.5);
  d = smax(d, -below, 0.28);
  d = smax(d, -palate(x, y, z), 0.35);
  d = smax(d, -sphere(ax - EYE.x, y - EYE.y, z - EYE.z, EYE.radius * 1.02), 0.5);
  d = smax(d, -ellipsoid(ax - 0.6, y + 0.02, z - 8.62, 0.24, 0.17, 0.5), 0.22);
  // A tympanum: the soft round patch turtles have behind the eye.
  return smax(d, -ellipsoid(ax - 5.75, y + 0.35, z + 2.0, 0.75, 1.25, 1.25), 0.9);
}

export function lowerJaw(x: number, y: number, z: number): number {
  const ax = Math.sqrt(x * x + 0.02);
  let d = ellipsoid(ax, y + 1.75, z - 2.85, 3.14, 2.55, 5.3);
  d = smin(d, ellipsoid(ax, y + 2.75, z - 6.7, 1.6, 1.15, 1.5), 1.1);
  d = smin(d, capsule(ax, y, z, 0, -2.35, 7.85, 1.72, -2.05, 6.4, 0.34, 0.34), 0.4);
  d = smin(d, capsule(ax, y, z, 1.72, -2.05, 6.4, 2.85, -1.35, 3.6, 0.34, 0.34), 0.4);
  d = smax(d, y - lipLine(z) - 0.16, 0.2);
  d = smax(d, -trough(x, y, z), 0.3);
  return smin(d, tongue(x, y, z), 0.25);
}
