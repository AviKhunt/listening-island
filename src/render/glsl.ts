/** Shader source shared by everything in the world. */

export const NOISE = /* glsl */ `
float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash13(vec3 q) { q = fract(q * .1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 hash33(vec3 q) { q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }

float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3. - 2. * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), u.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), u.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), u.x), u.y),
    u.z);
}
float fbm2(vec2 p) {
  float s = 0., a = .5;
  for (int i = 0; i < 4; i++) { s += a * noise2(p); p = p * 2.03 + 17.1; a *= .5; }
  return s / .9375;
}
float fbm3(vec3 p) {
  float s = 0., a = .5;
  for (int i = 0; i < 4; i++) { s += a * noise3(p); p = p * 2.03 + 17.1; a *= .5; }
  return s / .9375;
}
/** Noise with its slope. x: value, yzw: how it rises along each axis. */
vec4 slope3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);
  float a = hash13(i), b = hash13(i + vec3(1, 0, 0)), c = hash13(i + vec3(0, 1, 0)), d = hash13(i + vec3(1, 1, 0));
  float e = hash13(i + vec3(0, 0, 1)), g = hash13(i + vec3(1, 0, 1)), h = hash13(i + vec3(0, 1, 1)), k = hash13(i + vec3(1, 1, 1));
  float xy = a - b - c + d, yz = a - c - e + h, zx = a - b - e + g, xyz = -a + b + c - d + e - g - h + k;
  return vec4(
    a + (b - a) * u.x + (c - a) * u.y + (e - a) * u.z + xy * u.x * u.y + yz * u.y * u.z + zx * u.z * u.x + xyz * u.x * u.y * u.z,
    du * vec3(b - a + xy * u.y + zx * u.z + xyz * u.y * u.z, c - a + yz * u.z + xy * u.x + xyz * u.z * u.x, e - a + zx * u.x + yz * u.y + xyz * u.x * u.y));
}
vec4 fbmSlope3(vec3 p) {
  vec4 s = vec4(0.);
  float a = .5, k = 1.;
  for (int i = 0; i < 4; i++) { vec4 n = slope3(p); s += a * vec4(n.x, n.yzw * k); p = p * 2.03 + 17.1; a *= .5; k *= 2.03; }
  return s / .9375;
}
/** Tilts a surface normal by the slope of whatever roughens it. */
vec3 roughen(vec3 normal, vec3 slope) { return normalize(normal - slope + normal * dot(slope, normal)); }
/** x: distance to nearest cell point, y: distance to the seam between cells, z: cell id. */
vec3 cells3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float best = 9., second = 9., id = 0.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(x, y, z);
    vec3 h = hash33(i + g);
    float d = length(g + .15 + .7 * h - f);
    if (d < best) { second = best; best = d; id = h.x; } else if (d < second) second = d;
  }
  return vec3(best, second - best, id);
}
`;

/**
 * What the sky writes into the fourth value of a picture. Things write 1, so along their edges it tells how much of a pixel they fill.
 * A headset draws into a picture that only goes up to 1, and takes both for solid.
 */
export const EMPTY = 2;

/** For the passes after the scene: how far one can see. */
export const SEEING = /* glsl */ `
uniform sampler2D uDepth;
uniform vec2 uRange;
uniform vec2 uHandOver;
/** Pixels of the cloud picture sit where four of the scene's meet. Leaning to one side picks the same of them every time. */
float depthAt(vec2 uv) {
  ivec2 size = textureSize(uDepth, 0);
  return texelFetch(uDepth, clamp(ivec2(uv * vec2(size) + .25), ivec2(0), size - 1), 0).r;
}
/** In metres, up to where the marched clouds end. */
float sightTo(vec2 uv) { return min(uRange.x * uRange.y / (uRange.y - depthAt(uv) * (uRange.y - uRange.x)), uHandOver.y); }
`;

export const ENV_UNIFORMS = /* glsl */ `
uniform float uTime;
uniform float uTravel;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uTrueSun;
uniform vec3 uTrueMoon;
uniform vec3 uZenith;
uniform vec3 uMiddle;
uniform vec3 uHorizon;
uniform vec3 uSunward;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform float uStars;
uniform float uFog;
uniform vec4 uWind;
uniform vec4 uSeason;
uniform float uSnow;
uniform float uWet;
uniform float uFlash;
uniform vec3 uVisitor;
uniform float uGlow;
uniform vec2 uRealm;
`;

/** The sky as a function of direction. Fog and water borrow it, so everything agrees. */
export const SKY = /* glsl */ `
vec3 skyBase(vec3 d) {
  float up = max(d.y, 0.);
  float toSun = clamp(dot(normalize(vec3(d.x, d.y * .5, d.z)), normalize(vec3(uTrueSun.x, max(uTrueSun.y, 0.) * .5, uTrueSun.z))), 0., 1.);
  vec3 band = mix(uHorizon, uSunward, pow(toSun, 2.5));
  float climb = 1. - exp(-up * 2.7);
  vec3 low = mix(band, uMiddle, smoothstep(0., .52, climb));
  vec3 c = mix(low, uZenith, smoothstep(.3, .98, climb));
  // Under water the light dies away below you instead of meeting an edge.
  return mix(c, uCloudShade, smoothstep(.22, -.7, d.y) * uRealm.y);
}
vec3 airColor(vec3 d) {
  vec3 flat_ = normalize(vec3(d.x, mix(.035, d.y, uRealm.y), d.z));
  return skyBase(flat_);
}
vec3 aerial(vec3 color, vec3 world, vec3 eye) {
  vec3 ray = world - eye;
  float dist = length(ray);
  float thick = 1. - exp(-dist * uFog);
  return mix(color, airColor(ray / max(dist, .001)), thick);
}

/** What is seen through a gap in the clouds: more cloud. */
vec3 cloudBeneath() {
  return mix(uCloudShade, uCloudLit, .35);
}
/** In space and under the sea there is only a bank of cloud to come out of. It thins out long before it could reach a horizon. */
float bankAt(float dist) {
  return 1. - smoothstep(220., 1300., dist) * max(uRealm.x, uRealm.y);
}
`;

/** Bright moving lines, as sunlight draws through the surface of water. */
export const CAUSTICS = /* glsl */ `
float caustic(vec2 p) {
  vec2 w = vec2(noise2(p * .35 + uTime * .22), noise2(p * .35 + 9. - uTime * .19)) * 2.4;
  float a = 1. - abs(noise2(p * .55 + w + uTime * .16) * 2. - 1.);
  float b = 1. - abs(noise2(p * .9 - w * 1.3 - uTime * .2 + 5.) * 2. - 1.);
  return pow(a * b, 3.5) * 4.2;
}
`;

export const SEASONAL = /* glsl */ `
vec3 bySeason(vec3 spring, vec3 summer, vec3 autumn, vec3 winter) {
  return spring * uSeason.x + summer * uSeason.y + autumn * uSeason.z + winter * uSeason.w;
}
/** Meadow colour at a spot: shared by the soil and the grass so blades melt into the ground. */
vec3 meadowTint(vec2 xz) {
  float broad = noise2(xz * .11 + 3.7);
  float patches = noise2(xz * .45 + 11.);
  vec3 deep = bySeason(vec3(.105, .235, .055), vec3(.075, .195, .045), vec3(.27, .185, .045), vec3(.16, .17, .1));
  vec3 bright = bySeason(vec3(.31, .47, .1), vec3(.25, .41, .075), vec3(.52, .33, .07), vec3(.33, .31, .2));
  return mix(deep, bright, clamp(broad * .75 + patches * .4 - .08, 0., 1.));
}
/** Moving light on wind-blown grass, 0..1. */
float gust(vec2 xz) {
  vec2 dir = uWind.xy;
  float along = dot(xz, dir), across = dot(xz, vec2(-dir.y, dir.x));
  float n = noise2(vec2(along * .055 - uTime * uWind.w, across * .035));
  float ripple = noise2(vec2(along * .22 - uTime * uWind.w * 2.6, across * .12 + 7.));
  return smoothstep(.42, .85, n * .72 + ripple * .36);
}
`;
