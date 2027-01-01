import { chooseQuality } from '../../app/quality';

/** What decides whether the island can live behind the page. */
export interface LivingFacts {
  /** What the graphics card calls itself. Null if the browser cannot draw with it. */
  readonly gpu: string | null;
  readonly touch: boolean;
  readonly cores: number;
  /** In gigabytes. Only some browsers say. */
  readonly memory: number | null;
  /** The visitor asked for less movement, or to save data. */
  readonly calm: boolean;
  /** Asked for in the address, to try either of them. */
  readonly wanted: string | null;
}

const LITTLE_MEMORY = 2;
const HEADSET_BROWSER = /oculusbrowser|quest|pico|wolvic/i;

/** Everybody else gets the page with its pictures and films, which says and shows the same. */
export function canLive({ gpu, touch, cores, memory, calm, wanted }: LivingFacts, agent: string): boolean {
  if (gpu === null || wanted === 'pictures') return false;
  if (wanted === 'live') return true;
  if (calm || (memory !== null && memory <= LITTLE_MEMORY) || HEADSET_BROWSER.test(agent)) return false;
  return chooseQuality({ headset: false, touch, cores, gpu }) !== 'simple';
}

/** Asks the graphics card for its name, and lets go of it again. */
export function nameOfGpu(canvas: HTMLCanvasElement = document.createElement('canvas')): string | null {
  const gl = canvas.getContext('webgl2');
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}
