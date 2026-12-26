import { EMPTY, ENV_UNIFORMS, NOISE, SEEING } from './glsl';
import { TONE } from './tone';

/** Fragment shaders for the passes that turn a rendered scene into a finished picture. */

export const RESOLVE = /* glsl */ `
uniform sampler2D uNow;
uniform sampler2D uBefore;
uniform mat4 uInverseProjection;
uniform mat4 uCameraWorld;
uniform mat4 uPreviousViewProjection;
uniform vec3 uEye;
uniform vec2 uTexel;
uniform float uDrift;
uniform float uKeep;
${SEEING}
/** Without it, a pixel that looks through a gap in the leaves, and has no neighbour like it, would flicker. */
const float SLACK = .03;
void main() {
  vec4 now = texture2D(uNow, vUv);
  vec4 lo = now, hi = now;
  float here = sightTo(vUv);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 uv = vUv + vec2(x, y) * uTexel;
    // There are other clouds in front of something near than in front of something far.
    if (abs(sightTo(uv) - here) > here * .2) continue;
    vec4 s = texture2D(uNow, uv);
    lo = min(lo, s); hi = max(hi, s);
  }
  vec4 v = uInverseProjection * vec4(vUv * 2. - 1., 1., 1.);
  vec3 rd = normalize(mat3(uCameraWorld) * (v.xyz / v.w));
  // The sea is close to a plane, which is near enough to follow it between frames.
  float t = rd.y < -.004 ? min((uEye.y + 14.) / -rd.y, 3000.) : 3000.;
  vec3 world = uEye + rd * max(t, 20.) - vec3(0., 0., uDrift);
  vec4 clip = uPreviousViewProjection * vec4(world, 1.);
  vec2 was = clip.xy / clip.w * .5 + .5;
  bool seen = clip.w > 0. && all(greaterThan(was, vec2(0.))) && all(lessThan(was, vec2(1.)));
  vec4 before = clamp(texture2D(uBefore, was), lo - SLACK, hi + SLACK);
  gl_FragColor = mix(now, before, seen ? uKeep : 0.);
}
`;

/** Lays the low-resolution clouds over the sharp scene without halos or steps at the edges of things. */
export const MERGE = /* glsl */ `
uniform sampler2D uScene;
uniform sampler2D uClouds;
uniform vec2 uTexel;
uniform vec2 uCloudSize;
${SEEING}
const float EMPTY = ${EMPTY.toFixed(1)};
float peak(vec3 c) { return max(c.r, max(c.g, c.b)); }
vec3 behindClouds(vec3 color, vec4 cloud) { return color * cloud.a + cloud.rgb; }

/** The clouds in front of something \`here\` metres away, from those of their pixels that saw about as far. \`reach\` is how many pixels round it to ask. */
vec4 cloudsBefore(vec2 uv, float here, int reach) {
  vec2 at = uv * uCloudSize - .5;
  vec2 base = floor(at);
  vec4 sum = vec4(0.);
  float total = 0.;
  for (int y = 1 - reach; y <= reach; y++) for (int x = 1 - reach; x <= reach; x++) {
    vec2 pixel = base + vec2(x, y), cell = (pixel + .5) / uCloudSize;
    vec2 close = max(vec2(reach) - abs(at - pixel), 0.);
    float w = (close.x * close.y + .01) * exp(-min(24. * abs(sightTo(cell) - here) / here, 12.));
    sum += texture2D(uClouds, cell) * w;
    total += w;
  }
  return sum / total;
}

void main() {
  vec4 scene = texture2D(uScene, vUv);
  float here = sightTo(vUv);
  vec2 right = vec2(uTexel.x, 0.), above = vec2(0., uTexel.y);
  vec4 around = vec4(sightTo(vUv + right), sightTo(vUv - right), sightTo(vUv + above), sightTo(vUv - above));
  float nearest = min(here, min(min(around.x, around.y), min(around.z, around.w)));
  float furthest = max(here, max(max(around.x, around.y), max(around.z, around.w)));
  if (furthest < nearest * 1.2) {
    gl_FragColor = vec4(behindClouds(scene.rgb, cloudsBefore(vUv, here, 1)), 1.);
    return;
  }

  // At an edge the depth is one or the other, which would make steps. The fourth value tells how much of the pixel the nearer thing fills.
  float between = sqrt(nearest * furthest);
  vec4 solid = step(around, vec4(between));
  vec2 inward = vec2(solid.x - solid.y, solid.z - solid.w);
  vec2 across = dot(inward, inward) > 0. ? normalize(inward) * 1.5 * uTexel : vec2(0.);
  vec4 thing = texture2D(uScene, vUv + across), back = texture2D(uScene, vUv - across);
  float share = clamp((back.a - scene.a) / max(back.a - thing.a, .25), 0., 1.);
  if (back.a - thing.a < .25) {
    // Hair and leaves are too thin to have an inside and an outside. With no sky in it, a pixel is all of one or all of the other.
    thing = back = scene;
    share = scene.a > 1.05 ? max(EMPTY - scene.a, 0.) : step(here, between);
  }
  vec4 before = cloudsBefore(vUv + across, nearest, 2), behind = cloudsBefore(vUv - across, furthest, 2);
  vec3 a = behindClouds(thing.rgb, before), b = behindClouds(back.rgb, behind);
  // Bright clouds must not outshine their share.
  vec2 w = vec2(share, 1. - share) / (1. + vec2(peak(a), peak(b)));
  gl_FragColor = vec4((a * w.x + b * w.y) / (w.x + w.y), 1.);
}
`;

export const DOWN = /* glsl */ `
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uThreshold;
vec3 tap(vec2 o) { return min(texture2D(uSource, vUv + o * uTexel).rgb, vec3(24.)); }
void main() {
  vec3 c = tap(vec2(0.)) * .125;
  c += (tap(vec2(-1., -1.)) + tap(vec2(1., -1.)) + tap(vec2(-1., 1.)) + tap(vec2(1., 1.))) * .125;
  c += (tap(vec2(-2., 0.)) + tap(vec2(2., 0.)) + tap(vec2(0., -2.)) + tap(vec2(0., 2.))) * .0625;
  c += (tap(vec2(-2., -2.)) + tap(vec2(2., -2.)) + tap(vec2(-2., 2.)) + tap(vec2(2., 2.))) * .03125;
  float peak = max(c.r, max(c.g, c.b));
  c *= max(peak - uThreshold, 0.) / max(peak, .0001);
  gl_FragColor = vec4(c, 1.);
}
`;

export const UP = /* glsl */ `
uniform sampler2D uSource;
uniform sampler2D uSharper;
uniform vec2 uTexel;
void main() {
  vec3 c = vec3(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    float w = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.) / 16.;
    c += texture2D(uSource, vUv + vec2(x, y) * uTexel).rgb * w;
  }
  gl_FragColor = vec4(c * .82 + texture2D(uSharper, vUv).rgb, 1.);
}
`;

/** Shafts of light: smears the visible sky away from the sun. Under water, walks through the beams instead. */
export const RAYS = /* glsl */ `
${ENV_UNIFORMS}
${NOISE}
uniform mat4 uInverseProjection;
uniform mat4 uCameraWorld;
uniform vec3 uEye;
uniform sampler2D uDepth;
uniform sampler2D uClouds;
uniform vec3 uSunScreen;
uniform float uAspect;
const float BEAM_REACH = 110.;
float beams(float jitter) {
  vec4 v = uInverseProjection * vec4(vUv * 2. - 1., texture2D(uDepth, vUv).r * 2. - 1., 1.);
  vec3 ray = v.xyz / v.w;
  float reach = min(length(ray), BEAM_REACH);
  vec3 rd = mat3(uCameraWorld) * normalize(ray);
  float sum = 0.;
  for (int i = 0; i < 16; i++) {
    float t = reach * (float(i) + jitter) / 16.;
    vec3 p = uEye + rd * t;
    // Follow the light back up to where it came through the surface.
    vec2 q = p.xz - uSunDir.xz / max(uSunDir.y, .2) * p.y;
    float n = noise2(q * .085 + uTime * .1) * noise2(q * .19 - uTime * .085 + 7.);
    sum += smoothstep(.24, .58, n) * exp(-t * .016) * smoothstep(-46., 24., p.y);
  }
  return sum / 16. * reach / BEAM_REACH;
}
void main() {
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  float sea = uRealm.y > .02 ? beams(jitter) : 0.;
  if (uSunScreen.z <= 0. || uRealm.y > .5) { gl_FragColor = vec4(0., sea, 0., 1.); return; }
  vec2 stride = (uSunScreen.xy - vUv) / 40.;
  vec2 uv = vUv + stride * jitter;
  float sum = 0., weight = 1.;
  for (int i = 0; i < 40; i++) {
    vec2 c = clamp(uv, vec2(.001), vec2(.999));
    float open = step(1., texture2D(uDepth, c).r) * texture2D(uClouds, c).a;
    vec2 q = (uv - uSunScreen.xy) * vec2(uAspect, 1.);
    sum += open * weight * exp(-dot(q, q) * 26.);
    weight *= .965;
    uv += stride;
  }
  gl_FragColor = vec4(sum / 21., sea, 0., 1.);
}
`;

export const FINISH = /* glsl */ `
${ENV_UNIFORMS}
${TONE}
uniform sampler2D uImage;
uniform sampler2D uBloom;
uniform sampler2D uRays;
uniform vec2 uRaysTexel;
uniform vec3 uSunScreen;
uniform float uFade;
uniform float uExposure;
uniform float uVignette;
uniform float uAspect;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
/** The shafts are walked in a pattern of offsets that evens out over a few neighbours. */
vec2 shafts() {
  vec2 sum = vec2(0.);
  for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) sum += texture2D(uRays, vUv + vec2(x, y) * uRaysTexel).rg;
  return sum / 4.;
}
void main() {
  vec3 c = texture2D(uImage, vUv).rgb;
  c += texture2D(uBloom, vUv).rgb * .055;
  vec2 light = shafts();
  c += uSunward * light.r * uSunScreen.z * .34;
  c += vec3(.42, .95, .86) * light.g * uRealm.y * .62;
  c *= uExposure;
  vec2 q = (vUv - .5) * vec2(mix(1., uAspect, .35), 1.);
  c *= 1. - uVignette * smoothstep(.32, .95, length(q));
  c = filmic(c);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, 1.07);
  // It fades in from the colour of the page behind it.
  c = mix(c, vec3(.0048, .016, .0137), uFade);
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
  gl_FragColor = vec4(c + (grain(gl_FragCoord.xy) - .5) / 170., 1.);
}
`;
