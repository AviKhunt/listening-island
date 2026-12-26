import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { filesIn, listProgram } from '../build/offline';
import { readProgram } from '../src/offline/program';

const BUILT = [
  { path: 'index.html', bytes: 9 }, { path: 'play/index.html', bytes: 2 }, { path: 'privacy/index.html', bytes: 3 }, { path: '404.html', bytes: 1 },
  { path: 'favicon.svg', bytes: 1 }, { path: 'cover.jpg', bytes: 80 }, { path: 'sw.js', bytes: 4 }, { path: 'program.json', bytes: 5 }, { path: 'manifest.webmanifest', bytes: 1 },
  { path: 'assets/play-a1.js', bytes: 900 }, { path: 'assets/film-b2.mp4', bytes: 9_000_000 }, { path: 'assets/snow-c3.webp', bytes: 150 },
];

describe('the list of what an offline copy needs', () => {
  const program = listProgram(BUILT);

  test('keeps files that never change apart from pages that do', () => {
    expect(program.files.map(({ path }) => path)).toEqual(['assets/play-a1.js', 'assets/snow-c3.webp']);
    expect(program.pages.map(({ path }) => path)).toEqual(['./', 'play/', 'privacy/', 'favicon.svg', 'manifest.webmanifest']);
  });

  test('leaves out films and whatever a visitor never asks for', () => {
    const paths = [...program.files, ...program.pages].map(({ path }) => path).join(' ');
    expect(paths).not.toMatch(/mp4|cover|404|sw\.js|program\.json/);
  });

  test('is one that the page accepts', () => {
    expect(readProgram(JSON.parse(JSON.stringify(program)))).toEqual(program);
  });
});

describe('the list of a finished site', () => {
  let folder = '';
  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'mossback-'));
    await mkdir(join(folder, 'assets'));
    await mkdir(join(folder, 'privacy'));
    await writeFile(join(folder, 'assets/play-a1.js'), 'let a;');
  });
  afterAll(async () => rm(folder, { recursive: true }));

  const listWith = async (page: string) => {
    await writeFile(join(folder, 'privacy/index.html'), page);
    return listProgram(await filesIn(folder));
  };

  test('says how large everything is', async () => {
    const { files, pages } = await listWith('24 December');
    expect(files).toEqual([{ path: 'assets/play-a1.js', bytes: 6 }]);
    expect(pages).toMatchObject([{ path: 'privacy/', bytes: 11 }]);
  });

  test('changes with a page, even if the page is as long as before', async () => {
    const before = await listWith('24 December');
    expect(await listWith('25 December')).not.toEqual(before);
    expect(await listWith('24 December')).toEqual(before);
    expect(readProgram(before)).toEqual(before);
  });
});
