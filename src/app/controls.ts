import type { Steering } from './walker';

/** Turning and tilting the head with keys, -1..1 each. Left and up are positive. */
export interface Gaze {
  readonly left: number;
  readonly up: number;
}

export interface ControlEvents {
  /** Dragged by this many pixels. */
  look(dx: number, dy: number): void;
  /** Whether there is something at this place that wants to be stroked, and not pushed aside to look around. */
  grips(x: number, y: number): boolean;
  /** A hand on it went this many pixels further, and is here now. */
  stroke(distance: number, x: number, y: number): void;
  /** Pressed and let go without dragging, at this place on the screen. */
  tap(x: number, y: number): void;
  hover(x: number, y: number): void;
  /** More than 1 moves away, less than 1 moves closer. */
  zoom(factor: number): void;
  steer(steering: Steering): void;
  gaze(gaze: Gaze): void;
}

type Movement = 'ahead' | 'back' | 'left' | 'right' | 'hurry' | 'turnLeft' | 'turnRight' | 'lookUp' | 'lookDown';

const KEYS: Readonly<Record<string, Movement>> = {
  ArrowUp: 'ahead', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', ShiftLeft: 'hurry', ShiftRight: 'hurry',
};
/** By place on the keyboard rather than by letter, so that they lie together on every layout. */
const LETTERS: Readonly<Record<string, Movement>> = {
  KeyW: 'ahead', KeyS: 'back', KeyA: 'left', KeyD: 'right', KeyQ: 'turnLeft', KeyE: 'turnRight', KeyR: 'lookUp', KeyF: 'lookDown',
};
const DRAG_PIXELS = 7;
const TAP_MS = 450;

const isTyping = (target: EventTarget | null): boolean => target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable]');
/** Keys pressed in an open dialog are meant for the dialog. */
const isElsewhere = (target: EventTarget | null): boolean => isTyping(target) || (target instanceof HTMLElement && target.closest('dialog') !== null);

/** Turns the mouse, fingers and keys into looking, walking and touching. */
export class Controls {
  private readonly held = new Set<Movement>();
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private pressed: { readonly x: number; readonly y: number; readonly at: number; readonly strokes: boolean; dragged: boolean } | null = null;
  private spread = 0;

  /** Behind text, the wheel and the keys belong to the page, which has to be scrolled.
   * `lettersMove` says whether letter keys count. People who dictate to their computer may not want them to. */
  constructor(private readonly surface: HTMLElement, private readonly events: ControlEvents, private readonly lettersMove: () => boolean, isBehindText = false) {
    surface.addEventListener('pointerdown', this.down);
    surface.addEventListener('pointermove', this.move);
    surface.addEventListener('pointerup', this.up);
    surface.addEventListener('pointercancel', this.up);
    if (isBehindText) return;
    surface.addEventListener('wheel', this.wheel, { passive: false });
    addEventListener('keydown', this.key);
    addEventListener('keyup', this.key);
    addEventListener('blur', this.release);
  }

  private readonly down = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.surface.setPointerCapture(e.pointerId);
    // Touching the world means you are done typing.
    if (isTyping(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.pressed = this.fingers.size === 1 ? { x: e.clientX, y: e.clientY, at: e.timeStamp, strokes: this.events.grips(e.clientX, e.clientY), dragged: false } : null;
    this.spread = this.distance();
  };

  private readonly move = (e: PointerEvent): void => {
    const finger = this.fingers.get(e.pointerId);
    if (!finger) {
      this.events.hover(e.clientX, e.clientY);
      return;
    }
    const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.fingers.size === 2) {
      const spread = this.distance();
      if (this.spread > 0 && spread > 0) this.events.zoom(this.spread / spread);
      this.spread = spread;
      return;
    }
    const { pressed } = this;
    if (!pressed) return;
    if (!pressed.dragged && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < DRAG_PIXELS) return;
    pressed.dragged = true;
    if (pressed.strokes) this.events.stroke(Math.hypot(dx, dy), e.clientX, e.clientY);
    else this.events.look(dx, dy);
  };

  private readonly up = (e: PointerEvent): void => {
    this.fingers.delete(e.pointerId);
    const { pressed } = this;
    this.pressed = null;
    if (!pressed || pressed.dragged || e.type === 'pointercancel' || e.timeStamp - pressed.at > TAP_MS) return;
    this.events.tap(e.clientX, e.clientY);
  };

  private readonly wheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.events.zoom(Math.exp(e.deltaY * 0.0011));
  };

  private readonly key = (e: KeyboardEvent): void => {
    const movement = KEYS[e.code] ?? LETTERS[e.code];
    if (!movement) return;
    const counts = !isElsewhere(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey && (e.code in KEYS || this.lettersMove());
    if (e.type === 'keydown' && counts) {
      if (e.code.startsWith('Arrow')) e.preventDefault();
      this.held.add(movement);
    } else this.held.delete(movement);
    this.steer();
  };

  private readonly release = (): void => {
    this.held.clear();
    this.steer();
  };

  private steer(): void {
    const on = (movement: Movement): number => Number(this.held.has(movement));
    this.events.steer({ forward: on('ahead') - on('back'), side: on('right') - on('left'), hurry: this.held.has('hurry') });
    this.events.gaze({ left: on('turnLeft') - on('turnRight'), up: on('lookUp') - on('lookDown') });
  }

  private distance(): number {
    const [a, b] = [...this.fingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
}
