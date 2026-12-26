import { BasicShadowMap, CustomToneMapping, PCFShadowMap, Vector2, WebGLRenderer, type Object3D, type PerspectiveCamera } from 'three';
import { comparesDepths } from '../render/depths';
import { drawnIn, onShow, showing } from '../render/rehearsal';
import { installToneCurve } from '../render/tone';
import { Pace } from './pace';
import { chooseQuality, QUALITIES, sharpness, type Quality } from './quality';
import { inSight } from './sight';
import type { Stage } from './stage';
import type { Strain } from './strain';

const HEADSET_BROWSER = /oculusbrowser|quest|pico|wolvic/i;
/** A headset draws everything twice, so there the shadows wait at least this many pictures. */
const LENSES_SHADOWS_EVERY = 3;

function driverName(renderer: WebGLRenderer): string {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

/** The graphics card, and how sharp a picture it can keep up with. */
export class Graphics {
  readonly renderer: WebGLRenderer;
  readonly quality: Quality;
  private readonly pace = new Pace();
  private readonly size = new Vector2();
  private frames = 0;
  /** The size and sharpness it draws at now. */
  private shape = '';
  /** What a headset has drawn before. Its lenses need shaders of their own. */
  private familiar = new WeakSet<Object3D>();

  /** `smooth` softens edges for headsets, where nothing else does. Throws when the browser has no WebGL 2. */
  constructor(wanted: Quality['name'] | null, smooth: boolean, private readonly strain: Strain) {
    installToneCurve();
    this.renderer = new WebGLRenderer({ antialias: smooth, powerPreference: 'high-performance' });
    this.renderer.toneMapping = CustomToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = comparesDepths(this.renderer) ? PCFShadowMap : BasicShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    const device = { headset: HEADSET_BROWSER.test(navigator.userAgent), touch: matchMedia('(pointer: coarse)').matches, cores: navigator.hardwareConcurrency ?? 4, gpu: driverName(this.renderer) };
    this.quality = QUALITIES[wanted ?? strain.ease(chooseQuality(device))];
  }

  /** Changing size clears the picture, so nothing happens when it fits already. */
  resize(stage: Stage): void {
    const { renderer, quality, pace, size } = this;
    const { width, height } = inSight();
    const ratio = sharpness(quality, { width, height, ratio: devicePixelRatio }) * pace.scale;
    const shape = [width, height, ratio].join();
    if (shape === this.shape) return;
    this.shape = shape;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(size);
    stage.pipeline.resize(size.x, size.y);
    stage.setPixelScale(renderer.getPixelRatio());
  }

  /** The card has lost everything. If the page has to be loaded again, it starts out lighter. */
  gaveUp(): void {
    this.strain.gaveUp(this.quality.name);
  }

  /** The card is back, and empty. Most of it is sent again by itself, all but what the card had drawn. */
  recover(stage: Stage): void {
    this.pace.easeOff();
    this.familiar = new WeakSet();
    this.shape = '';
    stage.redraw();
    this.resize(stage);
  }

  /** Returns true when the picture should change size to keep up. */
  keepPace(seconds: number): boolean {
    return this.pace.feed(seconds) !== null;
  }

  render(camera: PerspectiveCamera, stage: Stage): void {
    this.shade(this.quality.shadowsEvery);
    stage.pipeline.render(stage.scene, camera);
  }

  /**
   * Draws straight to the lenses, once for each eye. While the visitor is `blind`, the picture
   * also holds whatever is new, even if it is all the weather in the world at once.
   */
  renderForHeadset(camera: PerspectiveCamera, { scene }: Stage, blind: boolean): void {
    this.shade(Math.max(LENSES_SHADOWS_EVERY, this.quality.shadowsEvery));
    const things = blind ? drawnIn(scene) : [];
    const fresh = things.filter((o) => !this.familiar.has(o));
    const draw = (): void => this.renderer.render(scene, camera);
    if (fresh.length === 0) {
      draw();
      return;
    }
    // With all their shadows, which have to be gone again from the next picture.
    this.renderer.shadowMap.needsUpdate = true;
    this.frames = 0;
    showing([...things.filter(onShow), ...fresh], scene, draw);
    fresh.forEach((o) => this.familiar.add(o));
  }

  private shade(every: number): void {
    if (this.frames++ % every === 0) this.renderer.shadowMap.needsUpdate = true;
  }
}
