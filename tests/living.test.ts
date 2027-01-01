// @vitest-environment happy-dom
import { describe, expect, test, vi } from 'vitest';
import { lightOf } from '../src/app/website';
import { canLive, nameOfGpu, type LivingFacts } from '../src/site/living/able';
import { MOODS, paint } from '../src/site/living/moods';
import { initialWorld } from '../src/world/state';
import { ALONE, besideTitle, readNow, roomBeside, type Box } from '../src/site/living/room';

const MAC: LivingFacts = { gpu: 'Apple M3 Pro', touch: false, cores: 12, memory: 8, calm: false, wanted: null };
const CHROME = 'Mozilla/5.0 (Macintosh) Chrome/159';

describe('whether the island lives behind the page', () => {
  test.each([
    ['a computer', {}], ['a phone', { gpu: 'Apple GPU', touch: true, cores: 6, memory: null }], ['a modest laptop', { gpu: 'Intel(R) UHD Graphics 620', cores: 4 }], ['whoever asks for it', { calm: true, wanted: 'live' }],
  ])('yes on %s', (_, more) => expect(canLive({ ...MAC, ...more }, CHROME)).toBe(true));

  test.each([
    ['without a graphics card', { gpu: null }], ['when it is drawn by the processor', { gpu: 'Google SwiftShader' }], ['for somebody who wants it calm, or saves data', { calm: true }],
    ['with very little memory', { memory: 2 }], ['for whoever asks for pictures', { wanted: 'pictures' }], ['without a graphics card, even if asked for', { gpu: null, wanted: 'live' }],
  ])('not %s', (_, more) => expect(canLive({ ...MAC, ...more }, CHROME)).toBe(false));

  test('asks the graphics card for its name, and lets go of it again', () => {
    const loseContext = vi.fn();
    const extensions: Readonly<Record<string, object>> = { WEBGL_debug_renderer_info: { UNMASKED_RENDERER_WEBGL: 1 }, WEBGL_lose_context: { loseContext } };
    const card = (known: boolean) => ({ RENDERER: 2, getExtension: (name: string) => (known || name === 'WEBGL_lose_context' ? extensions[name] : null), getParameter: (what: number) => (what === 1 ? 'Apple M3 Pro' : 'WebKit WebGL') });
    const canvas = (gl: object | null) => ({ getContext: () => gl }) as unknown as HTMLCanvasElement;
    expect(nameOfGpu(canvas(card(true)))).toBe('Apple M3 Pro');
    expect(nameOfGpu(canvas(card(false)))).toBe('WebKit WebGL');
    expect(loseContext).toHaveBeenCalledTimes(2);
    expect(nameOfGpu(canvas(null)), 'without one').toBeNull();
  });

  test('not in the browser of a headset, which draws everything twice', () => expect(canLive(MAC, 'OculusBrowser/40 Quest 3')).toBe(false));
});

describe('finding room for it', () => {
  const SCREEN = { width: 1440, height: 860 };
  const PHONE = { width: 390, height: 800 };
  const box = (left: number, top: number, width: number, height: number): Box => ({ left, top, width, height });

  test('it goes to the side where nothing is written', () => {
    const right = roomBeside(box(50, 100, 600, 600), SCREEN);
    expect(right.aside).toBeGreaterThan(0.15);
    expect([right.from, right.to]).toEqual([650 / 1440, 1]);
    const left = roomBeside(box(790, 100, 600, 600), SCREEN);
    expect(left.aside).toBeLessThan(-0.15);
    expect([left.from, left.to]).toEqual([0, 790 / 1440]);
  });

  test('on a phone it looks over the text instead, and never leaves the screen', () => {
    const over = roomBeside(box(16, 380, 358, 700), PHONE);
    expect(over.aside).toBe(0);
    expect(over.above).toBeGreaterThan(0.1);
    expect(roomBeside(box(16, -200, 358, 1200), PHONE).above).toBeLessThanOrEqual(0.3);
    expect([over.from, over.to]).toEqual([0, 1]);
  });

  test('with nothing in its way it stands where it is best seen', () => {
    expect(roomBeside(null, SCREEN)).toEqual(ALONE);
    expect(roomBeside(null, PHONE).aside).toBe(0);
  });

  test('asleep, it leaves the title alone', () => {
    expect(besideTitle(SCREEN), 'as on its own page').toBeNull();
    expect(Math.abs(besideTitle(PHONE)?.above ?? 1)).toBeLessThan(0.05);
  });

  test('makes room for what lies in the middle of the screen', () => {
    const texts = [box(0, -700, 600, 500), box(0, 250, 600, 500), box(0, 1100, 600, 500)];
    expect(readNow(texts, SCREEN)).toBe(1);
    expect(readNow([box(0, 860, 600, 500)], SCREEN)).toBeNull();
    expect(readNow([], SCREEN)).toBeNull();
  });
});

describe('the colours of the page', () => {
  const light = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const contrast = (a: string, b: string): number => {
    const [dark, bright] = [light(a), light(b)].sort((x, y) => x - y);
    return (bright! + 0.05) / (dark! + 0.05);
  };

  test.each(Object.entries(MOODS))('everything can be read at %s', (_, { plate, ink, soft, accent, on }) => {
    expect(contrast(plate, ink)).toBeGreaterThan(9);
    expect(contrast(plate, soft)).toBeGreaterThan(6);
    expect(contrast(accent, on)).toBeGreaterThan(6);
    expect(contrast(plate, accent), 'a button can be told from what it lies on').toBeGreaterThan(3);
  });

  test('snow is bright by day, and not at night', () => {
    expect(lightOf({ ...initialWorld, hour: 12, weather: 'snow' })).toBe('snow');
    expect(lightOf({ ...initialWorld, hour: 23, weather: 'snow' })).toBe('night');
    expect(lightOf({ ...initialWorld, realm: 'sea', weather: 'snow' })).toBe('sea');
  });

  test('change with the sky', () => {
    const page = document.createElement('div');
    paint(page, 'space');
    expect(page.style.getPropertyValue('--on-page-plate')).toBe(MOODS.space.plate);
    const set = vi.spyOn(page.style, 'setProperty');
    paint(page, 'space');
    expect(set, 'nothing happens while the sky stays the same').not.toHaveBeenCalled();
    paint(page, 'day');
    expect(page.style.getPropertyValue('--on-page-plate')).toBe(MOODS.day.plate);
  });
});
