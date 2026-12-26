/** Something written on a board, and the space it takes up. */
export interface Slab {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Breaks text into lines no wider than `width`, as far as its words allow. */
export function wrap(text: string, width: number, measure: (text: string) => number): readonly string[] {
  const words = text.split(/\s+/).filter(Boolean);
  return words.reduce<readonly string[]>((lines, word) => {
    const last = lines.at(-1);
    const longer = last === undefined ? word : `${last} ${word}`;
    return last !== undefined && measure(longer) <= width ? [...lines.slice(0, -1), longer] : [...lines, word];
  }, []);
}

export const slabAt = (slabs: readonly Slab[], x: number, y: number): Slab | null =>
  slabs.find((s) => x >= s.x && x <= s.x + s.width && y >= s.y && y <= s.y + s.height) ?? null;
