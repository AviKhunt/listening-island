import { BufferAttribute, BufferGeometry, DoubleSide, Group, Matrix4, Mesh, SphereGeometry, Vector3, Vector4, type IUniform } from 'three';
import type { Env } from '../render/env';
import { paint, paintShadow, type Paint } from '../render/paint';
import { SKIN } from './skin';
import { EYE } from './skull';

const BALL: Paint = {
  name: 'eye',
  surfaceHead: 'uniform float uPupil; uniform float uWake; uniform vec3 uCatch;',
  surface: /* glsl */ `
    vec3 d = normalize(vLocal);
    // The view ray bends at the cornea, so the iris sits visibly deeper than the surface.
    mat3 toEye = transpose(mat3(vAcross, vRise, vAhead));
    vec3 inward = toEye * -view;
    vec3 bent = refract(normalize(inward), d, .72);
    float depth = smoothstep(.55, .95, d.z) * .3;
    vec2 p = d.xy + bent.xy / max(-bent.z, .25) * depth * .55;
    float r = length(p);
    float a = atan(p.y, p.x);
    const float RIM_AT = .66;
    float pupil = mix(.17, .43, uPupil);
    float k = clamp((r - pupil) / (RIM_AT - pupil), 0., 1.);

    float fibre = noise2(vec2(a * 14., r * 5.)) * .6 + noise2(vec2(a * 37., r * 9. + 4.)) * .4;
    float ruff = smoothstep(.0, .28, k + (fibre - .5) * .22);
    vec3 honey = mix(vec3(.62, .25, .025), vec3(.95, .56, .12), fibre);
    vec3 moss_ = mix(vec3(.2, .15, .03), vec3(.5, .36, .07), fibre);
    vec3 iris = mix(honey, moss_, smoothstep(.3, .95, k + (fibre - .5) * .35));
    iris *= mix(.35, 1.15, ruff) * mix(1., .25, smoothstep(.8, 1., k));
    // Light entering from one side pools on the opposite side of the iris.
    float pool = clamp(dot(normalize(p + .001), -normalize((toEye * uSunDir).xy + .001)), 0., 1.) * smoothstep(.1, .6, k);
    iris *= .72 + .85 * pool;
    vec3 white = mix(vec3(.1, .075, .05), vec3(.035, .026, .02), smoothstep(.7, .95, r)) * (.8 + .4 * noise3(d * 7.));
    vec3 color = mix(iris, white, smoothstep(RIM_AT - .015, RIM_AT + .035, r));
    color = mix(vec3(.004, .004, .005), color, smoothstep(pupil - .022, pupil + .022, r));
    float isIris = smoothstep(pupil, pupil + .04, r) * smoothstep(RIM_AT + .02, RIM_AT - .03, r);

    // The wet surface in front of it all.
    vec3 bulge = normalize(d + vec3(d.xy, 0.) * -.16 * smoothstep(.5, 0., 1. - d.z));
    s.normal = normalize(vAcross * bulge.x + vRise * bulge.y + vAhead * bulge.z);
    vec3 mirror = reflect(-view, s.normal);
    float fresnel = .035 + .965 * pow(1. - clamp(dot(s.normal, view), 0., 1.), 5.);
    vec3 sky = skyBase(normalize(vec3(mirror.x, abs(mirror.y) + .02, mirror.z)));
    vec3 seen = mix(meadowTint(mirror.xz * 6.) * uAmbientSky * .5, sky, smoothstep(-.12, .12, mirror.y + (noise2(mirror.xz * 9.) - .5) * .12));
    float glint = pow(clamp(dot(mirror, uSunDir), 0., 1.), 500.) * 2.;
    // A window of sky that is always there. Without it an eye looks dead.
    vec3 c = normalize(uCatch);
    float window = smoothstep(.972, .984, dot(mirror, c)) + .12 * smoothstep(.95, .99, dot(mirror, normalize(c * vec3(-1., -.4, 1.) + vec3(0., -.1, 0.))));
    s.albedo = color * mix(.62, 1., uWake);
    s.emissive = seen * fresnel * 1.5 + uSunColor * glint * .5 + (uAmbientSky * 1.8 + uSunColor * .35 + .12) * window * uWake;
    s.emissive += iris * isIris * (uGlow * .75 + .05) * uWake;
    s.ao = vLidShade;
    s.gloss = 0.;
    s.wrap = .6;
  `,
};

/**
 * Lids are skin pulled over a sphere slightly larger than the eye. Their edges
 * are drawn by the shader, so any expression is only four numbers.
 */
const LIDS = /* glsl */ `
/** x: upper opening, y: lower opening, z: slant (inner end down is stern, up is sad), w: squint curve. */
uniform vec4 uLids;
uniform float uSide;
const float CORNER = 1.28;
float almond(float a) { return pow(max(0., 1. - pow(abs(a) / CORNER, 2.2)), .62); }
float upperEdge(float a) { return uLids.x * almond(a) - uLids.z * a * uSide * .34 - .12; }
float lowerEdge(float a) { return -uLids.y * almond(a) - uLids.z * a * uSide * .12 - .12 + uLids.w * almond(a) * .42; }
vec3 onLid(vec2 at, float isLower) {
  vec2 uv = clamp(at, 0., 1.);
  float a = (uv.x - .5) * 3.9;
  float edge = isLower > .5 ? min(lowerEdge(a), upperEdge(a) - .005) : upperEdge(a);
  float far = isLower > .5 ? -1.95 : 2.1;
  float b = mix(edge, far, pow(uv.y, 1.25));
  float arc = abs(b - edge);
  // A soft lip that rolls in to touch the eye, then creases behind it.
  float lip = smoothstep(0., .1, arc);
  float r = 1. + .035 + .075 * lip + .05 * exp(-pow((arc - .17) / .085, 2.)) - .03 * exp(-pow((arc - .36) / .06, 2.));
  r += .02 * sin(arc * 34. + sin(a * 3.) * .6) * smoothstep(.25, .5, arc) * smoothstep(1.4, .5, arc);
  return vec3(sin(a) * cos(b), sin(b), cos(a) * cos(b)) * r * ${EYE.radius.toFixed(3)};
}
`;

const LID: Paint = {
  name: 'eyelid',
  side: DoubleSide,
  vertexHead: `attribute float lower; varying float vLower; varying float vArc; varying vec3 vRound; ${LIDS}`,
  vertex: /* glsl */ `
    P = onLid(uv, lower);
    vec3 du = onLid(uv + vec2(.01, 0.), lower) - onLid(uv - vec2(.01, 0.), lower);
    vec3 dv = onLid(uv + vec2(0., .01), lower) - onLid(uv - vec2(0., .01), lower);
    N = normalize(cross(du, dv));
    N *= sign(dot(N, P));
    vLocal = P;
    vLower = lower;
    vArc = uv.y;
    vRound = mat3(modelMatrix) * P;
  `,
  surfaceHead: `varying float vLower; varying float vArc; varying vec3 vRound;\n${SKIN}`,
  surface: /* glsl */ `
    s.normal = normalize(vNormalW);
    vec4 plate = plates(vLocal * 2.3 + vLower * 9., .12, footprint(vWorld) * 2.3);
    vec3 skin = mix(plate.rgb * vec3(.95, .92, .85), vec3(.15, .13, .085), .5);
    float rim = smoothstep(.055, .0, vArc);
    s.albedo = mix(skin, vec3(.06, .045, .035), rim * .8);
    s.normal = embossed(s.normal, vWorld, plate.w * .05, 1.);
    s.ao = mix(.8, 1., plate.w) * mix(1., .4, smoothstep(.45, .8, vArc));
    // The rolled edge faces every way at once, so it borrows the calmer normal of the eyeball.
    s.normal = normalize(mix(s.normal, normalize(vRound), .75 * smoothstep(.12, 0., vArc)));
    s.gloss = .16 + uWet * .2;
    s.wrap = .35;
  `,
};

function lidGeometry(): BufferGeometry {
  const across = 56;
  const down = 40;
  const uv: number[] = [];
  const lower: number[] = [];
  const index: number[] = [];
  [0, 1].forEach((isLower) => {
    const base = uv.length / 2;
    for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
      uv.push(i / across, (j / down) ** 1.7);
      lower.push(isLower);
      if (i === across || j === down) continue;
      const n = base + j * (across + 1) + i;
      index.push(n, n + 1, n + across + 1, n + 1, n + across + 2, n + across + 1);
    }
  });
  const g = new BufferGeometry();
  const count = lower.length;
  g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('lower', new BufferAttribute(new Float32Array(lower), 1));
  g.setIndex(index);
  return g;
}

export interface EyeUniforms {
  readonly uPupil: IUniform<number>;
  readonly uWake: IUniform<number>;
}

/** One eye in its socket. +z looks straight out of the socket. */
export class Eye {
  readonly group = new Group();
  readonly lids: IUniform<Vector4> = { value: new Vector4(0.7, 0.5, 0, 0) };
  private readonly ball: Mesh;

  constructor(env: Env, readonly side: 1 | -1, shared: EyeUniforms) {
    this.group.position.set(EYE.x * side, EYE.y, EYE.z);
    this.group.rotation.set(-EYE.pitch, EYE.yaw * side, 0, 'YXZ');
    const head = /* glsl */ `varying vec3 vAcross; varying vec3 vRise; varying vec3 vAhead; varying float vLidShade;`;
    const uniforms = { ...shared, uLids: this.lids, uSide: { value: side }, uCatch: { value: new Vector3(-0.42, 0.62, 0.66) } };
    const socket: IUniform<Matrix4> = { value: new Matrix4() };
    this.ball = new Mesh(
      new SphereGeometry(EYE.radius, 64, 48),
      paint(env, {
        ...BALL,
        uniforms: { ...uniforms, uSocket: socket },
        vertexHead: `${head} uniform mat4 uSocket; ${LIDS}`,
        vertex: /* glsl */ `
          vAcross = normalize(modelMatrix[0].xyz); vRise = normalize(modelMatrix[1].xyz); vAhead = normalize(modelMatrix[2].xyz);
          // The eyeball turns inside the lids, so shade from them is worked out in socket space.
          vec3 held = normalize(mat3(uSocket) * position);
          float az = atan(held.x, held.z), el = asin(clamp(held.y, -1., 1.));
          vLidShade = mix(.28, 1., smoothstep(0., .42, upperEdge(az) - el)) * mix(.5, 1., smoothstep(0., .25, el - lowerEdge(az)));
        `,
        surfaceHead: `${head}\n${BALL.surfaceHead}`,
      }),
    );
    socket.value = this.ball.matrix;
    const lids = new Mesh(lidGeometry(), paint(env, { ...LID, uniforms }));
    lids.customDepthMaterial = paintShadow(env, { ...LID, uniforms });
    lids.frustumCulled = false;
    lids.castShadow = true;
    lids.receiveShadow = true;
    this.group.add(this.ball, lids);
  }

  /** Turns the eyeball: angles in radians away from straight ahead of the socket. */
  look(yaw: number, pitch: number): void {
    this.ball.rotation.set(-pitch, yaw, 0, 'YXZ');
    this.ball.updateMatrix();
  }
}
