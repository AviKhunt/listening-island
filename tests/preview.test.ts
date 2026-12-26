import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { fromTheTop, linkPreview } from '../vite.config';

const inPage = (page: string, name: string): string | undefined => readFileSync(page, 'utf8').match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1];
const added = linkPreview('mossback.example', '/').map(({ attrs }) => [attrs?.property, attrs?.content] as const);
const byBuild = Object.fromEntries(added);

/** Width and height as they stand in the file itself. */
function sizeOf(jpeg: Buffer): readonly [number, number] {
  for (let at = 2; at < jpeg.length; at += 2 + jpeg.readUInt16BE(at + 2)) {
    const marker = jpeg.readUInt16BE(at);
    if (marker >= 0xffc0 && marker <= 0xffc2) return [jpeg.readUInt16BE(at + 7), jpeg.readUInt16BE(at + 5)];
  }
  throw new Error('No size found');
}

describe('what a shared link shows', () => {
  test.each(['index.html', 'play/index.html'])('%s: a title and a sentence, beside a large picture', (page) => {
    expect(inPage(page, 'og:title')).toMatch(/^Listening Island/);
    expect(inPage(page, 'description')).toContain(inPage(page, 'og:description')?.split('. ')[0]);
    expect(inPage(page, 'twitter:card')).toBe('summary_large_image');
  });

  test('the whole address of the picture, once the host has given the site one', () => {
    expect(byBuild['og:url']).toBe('https://mossback.example/');
    expect(byBuild['og:image']).toBe('https://mossback.example/cover.jpg');
    expect(linkPreview('mossback.example', '/play/')[0].attrs?.content).toBe('https://mossback.example/play/');
  });

  test('the true size of the picture and what it shows, after its address, where they belong', () => {
    const [width, height] = sizeOf(readFileSync('public/cover.jpg'));
    expect([byBuild['og:image:width'], byBuild['og:image:height']]).toEqual([String(width), String(height)]);
    expect(byBuild['og:image:alt']).toBeTruthy();
    expect(added.map(([property]) => property).indexOf('og:image')).toBeLessThan(added.findIndex(([property]) => property === 'og:image:width'));
  });

  test('no picture rather than a broken one while the address is unknown', () => {
    expect(linkPreview(undefined, '/')).toEqual([]);
    expect(linkPreview('', '/')).toEqual([]);
  });

  test('a page that is shown at any address asks for its files from the top', () => {
    expect(fromTheTop('<link href="./assets/site.css"><a href="../">')).toBe('<link href="/assets/site.css"><a href="../">');
  });
});
