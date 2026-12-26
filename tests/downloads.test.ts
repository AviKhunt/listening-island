// @vitest-environment happy-dom
import { describe, expect, test, vi } from 'vitest';
import { Downloads, type AbilityView } from '../src/ui/downloads';

const row = (facts: Partial<AbilityView> = {}): AbilityView => ({ name: 'program', title: 'Open without the internet', detail: 'Keeps it here.', state: 'off', progress: 0, blocked: null, ...facts });

function start() {
  const events = { fetch: vi.fn(), tell: vi.fn() };
  const downloads = new Downloads(events);
  downloads.show([row()]);
  return { downloads, events };
}

describe('the list of downloads', () => {
  test('shows a size as soon as it is known, without calling that news', () => {
    const { downloads, events } = start();
    downloads.show([row({ detail: '32 MB. Keeps it here.' })]);
    expect(downloads.element.textContent).toContain('32 MB');
    expect(events.tell).not.toHaveBeenCalled();
  });

  test('says when something has arrived', () => {
    const { downloads, events } = start();
    downloads.show([row({ state: 'loading' })]);
    downloads.show([row({ state: 'ready' })]);
    expect(events.tell.mock.calls).toEqual([['Downloading: Open without the internet.'], ['Open without the internet: ready.']]);
  });

  test('does not call it news when something turns out to have been here all along', () => {
    const { downloads, events } = start();
    downloads.show([row({ state: 'ready' })]);
    expect(downloads.element.textContent).toContain('Ready');
    expect(events.tell).not.toHaveBeenCalled();
    downloads.show([row({ state: 'off' })]);
    expect(events.tell, 'but it is when it goes').toHaveBeenCalledExactlyOnceWith('Open without the internet: not downloaded.');
  });

  test('only moves the bar while something arrives', () => {
    const { downloads } = start();
    downloads.show([row({ state: 'loading', progress: 0.1 })]);
    const bar = downloads.element.querySelector('progress');
    downloads.show([row({ state: 'loading', progress: 0.6 })]);
    expect(downloads.element.querySelector('progress')).toBe(bar);
    expect(bar?.value).toBe(0.6);
  });
});
