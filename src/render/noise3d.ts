import { HalfFloatType, LinearFilter, RepeatWrapping, RGBAFormat, WebGL3DRenderTarget, type Data3DTexture, type WebGLRenderer } from 'three';
import { Fullscreen } from './fullscreen';

const SIZE = 96;

/**
 * Tiling volume noise for the clouds, drawn slice by slice.
 * r: billowy base shape, g: fine erosion, b: broad smooth noise, a: medium billows.
 */
const SLICE = /* glsl */ `
uniform float uSlice;
vec3 hash(vec3 p, float period) {
  p = mod(p, period);
  p = fract(p * vec3(.1031, .1030, .0973) + .137);
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float worley(vec3 p, float freq) {
  p *= freq;
  vec3 i = floor(p), f = fract(p);
  float d = 1.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(x, y, z);
    vec3 r = g + hash(i + g, freq) - f;
    d = min(d, dot(r, r));
  }
  return 1. - sqrt(d);
}
float gradient(vec3 p, float freq) {
  p *= freq;
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define G(o) dot(hash(i + o, freq) * 2. - 1., f - o)
  return mix(
    mix(mix(G(vec3(0, 0, 0)), G(vec3(1, 0, 0)), u.x), mix(G(vec3(0, 1, 0)), G(vec3(1, 1, 0)), u.x), u.y),
    mix(mix(G(vec3(0, 0, 1)), G(vec3(1, 0, 1)), u.x), mix(G(vec3(0, 1, 1)), G(vec3(1, 1, 1)), u.x), u.y),
    u.z);
}
float gradientFbm(vec3 p, float freq) {
  float s = 0., a = .5;
  for (int i = 0; i < 4; i++) { s += a * gradient(p, freq); freq *= 2.; a *= .5; }
  return clamp(s * .9 + .5, 0., 1.);
}
void main() {
  vec3 p = vec3(vUv, uSlice);
  float w4 = worley(p, 4.), w8 = worley(p, 8.), w16 = worley(p, 16.), w28 = worley(p, 28.);
  float smooth_ = gradientFbm(p, 4.);
  float billow = w4 * .625 + w8 * .25 + w16 * .125;
  float base = clamp((smooth_ - (1. - billow)) / max(billow, .001) * .55 + billow * .55, 0., 1.);
  gl_FragColor = vec4(base, w8 * .5 + w16 * .32 + w28 * .18, gradientFbm(p + .31, 3.), w4 * .4 + w8 * .4 + w16 * .2);
}
`;

/** Volume noise that the graphics card draws for itself, so it has to be drawn again if the card ever loses it. */
export class CloudNoise {
  private readonly target = new WebGL3DRenderTarget(SIZE, SIZE, SIZE, { depthBuffer: false });

  constructor(renderer: WebGLRenderer) {
    const { texture } = this.target;
    texture.format = RGBAFormat;
    texture.type = HalfFloatType;
    texture.minFilter = LinearFilter;
    texture.magFilter = LinearFilter;
    texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
    this.draw(renderer);
  }

  get texture(): Data3DTexture {
    return this.target.texture as unknown as Data3DTexture;
  }

  draw(renderer: WebGLRenderer): void {
    const uniforms = { uSlice: { value: 0 } };
    const pass = new Fullscreen('cloud noise slice', SLICE, uniforms);
    for (let z = 0; z < SIZE; z++) {
      uniforms.uSlice.value = (z + 0.5) / SIZE;
      pass.render(renderer, this.target, z);
    }
    renderer.setRenderTarget(null);
    pass.dispose();
  }
}
