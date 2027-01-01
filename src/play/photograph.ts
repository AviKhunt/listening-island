import { clamp } from '../shared/math';

interface Size {
  readonly width: number;
  readonly height: number;
}

interface Cut extends Size {
  readonly x: number;
  readonly y: number;
}

/** As wide and as tall as a picture may be, by its other side. Beyond that, whoever gets it sees mostly edges. */
const [WIDEST, TALLEST] = [1.5, 1.6];
/** How much of what is cut off a tall picture goes from the top. */
const FROM_THE_TOP = 0.45;
/** Shares of the height of the picture, or of its width if that is less. */
const MARGIN = 0.045;
const [NAME_SIZE, ADDRESS_SIZE] = [0.042, 0.027];
const SHADE = { begins: 0.74, colour: '8 20 28', strength: 0.72 } as const;
/** The one that the page uses for what is told. */
export const NAME_FONT = '"Inknut Antiqua", serif';
const [NAME_COLOUR, ADDRESS_COLOUR] = ['#eef4ea', 'rgb(238 244 234 / 0.82)'];

/** What should be on it: the turtle, which is this far from the left, and perhaps something at the top in the stars. */
export interface Subject {
  readonly middle: number;
  readonly keepsTop: boolean;
}

/** Which part of the screen goes onto the picture. */
export function cutOut({ width, height }: Size, middle: number, keepsTop = false): Cut {
  const [w, h] = [Math.min(width, Math.round(height * WIDEST)), Math.min(height, Math.round(width * TALLEST))];
  return { x: Math.round(clamp(middle - w / 2, 0, width - w)), y: keepsTop ? 0 : Math.round((height - h) * FROM_THE_TOP), width: w, height: h };
}

/** Copies what has just been drawn, with the name of the place and where to find it written underneath. */
export function photograph(screen: HTMLCanvasElement, { middle, keepsTop }: Subject, address: string): HTMLCanvasElement {
  const cut = cutOut(screen, middle, keepsTop);
  const picture = document.createElement('canvas');
  [picture.width, picture.height] = [cut.width, cut.height];
  const c = picture.getContext('2d');
  if (!c) throw new Error('This browser has no room for a picture.');
  c.drawImage(screen, cut.x, cut.y, cut.width, cut.height, 0, 0, cut.width, cut.height);
  sign(c, cut, address);
  return picture;
}

function sign(c: CanvasRenderingContext2D, { width, height }: Size, address: string): void {
  const unit = Math.min(width, height);
  const margin = unit * MARGIN;
  const shade = c.createLinearGradient(0, height * SHADE.begins, 0, height);
  shade.addColorStop(0, `rgb(${SHADE.colour} / 0)`);
  shade.addColorStop(1, `rgb(${SHADE.colour} / ${SHADE.strength})`);
  c.fillStyle = shade;
  c.fillRect(0, height * SHADE.begins, width, height);
  c.textBaseline = 'alphabetic';
  c.fillStyle = NAME_COLOUR;
  c.font = `500 ${unit * NAME_SIZE}px ${NAME_FONT}`;
  c.fillText('Listening Island', margin, height - margin);
  c.textAlign = 'right';
  c.fillStyle = ADDRESS_COLOUR;
  c.font = `400 ${unit * ADDRESS_SIZE}px "Alegreya Sans", sans-serif`;
  c.fillText(address, width - margin, height - margin);
}
