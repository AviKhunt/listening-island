/** One file the site is made of. */
export interface ProgramFile {
  /** Where it is, seen from the front page. */
  readonly path: string;
  readonly bytes: number;
  /** Changes with the contents, for a file whose name does not. */
  readonly mark?: string;
}

/** Everything the site needs to run without a connection. The build writes this list. */
export interface Program {
  /** Files with a new name whenever their contents change. */
  readonly files: readonly ProgramFile[];
  /** Pages, icons and whatever else always has the same address. */
  readonly pages: readonly ProgramFile[];
}

/** Where the build leaves the list. */
export const LIST = 'program.json';

/** Only what lies inside the site itself. */
const INSIDE = /^(?!.*\.\.)(?!\/)[\w./-]*$/;

function isFile(value: unknown): value is ProgramFile {
  const { path, bytes, mark } = (value ?? {}) as Partial<Record<string, unknown>>;
  const isMarked = mark === undefined || typeof mark === 'string';
  return typeof path === 'string' && INSIDE.test(path) && typeof bytes === 'number' && bytes >= 0 && isMarked;
}

/** Checks a list before anything in it is fetched. */
export function readProgram(value: unknown): Program {
  const { files, pages } = (value ?? {}) as Partial<Record<string, unknown>>;
  const whole = [files, pages].every((part) => Array.isArray(part) && part.every(isFile));
  if (!whole) throw new Error('The list of files is not what it should be.');
  return { files, pages } as Program;
}

export const sizeOf = ({ files, pages }: Program): number => [...files, ...pages].reduce((sum, { bytes }) => sum + bytes, 0);
