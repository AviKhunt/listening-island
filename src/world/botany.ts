import { Quaternion, Vector3 } from 'three';
import { lerp, TAU } from '../shared/math';

/** One limb: a bent tube that thins towards its tip. */
export interface Limb {
  readonly points: readonly Vector3[];
  readonly radii: readonly number[];
}

/** One card of leaves. `round` is the soft normal that makes a crown shade like a cloud. */
export interface Tuft {
  readonly at: Vector3;
  readonly turn: Quaternion;
  readonly round: Vector3;
  readonly size: number;
  /** 0 deep inside the crown, 1 on its surface. */
  readonly light: number;
  readonly luck: number;
}

export interface Tree {
  readonly limbs: readonly Limb[];
  readonly tufts: readonly Tuft[];
  readonly height: number;
}

export interface TreeShape {
  readonly trunkHeight: number;
  readonly trunkRadius: number;
  /** Crown half-extents and how high its centre sits. */
  readonly crown: readonly [x: number, y: number, z: number];
  readonly crownLift: number;
  readonly clusters: number;
  readonly clusterRadius: number;
  readonly tuftsPerCluster: number;
  readonly tuftSize: number;
  readonly lean: number;
}

interface Node {
  readonly at: Vector3;
  readonly parent: number;
}

const LIMB_POWER = 2.4;

function onCrown(shape: TreeShape, rand: () => number, i: number): Vector3 {
  // Golden-angle spacing keeps clusters from bunching up.
  const y = 1 - ((i + 0.5) / shape.clusters) * 1.62;
  const ring = Math.sqrt(Math.max(0, 1 - y * y));
  const a = i * 2.39996 + rand() * 0.7;
  const depth = lerp(0.58, 1, Math.sqrt(rand()));
  const [cx, cy, cz] = shape.crown;
  return new Vector3(
    Math.cos(a) * ring * cx * depth + shape.lean * 0.6,
    shape.crownLift + y * cy * depth,
    Math.sin(a) * ring * cz * depth,
  );
}

function trunkNodes(shape: TreeShape, rand: () => number): Node[] {
  const steps = 7;
  const twist = rand() * TAU;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const bend = Math.sin(t * 2.6 + twist) * 0.09 * shape.trunkHeight;
    const x = shape.lean * t * t * 0.7 + bend * t;
    const z = Math.cos(t * 2.1 + twist) * 0.06 * shape.trunkHeight * t;
    return { at: new Vector3(x, t * shape.trunkHeight, z), parent: i - 1 };
  });
}

function bestWoodFor(target: Vector3, nodes: readonly Node[]): number {
  let best = 0;
  let cost = Infinity;
  nodes.forEach((n, i) => {
    if (i < 3) return;
    const rise = target.y - n.at.y;
    const c = n.at.distanceTo(target) + (rise < 0 ? -rise * 1.6 : 0) + n.at.y * 0.06;
    if (c < cost) {
      cost = c;
      best = i;
    }
  });
  return best;
}

/** A branch from the best existing wood out to one leaf cluster. */
function branchTo(target: Vector3, nodes: readonly Node[], rand: () => number): Node[] {
  const root = bestWoodFor(target, nodes);
  const from = nodes[root].at;
  const span = from.distanceTo(target);
  const steps = Math.max(2, Math.round(span / 0.9));
  const sag = new Vector3((rand() - 0.5) * 0.35, 0.2 + rand() * 0.16, (rand() - 0.5) * 0.35).multiplyScalar(span);
  return Array.from({ length: steps }, (_, k) => {
    const t = (k + 1) / steps;
    const at = from.clone().lerp(target, t).addScaledVector(sag, t * (1 - t) * 1.5);
    const jitter = 0.06 * span * (1 - t);
    at.x += (rand() - 0.5) * jitter;
    at.z += (rand() - 0.5) * jitter;
    return { at, parent: k === 0 ? root : nodes.length + k - 1 };
  });
}

/** Wood is as thick as it must be to carry everything growing from it. */
function loads(nodes: readonly Node[]): number[] {
  const hasChild = new Set(nodes.map((n) => n.parent));
  const load = nodes.map((_, i) => (hasChild.has(i) ? 0 : 1));
  for (let i = nodes.length - 1; i > 0; i--) load[nodes[i].parent] += load[i];
  return load;
}

function traceLimbs(nodes: readonly Node[], load: readonly number[], radii: readonly number[]): Limb[] {
  const heir = new Map<number, number>();
  nodes.forEach((n, i) => {
    const current = heir.get(n.parent);
    if (n.parent >= 0 && (current === undefined || load[current] < load[i])) heir.set(n.parent, i);
  });
  return nodes.flatMap((n, i) => {
    if (n.parent >= 0 && heir.get(n.parent) === i) return [];
    const chain = n.parent >= 0 ? [n.parent, i] : [i];
    for (let next = heir.get(i); next !== undefined; next = heir.get(next)) chain.push(next);
    if (chain.length < 2) return [];
    const thickness = chain.map((c, k) => (k === 0 && n.parent >= 0 ? Math.min(radii[c], radii[i] * 1.25) : radii[c]));
    return [{ points: chain.map((c) => nodes[c].at), radii: thickness }];
  });
}

function leafOut(centre: Vector3, shape: TreeShape, rand: () => number): Tuft[] {
  const heart = new Vector3(shape.lean * 0.6, shape.crownLift - shape.crown[1] * 0.25, 0);
  const outward = centre.clone().sub(heart).normalize();
  const forward = new Vector3(0, 0, 1);
  return Array.from({ length: shape.tuftsPerCluster }, () => {
    const dir = new Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
    const reach = shape.clusterRadius * lerp(0.35, 1, Math.sqrt(rand()));
    const at = centre.clone().addScaledVector(dir, reach);
    at.y -= Math.max(0, -dir.y) * reach * 0.35;
    const facing = dir.clone().multiplyScalar(0.8).add(outward).normalize();
    const spin = new Quaternion().setFromAxisAngle(forward, rand() * TAU);
    const away = at.clone().sub(heart);
    const surface = Math.hypot(away.x / shape.crown[0], away.y / (shape.crown[1] * 1.15), away.z / shape.crown[2]);
    return {
      at,
      turn: new Quaternion().setFromUnitVectors(forward, facing).multiply(spin),
      round: dir.clone().multiplyScalar(0.55).add(outward).normalize(),
      size: shape.tuftSize * lerp(0.72, 1.25, rand()),
      light: Math.min(1, Math.max(0, surface * 0.95 - 0.12 + dir.dot(outward) * 0.22)),
      luck: rand(),
    };
  });
}

/** Keeps only a share of the leaves, evenly from every cluster. They grow until they cover as much as all of them did. */
export function thinned(tufts: readonly Tuft[], share: number): readonly Tuft[] {
  if (share >= 1) return tufts;
  const larger = 1 / Math.sqrt(share);
  return tufts.filter((_, i) => Math.floor((i + 1) * share) > Math.floor(i * share)).map((t) => ({ ...t, size: t.size * larger }));
}

export function growTree(shape: TreeShape, rand: () => number): Tree {
  const centres = Array.from({ length: shape.clusters }, (_, i) => onCrown(shape, rand, i));
  const trunk = trunkNodes(shape, rand);
  const top = trunk[trunk.length - 1].at;
  const nodes = [...centres]
    .sort((a, b) => a.distanceTo(top) - b.distanceTo(top))
    .reduce<Node[]>((wood, centre) => [...wood, ...branchTo(centre, wood, rand)], trunk);
  const load = loads(nodes);
  const radii = load.map((l) => Math.max(0.018, (l / load[0]) ** (1 / LIMB_POWER) * shape.trunkRadius));
  return {
    limbs: traceLimbs(nodes, load, radii),
    tufts: centres.flatMap((c) => leafOut(c, shape, rand)),
    height: shape.crownLift + shape.crown[1],
  };
}
