import { AdditiveBlending, ShaderMaterial, type IUniform } from 'three';
import type { Env } from '../render/env';
import { ENV_UNIFORMS, NOISE, SKY } from '../render/glsl';

/** Light that has no surface: fireflies, meteors, sparks. */
export function glowMaterial(env: Env, name: string, vertex: string, fragment: string, uniforms: Record<string, IUniform>): ShaderMaterial {
  const material = new ShaderMaterial({
    name,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: 2,
    vertexShader: `${ENV_UNIFORMS}\n${NOISE}\n${vertex}`,
    fragmentShader: `${ENV_UNIFORMS}\n${NOISE}\n${SKY}\n${fragment.replace('// finish', '#include <tonemapping_fragment>\n#include <colorspace_fragment>')}`,
  });
  Object.assign(material.uniforms, env.uniforms, uniforms);
  return material;
}
