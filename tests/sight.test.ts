// @vitest-environment happy-dom
import { afterEach, describe, expect, test } from 'vitest';
import { inSight, layOut } from '../src/app/sight';

/** What an iPhone reports. The keyboard covers 330 of its 714 lines. */
const phone = { clientWidth: 402, clientHeight: 714 };

describe('the part of the page that can be seen', () => {
  test('is all of it when nothing covers it', () => {
    expect(inSight(phone, { height: 714, offsetTop: 0, scale: 1 })).toEqual({ width: 402, height: 714, top: 0 });
  });

  test('is what an on-screen keyboard leaves, wherever the browser has moved the page to', () => {
    expect(inSight(phone, { height: 384, offsetTop: 330, scale: 1 })).toEqual({ width: 402, height: 384, top: 330 });
    expect(inSight(phone, { height: 384, offsetTop: 0, scale: 1 })).toEqual({ width: 402, height: 384, top: 0 });
  });

  test('stays inside the page while the page bounces', () => {
    expect(inSight(phone, { height: 384, offsetTop: 360, scale: 1 }).top).toBe(330);
    expect(inSight(phone, { height: 384, offsetTop: -20, scale: 1 }).top).toBe(0);
  });

  test('does not shrink for somebody who enlarges it with two fingers', () => {
    expect(inSight(phone, { height: 357, offsetTop: 120, scale: 2 })).toEqual({ width: 402, height: 714, top: 0 });
  });

  test('ignores a difference that only comes from rounding', () => {
    expect(inSight(phone, { height: 713.6, offsetTop: 0, scale: 1 }).height).toBe(714);
  });

  test('is all of it in a browser that cannot tell', () => {
    expect(inSight(phone, null)).toEqual({ width: 402, height: 714, top: 0 });
  });
});

describe('laying the page out', () => {
  const page = document.createElement('main');
  Object.defineProperties(page, { clientWidth: { value: 402 }, clientHeight: { value: 714 } });
  const laidOut = (): string[] => ['--sight-top', '--sight-height'].map((name) => page.style.getPropertyValue(name));

  afterEach(() => page.removeAttribute('style'));

  test('moves everything into the part that is not covered', () => {
    layOut({ width: 402, height: 384, top: 330 }, page);
    expect(laidOut()).toEqual(['330px', '384px']);
  });

  test('leaves it to the style sheet again once the keyboard has gone', () => {
    layOut({ width: 402, height: 384, top: 330 }, page);
    layOut({ width: 402, height: 714, top: 0 }, page);
    expect(laidOut()).toEqual(['', '']);
  });
});
