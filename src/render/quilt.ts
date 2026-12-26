import { BufferAttribute, CustomBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, ShaderMaterial, ZeroFactor } from 'three';
import { BEGINS_BELOW, CLOUD_TOPS, type CloudSea } from './clouds';
import type { Env } from './env';
import { ENV_UNIFORMS, SKY } from './glsl';

const RINGS = 116;
const SPOKES = 168;
const FURTHEST = 4900;
/** Rings are evenly spaced up to about here, in metres, and then spread out with distance. */
const EVEN = 30;
/** How deep into the cloud each layer lies, in units of density: one that nothing shows through, and the soft ones over it. */
const SOLID = [0.52];
const SOFT = [0.38, 0.26, 0.15, 0.06];

/** The same shape and light as the marched clouds, solved for a surface instead of stepped through. */
const VERTEX = /* glsl */ `
${ENV_UNIFORMS}
${CLOUD_TOPS}
uniform vec2 uHandOver;
attribute float depth;
varying vec3 vWorld;
varying float vDepth;
varying float vBelow;
varying vec2 vSlope;
const float APART = 7.;
/** How much deeper the solid layer lies where clouds are marched over it, in metres. */
const float SUNK = 22.;
void main() {
  vec2 xz = position.xz;
  float top = cloudTop(xz);
  vSlope = vec2(cloudTop(xz + vec2(APART, 0.)) - top, cloudTop(xz + vec2(0., APART)) - top) / APART;
  // Billows too far away for the mesh to hold would shimmer as they drift through it.
  float held = 1. - smoothstep(260., 1100., length(xz));
  float below = 7.;
  for (int i = 0; i < 2; i++) {
    float n = textureLod(uNoise, vec3(xz.x, (top - below) * 1.25, xz.y - uTravel) * .0085, 0.).r;
    below = 17. * (depth + .92 * (1. - mix(.62, n, held)));
  }
  vDepth = depth;
  vBelow = below;
  // The marched clouds hide the solid layer below them, and it comes up as they thin out. That way it never shows an edge.
  float sunk = SUNK * step(.5, depth) * (1. - smoothstep(uHandOver.x, uHandOver.y, distance(vec3(xz.x, top, xz.y), cameraPosition)));
  vWorld = vec3(xz.x, top - below - sunk, xz.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
${ENV_UNIFORMS}
${SKY}
uniform highp sampler3D uNoise;
uniform float uVeil;
uniform float uAbove;
uniform vec2 uHandOver;
varying vec3 vWorld;
varying float vDepth;
varying float vBelow;
varying vec2 vSlope;

/** Density some way towards the sun. */
float towards(vec3 q, float far) {
  vec3 s = uSunDir * far;
  float below = vBelow + dot(vSlope, s.xz) - s.y;
  float d = clamp(below / 17., 0., 1.) - (1. - texture(uNoise, (q + vec3(s.x, s.y * 1.25, s.z)) * .0085).r) * .92;
  return clamp(d * 2.6, 0., 1.);
}

void main() {
  vec3 ray = vWorld - cameraPosition;
  float dist = length(ray);
  // Closer than this the clouds are marched. The solid layer starts early, deep below them.
  if (dist < uHandOver.x * (vDepth > .5 ? ${BEGINS_BELOW} : 1.)) discard;
  float taking = smoothstep(uHandOver.x, uHandOver.y, dist);
  vec3 rd = ray / dist;
  vec3 q = vec3(vWorld.x, vWorld.y * 1.25, vWorld.z - uTravel);

  // Close by, the mesh follows every billow. Further away it is smooth, and the billows are cut out of it here.
  float billow = texture(uNoise, q * .0085).r;
  float body = clamp(vBelow / 17., 0., 1.) - (1. - billow) * .92;
  float fine = texture(uNoise, q * .041 + vec3(0., -uTime * .006, 0.)).g;
  float d = body - (1. - fine) * .3 * (1. - smoothstep(.1, .7, body)) * (1. - smoothstep(400., 800., dist));
  // Each layer stands for a slab of cloud. Looking along it, there is more to look through.
  vec3 normal = normalize(vec3(-vSlope.x, 1., -vSlope.y));
  float facing = abs(dot(normal, rd));
  float slab = 2.2 / max(facing, .16) * smoothstep(.0, .3, facing);
  float alpha = max(1. - exp(-clamp(d * 2.6, 0., 1.) * .3 * slab * taking), step(.5, vDepth)) * uVeil * uAbove * bankAt(dist);
  if (alpha < .012) discard;

  float depth = towards(q, 5.) * 6. + towards(q, 14.) * 11. + towards(q, 34.) * 24.;
  float reach = exp(-depth * .085) * .82 + exp(-depth * .018) * .18;
  // Seen from outside, the hollows between billows are lit through all the cloud around them.
  reach *= 1. - .54 * smoothstep(.3, .95, vDepth * .5 + (1. - billow) * .92);
  float towardSun = max(dot(rd, uTrueSun), 0.);
  float silver = pow(towardSun, 9.) * 1.5 + pow(towardSun, 2.) * .22;
  float height = smoothstep(-34., 46., vWorld.y);
  vec3 c = mix(uCloudShade * (.62 + .5 * height), uCloudLit * (.86 + .3 * height), clamp(reach * 1.18, 0., 1.));
  c += uSunColor * silver * reach * .2;
  c += vec3(.7, .82, 1.) * uFlash * (.4 + .6 * height);
  c = mix(c, airColor(rd), max(1. - exp(-dist * uFog * .85), smoothstep(1500., 4200., dist)));
  gl_FragColor = vec4(c, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Rings that grow with distance, listed from the far edge inwards so that nearer cloud is drawn over further cloud. */
function disc(rings: number, spokes: number): { readonly position: BufferAttribute; readonly index: number[] } {
  const positions = Array.from({ length: rings }, (_, i) => EVEN * ((FURTHEST / EVEN + 1) ** (i / (rings - 1)) - 1)).flatMap((radius) =>
    Array.from({ length: spokes }, (_, k) => {
      const a = (k / spokes) * Math.PI * 2;
      return [Math.cos(a) * radius, 0, Math.sin(a) * radius];
    }),
  );
  const faces = Array.from({ length: rings - 1 }, (_, i) => rings - 2 - i).flatMap((ring) =>
    Array.from({ length: spokes }, (_, k) => {
      const [a, b] = [ring * spokes + k, ring * spokes + ((k + 1) % spokes)];
      return [a, b, a + spokes, b, b + spokes, a + spokes];
    }),
  );
  return { position: new BufferAttribute(new Float32Array(positions.flat()), 3), index: faces.flat() };
}

/** The sea of clouds as a few soft layers of mesh. Everywhere it is far away, and all of it for headsets and phones, which cannot spare the time to march through it. */
export class CloudQuilt {
  readonly group = new Group();
  private readonly soft: InstancedBufferGeometry;

  /** `share` of its triangles, 0..1. */
  constructor(env: Env, private readonly sea: CloudSea, share: number) {
    const each = Math.sqrt(share);
    const { position, index } = disc(Math.round(RINGS * each), Math.round(SPOKES * each));
    const layers = (depths: readonly number[], order: number): InstancedBufferGeometry => {
      const geometry = new InstancedBufferGeometry();
      geometry.setAttribute('position', position);
      geometry.setAttribute('depth', new InstancedBufferAttribute(new Float32Array(depths), 1));
      geometry.setIndex(index);
      geometry.instanceCount = depths.length;
      // Only the solid layer hides what is behind it from the clouds that are marched over it.
      // The fourth value stays as the sky left it, because it counts how much of a pixel is filled by things, and these are only clouds.
      const blending = { transparent: true, blending: CustomBlending, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } as const;
      const material = new ShaderMaterial({ name: 'cloud quilt', vertexShader: VERTEX, fragmentShader: FRAGMENT, ...blending, side: DoubleSide, depthWrite: depths === SOLID });
      Object.assign(material.uniforms, env.uniforms, sea.uniforms);
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.group.add(mesh);
      return geometry;
    };
    layers(SOLID, -6);
    this.soft = layers(SOFT, -5);
  }

  /** `detail` is 0..1. Fewer layers are flatter, and quicker. */
  update(detail: number): void {
    const { uVeil, uAbove } = this.sea.uniforms;
    this.group.visible = uVeil.value * uAbove.value > 0.01;
    this.soft.instanceCount = Math.max(1, Math.round(SOFT.length * detail));
  }
}
