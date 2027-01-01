import type { Message } from '../mind/persona';
import { h, holdsFocus, rest } from './dom';
import { fold } from './fold';
import { sureButton } from './sure';

export interface TranscriptEvents {
  forget(): void;
  tell(text: string): void;
}

/** What was said, to read again. */
export class Transcript {
  readonly element: HTMLDetailsElement;
  /** Scrolls on its own, so the keyboard has to be able to get in. */
  private readonly lines = h('ol', { class: 'lines', tabIndex: 0, attrs: { 'aria-label': 'What was said, oldest first' } });
  private readonly nothing = h('p', {}, 'Nothing has been said yet.');
  private readonly something: HTMLElement;

  constructor({ forget, tell }: TranscriptEvents) {
    this.something = h('div', { class: 'transcript', hidden: true },
      h('p', {}, 'It stays in this browser. The turtle tries not to keep what you say about pain, loss or danger.'),
      this.lines,
      sureButton('small', 'Forget this conversation', forget, tell),
    );
    this.element = fold('What you talked about', this.nothing, this.something);
    this.element.addEventListener('toggle', () => this.toEnd());
  }

  show(history: readonly Message[]): void {
    const inUse = holdsFocus(this.something);
    this.lines.replaceChildren(...history.map(({ role, content }) => this.line(role === 'user', content)));
    this.nothing.hidden = history.length > 0;
    this.something.hidden = history.length === 0;
    if (inUse && this.something.hidden) rest(this.element);
    this.toEnd();
  }

  /** Whose words they are shows in the type. Whoever listens instead is told. */
  private line(yours: boolean, content: string): HTMLLIElement {
    return h('li', { class: yours ? 'line line-yours' : 'line', dir: 'auto' }, h('span', { class: 'for-screen-readers' }, yours ? 'You: ' : 'Turtle: '), content);
  }

  private toEnd(): void {
    this.lines.scrollTop = this.lines.scrollHeight;
  }
}
