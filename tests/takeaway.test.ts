// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { Takeaway, type Room } from '../src/site/takeaway';
import type { AbilityView } from '../src/ui/downloads';

const row = (state: AbilityView['state'], name: AbilityView['name'] = 'voice'): AbilityView => ({ name, title: 'Speak in words', detail: '42 MB.', state, progress: 0.4, blocked: null });

type Pretend = { -readonly [K in keyof Room]: Room[K] };
const roomWith = (facts: Partial<Room>): Pretend => ({
  view: () => [row('off')], megabytes: 929, share: 0, busy: false, complete: false, empty: true, removable: facts.empty === false,
  look: vi.fn(async () => undefined), fetch: vi.fn(async () => true), fetchAll: vi.fn(async () => undefined), clear: vi.fn(async () => undefined), ...facts,
});

let all: HTMLElement;
let list: HTMLElement;
beforeEach(() => {
  all = document.createElement('div');
  list = document.createElement('div');
  document.body.replaceChildren(all, list);
});
const open = (room: Room, keep = vi.fn(async () => undefined)) => {
  const takeaway = new Takeaway({ all, list }, room, keep);
  takeaway.refresh();
  return { takeaway, keep };
};
const main = (): HTMLButtonElement | null => all.querySelector('button.scute-main');
const buttonCalled = (words: RegExp): HTMLButtonElement | undefined => [...all.querySelectorAll('button')].find((b) => !b.hidden && words.test(b.textContent ?? ''));

describe('taking the island with you', () => {
  test('one button downloads everything, and says how much that is', () => {
    const room = roomWith({});
    const { keep } = open(room);
    expect(main()?.textContent).toBe('Download everything, 929 MB');
    main()?.click();
    expect(room.fetchAll).toHaveBeenCalledOnce();
    expect(keep, 'asks the browser not to throw it away').toHaveBeenCalledOnce();
  });

  test('is there from the start, before anybody has looked what is here', () => {
    new Takeaway({ all, list }, roomWith({}), async () => undefined);
    const shown = [...all.querySelectorAll<HTMLElement>('button, a')].filter((control) => !control.hidden);
    expect(shown.map((control) => control.textContent)).toEqual(['Download everything, 929 MB']);
    expect(list.querySelectorAll('li')).toHaveLength(1);
  });

  test('only the rest is offered once a part is here', () => {
    open(roomWith({ megabytes: 764, empty: false, share: 0.2 }));
    expect(main()?.textContent).toBe('Download the rest, 764 MB');
  });

  test('does not promise a size that nobody knows', () => {
    open(roomWith({ megabytes: 0, empty: false }));
    expect(main()?.textContent).toBe('Download the rest');
    open(roomWith({ megabytes: 0, empty: false, view: () => [row('failed')] }));
    expect(main()?.textContent).toBe('Try again');
  });

  test('fills up while it downloads, and cannot be started twice', () => {
    const room = roomWith({ busy: true, share: 0.127, view: () => [row('loading')] });
    open(room);
    expect(main()?.textContent).toBe('Downloading, 12 %');
    expect(main()?.style.getPropertyValue('--level')).toBe('0.127');
    main()?.click();
    expect(room.fetchAll).not.toHaveBeenCalled();
  });

  test('stays the same button while it fills, so that the keyboard keeps its place', () => {
    const room = roomWith({});
    const { takeaway } = open(room);
    const button = main();
    button?.focus();
    Object.assign(room, { busy: true, share: 0.5 });
    takeaway.refresh();
    expect(main()).toBe(button);
    expect(document.activeElement).toBe(button);
  });

  test('says what to do when a part did not arrive', () => {
    open(roomWith({ megabytes: 67, empty: false, view: () => [row('ready'), row('failed', 'hearing')] }));
    expect(main()?.textContent).toBe('Try again, 67 MB left');
    expect(all.textContent).toContain('Check your connection and the free space');
  });

  test('leads to the island when all of it is here', () => {
    open(roomWith({ megabytes: 0, share: 1, complete: true, empty: false, view: () => [row('ready')] }));
    expect(main()?.hidden ?? true).toBe(true);
    expect(all.textContent).toContain('opens without the internet');
    expect(all.querySelector('a')?.getAttribute('href')).toBe('./play/');
  });

  test('asks once more before it deletes anything', () => {
    const room = roomWith({ empty: false, complete: true, megabytes: 0 });
    open(room);
    buttonCalled(/^Delete the downloads$/)?.click();
    expect(room.clear).not.toHaveBeenCalled();
    buttonCalled(/^Press again/)?.click();
    expect(room.clear).toHaveBeenCalledOnce();
  });

  test('offers nothing to delete when nothing is here, or while something arrives', () => {
    open(roomWith({}));
    expect(buttonCalled(/Delete/)).toBeUndefined();
    open(roomWith({ empty: false, busy: true }));
    expect(buttonCalled(/Delete/)).toBeUndefined();
  });

  test('the parts of a download that failed can be deleted too', () => {
    const room = roomWith({ removable: true, view: () => [row('failed')] });
    open(room);
    buttonCalled(/^Delete the downloads$/)?.click();
    buttonCalled(/^Press again/)?.click();
    expect(room.clear).toHaveBeenCalledOnce();
  });

  test('whoever uses the keyboard keeps their place when a button goes away', () => {
    const room = roomWith({});
    const { takeaway } = open(room);
    main()?.focus();
    Object.assign(room, { complete: true, empty: false, removable: true });
    takeaway.refresh();
    expect(document.activeElement, 'all of it has arrived').toBe(all);
    buttonCalled(/Delete/)?.focus();
    takeaway.refresh();
    expect(document.activeElement, 'nothing went away').toBe(buttonCalled(/Delete/));
    Object.assign(room, { complete: false, empty: true, removable: false });
    takeaway.refresh();
    expect(document.activeElement, 'all of it is deleted').toBe(all);
  });

  test('nobody has the keyboard moved for them', () => {
    const room = roomWith({});
    const { takeaway } = open(room);
    Object.assign(room, { complete: true });
    takeaway.refresh();
    expect(document.activeElement).toBe(document.body);
  });

  test('every part can be fetched on its own', () => {
    const room = roomWith({});
    open(room);
    list.querySelector('button')?.click();
    expect(room.fetch).toHaveBeenCalledWith('voice');
  });
});
