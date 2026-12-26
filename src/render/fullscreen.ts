import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  type IUniform,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { buildShaders } from './rehearsal';

const triangle = new BufferGeometry();
triangle.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const camera = new OrthographicCamera();
const scene = new Scene();
const mesh = new Mesh(triangle);
mesh.frustumCulled = false;
scene.add(mesh);

/** A shader that covers the whole target. */
export class Fullscreen {
  readonly material: ShaderMaterial;

  constructor(name: string, fragment: string, uniforms: Record<string, IUniform>) {
    this.material = new ShaderMaterial({
      name,
      vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv;\n${fragment}`,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    Object.assign(this.material.uniforms, uniforms);
  }

  render(renderer: WebGLRenderer, target: WebGLRenderTarget | null, layer = 0): void {
    mesh.material = this.material;
    renderer.setRenderTarget(target, layer);
    renderer.render(scene, camera);
  }

  /** Has its shader built while the page carries on. */
  prepare(renderer: WebGLRenderer, target: WebGLRenderTarget | null): Promise<unknown> {
    mesh.material = this.material;
    return buildShaders(renderer, target, scene, camera);
  }

  dispose(): void {
    this.material.dispose();
  }
}
