import type { Message } from '../mind/persona';
import { h, holdsFocus, rest } from './dom';
import { sureButton } from './sure';

export interface TranscriptEvents {
  forget(): void;
  tell(text: string): void;
}

/** What was said, to read again. */
export class Transcript {
  readonly element: HTMLElement;
  /** Scrolls on its own, so the keyboard has to be able to get in. */
  private readonly lines = h('ol', { class: 'lines', tabIndex: 0, attrs: { 'aria-label': 'What was said, oldest first' } });
  private readonly reader = h('details', {}, h('summary', {}, 'Read it again'), this.lines);
  private readonly nothing = h('p', {}, 'Nothing has been said yet.');
  private readonly something: HTMLElement;

  constructor({ forget, tell }: TranscriptEvents) {
    this.reader.addEventListener('toggle', () => this.toEnd());
    this.something = h('div', { class: 'transcript', hidden: true },
      h('p', {}, 'It stays in this browser. Mossback tries not to keep what you say about pain, loss or danger.'),
      this.reader,
      sureButton('small', 'Forget this conversation', forget, tell),
    );
    this.element = h('div', { attrs: { role: 'group', 'aria-label': 'What you talked about' } }, this.nothing, this.something);
  }

  show(history: readonly Message[]): void {
    const inUse = holdsFocus(this.element);
    this.lines.replaceChildren(...history.map(({ role, content }) => this.line(role === 'user', content)));
    this.nothing.hidden = history.length > 0;
    this.something.hidden = history.length === 0;
    if (inUse && this.something.hidden) rest(this.element);
    this.toEnd();
  }

  /** Whose words they are shows in the type. Whoever listens instead is told. */
  private line(yours: boolean, content: string): HTMLLIElement {
    return h('li', { class: yours ? 'line line-yours' : 'line', dir: 'auto' }, h('span', { class: 'for-screen-readers' }, yours ? 'You: ' : 'Mossback: '), content);
  }

  private toEnd(): void {
    this.lines.scrollTop = this.lines.scrollHeight;
  }
}
