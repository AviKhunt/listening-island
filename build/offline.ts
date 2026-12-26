import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { build, type Plugin } from 'vite';
import { LIST, type Program, type ProgramFile } from '../src/offline/program.ts';

const WORKER = 'sw.js';
const FILMS = /\.(?:mp4|webm)$/;
/** For other sites, for whoever is lost, and for the copy itself. */
const NOT_NEEDED: ReadonlySet<string> = new Set(['cover.jpg', '404.html', WORKER, LIST]);

/** Long enough that two versions of a page never share one. */
const MARK_LENGTH = 12;

/** A page is asked for by the name of its folder. */
const asAsked = (file: ProgramFile): ProgramFile => ({ ...file, path: file.path.replace(/(^|\/)index\.html$/, '$1') || './' });
/** The name of an asset says which version it is. */
const isAsset = ({ path }: ProgramFile): boolean => path.startsWith('assets/');

/** Sorts what was built into what an offline copy needs. */
export function listProgram(built: readonly ProgramFile[]): Program {
  const needed = built.filter(({ path }) => !FILMS.test(path) && !NOT_NEEDED.has(path));
  return { files: needed.filter(isAsset).map(({ path, bytes }) => ({ path, bytes })), pages: needed.filter((file) => !isAsset(file)).map(asAsked) };
}

export async function filesIn(folder: string): Promise<readonly ProgramFile[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name)).sort();
  return Promise.all(
    files.map(async (file) => {
      const contents = await readFile(file);
      const mark = createHash('sha256').update(contents).digest('hex').slice(0, MARK_LENGTH);
      return { path: relative(folder, file).split(sep).join('/'), bytes: contents.length, mark };
    }),
  );
}

/** Adds what an offline copy needs to the finished site: the program that answers without a connection, and the list of files to keep. */
export function offline(): Plugin {
  let folder = '';
  return {
    name: 'offline',
    apply: 'build',
    configResolved: ({ root, build: { outDir } }) => void (folder = join(root, outDir)),
    async closeBundle() {
      // On its own and in one piece, because it has to lie beside the front page and may not load anything else.
      await build({
        configFile: false,
        logLevel: 'warn',
        publicDir: false,
        build: { outDir: folder, emptyOutDir: false, target: 'es2023', rolldownOptions: { input: 'src/offline/service.worker.ts', output: { format: 'iife', entryFileNames: WORKER } } },
      });
      await writeFile(join(folder, LIST), JSON.stringify(listProgram(await filesIn(folder))));
    },
  };
}
