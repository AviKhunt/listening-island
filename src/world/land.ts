import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, type IUniform } from 'three';
import { clamp, length2, smoothstep } from '../shared/math';
import { heightAt, meadowAt, RIM, type Spot } from './shell';

const SIZE = 384;
const REACH = Math.max(RIM.x, RIM.z) + 2;
/** Metres from one point of the map to the next. */
const STRIDE = (REACH * 2) / SIZE;
/** The land goes on a little past the rim, but not as far as the edge of the map. */
const PAST_THE_RIM = 1.04;
/** What the map says beyond that: far down, and nothing grows. */
const NOWHERE = [-4, 0, 0, 0] as const;

/** Lets shaders ask "how high is the ground here, and does anything grow on it?" */
export const LAND = /* glsl */ `
uniform sampler2D uLand;
/** x height, y lushness, zw slope of the ground. */
vec4 landAt(vec2 xz) { return texture2D(uLand, xz / ${(REACH * 2).toFixed(1)} + .5); }
`;

interface Trunk extends Spot {
  readonly radius: number;
}

/** Where a row or column of the map lies, and which one is nearest to a place. */
const placeOf = (i: number): number => (i + 0.5) * STRIDE - REACH;
const nearestTo = (v: number): number => clamp(Math.round((v + REACH) / STRIDE - 0.5), 0, SIZE - 1);

/** How much the trees leave of whatever grows there, 0..1. */
function roomBetween(trunks: readonly Trunk[]): Float32Array {
  const room = new Float32Array(SIZE * SIZE).fill(1);
  for (const { x, z, radius } of trunks) {
    const reach = radius * 1.5;
    for (let j = nearestTo(z - reach); j <= nearestTo(z + reach); j++) {
      for (let i = nearestTo(x - reach); i <= nearestTo(x + reach); i++) {
        const k = j * SIZE + i;
        room[k] = Math.min(room[k], smoothstep(radius * 0.9, reach, length2(placeOf(i) - x, placeOf(j) - z)));
      }
    }
  }
  return room;
}

function heights(): Float32Array {
  const all = new Float32Array(SIZE * SIZE);
  for (let k = 0; k < all.length; k++) all[k] = heightAt(placeOf(k % SIZE), placeOf(Math.floor(k / SIZE)));
  return all;
}

export function landMap(trunks: readonly Trunk[]): IUniform<DataTexture> {
  const data = new Uint16Array(SIZE * SIZE * 4);
  const [high, room] = [heights(), roomBetween(trunks)];
  for (let k = 0; k < high.length; k++) {
    const [x, z] = [placeOf(k % SIZE), placeOf(Math.floor(k / SIZE))];
    const inside = length2(x / RIM.x, z / RIM.z) < PAST_THE_RIM;
    const [dx, dz] = inside ? [high[k + 1] - high[k - 1], high[k + SIZE] - high[k - SIZE]] : [0, 0];
    const steep = Math.hypot(dx, STRIDE * 2, dz);
    const texel = inside ? [high[k], clamp(meadowAt(x, z) * room[k]), -dx / steep, -dz / steep] : NOWHERE;
    texel.forEach((v, channel) => (data[k * 4 + channel] = DataUtils.toHalfFloat(v)));
  }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return { value: texture };
}
