import { describe, expect, test } from 'vitest';
import { seeded } from '../src/shared/math';
import { growTree, thinned, type Tuft, type TreeShape } from '../src/world/botany';

const oak: TreeShape = {
  trunkHeight: 3, trunkRadius: 0.3, crown: [2.6, 2, 2.6], crownLift: 4.4, clusters: 18,
  clusterRadius: 0.9, tuftsPerCluster: 10, tuftSize: 0.8, lean: 0.4,
};

describe('growing a tree', () => {
  test('the same seed grows the same tree', () => {
    const a = growTree(oak, seeded(7));
    const b = growTree(oak, seeded(7));
    expect(a.limbs.length).toBe(b.limbs.length);
    expect(a.tufts[31].at.toArray()).toEqual(b.tufts[31].at.toArray());
  });

  test('the trunk is the thickest limb and every limb thins as it goes', () => {
    const { limbs } = growTree(oak, seeded(3));
    const thickest = Math.max(...limbs.flatMap((l) => l.radii));
    expect(limbs[0].radii[0]).toBe(thickest);
    limbs.forEach(({ radii }) => expect(radii[radii.length - 1]).toBeLessThanOrEqual(radii[0] + 1e-6));
  });

  test('every cluster of leaves is held up by wood', () => {
    const tree = growTree(oak, seeded(11));
    const wood = tree.limbs.flatMap((l) => l.points);
    tree.tufts.forEach((t) => {
      const nearest = Math.min(...wood.map((p) => p.distanceTo(t.at)));
      expect(nearest).toBeLessThan(oak.clusterRadius * 1.5);
    });
  });

  test('limbs join on: each one starts on another limb', () => {
    const { limbs } = growTree(oak, seeded(5));
    const all = limbs.flatMap((l) => l.points);
    limbs.slice(1).forEach((l) => expect(all.filter((p) => p.equals(l.points[0])).length).toBeGreaterThan(1));
  });

  test('leaves know whether they are in the light', () => {
    const { tufts } = growTree(oak, seeded(9));
    tufts.forEach((t) => {
      expect(t.light).toBeGreaterThanOrEqual(0);
      expect(t.light).toBeLessThanOrEqual(1);
      expect(t.round.length()).toBeCloseTo(1, 5);
    });
  });
});

describe('fewer leaves for computers without a graphics card', () => {
  const { tufts } = growTree(oak, seeded(13));
  const area = (leaves: readonly Tuft[]) => leaves.reduce((sum, { size }) => sum + size * size, 0);

  test('all of them are the very same ones', () => {
    expect(thinned(tufts, 1)).toBe(tufts);
  });

  test.each([0.5, 0.25, 0.2])('a share of %d leaves so many, and they cover as much', (share) => {
    const fewer = thinned(tufts, share);
    expect(fewer).toHaveLength(tufts.length * share);
    expect(Math.abs(area(fewer) / area(tufts) - 1)).toBeLessThan(0.1);
  });

  test('no cluster is left bare', () => {
    const places = new Set(thinned(tufts, 0.25).map(({ at }) => at));
    for (let c = 0; c < oak.clusters; c++) {
      const cluster = tufts.slice(c * oak.tuftsPerCluster, (c + 1) * oak.tuftsPerCluster);
      expect(cluster.some(({ at }) => places.has(at))).toBe(true);
    }
  });

  test('the tree itself stays as it was', () => {
    const before = tufts.map(({ size }) => size);
    thinned(tufts, 0.25);
    expect(tufts.map(({ size }) => size)).toEqual(before);
  });
});
