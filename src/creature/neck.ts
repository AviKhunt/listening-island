import { BufferAttribute, BufferGeometry, DataTexture, FloatType, Mesh, NearestFilter, RGBAFormat, type Vector3 } from 'three';
import type { Env } from '../render/env';
import { paint, paintShadow, type Paint } from '../render/paint';
import { TAU } from '../shared/math';
import { girthAt } from './anatomy';
import { SKIN } from './skin';
import { traceSpine } from './spine';

const RINGS = 200;
const SIDES = 60;

const NECK: Paint = {
  name: 'neck',
  vertexHead: /* glsl */ `
    uniform highp sampler2D uSpine; // rows: middle and girth, up and bend, side and bend
    varying vec4 vSkin; // xyz: resting position, w: fold depth
    varying float vBack; // 1 at the nape, -1 at the throat
    vec4 skinAt(float ring, float a) {
      int i = int(clamp(ring, 0., ${(RINGS - 1).toFixed(1)}));
      vec4 c = texelFetch(uSpine, ivec2(i, 0), 0), u = texelFetch(uSpine, ivec2(i, 1), 0), s = texelFetch(uSpine, ivec2(i, 2), 0);
      float t = ring / ${(RINGS - 1).toFixed(1)};
      float r = c.w;
      vec3 out_ = u.xyz * cos(a) + s.xyz * sin(a);
      // Skin bunches on the inside of a bend and pulls smooth on the outside.
      float squeeze = clamp((u.w * cos(a) + s.w * sin(a)) * r, -.6, .9);
      vec2 round_ = vec2(cos(a), sin(a));
      float wave = t * 84. + noise2(round_ * 1.7 + t * 11.) * 2.2;
      float crease = pow(abs(sin(wave)), .7);
      float broad = pow(abs(sin(t * 25. + noise2(round_ * 1.3 + 9. + t * 5.) * 1.6)), .8);
      float depth = .09 + .2 * smoothstep(-.1, .5, squeeze);
      float throat = smoothstep(.2, -.9, cos(a));
      r += (crease - .6) * depth + (broad - .6) * (.2 + throat * .24 + max(squeeze, 0.) * .22);
      // Loose skin hangs below.
      vec3 p = c.xyz + out_ * r * mix(1., 1.12, abs(sin(a)));
      p -= u.xyz * throat * .55 * sin(t * 3.1416);
      return vec4(p, crease * mix(.35, 1., smoothstep(-.2, .5, squeeze)) + (1. - mix(.35, 1., smoothstep(-.2, .5, squeeze))));
    }
  `,
  vertex: /* glsl */ `
    vec4 here = skinAt(position.x, position.y);
    P = here.xyz;
    vec3 dt = skinAt(position.x + 1., position.y).xyz - skinAt(position.x - 1., position.y).xyz;
    vec3 da = skinAt(position.x, position.y + .06).xyz - skinAt(position.x, position.y - .06).xyz;
    N = normalize(cross(da, dt));
    float t = position.x / ${(RINGS - 1).toFixed(1)};
    float r = texelFetch(uSpine, ivec2(int(position.x), 0), 0).w;
    vSkin = vec4(cos(position.y) * r, sin(position.y) * r, t * 58., here.w);
    vBack = cos(position.y);
  `,
  surfaceHead: `varying vec4 vSkin; varying float vBack;\n${SKIN}`,
  surface: /* glsl */ `
    vec3 q = vSkin.xyz;
    float pale = smoothstep(.1, -.8, vBack + (noise3(q * .5) - .5) * .5);
    vec4 plate = plates(q * .95 + 40., pale, footprint(vWorld) * .95);
    s.normal = embossed(s.normal, vWorld, plate.w * .1, 1.);
    float fold = vSkin.w;
    vec3 color = plate.rgb * mix(.42, 1., smoothstep(.1, .75, fold));
    vec3 up = normalize(vNormalW);
    float moss = smoothstep(.5, .95, up.y * .8 + (fbm3(q * .35 + 9.) - .5) * 1.5 + max(vBack, 0.) * .3) * (1. - pale);
    color = mix(color, meadowTint(q.xz * 1.4) * (.5 + .55 * fbm3(q * 3.)), moss * .9);
    color = mix(color, vec3(.86, .91, .97), uSnow * smoothstep(.45, .8, up.y));
    s.albedo = color;
    s.ao = mix(.45, 1., smoothstep(.1, .8, fold)) * mix(.75, 1., plate.w);
    s.gloss = .16 * (1. - moss) + uWet * .25 * (1. - moss);
    s.wrap = .35;
  `,
};

function tube(): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j <= SIDES; j++) {
    position.push(i, (j / SIDES) * TAU, 0);
    if (i === RINGS - 1 || j === SIDES) continue;
    const n = i * (SIDES + 1) + j;
    index.push(n, n + 1, n + SIDES + 1, n + 1, n + SIDES + 2, n + SIDES + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.length), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  return g;
}

export class Neck {
  readonly mesh: Mesh;
  private readonly data = new Float32Array(RINGS * 3 * 4);
  private readonly texture: DataTexture;

  constructor(env: Env) {
    this.texture = new DataTexture(this.data, RINGS, 3, RGBAFormat, FloatType);
    this.texture.minFilter = this.texture.magFilter = NearestFilter;
    const look = { ...NECK, uniforms: { uSpine: { value: this.texture } } };
    this.mesh = new Mesh(tube(), paint(env, look));
    this.mesh.name = 'neck';
    this.mesh.customDepthMaterial = paintShadow(env, look);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  bend(points: readonly Vector3[], upAtShell: Vector3, upAtSkull: Vector3): void {
    traceSpine(points, upAtShell, upAtSkull, RINGS).forEach((ring, i) => {
      ring.centre.toArray(this.data, i * 4);
      this.data[i * 4 + 3] = girthAt(i / (RINGS - 1));
      ring.up.toArray(this.data, (RINGS + i) * 4);
      this.data[(RINGS + i) * 4 + 3] = ring.bend.x;
      ring.side.toArray(this.data, (RINGS * 2 + i) * 4);
      this.data[(RINGS * 2 + i) * 4 + 3] = ring.bend.y;
    });
    this.texture.needsUpdate = true;
  }
}
