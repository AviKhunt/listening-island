import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, SRGBColorSpace, Vector3, type Ray } from 'three';
import { HELP_IN_BRIEF } from '../shared/help';
import { damp } from '../shared/math';
import { slabAt, wrap, type Slab } from './lettering';
import { Tether } from './stance';

const [WIDE, TALL] = [1024, 640];
const METRES_WIDE = 1.2;
const PADDING = 46;
/** Room for the line above Mossback's words. */
const HEADING = 54;
const CUT = 44;
const DISTANCE = 1.75;
const BELOW_EYES = 0.7;

const COLORS = { plate: 'rgb(15 34 31 / 0.74)', chip: 'rgb(238 244 234 / 0.14)', lantern: '#ffc873', deep: '#0f221f', mist: '#eef4ea', soft: '#c5d3cb', lichen: '#c9da8f' } as const;
const TELLING = '"Inknut Antiqua", Georgia, serif';
const PLAIN = '"Alegreya Sans", "Trebuchet MS", sans-serif';
const WORDS = { size: 42, line: 64, most: 3 } as const;
const SMALL_WORDS = { size: 32, line: 50, most: 5 } as const;
const CHIP = { height: 66, gap: 12, inset: 34, size: 31 } as const;
const HELP_LINES = { size: 34, line: 46, gap: 14 } as const;
export const PUT_AWAY = 'Put this away';
const LINGER_SECONDS = 4;

/** Mossback's words and a few suggestions, floating where they can be read and pointed at. */
export class Board {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly pen: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  private readonly caster = new Raycaster();
  private readonly at = new Vector3();
  private words = '';
  private visitor = '';
  private status = '';
  private hints: readonly string[] = [];
  private helping = false;
  private chips: readonly Slab[] = [];
  private chosen: string | null = null;
  private stale = true;
  private readonly tether = new Tether();
  private fadeIn = Infinity;

  constructor() {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [WIDE, TALL];
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('This browser cannot draw text into the world.');
    this.pen = pen;
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 4;
    const material = new MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 });
    this.mesh = new Mesh(new PlaneGeometry(METRES_WIDE, (METRES_WIDE * TALL) / WIDE), material);
    this.mesh.renderOrder = 90;
    this.mesh.frustumCulled = false;
    // Letters drawn before their font has arrived would keep the wrong shape.
    void Promise.all([document.fonts.load(`${WORDS.size}px ${TELLING}`), document.fonts.load(`${CHIP.size}px ${PLAIN}`)]).then(() => (this.stale = true), () => undefined);
  }

  say(sentence: string): void {
    this.write({ words: sentence });
    this.fadeIn = Infinity;
  }

  hear(text: string): void {
    this.write({ visitor: text, words: '' });
    this.hints = [];
  }

  suggest(hints: readonly string[]): void {
    this.hints = hints;
    this.stale = true;
  }

  /** One quiet line about what is going on, such as whether anyone is listening. */
  tell(status: string): void {
    if (status === this.status) return;
    this.write({ status });
  }

  /** Lets the last words stay for a while, then clears them. */
  settle(): void {
    this.fadeIn = LINGER_SECONDS;
  }

  clear(): void {
    this.write({ words: '', visitor: '' });
    this.fadeIn = Infinity;
  }

  /** The numbers for help stay on the board, whatever else is said, until they are put away. */
  pin(helping: boolean): void {
    if (helping === this.helping) return;
    this.helping = helping;
    this.stale = true;
  }

  /** How far along a ray the board is, or null if the ray passes it by. Remembers which suggestion it touches. */
  meet(ray: Ray): number | null {
    this.caster.ray.copy(ray);
    const hit = this.mesh.visible ? this.caster.intersectObject(this.mesh)[0] : undefined;
    const slab = hit?.uv ? slabAt(this.chips, hit.uv.x * WIDE, (1 - hit.uv.y) * TALL) : null;
    if (!hit || !slab) return null;
    this.point(slab.text);
    return hit.distance;
  }

  /** Comes straight in front of whoever has just been set down somewhere else. */
  comeAlong(): void {
    this.tether.release();
  }

  /** The suggestion that is being pointed at. */
  get choice(): string | null {
    return this.chosen;
  }

  point(at: string | null): void {
    if (at === this.chosen) return;
    this.chosen = at;
    this.stale = true;
  }

  update(dt: number, eye: Vector3, heading: number): void {
    this.fadeIn -= dt;
    if (this.fadeIn <= 0) this.clear();
    const shown = this.words !== '' || this.visitor !== '' || this.status !== '' || this.choices.length > 0;
    const { material } = this.mesh;
    material.opacity = damp(material.opacity, shown ? 1 : 0, 7, dt);
    this.mesh.visible = material.opacity > 0.01;
    this.follow(eye, this.tether.follow(heading, dt));
    if (this.stale && shown) this.draw();
  }

  private write(text: Partial<Record<'words' | 'visitor' | 'status', string>>): void {
    Object.assign(this, text);
    this.stale = true;
  }

  private follow(eye: Vector3, bearing: number): void {
    this.at.set(eye.x - Math.sin(bearing) * DISTANCE, eye.y - BELOW_EYES, eye.z - Math.cos(bearing) * DISTANCE);
    this.mesh.position.copy(this.at);
    this.mesh.lookAt(eye);
  }

  /** What can be pointed at and picked. */
  private get choices(): readonly string[] {
    return this.helping ? [PUT_AWAY] : this.hints;
  }

  /** Written from the bottom up, so that the plate is only as tall as what is on it. */
  private draw(): void {
    const { pen, choices } = this;
    this.stale = false;
    const { lines, style } = this.set();
    const help = this.helping ? this.lay(HELP_IN_BRIEF, `500 ${HELP_LINES.size}px ${PLAIN}`) : [];
    const heading = this.visitor || this.status;
    const chipsTall = choices.length * (CHIP.height + CHIP.gap);
    const linesTall = lines.length * style.line;
    const helpTall = help.length * HELP_LINES.line + (help.length ? HELP_LINES.gap : 0);
    const top = TALL - PADDING * 2 - chipsTall - linesTall - helpTall - (heading ? HEADING : 0) + (choices.length ? CHIP.gap : 0);
    pen.clearRect(0, 0, WIDE, TALL);
    pen.textBaseline = 'middle';
    this.plate(0, top, WIDE, TALL - top, CUT, COLORS.plate);
    let y = top + PADDING;
    if (heading) {
      this.line(heading, PADDING, y + HEADING * 0.3, `500 30px ${PLAIN}`, this.visitor ? COLORS.lichen : COLORS.soft);
      y += HEADING;
    }
    lines.forEach((text, i) => this.line(text, PADDING, y + style.line * (i + 0.45), `400 ${style.size}px ${TELLING}`, COLORS.mist));
    help.forEach((text, i) => this.line(text, PADDING, y + linesTall + HELP_LINES.line * (i + 0.45), `500 ${HELP_LINES.size}px ${PLAIN}`, COLORS.lantern));
    this.chips = this.placeChips(y + linesTall + helpTall);
    this.chips.forEach((chip) => this.chip(chip));
    this.texture.needsUpdate = true;
  }

  /** Long sentences are set smaller. */
  private set(): { readonly lines: readonly string[]; readonly style: typeof WORDS | typeof SMALL_WORDS } {
    const inSize = (size: number): readonly string[] => this.lay(this.words, `400 ${size}px ${TELLING}`);
    const lines = inSize(WORDS.size);
    return lines.length <= WORDS.most ? { lines, style: WORDS } : { lines: inSize(SMALL_WORDS.size).slice(0, SMALL_WORDS.most), style: SMALL_WORDS };
  }

  private lay(text: string, font: string): readonly string[] {
    this.pen.font = font;
    return wrap(text, WIDE - PADDING * 2, (t) => this.pen.measureText(t).width);
  }

  private placeChips(top: number): readonly Slab[] {
    const { pen, choices } = this;
    pen.font = `500 ${CHIP.size}px ${PLAIN}`;
    return choices.map((text, i) => ({ text, x: PADDING, y: top + i * (CHIP.height + CHIP.gap), width: pen.measureText(text).width + CHIP.inset * 2, height: CHIP.height }));
  }

  private chip({ text, x, y, width, height }: Slab): void {
    const lit = text === this.chosen;
    this.plate(x, y, width, height, CHIP.inset * 0.6, lit ? COLORS.lantern : COLORS.chip);
    this.line(text, x + CHIP.inset, y + height / 2, `500 ${CHIP.size}px ${PLAIN}`, lit ? COLORS.deep : COLORS.mist);
  }

  /** Cut like a plate of the shell. */
  private plate(x: number, y: number, width: number, height: number, cut: number, color: string): void {
    const { pen } = this;
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(x + cut, y);
    [[x + width - cut, y], [x + width, y + height / 2], [x + width - cut, y + height], [x + cut, y + height], [x, y + height / 2]].forEach(([px, py]) => pen.lineTo(px, py));
    pen.closePath();
    pen.fill();
  }

  private line(text: string, x: number, y: number, font: string, color: string): void {
    this.pen.font = font;
    this.pen.fillStyle = color;
    this.pen.fillText(text, x, y, WIDE - x - PADDING);
  }
}
