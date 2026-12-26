import type { Vector3 } from 'three';
import type { Memory } from '../mind/memory';
import { heightAt, radiusAt, waterDepthAt } from '../world/shell';

const REACH = 70;
const STRIDE = 0.3;
const HALVINGS = 8;
const HEAD_RADIUS = 5;

/** Something a visitor can point at, and how far away it is. */
export type Target =
  | { readonly kind: 'head'; readonly distance: number }
  | { readonly kind: 'memory'; readonly memory: Memory; readonly distance: number }
  | { readonly kind: 'water' | 'ground'; readonly x: number; readonly z: number; readonly distance: number };

export interface Picked {
  readonly memory: Memory;
  readonly distance: number;
}

export interface Pointable {
  /** Where the head is, once there is one to point at. */
  readonly head: Vector3 | null;
  memoryAlong(eye: Vector3, direction: Vector3): Picked | null;
}

/** The height of whatever a finger would touch first: grass, or the surface of the pond. */
const surfaceAt = (x: number, z: number): number => heightAt(x, z) + Math.max(0, waterDepthAt(x, z));

/** Where a line of sight first touches the shell. */
export function groundUnder(eye: Vector3, direction: Vector3): { readonly x: number; readonly z: number; readonly distance: number } | null {
  const above = (t: number): number => eye.y + direction.y * t - surfaceAt(eye.x + direction.x * t, eye.z + direction.z * t);
  for (let t = STRIDE; t < REACH; t += STRIDE) {
    if (radiusAt(eye.x + direction.x * t, eye.z + direction.z * t) > 1) return null;
    if (above(t) > 0) continue;
    let [near, far] = [t - STRIDE, t];
    for (let i = 0; i < HALVINGS; i++) {
      const middle = (near + far) / 2;
      if (above(middle) > 0) near = middle;
      else far = middle;
    }
    return { x: eye.x + direction.x * far, z: eye.z + direction.z * far, distance: far };
  }
  return null;
}

/** Whether a line of sight passes through a ball. */
export function meets(eye: Vector3, direction: Vector3, centre: Vector3, radius: number): boolean {
  const to = centre.clone().sub(eye);
  const along = to.dot(direction);
  return along > 0 && to.lengthSq() - along * along < radius * radius;
}

/** The first thing along a line of sight, or null for open sky. */
export function targetAlong(eye: Vector3, direction: Vector3, { head, memoryAlong }: Pointable): Target | null {
  if (head && meets(eye, direction, head, HEAD_RADIUS)) return { kind: 'head', distance: head.distanceTo(eye) - HEAD_RADIUS };
  const picked = memoryAlong(eye, direction);
  if (picked) return { kind: 'memory', ...picked };
  const ground = groundUnder(eye, direction);
  return ground && { kind: waterDepthAt(ground.x, ground.z) > 0 ? 'water' : 'ground', ...ground };
}
