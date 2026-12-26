/** Makes text fit to be said aloud: no stage directions, markup or emoji. */
export function spoken(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*[^*]*\*/g, ' ')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/^\s*(?:mossback|turtle)\s*:/i, ' ')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[*_#`~<>|]+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?…])/g, '$1')
    .trim();
}

const TITLES = /\b(?:mr|mrs|ms|dr|st|vs|etc|no)\.$/i;
/** Something that ends a sentence, then space. An ellipsis only counts when what follows starts afresh. */
const END = /[.!?…]+["'”’)]*(?=\s)/g;

/** Cuts a growing stream of words into sentences, so speech can begin before the thought is finished. */
export class SentenceStream {
  private rest = '';
  private count = 0;

  constructor(private readonly limit: number) {}

  get full(): boolean {
    return this.count >= this.limit;
  }

  push(chunk: string): string[] {
    this.rest += chunk;
    const out: string[] = [];
    while (!this.full) {
      const cut = this.findEnd();
      if (cut < 0) break;
      const sentence = spoken(this.rest.slice(0, cut));
      this.rest = this.rest.slice(cut);
      if (!/\p{L}|\d/u.test(sentence)) continue;
      out.push(sentence);
      this.count++;
    }
    return out;
  }

  /** A thought that stopped half-way is dropped, unless it is all there is. */
  finish(): string[] {
    const last = this.count > 0 && !/[.!?…]["'”’)]*\s*$/.test(this.rest) ? '' : spoken(this.rest);
    this.rest = '';
    if (this.full || !/\p{L}|\d/u.test(last)) return [];
    this.count++;
    return [/[.!?…]["'”’)]*$/.test(last) ? last : `${last}.`];
  }

  private findEnd(): number {
    const line = this.rest.search(/\S\s*\n/);
    for (const match of this.rest.matchAll(END)) {
      const at = match.index + match[0].length;
      const before = this.rest.slice(0, at);
      if (TITLES.test(before)) continue;
      const trailing = /(?:…|\.\.\.)["'”’)]*$/.test(before);
      const next = this.rest.slice(at).match(/\S/)?.[0];
      if (trailing && (next === undefined || /\p{Ll}/u.test(next))) continue;
      return line >= 0 && line + 1 < at ? line + 1 : at;
    }
    return line >= 0 ? line + 1 : -1;
  }
}

const ALL = 1000;

/** Cuts finished text into sentences. */
export function sentencesOf(text: string): string[] {
  const stream = new SentenceStream(ALL);
  return [...stream.push(text), ...stream.finish()];
}
