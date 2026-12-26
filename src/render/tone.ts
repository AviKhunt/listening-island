import { ShaderChunk } from 'three';

/**
 * A filmic curve that leaves the midtones alone, so the palette on screen is
 * the palette that was picked. Highlights roll off instead of clipping.
 */
export const TONE = /* glsl */ `
vec3 filmic(vec3 x) {
  const float P = 1., a = 1.04, m = .2, l = .38, c = 1.24;
  const float l0 = (P - m) * l / a, S0 = m + l0, S1 = m + a * l0;
  const float C2 = a * P / (P - S1), CP = -C2 / P;
  vec3 w0 = 1. - smoothstep(vec3(0.), vec3(m), x);
  vec3 w2 = step(vec3(m + l0), x);
  vec3 w1 = 1. - w0 - w2;
  vec3 toe = m * pow(max(x, 0.) / m, vec3(c));
  vec3 shoulder = P - (P - S1) * exp(CP * (x - S0));
  vec3 straight = m + a * (x - m);
  return toe * w0 + straight * w1 + shoulder * w2;
}
`;

/** Headsets draw straight to the display with no final pass, so materials need the same curve. */
export function installToneCurve(): void {
  ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
    /vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,
    `${TONE}\nvec3 CustomToneMapping( vec3 color ) { return filmic( color * toneMappingExposure ); }`,
  );
}
