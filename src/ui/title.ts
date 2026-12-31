import { h, icon } from './dom';

export interface TitleChoices {
  speak(): void;
  type(): void;
  enterVr(): void;
}

export interface TitleFacts {
  /** What they called themselves last time. */
  readonly name: string | null;
  /** Size of the download that speaking needs, or 0 when it is already here. */
  readonly megabytes: number;
  /** Whether they came here to practice. */
  readonly practice?: boolean;
}

/** The first thing anyone sees: an island, a name, and an invitation. */
export class Title {
  readonly element: HTMLElement;
  private readonly speak: HTMLButtonElement;
  private readonly speakLabel: HTMLElement;
  private readonly vr: HTMLButtonElement;
  private readonly note: HTMLElement;
  private readonly lead = h('p', { class: 'title-lead' });

  constructor(choices: TitleChoices, private readonly facts: TitleFacts) {
    const { name, megabytes } = facts;
    this.speakLabel = h('span', {}, 'Say hello');
    this.speak = h('button', { class: 'scute scute-main', type: 'button', onclick: () => choices.speak() }, icon('microphone'), this.speakLabel);
    this.vr = h('button', { class: 'quiet', type: 'button', hidden: true, onclick: () => choices.enterVr() }, 'Enter in VR');
    this.note = h('p', { class: 'title-note', attrs: { role: 'status' } }, megabytes > 0
      ? `Speaking downloads about ${megabytes} MB, once, and your voice never leaves this browser. Typing needs no download.`
      : 'Your voice never leaves this browser.');
    this.element = h('section', { class: 'title', attrs: { 'aria-label': 'Welcome' } },
      h('h1', {}, 'Listening Island'),
      this.lead,
      h('div', { class: 'title-choices' }, this.speak, h('button', { class: 'quiet', type: 'button', onclick: () => choices.type() }, 'Type instead'), this.vr),
      this.note,
    );
    this.greet(name);
  }

  greet(name: string | null): void {
    if (this.facts.practice) {
      this.lead.textContent = 'Wake the turtle and practice out loud. It asks, it listens, and it tells you how you sounded.';
      return;
    }
    this.lead.replaceChildren(...(name
      ? ['The island is where you left it, ', h('bdi', {}, name), '. It has gone back to sleep.']
      : ['High above the clouds there is an island that nobody has spoken to for a very long time.']));
  }

  focus(): void {
    this.speak.focus({ preventScroll: true });
  }

  /** Whether it is still there to be read. */
  get open(): boolean {
    return !this.element.inert;
  }

  offerVr(): void {
    this.vr.hidden = false;
  }

  /** The microphone is open and waiting for a first word. */
  listening(): void {
    this.element.classList.add('is-listening');
    this.speakLabel.textContent = 'Go on, say hello';
    this.note.textContent = 'Out loud. It has been asleep for a while.';
  }

  explain(problem: string): void {
    this.element.classList.remove('is-listening');
    this.speakLabel.textContent = 'Say hello';
    this.note.textContent = problem;
    this.note.classList.add('is-problem');
  }

  setLevel(level: number): void {
    this.speak.style.setProperty('--level', level.toFixed(3));
  }

  leave(): void {
    this.element.inert = true;
    this.element.classList.add('is-leaving');
    setTimeout(() => this.element.remove(), 2600);
  }
}
