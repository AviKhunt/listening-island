import { DataUtils } from 'three';
import { describe, expect, test } from 'vitest';
import { landMap } from '../src/world/land';
import { heightAt, meadowAt, normalAt } from '../src/world/shell';

const TREE = { x: -11, z: 6, radius: 1.2 };
/** Side of the square the map covers, in metres, as its own shader code divides by it. */
const ACROSS = 92;

/** What a shader reads from the map at a place: height, lushness and slope. */
function reader(): (x: number, z: number) => readonly number[] {
  const { image } = landMap([TREE]).value;
  const [width, data] = [image.width as number, image.data as unknown as Uint16Array];
  const texel = (v: number): number => Math.floor((v / ACROSS + 0.5) * width);
  return (x, z) => Array.from(data.subarray((texel(z) * width + texel(x)) * 4).subarray(0, 4), DataUtils.fromHalfFloat);
}

describe('the map of the land that shaders read', () => {
  const read = reader();

  test.each([[0, 0], [4, -20], [-18, 12], [9, 30]])('knows how high and how steep it is at %i, %i', (x, z) => {
    const [height, , nx, nz] = read(x, z);
    const [ex, , ez] = normalAt(x, z, 0.35);
    expect(height).toBeCloseTo(heightAt(x, z), 0);
    expect(nx).toBeCloseTo(ex, 1);
    expect(nz).toBeCloseTo(ez, 1);
  });

  test('lets nothing grow where a tree stands, and leaves the grass around it alone', () => {
    expect(read(TREE.x, TREE.z)[1]).toBe(0);
    const [x, z] = [TREE.x + 3, TREE.z];
    expect(read(x, z)[1]).toBeCloseTo(meadowAt(x, z), 1);
  });

  test('is made of numbers up to its very edge', () => {
    const data = landMap([TREE]).value.image.data as unknown as Uint16Array;
    expect(data.findIndex((v) => Number.isNaN(DataUtils.fromHalfFloat(v)))).toBe(-1);
  });

  test('is far below the clouds outside the shell', () => {
    expect(read(44, 44)).toEqual([-4, 0, 0, 0]);
  });
});
