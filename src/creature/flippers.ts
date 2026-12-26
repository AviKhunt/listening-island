import { BufferAttribute, BufferGeometry, Group, Mesh, type IUniform } from 'three';
import type { Env } from '../render/env';
import { paint, paintShadow, type Paint } from '../render/paint';
import { TAU } from '../shared/math';
import { LIMB_ROOT, LIMBS } from './anatomy';
import { SKIN } from './skin';

const FLIPPER: Paint = {
  name: 'flipper',
  vertexHead: /* glsl */ `
    uniform vec4 uShape; // length, chord, sweep, side
    uniform vec2 uBeat;  // strength, lag
    uniform float uStroke;
    varying vec3 vRestAt; varying float vUnder; varying float vSpan; varying float vLead;
    float halfChord(float u) {
      float swell = mix(${LIMB_ROOT.width}, 1., smoothstep(0., .3, u));
      return uShape.y * swell * pow(max(0., 1. - pow(u, 2.6)), .6);
    }
    vec3 flipperAt(float u, float w, out vec3 rest) {
      float c = cos(w), h = halfChord(u);
      float thick = mix(${LIMB_ROOT.thick.toFixed(1)}, .3, pow(u, .7)) * (1. - .35 * c * c) * (c > 0. ? 1. : mix(1., .35, -c));
      // The trailing edge is soft and slightly scalloped.
      float scallop = c < -.6 ? .35 * sin(u * 46.) * (-c - .6) : 0.;
      rest = vec3(u * uShape.x, sin(w) * thick, uShape.z * pow(u, 1.75) - c * h + scallop - uShape.z * .24 * smoothstep(0., .22, u) * (1. - u));
      float phase = uStroke - u * 1.55 - uBeat.y;
      // Stiff near the shell, or it would beat through the rim.
      float lift = uBeat.x * sin(phase) * (.3 + .7 * u) - .02;
      float feather = -uBeat.x * 1.15 * cos(phase) * u;
      float back = -c * h;
      float y = rest.y + back * -sin(feather) * .9;
      vec3 p = vec3(rest.x * cos(lift) - y * sin(lift), rest.x * sin(lift) + y * cos(lift), rest.z);
      // Drawn back on the downstroke, reaching forward on the way up.
      p.z += uBeat.x * u * u * uShape.x * .24 * cos(phase + .4);
      p.x *= uShape.w;
      return p;
    }
  `,
  vertex: /* glsl */ `
    vec3 rest, unused;
    P = flipperAt(uv.x, uv.y, rest);
    vec3 du = flipperAt(min(uv.x + .012, 1.), uv.y, unused) - flipperAt(max(uv.x - .012, 0.), uv.y, unused);
    vec3 dw = flipperAt(uv.x, uv.y + .08, unused) - flipperAt(uv.x, uv.y - .08, unused);
    N = normalize(cross(dw, du) * uShape.w + vec3(0., 1e-5, 0.));
    vRestAt = rest; vUnder = -sin(uv.y); vSpan = uv.x; vLead = cos(uv.y);
  `,
  surfaceHead: `varying vec3 vRestAt; varying float vUnder; varying float vSpan; varying float vLead;\n${SKIN}`,
  surface: /* glsl */ `
    float under = smoothstep(-.1, .35, vUnder);
    // Large plates down the middle and small ones along both edges. In between, one kind gives way to the other.
    float edge = smoothstep(.5, .68, abs(vLead) + (noise2(vRestAt.xz * .7) - .5) * .35);
    float pixel = footprint(vWorld);
    vec4 plate = vec4(0.);
    if (edge < 1.) plate += plates(vec3(vRestAt.xz * .42, vUnder * 1.5), under * .85, pixel * .42) * (1. - edge);
    if (edge > 0.) plate += plates(vec3(vRestAt.xz * .95, vUnder * 1.5), under * .85, pixel * .95) * edge;
    s.normal = embossed(s.normal, vWorld, plate.w * .16, 1.);
    vec3 up = normalize(vNormalW);
    float moss = smoothstep(.55, .95, up.y * .75 + (fbm2(vRestAt.xz * .22 + 3.) - .5) * 1.4 - vSpan * .75) * (1. - under);
    vec3 color = mix(plate.rgb, meadowTint(vRestAt.xz * 1.2) * (.5 + .5 * fbm2(vRestAt.xz * 2.)), moss * .92);
    color = mix(color, vec3(.86, .91, .97), uSnow * smoothstep(.5, .85, up.y) * .7);
    s.albedo = color;
    s.ao = mix(.65, 1., plate.w) * mix(.55, 1., smoothstep(0., .16, vSpan));
    s.gloss = .3 * (1. - moss) + uWet * .2;
    s.through = .18 * smoothstep(.55, 1., vSpan);
    s.wrap = .35;
  `,
};

/** `mirrored` flips the winding, so the left flipper is not inside out. */
function blade(spanwise: number, around: number, mirrored: boolean): BufferGeometry {
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= spanwise; i++) for (let j = 0; j <= around; j++) {
    uv.push(i / spanwise, (j / around) * TAU);
    if (i === spanwise || j === around) continue;
    const n = i * (around + 1) + j;
    const [a, b, c, d] = [n, n + 1, n + around + 1, n + around + 2];
    if (mirrored) index.push(a, c, b, b, c, d);
    else index.push(a, b, c, b, d, c);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array((uv.length / 2) * 3), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array((uv.length / 2) * 3), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** Four flippers that row through the clouds. */
export class Flippers {
  readonly group = new Group();
  private readonly stroke: IUniform<number> = { value: 0 };

  constructor(env: Env) {
    this.group.name = 'flippers';
    const shapes = { right: blade(72, 28, false), left: blade(72, 28, true) };
    LIMBS.forEach((limb) => {
      const look: Paint = {
        ...FLIPPER,
        uniforms: {
          uShape: { value: [limb.length, limb.chord, limb.sweep, limb.side] },
          uBeat: { value: [limb.beat, limb.lag] },
          uStroke: this.stroke,
        },
      };
      const mesh = new Mesh(limb.side > 0 ? shapes.right : shapes.left, paint(env, look));
      mesh.name = limb.name;
      mesh.customDepthMaterial = paintShadow(env, look);
      mesh.position.set(...limb.at);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    });
  }

  /** `vigour` 1 is a lazy cruise. */
  update(dt: number, vigour: number): void {
    this.stroke.value += dt * 0.62 * vigour;
  }
}
