import { BufferAttribute, InstancedBufferGeometry } from 'three';
import { TAU } from '../shared/math';

const PETALS = 6;
const PETAL_LENGTH = 0.2;
const PETAL_WIDTH = 0.085;
const STEM = 0.62;
const HEART = 0.045;

/** Part of the flower a vertex belongs to: 0 stem and leaves, 1 petals, 2 the glowing heart. */
type Part = 0 | 1 | 2;

/** One flower, about knee high, to be drawn once for every memory. */
export function flowerGeometry(): InstancedBufferGeometry {
  const position: number[] = [];
  const part: number[] = [];
  const index: number[] = [];
  const add = (p: Part, points: readonly (readonly [number, number, number])[], faces: readonly (readonly [number, number, number])[]): void => {
    const base = position.length / 3;
    points.forEach((v) => {
      position.push(...v);
      part.push(p);
    });
    faces.forEach((f) => index.push(...f.map((i) => base + i)));
  };

  for (let k = 0; k < 2; k++) {
    const [c, s] = [Math.cos((k * Math.PI) / 2) * 0.011, Math.sin((k * Math.PI) / 2) * 0.011];
    add(0, [[-c, 0, -s], [c, 0, s], [-c, STEM, -s], [c, STEM, s]], [[0, 1, 2], [1, 3, 2]]);
  }
  [0.4, 2.7, 4.6].forEach((a, i) => {
    const at = 0.08 + i * 0.09;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    add(0, [[0, at, 0], [x * 0.1 - z * 0.03, at + 0.09, z * 0.1 + x * 0.03], [x * 0.1 + z * 0.03, at + 0.09, z * 0.1 - x * 0.03], [x * 0.2, at + 0.1, z * 0.2]], [[0, 1, 2], [1, 3, 2]]);
  });
  for (let k = 0; k < PETALS; k++) {
    const a = (k / PETALS) * TAU;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const at = (along: number, across: number, lift: number): readonly [number, number, number] => [
      x * along * PETAL_LENGTH - z * across * PETAL_WIDTH, lift, z * along * PETAL_LENGTH + x * across * PETAL_WIDTH,
    ];
    add(1, [at(0.08, 0, 0), at(0.55, -1, 0.03), at(0.6, 0, 0.012), at(0.55, 1, 0.03), at(1, 0, 0.02)], [[0, 1, 2], [0, 2, 3], [1, 4, 2], [2, 4, 3]]);
  }
  const ring = Array.from({ length: 7 }, (_, i) => [Math.cos((i / 7) * TAU) * HEART, 0.012, Math.sin((i / 7) * TAU) * HEART] as const);
  add(2, [[0, 0.035, 0], ...ring], ring.map((_, i) => [0, i + 1, ((i + 1) % ring.length) + 1] as const));

  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1));
  g.setIndex(index);
  return g;
}
