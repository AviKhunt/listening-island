import { BufferAttribute, BufferGeometry, Group, Mesh, Vector3, type IUniform } from 'three';
import type { Env } from '../render/env';
import { paint, paintShadow, type Paint } from '../render/paint';
import type { Sculpture } from '../sculpt/mesher';
import { clamp } from '../shared/math';
import { Eye } from './eye';
import { mossAt, plantHead, thin } from './garden';
import { HEAD_SKIN } from './skin';
import { EYE, HINGE, lipLine, mouthFloor, palate } from './skull';

export interface HeadParts {
  readonly upper: Sculpture;
  readonly jaw: Sculpture;
}

/** Marks what each point is: height of the lips here, inside the mouth or not, and how mossy. */
function zones(s: Sculpture, isJaw: boolean): Float32Array {
  const zone = new Float32Array(s.position.length);
  for (let i = 0; i < s.position.length / 3; i++) {
    const [x, y, z] = [s.position[i * 3], s.position[i * 3 + 1], s.position[i * 3 + 2]];
    zone[i * 3] = lipLine(z);
    const hollow = isJaw ? mouthFloor(x, y, z) : palate(x, y, z);
    zone[i * 3 + 1] = clamp((0.3 - hollow) / 0.25);
    zone[i * 3 + 2] = isJaw ? 0 : mossAt(x, y, z, s.normal[i * 3 + 1]);
  }
  return zone;
}

function toGeometry(s: Sculpture, isJaw: boolean): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(s.position, 3));
  g.setAttribute('normal', new BufferAttribute(s.normal, 3));
  g.setAttribute('ao', new BufferAttribute(s.ao, 1));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((s.position.length / 3) * 2), 2));
  g.setAttribute('zone', new BufferAttribute(zones(s, isJaw), 3));
  g.setIndex(new BufferAttribute(s.index, 1));
  return g;
}

const SKULL: Paint = { ...HEAD_SKIN, defines: { EYE_AT: `vec3(${EYE.x}, ${EYE.y}, ${EYE.z})` } };

/** Everything above the neck that moves with the skull. */
export class Head {
  readonly group = new Group();
  readonly eyes: readonly [Eye, Eye];
  readonly pupil: IUniform<number> = { value: 0.35 };
  readonly wake: IUniform<number> = { value: 1 };
  /** x: brows up, y: worried (+) or stern (-), z: smiling cheeks. */
  readonly brow: IUniform<Vector3> = { value: new Vector3() };
  /** Recent movement of the head, which the beard lags behind. */
  readonly swing: IUniform<Vector3> = { value: new Vector3() };
  private readonly jaw = new Group();
  private readonly crown: Mesh;

  constructor(env: Env, parts: HeadParts) {
    this.group.name = 'head';
    const skull = { ...SKULL, uniforms: { uBrow: this.brow } };
    const add = (part: Sculpture, isJaw: boolean, parent: Group) => {
      const mesh = new Mesh(toGeometry(part, isJaw), paint(env, skull));
      mesh.customDepthMaterial = paintShadow(env, skull);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    add(parts.upper, false, this.group);
    const jaw = add(parts.jaw, true, this.jaw);
    jaw.position.set(0, -HINGE.y, -HINGE.z);
    this.jaw.position.set(0, HINGE.y, HINGE.z);
    const garden = plantHead(env, parts.upper, parts.jaw, { uBrow: this.brow, uSwing: this.swing });
    garden.beard.position.copy(jaw.position);
    this.jaw.add(garden.beard);
    this.crown = garden.crown;
    this.group.add(this.crown);
    const shared = { uPupil: this.pupil, uWake: this.wake };
    this.eyes = [new Eye(env, 1, shared), new Eye(env, -1, shared)];
    this.group.add(this.jaw, ...this.eyes.map((e) => e.group));
  }

  /** Leaves only a `share` of the moss on its crown, 0..1, for computers that cannot draw it all. */
  thinMoss(share: number): void {
    thin(this.crown, share);
  }

  /** 0 closed .. 1 as wide as it goes. */
  openJaw(amount: number): void {
    this.jaw.rotation.x = clamp(amount) * 0.42;
  }
}
