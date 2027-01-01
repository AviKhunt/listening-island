// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { Controls } from '../src/app/controls';

const key = (code: string, type: 'keydown' | 'keyup' = 'keydown', target: EventTarget = document.body, more: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...more });
  target.dispatchEvent(event);
  return event;
};

function setting({ letters = true, isBehindText = false } = {}) {
  const surface = document.createElement('canvas');
  surface.setPointerCapture = (): void => undefined;
  document.body.replaceChildren(surface);
  /** Whatever lies below this line can be stroked. */
  const isHead = (y: number): boolean => y >= 1000;
  const events = { look: vi.fn(), tap: vi.fn(), hover: vi.fn(), zoom: vi.fn(), steer: vi.fn(), gaze: vi.fn(), grips: vi.fn((_x: number, y: number) => isHead(y)), stroke: vi.fn() };
  const choice = { letters };
  new Controls(surface, events, () => choice.letters, isBehindText);
  const pointer = (type: string, x: number, y: number, pointerId = 1): void => void surface.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId, button: 0, bubbles: true }));
  return { surface, events, choice, pointer };
}

beforeEach(() => void document.body.replaceChildren());

describe('the keyboard', () => {
  test.each([['KeyW', 1, 0], ['ArrowUp', 1, 0], ['KeyS', -1, 0], ['KeyA', 0, -1], ['ArrowRight', 0, 1]])('%s walks', (code, forward, side) => {
    const { events } = setting();
    key(code);
    expect(events.steer).toHaveBeenLastCalledWith({ forward, side, hurry: false });
    key(code, 'keyup');
    expect(events.steer).toHaveBeenLastCalledWith({ forward: 0, side: 0, hurry: false });
  });

  test.each([['KeyQ', 1, 0], ['KeyE', -1, 0], ['KeyR', 0, 1], ['KeyF', 0, -1]])('%s looks around for as long as it is held', (code, left, up) => {
    const { events } = setting();
    key(code);
    expect(events.gaze).toHaveBeenLastCalledWith({ left, up });
    key(code, 'keyup');
    expect(events.gaze).toHaveBeenLastCalledWith({ left: 0, up: 0 });
  });

  test('typing a word goes nowhere', () => {
    const { events } = setting();
    const field = document.createElement('input');
    document.body.append(field);
    key('KeyW', 'keydown', field);
    expect(events.steer).toHaveBeenLastCalledWith({ forward: 0, side: 0, hurry: false });
  });

  test('neither does finding the way about the settings', () => {
    const { events } = setting();
    const [dialog, button] = [document.createElement('dialog'), document.createElement('button')];
    dialog.append(button);
    document.body.append(dialog);
    expect(key('ArrowDown', 'keydown', button).defaultPrevented).toBe(false);
    expect(events.steer).toHaveBeenLastCalledWith({ forward: 0, side: 0, hurry: false });
  });

  test('letters can be switched off by those who talk to their computer, and the arrows go on working', () => {
    const { events, choice } = setting({ letters: false });
    ['KeyW', 'KeyQ'].forEach((code) => key(code));
    expect(events.steer).not.toHaveBeenCalledWith(expect.objectContaining({ forward: 1 }));
    expect(events.gaze).not.toHaveBeenCalledWith(expect.objectContaining({ left: 1 }));
    key('ArrowUp');
    expect(events.steer).toHaveBeenLastCalledWith({ forward: 1, side: 0, hurry: false });
    key('ArrowUp', 'keyup');
    choice.letters = true;
    key('KeyW');
    expect(events.steer).toHaveBeenLastCalledWith({ forward: 1, side: 0, hurry: false });
  });

  test('a shortcut of the browser is left to the browser', () => {
    const { events } = setting();
    key('KeyR', 'keydown', document.body, { metaKey: true });
    expect(events.gaze).toHaveBeenLastCalledWith({ left: 0, up: 0 });
  });

  test('nobody walks on by themselves after the window loses the keyboard', () => {
    const { events } = setting();
    key('KeyW');
    dispatchEvent(new Event('blur'));
    expect(events.steer).toHaveBeenLastCalledWith({ forward: 0, side: 0, hurry: false });
  });
});

describe('the mouse and fingers', () => {
  test('a press that does not move picks what is there', () => {
    const { events, pointer } = setting();
    pointer('pointerdown', 40, 50);
    pointer('pointermove', 42, 50);
    pointer('pointerup', 42, 50);
    expect(events.tap).toHaveBeenCalledExactlyOnceWith(42, 50);
    expect(events.look).not.toHaveBeenCalled();
  });

  test('a drag looks around and picks nothing', () => {
    const { events, pointer } = setting();
    pointer('pointerdown', 40, 50);
    pointer('pointermove', 70, 50);
    pointer('pointermove', 80, 45);
    pointer('pointerup', 80, 45);
    expect(events.look).toHaveBeenLastCalledWith(10, -5);
    expect(events.tap).not.toHaveBeenCalled();
  });

  test('two fingers moving apart come closer', () => {
    const { events, pointer } = setting();
    pointer('pointerdown', 0, 0, 1);
    pointer('pointerdown', 100, 0, 2);
    pointer('pointermove', 200, 0, 2);
    expect(events.zoom).toHaveBeenLastCalledWith(0.5);
  });
});

describe('behind the text of a website', () => {
  test('the page can be scrolled with the wheel and the keys', () => {
    const { surface, events } = setting({ isBehindText: true });
    const wheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true, bubbles: true });
    surface.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(false);
    key('ArrowDown');
    expect(events.zoom).not.toHaveBeenCalled();
    expect(events.steer).not.toHaveBeenCalled();
  });

  test('it can still be touched and looked around in', () => {
    const { events, pointer } = setting({ isBehindText: true });
    pointer('pointerdown', 10, 10);
    pointer('pointerup', 10, 10);
    expect(events.tap).toHaveBeenCalledWith(10, 10);
    pointer('pointerdown', 10, 300);
    pointer('pointermove', 60, 300);
    expect(events.look).toHaveBeenCalledWith(50, 0);
  });
});

describe('a hand on its head', () => {
  test('strokes it, and does not turn the view', () => {
    const { events, pointer } = setting();
    pointer('pointerdown', 50, 1050);
    pointer('pointermove', 90, 1050);
    pointer('pointermove', 90, 1020);
    expect(events.stroke.mock.calls).toEqual([[40, 90, 1050], [30, 90, 1020]]);
    pointer('pointermove', 90, 400);
    expect(events.look, 'not even when it slips off').not.toHaveBeenCalled();
  });

  test('that only presses is a touch, as before', () => {
    const { events, pointer } = setting();
    pointer('pointerdown', 50, 1050);
    pointer('pointerup', 50, 1050);
    expect(events.tap).toHaveBeenCalledWith(50, 1050);
    expect(events.stroke).not.toHaveBeenCalled();
  });

  test('begins beside it and looks around, wherever it goes then', () => {
    const { events, pointer } = setting();
    pointer('pointerdown', 50, 300);
    pointer('pointermove', 50, 1050);
    expect(events.look).toHaveBeenCalledOnce();
    expect(events.stroke).not.toHaveBeenCalled();
  });
});
