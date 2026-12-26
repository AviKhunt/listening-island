import { h, icon } from './dom';

/** Which way each button turns the view. Left and up are positive. */
const TURNS = [
  ['up', 'Look up', 0, 1],
  ['left', 'Turn left', 1, 0],
  ['right', 'Turn right', -1, 0],
  ['down', 'Look down', 0, -1],
] as const;

/** Buttons for looking around, for anybody who would rather not drag. */
export function compass(turn: (left: number, up: number) => void): HTMLElement {
  const buttons = TURNS.map(([way, label, left, up]) =>
    h('button', { class: `opener compass-${way}`, type: 'button', onclick: () => turn(left, up), attrs: { 'aria-label': label } }, icon(way)));
  return h('div', { class: 'compass', attrs: { role: 'group', 'aria-label': 'Look around' } }, ...buttons);
}
