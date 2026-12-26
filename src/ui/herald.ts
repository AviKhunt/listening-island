import { h } from './dom';

const KEPT = 5;
/** A screen reader only notices an alarm that changes after it was put up. */
const HANGING_MS = 100;

/** A few lines that screen readers read out as they arrive, and that can be gone back over. */
export class Chronicle {
  readonly element: HTMLElement;

  constructor(label: string, private readonly kept = KEPT) {
    this.element = h('div', { class: 'for-screen-readers', attrs: { role: 'log', 'aria-label': label } });
  }

  /** Waits for a pause in whatever is being read. */
  tell(text: string): void {
    this.element.append(h('p', {}, text));
    while (this.element.children.length > this.kept) this.element.firstElementChild?.remove();
  }

  clear(): void {
    this.element.replaceChildren();
  }
}

/** Tells screen readers about what everybody else can see for themselves. */
export class Herald {
  readonly element: HTMLElement;
  private readonly news = new Chronicle('What is happening');
  private readonly alarm = h('div', { attrs: { role: 'alert' } });
  private ringing: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.element = h('div', { class: 'for-screen-readers' }, this.news.element, this.alarm);
  }

  tell(text: string): void {
    this.news.tell(text);
  }

  /** Interrupts. */
  warn(text: string): void {
    clearTimeout(this.ringing);
    this.alarm.replaceChildren();
    this.ringing = setTimeout(() => this.alarm.replaceChildren(h('p', {}, text)), HANGING_MS);
  }

  clear(): void {
    this.news.clear();
  }
}
