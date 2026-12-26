import {
  Color,
  DepthTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  NearestFilter,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { CloudSea } from './clouds';
import type { Env } from './env';
import { Fullscreen } from './fullscreen';
import { EMPTY } from './glsl';
import { DOWN, FINISH, MERGE, RAYS, RESOLVE, UP } from './passes';
import { buildShaders, showing } from './rehearsal';

const BLOOM_LEVELS = 6;

export interface PipelineOptions {
  readonly samples: number;
  /** Cloud resolution relative to the screen. */
  readonly cloudScale: number;
}

const target = (depth = false, samples = 0): WebGLRenderTarget => {
  const t = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: depth,
    samples,
  });
  if (depth) {
    t.depthTexture = new DepthTexture(1, 1, FloatType);
    t.depthTexture.minFilter = t.depthTexture.magFilter = NearestFilter;
  }
  return t;
};

/** Steadies the marched clouds from one picture to the next, and lays them over the scene. */
const cloudPasses = (sea: CloudSea, scene: WebGLRenderTarget, now: WebGLRenderTarget, previousViewProjection: Matrix4): readonly [Fullscreen, Fullscreen] => {
  const { uDepth, uRange, uHandOver, uInverseProjection, uCameraWorld, uEye } = sea.uniforms;
  const resolve = new Fullscreen('cloud resolve', RESOLVE, {
    uNow: { value: now.texture },
    uBefore: { value: null },
    uInverseProjection,
    uCameraWorld,
    uPreviousViewProjection: { value: previousViewProjection },
    uEye,
    uTexel: { value: new Vector2() },
    uDrift: { value: 0 },
    uKeep: { value: 0 },
    uDepth,
    uRange,
    uHandOver,
  });
  const merge = new Fullscreen('merge clouds', MERGE, {
    uScene: { value: scene.texture },
    uClouds: { value: null },
    uTexel: { value: new Vector2() },
    uCloudSize: { value: new Vector2() },
    uDepth,
    uRange,
    uHandOver,
  });
  return [resolve, merge];
};

/** Spreads bright places out, half the size at a time, and gathers them up again. */
const bloomPasses = (): readonly [Fullscreen, Fullscreen] => [
  new Fullscreen('bloom down', DOWN, { uSource: { value: null }, uTexel: { value: new Vector2() }, uThreshold: { value: 0 } }),
  new Fullscreen('bloom up', UP, { uSource: { value: null }, uSharper: { value: null }, uTexel: { value: new Vector2() } }),
];

/** Draws the world for a flat screen: scene, clouds, glow and tone. */
export class Pipeline {
  private readonly scene: WebGLRenderTarget;
  private readonly merged = target();
  private readonly cloudsNow = target();
  private history = [target(), target()];
  private readonly rays = target();
  private readonly down = Array.from({ length: BLOOM_LEVELS }, () => target());
  private readonly up = Array.from({ length: BLOOM_LEVELS - 1 }, () => target());

  private readonly resolvePass: Fullscreen;
  private readonly mergePass: Fullscreen;
  private readonly downPass: Fullscreen;
  private readonly upPass: Fullscreen;
  private readonly raysPass: Fullscreen;
  private readonly finishPass: Fullscreen;

  private readonly previousViewProjection = new Matrix4();
  private readonly sunScreen = new Vector3();
  private frame = 0;
  private lastTravel = 0;
  private hasHistory = false;
  /** Whether the cloud pictures already hold nothing but clear air. */
  private clear = false;
  private cloudScale: number;
  private size = new Vector2(1, 1);

  readonly fade = { value: 1 };
  readonly exposure = { value: 1 };

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly env: Env,
    private readonly sea: CloudSea,
    options: PipelineOptions,
  ) {
    this.cloudScale = options.cloudScale;
    this.scene = target(true, options.samples);
    renderer.setClearAlpha(EMPTY);
    sea.uniforms.uDepth.value = this.scene.depthTexture;
    [this.resolvePass, this.mergePass] = cloudPasses(sea, this.scene, this.cloudsNow, this.previousViewProjection);
    [this.downPass, this.upPass] = bloomPasses();
    this.raysPass = new Fullscreen('light shafts', RAYS, {
      ...env.uniforms,
      uInverseProjection: sea.uniforms.uInverseProjection,
      uCameraWorld: sea.uniforms.uCameraWorld,
      uEye: sea.uniforms.uEye,
      uDepth: sea.uniforms.uDepth,
      uClouds: { value: null },
      uSunScreen: { value: this.sunScreen },
      uAspect: { value: 1 },
    });
    this.finishPass = new Fullscreen('finish', FINISH, {
      ...env.uniforms,
      uImage: { value: null },
      uBloom: { value: this.up[0].texture },
      uRays: { value: this.rays.texture },
      uRaysTexel: { value: new Vector2() },
      uSunScreen: { value: this.sunScreen },
      uFade: this.fade,
      uExposure: this.exposure,
      uVignette: { value: 0.38 },
      uAspect: { value: 1 },
    });
  }

  setCloudScale(scale: number): void {
    if (scale === this.cloudScale) return;
    this.cloudScale = scale;
    this.resize(this.size.x, this.size.y);
  }

  /** Size in device pixels. */
  resize(width: number, height: number): void {
    this.size.set(width, height);
    this.scene.setSize(width, height);
    this.merged.setSize(width, height);
    const w = Math.max(1, Math.round(width * this.cloudScale));
    const h = Math.max(1, Math.round(height * this.cloudScale));
    this.cloudsNow.setSize(w, h);
    this.history.forEach((t) => t.setSize(w, h));
    this.rays.setSize(Math.max(1, width >> 2), Math.max(1, height >> 2));
    this.down.forEach((t, i) => t.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1))));
    this.up.forEach((t, i) => t.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1))));
    this.resolvePass.material.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.mergePass.material.uniforms.uCloudSize.value.set(w, h);
    this.mergePass.material.uniforms.uTexel.value.set(1 / width, 1 / height);
    this.raysPass.material.uniforms.uAspect.value = width / height;
    this.finishPass.material.uniforms.uRaysTexel.value.set(1 / this.rays.width, 1 / this.rays.height);
    this.finishPass.material.uniforms.uAspect.value = width / height;
    this.hasHistory = this.clear = false;
  }

  /** Has every shader built that `things` need. They may not be in the scene yet. */
  async prepare(things: Object3D, scene: Scene, camera: PerspectiveCamera): Promise<void> {
    await buildShaders(this.renderer, this.scene, things, camera, scene);
  }

  /** The same for what happens to a picture after the scene has been drawn. */
  async preparePasses(): Promise<void> {
    const { renderer, sea } = this;
    const forClouds = sea.marched ? [sea.pass, this.resolvePass, this.mergePass] : [];
    const passes = [...forClouds, this.raysPass, this.downPass, this.upPass].map((pass) => pass.prepare(renderer, this.rays));
    passes.push(this.finishPass.prepare(renderer, null));
    await Promise.all(passes);
  }

  /** Draws `things` once, all into a single pixel, for the card to get used to them. */
  rehearse(things: readonly Object3D[], scene: Scene, camera: PerspectiveCamera): void {
    const { renderer, size } = this;
    const { shadowMap } = renderer;
    const shadows = things.some((o) => o.castShadow);
    this.scene.viewport.set(0, 0, 1, 1);
    shadowMap.needsUpdate = shadows;
    renderer.setRenderTarget(this.scene);
    try {
      showing(things, scene, () => renderer.render(scene, camera));
    } finally {
      this.scene.viewport.set(0, 0, size.x, size.y);
      // Everybody else has lost their shadow, and gets it back in the next picture.
      shadowMap.needsUpdate = shadows;
    }
  }

  render(scene: Scene, camera: PerspectiveCamera): void {
    const { renderer, env, sea } = this;
    renderer.setRenderTarget(this.scene);
    renderer.clear();
    renderer.render(scene, camera);

    sea.aim(camera, this.frame++);
    const marched = sea.marched && sea.uniforms.uVeil.value > 0.01;
    if (marched) {
      sea.pass.render(renderer, this.cloudsNow);
      this.resolveClouds(camera);
    } else if (!this.clear) this.clearClouds();
    const clouds = this.history[0].texture;
    const image = marched ? this.merge(clouds) : this.scene;

    this.placeSun(camera, env.uniforms.uTrueSun.value);
    this.raysPass.material.uniforms.uClouds.value = clouds;
    this.raysPass.render(renderer, this.rays);
    this.bloom(image);
    this.finishPass.material.uniforms.uImage.value = image.texture;
    this.finishPass.render(renderer, null);
  }

  private merge(clouds: Texture): WebGLRenderTarget {
    this.mergePass.material.uniforms.uClouds.value = clouds;
    this.mergePass.render(this.renderer, this.merged);
    return this.merged;
  }

  /** With no clouds to draw, leaves one fully transparent frame for the later passes to read. */
  private clearClouds(): void {
    const { renderer } = this;
    const before = renderer.getClearColor(new Color());
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 1);
    this.history.forEach((t) => {
      renderer.setRenderTarget(t);
      renderer.clear();
    });
    renderer.setClearColor(before, alpha);
    this.hasHistory = false;
    this.clear = true;
  }

  private resolveClouds(camera: PerspectiveCamera): void {
    const u = this.resolvePass.material.uniforms;
    const travel = this.env.uniforms.uTravel.value;
    u.uBefore.value = this.history[0].texture;
    u.uDrift.value = travel - this.lastTravel;
    u.uKeep.value = this.hasHistory ? 0.9 : 0;
    this.resolvePass.render(this.renderer, this.history[1]);
    this.history = [this.history[1], this.history[0]];
    this.previousViewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.lastTravel = travel;
    this.hasHistory = true;
    this.clear = false;
  }

  private placeSun(camera: PerspectiveCamera, sun: Vector3): void {
    const p = this.sunScreen.copy(sun).multiplyScalar(1000).add(this.sea.uniforms.uEye.value);
    const ahead = p.clone().applyMatrix4(camera.matrixWorldInverse).z < 0;
    p.project(camera);
    const offscreen = Math.max(Math.abs(p.x), Math.abs(p.y));
    const risen = Math.min(1, Math.max(0, (sun.y + 0.04) * 12));
    const seen = ahead ? Math.min(1, Math.max(0, 1.6 - offscreen)) * risen : 0;
    this.sunScreen.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, seen);
  }

  private bloom(image: WebGLRenderTarget): void {
    const down = this.downPass.material.uniforms;
    let source = image;
    this.down.forEach((level, i) => {
      down.uSource.value = source.texture;
      down.uTexel.value.set(1 / source.width, 1 / source.height);
      down.uThreshold.value = i === 0 ? 0.72 : 0;
      this.downPass.render(this.renderer, level);
      source = level;
    });
    const up = this.upPass.material.uniforms;
    for (let i = this.up.length - 1; i >= 0; i--) {
      up.uSource.value = source.texture;
      up.uSharper.value = this.down[i].texture;
      up.uTexel.value.set(1 / source.width, 1 / source.height);
      this.upPass.render(this.renderer, this.up[i]);
      source = this.up[i];
    }
  }
}
