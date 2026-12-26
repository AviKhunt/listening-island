import type { HelperState } from '../shared/helper';
import type { Fetchable } from '../shared/models';
import { h, holdsFocus, rest } from './dom';

export interface AbilityView<Name extends Fetchable = Fetchable> {
  readonly name: Name;
  readonly title: string;
  readonly detail: string;
  readonly state: HelperState;
  /** 0..1 while it is on its way. */
  readonly progress: number;
  /** Why it cannot be used on this device, if it cannot. */
  readonly blocked: string | null;
}

export interface DownloadEvents {
  fetch(name: Fetchable): void;
  /** Something changed that not everybody can see. */
  tell(news: string): void;
}

const NEWS: Readonly<Record<HelperState, (title: string) => string>> = {
  off: (title) => `${title}: not downloaded.`,
  loading: (title) => `Downloading: ${title}.`,
  ready: (title) => `${title}: ready.`,
  failed: (title) => `${title}: the download failed. You can try again.`,
};

/** Something that only turned out to be here already has not just arrived. */
const isNews = (before: AbilityView, now: AbilityView): boolean => !(before.state === 'off' && now.state === 'ready');

/** One thing Mossback can learn to do, and how far along it is. */
class Row {
  readonly element = h('li', { class: 'ability' });
  private readonly bar = h('progress', { max: 1, value: 0 });
  private shown: AbilityView | null = null;

  constructor(private readonly events: DownloadEvents) {}

  /** Progress arrives many times a second, so only the bar moves unless something else has changed. */
  show(view: AbilityView): void {
    const before = this.shown;
    this.shown = view;
    this.bar.value = view.progress;
    const changed = before?.state !== view.state || before.blocked !== view.blocked;
    if (!changed && before?.detail === view.detail) return;
    const inUse = holdsFocus(this.element);
    this.element.replaceChildren(h('div', {}, h('strong', {}, view.title), h('span', {}, view.blocked ?? view.detail)), this.status(view));
    if (inUse) rest(this.element);
    if (before && changed && isNews(before, view)) this.events.tell(NEWS[view.state](view.title));
  }

  private status({ name, title, state, blocked }: AbilityView): Node | string {
    if (blocked) return '';
    if (state === 'ready') return h('span', { class: 'status' }, 'Ready');
    if (state === 'loading') {
      this.bar.setAttribute('aria-label', `Downloading: ${title}`);
      return this.bar;
    }
    const label = state === 'failed' ? 'Try again' : 'Download';
    return h('button', { class: 'small', type: 'button', onclick: () => this.events.fetch(name), attrs: { 'aria-label': `${label}: ${title}` } }, label);
  }
}

/** Everything that can be downloaded, one row each. */
export class Downloads {
  readonly element = h('ul', { class: 'abilities' });
  private rows: ReadonlyMap<Fetchable, Row> = new Map();

  constructor(private readonly events: DownloadEvents) {}

  show(all: readonly AbilityView[]): void {
    all.forEach((view) => this.rowFor(view.name).show(view));
  }

  private rowFor(name: Fetchable): Row {
    const known = this.rows.get(name);
    if (known) return known;
    const row = new Row(this.events);
    this.rows = new Map([...this.rows, [name, row]]);
    this.element.append(row.element);
    return row;
  }
}
