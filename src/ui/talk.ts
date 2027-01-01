import type { Game } from '../play/asking';
import { h, holdsFocus, icon, rest } from './dom';
import type { Herald } from './herald';

export type EarState = 'off' | 'learning' | 'listening' | 'hearing' | 'covered';

export interface TalkEvents {
  send(text: string): void;
  toggleMicrophone(): void;
  play(game: Game): void;
}

/** Letters that fit into a remark, and into an answer that somebody practices. */
const [LONGEST, LONGEST_ANSWER] = [300, 2000];

/** Suggestions that fit beside the two games. More would only be more to read. */
const BESIDE_GAMES = 2;

const PLACEHOLDERS: Readonly<Record<EarState, string>> = {
  off: 'Say something', learning: 'Learning to hear', listening: 'Listening. Speak, or type here', hearing: 'I can hear you', covered: 'Say something',
};

/** Where you speak or type, and a few things to try. */
export class TalkBar {
  readonly element: HTMLElement;
  private readonly field: HTMLInputElement;
  private readonly ear: HTMLButtonElement;
  private readonly games: HTMLElement;
  private readonly hints: HTMLElement;
  private state: EarState = 'off';

  constructor(private readonly events: TalkEvents, private readonly herald: Pick<Herald, 'tell'>) {
    this.field = h('input', { type: 'text', name: 'words', dir: 'auto', maxLength: LONGEST, autocomplete: 'off', placeholder: PLACEHOLDERS.off, enterKeyHint: 'send', onkeydown: (e) => this.leaveField(e), attrs: { 'aria-label': 'Say something to the turtle' } });
    this.ear = h('button', { class: 'ear', type: 'button', onclick: () => events.toggleMicrophone(), attrs: { 'aria-label': 'Microphone', 'aria-pressed': 'false' } }, icon('silent'));
    this.hints = h('div', { class: 'hints', attrs: { role: 'group', 'aria-label': 'Things to try' } });
    this.games = h('div', { class: 'games', hidden: true, attrs: { role: 'group', 'aria-label': 'Draw or take a picture' } }, this.game('draw', 'Draw'), this.game('picture', 'Picture'));
    const form = h('form', { class: 'talk-form', onsubmit: (e: Event) => this.submit(e) }, this.ear, this.field, h('button', { class: 'send', type: 'submit', attrs: { 'aria-label': 'Send' } }, icon('send')));
    this.element = h('div', { class: 'talk' }, h('div', { class: 'tries' }, this.games, this.hints), form);
  }

  /** Somebody is in the middle of writing. */
  get composing(): boolean {
    return this.field.value !== '';
  }

  focus(): void {
    this.field.focus({ preventScroll: true });
  }

  /** Takes the keyboard back, without bringing up an on-screen one that nobody asked for. */
  resume(): void {
    if (matchMedia('(pointer: fine)').matches) this.focus();
    else rest(this.hints);
  }

  /** Whether whole answers are written here, and not only remarks. */
  expectAnswers(on: boolean): void {
    this.field.maxLength = on ? LONGEST_ANSWER : LONGEST;
  }

  private game(game: Game, label: string): HTMLButtonElement {
    return h('button', { class: 'hint game', type: 'button', onclick: () => this.events.play(game) }, h('span', {}, icon(game === 'draw' ? 'draw' : 'picture'), label));
  }

  /** `leisure` is for when nobody has asked anything, and there is time to play. */
  setHints(hints: readonly string[], leisure = false): void {
    const inUse = holdsFocus(this.hints) || (!leisure && holdsFocus(this.games));
    this.games.hidden = !leisure;
    this.hints.replaceChildren(...hints.slice(0, leisure ? BESIDE_GAMES : undefined).map((text) => h('button', { class: 'hint', type: 'button', onclick: () => this.events.send(text) }, h('span', {}, text))));
    // Not on the field, where the keys that move you would only write letters.
    if (inUse) rest(this.hints);
  }

  /** `learned` is how much of the hearing model has arrived, 0..1. */
  setEar(state: EarState, learned: number): void {
    const hint = state === 'learning' ? `${PLACEHOLDERS.learning}, ${Math.round(learned * 100)}%. Type for now` : PLACEHOLDERS[state];
    if (this.field.placeholder !== hint) this.field.placeholder = hint;
    if (state === this.state) return;
    const before = this.state;
    this.state = state;
    if ((before === 'off') !== (state === 'off')) this.ear.replaceChildren(icon(state === 'off' ? 'silent' : 'microphone'));
    this.ear.dataset.state = state;
    this.ear.setAttribute('aria-pressed', String(state !== 'off'));
    if (state === 'learning') this.herald.tell('The turtle is learning to hear. You can type for now.');
    else if (state !== 'off' && (before === 'off' || before === 'learning')) this.herald.tell('The turtle is listening. You can speak.');
  }

  setLevel(level: number): void {
    this.ear.style.setProperty('--level', level.toFixed(3));
  }

  /** Escape puts the field down, so that the keys move the visitor again. */
  private leaveField(event: KeyboardEvent): void {
    if (event.key === 'Escape' && !event.isComposing) rest(this.hints);
  }

  private submit(event: Event): void {
    event.preventDefault();
    const text = this.field.value.trim();
    if (!text) return;
    this.field.value = '';
    this.events.send(text);
  }
}
