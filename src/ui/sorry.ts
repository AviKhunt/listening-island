import { h } from './dom';

/** Stands in for the island where it cannot be drawn. `strained` when it could be until a moment ago. */
export function sorry(strained: boolean, reload: () => void): HTMLElement {
  return h('main', { class: 'sorry' },
    h('h1', {}, 'Listening Island'),
    h('p', {}, strained
      ? 'The graphics card has run out of room, so the browser has stopped drawing for now. Close a few other tabs or programs, wait a minute or two, and try again.'
      : 'This page draws with WebGL 2, which this browser or graphics card does not offer. A recent Chrome, Edge, Firefox or Safari on another device should work.'),
    h('button', { class: 'small', type: 'button', onclick: reload }, 'Try again'));
}
