import type { Direction, Drawing } from '../world/drawing';
import { h, release, rest } from './dom';

interface Place {
  readonly x: number;
  readonly y: number;
}

export interface DrawingEvents {
  done(drawing: Drawing): void;
  cancel(): void;
  /** Which way somebody looks who looks at this place on the screen. */
  lookingAt(x: number, y: number): Direction;
  /** Where on the screen that is now. Null if it is behind them. */
  placeOf(direction: Direction): Place | null;
}

/** Pixels that a finger has to move before it counts. */
const SHAKY = 4;
/** In the colour of a lantern, with a little light around it. */
const INK = { line: '#fff3d6', glow: 'rgb(255 200 115 / 0.35)', width: 3.2, glowWidth: 13 } as const;

/** A sheet of glass in front of the sky. What is drawn on it stays where it was drawn, even if the view moves. */
export class DrawingBoard {
  readonly element: HTMLElement;
  private readonly sheet = h('canvas', { attrs: { 'aria-hidden': 'true' } });
  private readonly note = h('p', { attrs: { role: 'status' } });
  private readonly give = h('button', { class: 'scute scute-main', type: 'button', onclick: () => this.finish() }, h('span', {}, 'Give it to the stars'));
  private readonly again = h('button', { class: 'quiet', type: 'button', onclick: () => this.startOver() }, 'Start over');
  private readonly leave = h('button', { class: 'quiet', type: 'button', onclick: () => this.stop() }, 'Stop drawing');
  private lines: Drawing = [];
  private finger: number | null = null;
  private last: Place = { x: 0, y: 0 };

  constructor(private readonly events: DrawingEvents) {
    this.element = h('section', { class: 'board', hidden: true, attrs: { 'aria-label': 'Draw in the stars' } }, this.sheet, h('div', { class: 'board-front' }, this.note, h('p', { class: 'board-keys' }, 'Drawing needs a mouse, a finger or a pen. You can also ask for words: “Write hello in the stars”.'), h('div', { class: 'board-choices' }, this.give, this.again, this.leave)));
    this.sheet.addEventListener('pointerdown', this.down);
    this.sheet.addEventListener('pointermove', this.move);
    ['pointerup', 'pointercancel'].forEach((end) => this.sheet.addEventListener(end, this.up));
    document.addEventListener('keydown', this.key);
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(): void {
    this.element.hidden = false;
    this.clear();
    // For Tab to go on to the buttons, and for a screen reader to say where this is.
    rest(this.element);
  }

  close(): void {
    release(this.element);
    this.element.hidden = true;
    this.finger = null;
  }

  /** Call every frame. The view may still be gliding upwards when the first line begins. */
  update(): void {
    if (!this.isOpen) return;
    const { sheet } = this;
    const [width, height] = [sheet.clientWidth * devicePixelRatio, sheet.clientHeight * devicePixelRatio].map(Math.round);
    if (sheet.width !== width || sheet.height !== height) [sheet.width, sheet.height] = [width, height];
    const c = sheet.getContext('2d');
    if (!c) return;
    c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    c.clearRect(0, 0, sheet.clientWidth, sheet.clientHeight);
    [c.lineCap, c.lineJoin] = ['round', 'round'];
    const path = this.path();
    [[INK.glow, INK.glowWidth] as const, [INK.line, INK.width] as const].forEach(([colour, thick]) => {
      [c.strokeStyle, c.lineWidth] = [colour, thick];
      c.stroke(path);
    });
  }

  private path(): Path2D {
    const { left, top } = this.sheet.getBoundingClientRect();
    const path = new Path2D();
    this.lines.forEach((line) => {
      const places = line.map((direction) => this.events.placeOf(direction)).filter((place) => place !== null).map(({ x, y }) => ({ x: x - left, y: y - top }));
      places.forEach(({ x, y }, i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
      if (places.length === 1) path.lineTo(places[0].x, places[0].y);
    });
    return path;
  }

  /** Settings that were opened in the meantime are closed with the same key. */
  private readonly key = ({ key, target }: KeyboardEvent): void => {
    if (this.isOpen && key === 'Escape' && !(target instanceof Element && target.closest('dialog'))) this.stop();
  };

  private readonly down = (event: PointerEvent): void => {
    if (event.button !== 0 || this.finger !== null) return;
    this.finger = event.pointerId;
    this.sheet.setPointerCapture(event.pointerId);
    this.last = { x: event.clientX, y: event.clientY };
    this.draw([...this.lines, [this.events.lookingAt(event.clientX, event.clientY)]]);
  };

  private readonly move = (event: PointerEvent): void => {
    if (event.pointerId !== this.finger || Math.hypot(event.clientX - this.last.x, event.clientY - this.last.y) < SHAKY) return;
    this.last = { x: event.clientX, y: event.clientY };
    const line = this.lines.at(-1) ?? [];
    this.draw([...this.lines.slice(0, -1), [...line, this.events.lookingAt(event.clientX, event.clientY)]]);
  };

  private readonly up = (event: Event): void => {
    if ((event as PointerEvent).pointerId === this.finger) this.finger = null;
  };

  private draw(lines: Drawing): void {
    this.lines = lines;
    const isEmpty = lines.length === 0;
    this.give.hidden = this.again.hidden = isEmpty;
    this.tell(isEmpty ? 'Draw something on the sky.' : 'Keep drawing, or give it to the stars.');
  }

  private tell(words: string): void {
    if (this.note.textContent !== words) this.note.textContent = words;
  }

  /** For somebody who talks while they draw. */
  remind(): void {
    this.tell('Say “done” or “stop”, or keep drawing.');
  }

  /** Hands over what there is. Without anything, it is the same as stopping. */
  finish(): void {
    if (this.lines.length === 0) {
      this.stop();
      return;
    }
    this.close();
    this.events.done(this.lines);
  }

  stop(): void {
    this.close();
    this.events.cancel();
  }

  private clear(): void {
    this.draw([]);
  }

  private startOver(): void {
    this.clear();
    // The button that was pressed has gone.
    rest(this.element);
  }
}
