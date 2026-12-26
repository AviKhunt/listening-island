import { describe, expect, test } from 'vitest';
import { chooseQuality, QUALITIES, sharpness, type Device } from '../src/app/quality';
import { Env } from '../src/render/env';
import { createGround } from '../src/world/ground';

const laptop: Device = { headset: false, touch: false, cores: 12, gpu: 'ANGLE (Apple, Apple M3 Pro)' };

describe('how much work a device is given', () => {
  test.each<[string, Partial<Device>, string]>([
    ['a strong laptop', {}, 'high'],
    ['a gaming PC', { gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070)' }, 'high'],
    ['an office laptop', { gpu: 'ANGLE (Intel, Intel(R) UHD Graphics 620)', cores: 8 }, 'medium'],
    ['an old machine with few cores', { cores: 4 }, 'medium'],
    ['an iPhone', { touch: true, cores: 6, gpu: 'Apple GPU' }, 'medium'],
    ['an Android phone', { touch: true, cores: 8, gpu: 'Adreno (TM) 740' }, 'low'],
    ['a browser without a graphics card', { gpu: 'Google SwiftShader' }, 'simple'],
    ['a remote desktop', { gpu: 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)' }, 'simple'],
    ['a standalone headset', { headset: true, touch: false, cores: 6, gpu: 'Adreno (TM) 740' }, 'headset'],
  ])('%s', (_, device, quality) => {
    expect(chooseQuality({ ...laptop, ...device })).toBe(quality);
  });
});

describe('how much there is to draw', () => {
  test('each step down is lighter in every way that counts', () => {
    const { high, medium, low, simple } = QUALITIES;
    [[high, medium], [medium, low], [low, simple]].forEach(([more, less]) => {
      (['pixels', 'meadow', 'turf', 'shadowSize', 'drift', 'mesh', 'leaves'] as const).forEach((what) => expect(less[what], `${what} from ${more.name} to ${less.name}`).toBeLessThanOrEqual(more[what]));
      expect(less.pixels).toBeLessThan(more.pixels);
      expect(less.shadowsEvery).toBeGreaterThanOrEqual(more.shadowsEvery);
      expect(less.detail).toBeGreaterThan(more.detail);
    });
  });

  test('the ground keeps its outline with a fraction of the triangles', () => {
    const [whole, rough] = [1, 0.2].map((share) => createGround(new Env(), share).geometry);
    const triangles = (g: typeof whole): number => (g.index?.count ?? 0) / 3;
    expect(triangles(rough) / triangles(whole)).toBeCloseTo(0.2, 1);
    [whole, rough].forEach((g) => g.computeBoundingBox());
    (['x', 'z'] as const).forEach((side) => expect(rough.boundingBox?.max[side]).toBeCloseTo(whole.boundingBox?.max[side] ?? 0, 0));
  });
});

describe('how sharp the picture is', () => {
  test('small screens are drawn as sharp as they can show', () => {
    expect(sharpness(QUALITIES.medium, { width: 390, height: 844, ratio: 2 })).toBe(2);
  });

  test('large screens share out the same number of pixels', () => {
    const wide = { width: 2560, height: 1440, ratio: 2 };
    const ratio = sharpness(QUALITIES.high, wide);
    expect(ratio).toBeLessThan(2);
    expect(wide.width * wide.height * ratio ** 2).toBeCloseTo(QUALITIES.high.pixels, -2);
  });

  test('a window with no size does not break it', () => {
    expect(sharpness(QUALITIES.high, { width: 0, height: 0, ratio: 1 })).toBe(1);
  });
});
