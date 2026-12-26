import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import type { Env } from './env';
import { ENV_UNIFORMS, NOISE } from './glsl';

const RADIUS = 0.4;

/** Closes gently around the eyes. Cloud when the island travels, darkness when you do. */
export class Veil {
  readonly mesh: Mesh<SphereGeometry, ShaderMaterial>;
  /** 0..1 each. */
  readonly cloud = { value: 0 };
  readonly dark = { value: 0 };
  /** Which way you are going through the cloud: 1 is up, so that it streams down past you. */
  readonly climb = { value: 0 };

  constructor(env: Env) {
    const material = new ShaderMaterial({
      name: 'veil',
      side: BackSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        ${ENV_UNIFORMS}
        ${NOISE}
        uniform float uCloud;
        uniform float uDark;
        uniform float uClimb;
        varying vec3 vWay;
        void main() {
          vec3 way = normalize(vWay) * vec3(3.2, 1.3, 3.2);
          way.y += uTime * uClimb * 1.7;
          float puff = uCloud > 0. ? smoothstep(.25, .75, fbm3(way) * .7 + fbm3(way * vec3(2.7, 2., 2.7) + 9.) * .3) : .5;
          // The thick of it closes first, and opens last.
          float shut = smoothstep(0., .5, uCloud * 1.5 - (1. - puff) * (1. - uCloud));
          vec3 cloud = mix(uCloudShade, uCloudLit, .15 + .75 * puff);
          // High above the weather, starlight is all there is to see it by.
          cloud += (vec3(.02, .05, .11) + vec3(.1, .07, .19) * puff) * puff * uRealm.x;
          gl_FragColor = vec4(mix(cloud, vec3(.006, .013, .012), uDark), max(shut, uDark));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    Object.assign(material.uniforms, env.uniforms, { uCloud: this.cloud, uDark: this.dark, uClimb: this.climb });
    this.mesh = new Mesh(new SphereGeometry(RADIUS, 24, 16), material);
    this.mesh.renderOrder = 100;
    this.mesh.frustumCulled = false;
  }

  update(): void {
    this.mesh.visible = Math.max(this.cloud.value, this.dark.value) > 0.004;
  }
}
