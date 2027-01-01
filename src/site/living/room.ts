/** Something that lies on the page, in pixels from the upper left corner of the screen. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface Room {
  /** Where the middle of the free part is, as shares of the screen from its middle. To the right and up are positive. */
  readonly aside: number;
  readonly above: number;
  /** The free part, as shares of the width of the screen. */
  readonly from: number;
  readonly to: number;
}

type Screen = Pick<Box, 'width' | 'height'>;

/** Less than this share of the width is no room for a turtle. */
const ENOUGH = 0.34;
/** It is looked at from a little below its eyes, so above a text it needs to be moved less than half way. */
const UP = 0.62;
const HIGHEST = 0.3;
/** With nothing in its way it stands a little to the right, as in every other picture of it. */
export const ALONE: Room = { aside: 0.12, above: 0, from: 0.29, to: 0.83 };

/** Where there is room beside or above what somebody is reading. */
export function roomBeside(text: Box | null, { width, height }: Screen): Room {
  if (!text) return width > height ? ALONE : { ...ALONE, aside: 0, from: 0, to: 1 };
  const [begins, ends] = [text.left / width, (text.left + text.width) / width];
  if (Math.max(begins, 1 - ends) < ENOUGH) {
    const free = Math.min(Math.max(text.top, 0), height) / height;
    return { aside: 0, above: Math.min(HIGHEST, (0.5 - free / 2) * UP), from: 0, to: 1 };
  }
  const [from, to] = begins > 1 - ends ? [0, begins] : [ends, 1];
  return { aside: (from + to) / 2 - 0.5, above: 0, from, to };
}

/** Asleep, the island keeps the place beside the title that it has on its own page. An upright screen has the title above it and the button below. */
export const besideTitle = ({ width, height }: Screen): Pick<Room, 'aside' | 'above'> | null => (width > height ? null : { aside: (-0.068 * height) / width, above: -0.01 });

/** What somebody is reading: whatever lies across the middle of the screen, or comes closest to it. Nothing if it is all far away. */
export function readNow(texts: readonly Box[], { height }: Screen): number | null {
  const middle = height / 2;
  const distances = texts.map(({ top, height: tall }) => Math.max(top - middle, middle - (top + tall), 0));
  const nearest = Math.min(Infinity, ...distances);
  return nearest < height * 0.42 ? distances.indexOf(nearest) : null;
}
