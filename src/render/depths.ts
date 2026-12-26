import { DepthTexture, LessEqualCompare, LinearFilter, UnsignedIntType, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { Fullscreen } from './fullscreen';

/** How far away the wall is that it asks about, and two places in front of it and behind it. 0 is near, 1 is far. */
const WALL = 0.5;
const IN_FRONT = 0.3;
const BEHIND = 0.7;

const QUESTION = /* glsl */ `
uniform sampler2DShadow uWall;
void main() {
  gl_FragColor = vec4(texture(uWall, vec3(.5, .5, ${IN_FRONT})), texture(uWall, vec3(.5, .5, ${BEHIND})), 0., 1.);
}
`;

function readPixel(renderer: WebGLRenderer, from: WebGLRenderTarget): Uint8Array {
  const pixel = new Uint8Array(4);
  renderer.readRenderTargetPixels(from, 0, 0, 1, 1, pixel);
  return pixel;
}

/**
 * Whether the graphics card can tell what is in shadow. Most can, and give soft edges almost
 * for free. Some say that they can and then find everything in shadow, so it is asked once
 * about two places where the answer is known.
 */
export function comparesDepths(renderer: WebGLRenderer): boolean {
  const depthTexture = new DepthTexture(1, 1, UnsignedIntType);
  depthTexture.compareFunction = LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = LinearFilter;
  const wall = new WebGLRenderTarget(1, 1, { depthTexture });
  const answer = new WebGLRenderTarget(1, 1);
  const question = new Fullscreen('depths', QUESTION, { uWall: { value: depthTexture } });

  const { depth } = renderer.state.buffers;
  renderer.setRenderTarget(wall);
  depth.setClear(WALL);
  renderer.clear();
  depth.setClear(1);
  question.render(renderer, answer);
  const [inFront = 0, behind = 0] = readPixel(renderer, answer);
  renderer.setRenderTarget(null);

  [wall, answer, question].forEach((thing) => thing.dispose());
  return inFront > behind;
}
