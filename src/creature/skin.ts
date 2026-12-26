import type { Paint } from '../render/paint';

/**
 * Skin shared by head, neck and flippers: dark plates with pale seams, a
 * cream throat, and moss wherever rain and dust would settle.
 */
export const SKIN = /* glsl */ `
/** How many metres of the world one pixel covers here. */
float footprint(vec3 world) { return max(length(dFdx(world)), length(dFdy(world))); }
/** Plates with pale seams. p: position in plate-sized units, blur: how many of them one pixel covers. Returns albedo, and height in w. */
vec4 plates(vec3 p, float pale, float blur) {
  vec3 warp = vec3(noise3(p * .9), noise3(p * .9 + 7.), noise3(p * .9 + 19.)) - .5;
  vec3 c = cells3(p + warp * .55);
  // From afar or from the side a pixel covers more than one ring, or seam, or plate. Then it shows their average.
  float seam = mix(smoothstep(.02, .2, c.y), .8, smoothstep(.12, .5, blur));
  c.z = mix(c.z, .5, smoothstep(.4, 1.4, blur));
  float worn = fbm3(p * 3.1);
  vec3 dark = mix(vec3(.085, .095, .058), vec3(.2, .185, .1), c.z);
  dark = mix(dark, vec3(.26, .19, .085), smoothstep(.55, .85, worn) * .6);
  vec3 cream = mix(vec3(.56, .5, .33), vec3(.68, .62, .44), worn);
  vec3 plate = mix(dark, cream * mix(.72, 1., c.z), pale);
  vec3 line = mix(vec3(.4, .37, .22), vec3(.42, .36, .22), pale);
  float rings = .5 + .5 * sin(c.x * 34. + worn * 5.) * smoothstep(.09, .03, blur);
  vec3 color = mix(line, plate * (.86 + .2 * rings * (1. - pale)), seam);
  return vec4(color * (.8 + .4 * worn), mix(smoothstep(0., .42, c.y), .65, smoothstep(.12, .5, blur)) * (.8 + .2 * worn));
}
/** Bends the normal by how a height changes across the screen. */
vec3 embossed(vec3 n, vec3 world, float height, float amount) {
  vec3 dx = dFdx(world), dy = dFdy(world);
  vec3 rx = cross(dy, n), ry = cross(n, dx);
  float area = dot(dx, rx);
  vec3 slope = sign(area) * (dFdx(height) * rx + dFdy(height) * ry);
  // Gone where a pixel spans several centimetres of skin, far away or seen from the side. Only specks would be left of it there.
  float detail = smoothstep(.07, .015, footprint(world));
  return normalize(abs(area) * n - slope * amount * detail + n * 1e-7);
}
`;

/** How brows move, shared by the skin and the moss growing on it. x: up, y: worry, z: smile. */
export const BROW_MOTION = /* glsl */ `
vec3 browShift(vec3 p, vec3 brow) {
  vec3 b = (vec3(abs(p.x), p.y, p.z) - vec3(2.9, 3.3, 3.9)) / vec3(1.9, 1.1, 2.);
  float k = exp(-dot(b, b));
  return vec3(0., k * (brow.x * .7 - brow.y * b.x * .5), k * brow.x * -.12);
}
`;

const HEAD_SURFACE = /* glsl */ `
  vec3 q = vLocal;
  float ax = abs(q.x);
  vec3 up = normalize(vRest);
  float lip = q.y - vZone.x;
  // The beak is one smooth piece of horn; the crown is made of plates.
  float ragged = (noise2(vec2(atan(q.x, q.z - 5.) * 5., 3.)) - .5) * .5;
  float horn = smoothstep(.85, .45, abs(lip) + ragged) * smoothstep(1.6, 3.6, q.z) + smoothstep(7.3, 7.9, q.z - ragged) * smoothstep(-.2, -.75, q.y + ragged);
  horn = clamp(horn, 0., 1.);
  float pale = smoothstep(.2, -.75, up.y + (noise3(q * .7) - .5) * .4) * smoothstep(1., -2.6, q.y);
  float size = mix(1.05, .78, smoothstep(-.5, 3.6, q.y));
  size = mix(size, 1.35, smoothstep(2., 7., q.z));
  vec4 plate = plates(q * size + 3., pale, footprint(vWorld) * size);
  float grain = fbm3(q * vec3(3.4, 1.5, 3.4)) * .7 + noise3(q * 11.) * .3;
  vec3 beak = mix(vec3(.13, .105, .065), vec3(.36, .3, .185), grain) * mix(1.25, .8, smoothstep(.0, .9, abs(lip)));
  float mouth = smoothstep(.3, .7, vZone.y);
  vec3 flesh = mix(vec3(.34, .1, .085), vec3(.6, .27, .23), noise3(q * 1.6)) * .8;
  vec3 color = mix(plate.rgb, beak, horn);
  float around = smoothstep(2.5, 1.75, length(vec3(ax, q.y, q.z) - EYE_AT));
  color = mix(color, vec3(.12, .105, .065), around * .55);
  float height = mix(plate.w, grain * .22 + .08 * sin(lip * 9. + grain * 3.), horn);
  vec3 n = embossed(s.normal, vWorld, height * .1, 1.);

  float moss = smoothstep(.25, .7, vZone.z + (noise3(q * 3.) - .5) * .5) * (1. - horn) * (1. - mouth);
  vec3 green = meadowTint(q.xz * 2.) * (.5 + .55 * fbm3(q * 4.));
  color = mix(color, green, moss * .92);
  color = mix(color, vec3(.86, .91, .97), uSnow * smoothstep(.3, .75, up.y + (plate.w - .5) * .2) * (1. - mouth));
  s.albedo = mix(color, flesh, mouth);
  s.normal = normalize(mix(n, normalize(s.normal + (vec3(noise3(q * 7.), noise3(q * 7. + 5.), noise3(q * 7. + 11.)) - .5) * .9), moss));
  s.ao = vAo * mix(1., .55 + .45 * plate.w, .7 * (1. - horn));
  s.gloss = mix(.2 + horn * .24, .5, mouth) * (1. - moss) + uWet * .25 * (1. - moss);
  s.through = mouth * .25;
  s.wrap = .32;
`;

export const HEAD_SKIN: Paint = {
  name: 'head',
  vertexHead: `attribute float ao; attribute vec3 zone; uniform vec3 uBrow; varying float vAo; varying vec3 vRest; varying vec3 vZone;\n${BROW_MOTION}`,
  vertex: /* glsl */ `
    vAo = ao; vRest = normal; vZone = zone;
    P += browShift(position, uBrow);
    // Cheeks rise with a smile.
    vec3 c = (vec3(abs(position.x), position.y, position.z) - vec3(3.6, -.9, 2.6)) / vec3(1.3, 1.1, 2.);
    float cheek = exp(-dot(c, c)) * (1. - zone.y);
    P += vec3(sign(position.x) * .22, .5, .1) * cheek * uBrow.z;
  `,
  surfaceHead: `varying float vAo; varying vec3 vRest; varying vec3 vZone;\n${SKIN}`,
  surface: HEAD_SURFACE,
};
