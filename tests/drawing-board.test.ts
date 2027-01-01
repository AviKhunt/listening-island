// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { DrawingBoard } from '../src/ui/drawing';

/** A sheet on which every place on the screen has a direction of its own, and the other way round. */
function setting() {
  const events = { done: vi.fn(), cancel: vi.fn(), lookingAt: vi.fn((x: number, y: number) => [x / 1000, y / 1000, -1] as const), placeOf: vi.fn(() => ({ x: 1, y: 1 })) };
  const board = new DrawingBoard(events);
  document.body.replaceChildren(board.element);
  const sheet = board.element.querySelector('canvas')!;
  sheet.setPointerCapture = (): void => undefined;
  const pointer = (type: string, x: number, y: number, more: PointerEventInit = {}): void => void sheet.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, bubbles: true, ...more }));
  const line = (...points: readonly (readonly [number, number])[]): void => points.forEach(([x, y], i) => {
    if (i === 0) pointer('pointerdown', x, y);
    else pointer('pointermove', x, y);
    if (i === points.length - 1) pointer('pointerup', x, y);
  });
  const button = (name: string) => [...board.element.querySelectorAll('button')].find(({ textContent }) => textContent === name)!;
  return { board, events, pointer, line, button };
}

beforeEach(() => void document.body.replaceChildren());

describe('drawing on the sky', () => {
  test('hands over every line, as the directions somebody looked in while drawing', () => {
    const { board, events, line, button } = setting();
    board.open();
    line([100, 100], [200, 100], [200, 200]);
    line([500, 500], [600, 500]);
    button('Give it to the stars').click();
    expect(events.done).toHaveBeenCalledWith([[[0.1, 0.1, -1], [0.2, 0.1, -1], [0.2, 0.2, -1]], [[0.5, 0.5, -1], [0.6, 0.5, -1]]]);
    expect(board.isOpen).toBe(false);
  });

  test('offers only what makes sense: nothing is done before there is something', () => {
    const { board, line, button } = setting();
    board.open();
    expect(button('Give it to the stars').hidden).toBe(true);
    expect(button('Start over').hidden).toBe(true);
    expect(button('Stop drawing').hidden).toBe(false);
    line([100, 100], [200, 100]);
    expect(button('Give it to the stars').hidden).toBe(false);
    button('Start over').click();
    expect(button('Give it to the stars').hidden).toBe(true);
  });

  test('a shaky finger that hardly moves adds nothing', () => {
    const { board, events, line, button } = setting();
    board.open();
    line([100, 100], [101, 100], [100, 101], [160, 100]);
    button('Give it to the stars').click();
    expect(events.done.mock.calls[0]![0]).toEqual([[[0.1, 0.1, -1], [0.16, 0.1, -1]]]);
  });

  test('can be left at any time, also with the keyboard, and then begins empty', () => {
    const { board, events, line, button } = setting();
    board.open();
    line([100, 100], [200, 100]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(events.cancel).toHaveBeenCalledOnce();
    expect(board.isOpen).toBe(false);
    board.open();
    expect(button('Give it to the stars').hidden).toBe(true);
    board.close();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(events.cancel, 'not while it is closed').toHaveBeenCalledOnce();
  });

  test('an Escape that closes something else leaves the drawing alone', () => {
    const { board, events, line } = setting();
    board.open();
    line([100, 100], [200, 100]);
    const panel = document.body.appendChild(document.createElement('dialog'));
    panel.append(document.createElement('button'));
    panel.firstChild!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(events.cancel).not.toHaveBeenCalled();
    expect(board.isOpen).toBe(true);
  });

  test('tells somebody who talks to it how to go on', () => {
    const { board } = setting();
    board.open();
    board.remind();
    expect(board.element.querySelector('[role=status]')?.textContent).toMatch(/done.*stop/i);
  });

  test('lets go of the keyboard at once, so that whatever comes next can have it', () => {
    const { board, events } = setting();
    board.open();
    expect(document.activeElement).toBe(board.element);
    events.cancel.mockImplementation(() => expect(document.activeElement).toBe(document.body));
    board.stop();
    expect(events.cancel).toHaveBeenCalledOnce();
  });

  test('a second finger does not tear a line across the sky', () => {
    const { board, events, pointer, button } = setting();
    board.open();
    pointer('pointerdown', 100, 100);
    pointer('pointerdown', 900, 900, { pointerId: 2 });
    pointer('pointermove', 900, 800, { pointerId: 2 });
    pointer('pointermove', 200, 100);
    pointer('pointerup', 200, 100);
    button('Give it to the stars').click();
    expect(events.done.mock.calls[0]![0]).toEqual([[[0.1, 0.1, -1], [0.2, 0.1, -1]]]);
  });

  test('is out of reach while it is closed', () => {
    const { board } = setting();
    expect(board.element.hidden).toBe(true);
    board.open();
    expect(board.element.hidden).toBe(false);
  });
});
