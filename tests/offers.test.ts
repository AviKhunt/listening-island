// @vitest-environment happy-dom
import { describe, expect, test, vi } from 'vitest';
import { Offers } from '../src/app/offers';
import type { HelperState } from '../src/shared/helper';
import type { ModelName } from '../src/shared/models';
import { Herald } from '../src/ui/herald';
import { Notice } from '../src/ui/notice';

const setUp = (states: Partial<Record<ModelName, HelperState>> = {}, blocked: string | null = null) => {
  const fetch = vi.fn(async () => true);
  const view = () => (['voice', 'hearing', 'instinct', 'mind'] as const).map((name) => ({ name, title: name, detail: '', progress: 0, state: states[name] ?? 'off', blocked: name === 'mind' ? blocked : null }));
  const notice = new Notice(new Herald());
  const megabytesFor = (name: ModelName): number => ({ voice: 42, hearing: 67, instinct: 24, mind: states.instinct === 'ready' ? 764 : 788 })[name];
  return { offers: new Offers({ view, fetch, megabytesFor }, notice), notice, fetch, says: () => (notice.waiting ? (notice.element.textContent ?? '') : '') };
};
const answer = (notice: Notice, label: RegExp): void => [...notice.element.querySelectorAll('button')].find((b) => label.test(b.textContent ?? ''))?.click();

describe('suggesting downloads', () => {
  test('the voice comes first, once, and only if it could be heard', () => {
    const { offers, notice, fetch, says } = setUp();
    offers.make(false);
    expect(says()).toBe('');
    offers.make(true);
    expect(says()).toContain('42 MB');
    answer(notice, /Not now/);
    offers.make(true);
    expect(says()).toBe('');
    expect(fetch).not.toHaveBeenCalled();
  });

  test('the language model is only mentioned after a question Mossback could not answer', () => {
    const { offers, notice, fetch, says } = setUp({ voice: 'ready' });
    offers.make(true);
    expect(says()).toBe('');
    offers.puzzled();
    offers.make(true);
    expect(says()).toContain('788 MB');
    answer(notice, /Download/);
    expect(fetch).toHaveBeenCalledWith('mind');
  });

  test('says how much is really still to come', () => {
    const { offers, says } = setUp({ voice: 'ready', instinct: 'ready' });
    offers.puzzled();
    offers.make(true);
    expect(says()).toContain('764 MB');
  });

  test('never two at once', () => {
    const { offers, notice, says } = setUp();
    offers.puzzled();
    offers.make(true);
    offers.make(true);
    expect(says()).toContain('42 MB');
    answer(notice, /Not now/);
    offers.make(true);
    expect(says()).toContain('788 MB');
  });

  test('never what this device cannot run', () => {
    const { offers, says } = setUp({ voice: 'ready' }, 'Needs a computer.');
    offers.puzzled();
    offers.make(true);
    expect(says()).toBe('');
  });

  test('never over the numbers for help, and not lost because of them', () => {
    const { offers, notice, says } = setUp();
    notice.help();
    offers.make(true);
    expect(says()).toContain('988');
    answer(notice, /Close/);
    offers.make(true);
    expect(says()).toContain('42 MB');
  });
});

describe('the first visit', () => {
  test('begins with one short tip, and it is not repeated', () => {
    const { offers, notice } = setUp();
    offers.introduce();
    expect(notice.element.textContent).toContain('likes to be stroked');
    notice.show('Something else.');
    offers.introduce();
    expect(notice.element.textContent).toBe('Something else.');
  });

  test('has no tip while something more important is waiting', () => {
    const { offers, notice } = setUp();
    notice.help();
    offers.introduce();
    expect(notice.element.textContent).toContain('988');
  });
});
