import { HELP, HELP_LINKS } from '../shared/help';
import { h, holdsFocus } from './dom';
import type { Herald } from './herald';

const SHOWN_SECONDS = 7;

/** The words about help, with everything in them that can be called or opened as a link. */
export const helpWithLinks = (): readonly (Node | string)[] =>
  HELP.split(new RegExp(`(${[...HELP_LINKS.keys()].join('|').replaceAll('.', '\\.')})`)).map((part) => {
    const href = HELP_LINKS.get(part);
    if (!href) return part;
    return h('a', href.startsWith('tel:') ? { href } : { href, target: '_blank', rel: 'noopener noreferrer' }, part);
  });

export interface NoticeAction {
  readonly label: string;
  act(): void;
}

/** A short message about how things work, or what went wrong and how to fix it. */
export class Notice {
  readonly element = h('section', { class: 'notice', inert: true, attrs: { 'aria-label': 'Message' } });
  private showing: 'nothing' | 'message' | 'offer' | 'help' = 'nothing';
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** `released` is called when the keyboard was in here and what it was on has gone. */
  constructor(private readonly herald: Pick<Herald, 'tell' | 'warn'>, private readonly released: () => void = () => undefined) {}

  /** Whether something here still needs an answer from the visitor. */
  get waiting(): boolean {
    return this.showing === 'offer' || this.showing === 'help';
  }

  /** Whether the numbers for help are in sight. Nothing else should ask for attention then. */
  get helping(): boolean {
    return this.showing === 'help';
  }

  show(text: string, seconds = SHOWN_SECONDS): void {
    if (this.fill('message', [h('p', {}, text)], seconds)) this.herald.tell(text);
  }

  /** Suggests something the visitor can do. Stays until they choose, or has waited long enough, or it is taken back with what this returns. One that `canWait` may be kept out of sight while there is no room for it. */
  offer(text: string, action: NoticeAction, seconds: number, canWait = false): () => void {
    const choose = (act: () => void): (() => void) => () => {
      this.hide();
      act();
    };
    const words = h('p', {}, text);
    const shown = this.fill(
      'offer',
      [
        words,
        h('div', { class: 'notice-choices' },
          h('button', { class: 'small', type: 'button', onclick: choose(() => action.act()) }, action.label),
          h('button', { class: 'small small-quiet', type: 'button', onclick: choose(() => undefined) }, 'Not now')),
      ],
      seconds,
      canWait,
    );
    if (shown) this.herald.tell(`${text} You can choose “${action.label}” or “Not now”.`);
    return () => {
      if (this.element.contains(words)) this.hide();
    };
  }

  /** Where to find a person to talk to. Stays until it is closed, whatever else happens. */
  help(): void {
    const shown = this.fill('help', [
      h('p', {}, ...helpWithLinks()),
      h('button', { class: 'small', type: 'button', onclick: () => this.hide() }, 'Close'),
    ], null);
    if (shown) this.herald.warn(HELP);
  }

  hide(): void {
    const inUse = holdsFocus(this.element);
    this.showing = 'nothing';
    clearTimeout(this.timer);
    this.element.classList.remove('is-shown');
    this.element.inert = true;
    if (inUse) this.released();
  }

  /** Returns false when the numbers for help are in the way, which nothing may cover. */
  private fill(kind: Notice['showing'], content: readonly Node[], seconds: number | null, canWait = false): boolean {
    if (this.showing === 'help') return false;
    const inUse = holdsFocus(this.element);
    this.showing = kind;
    this.element.classList.toggle('can-wait', canWait);
    clearTimeout(this.timer);
    this.element.replaceChildren(...content);
    this.element.inert = false;
    this.element.classList.add('is-shown');
    if (inUse) this.released();
    if (seconds !== null) this.timer = setTimeout(() => this.hide(), seconds * 1000);
    return true;
  }
}
