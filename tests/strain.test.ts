// @vitest-environment happy-dom
import { describe, expect, test, vi } from 'vitest';
import { chooseQuality, lighter, type Device } from '../src/app/quality';
import { Strain } from '../src/app/strain';
import { sorry } from '../src/ui/sorry';

const laptop: Device = { headset: false, touch: false, cores: 12, gpu: 'ANGLE (Apple, Apple M3 Pro)' };
const shelf = () => {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
};

describe('after the graphics card has given up', () => {
  test.each([['high', 'medium'], ['medium', 'low'], ['low', 'simple'], ['simple', 'simple'], ['headset', 'headset']] as const)('%s becomes %s', (before, after) => {
    expect(lighter(before)).toBe(after);
  });

  test('the next page is lighter than the one that failed', () => {
    const tab = shelf();
    expect(new Strain(tab).ease(chooseQuality(laptop))).toBe('high');
    new Strain(tab).gaveUp('high');
    expect(new Strain(tab).ease(chooseQuality(laptop))).toBe('medium');
    new Strain(tab).gaveUp('medium');
    expect(new Strain(tab).ease(chooseQuality(laptop))).toBe('low');
  });

  test('a device that was given little to begin with is never given more', () => {
    const tab = shelf();
    new Strain(tab).gaveUp('high');
    expect(new Strain(tab).ease('low')).toBe('low');
    expect(new Strain(tab).ease('headset')).toBe('headset');
  });

  test('a browser with no room left to remember it carries on all the same', () => {
    const full = { ...shelf(), setItem: () => { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); } };
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(() => new Strain(full).gaveUp('high')).not.toThrow();
  });

  test('nonsense left in storage changes nothing', () => {
    const tab = shelf();
    tab.setItem('mossback.strain', '{"constructor":1}');
    expect(new Strain(tab).ease('high')).toBe('high');
    expect(new Strain(tab).recent).toBe(false);
  });
});

describe('the page without an island', () => {
  test('says what to do when drawing worked until a moment ago', () => {
    const reload = vi.fn();
    const page = sorry(true, reload);
    expect(page.textContent).toContain('run out of room');
    expect(page.textContent).toContain('Close');
    page.querySelector('button')?.click();
    expect(reload).toHaveBeenCalledOnce();
  });

  test('says what it needs when drawing never worked', () => {
    expect(sorry(false, vi.fn()).textContent).toContain('WebGL 2');
  });
});
