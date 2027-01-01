import { h } from './dom';

/** Something that is only needed now and then. Its name stays in sight, and a press opens it. */
export const fold = (name: string, ...contents: readonly (Node | string)[]): HTMLDetailsElement =>
  h('details', { class: 'fold' }, h('summary', {}, h('h2', {}, name)), h('div', { class: 'fold-inside' }, ...contents));
