import { showing } from '../practice/habits';
import { A_PAUSE, silencesIn, type Piece } from '../practice/measure';
import type { PracticeView, Review } from '../practice/practice';
import type { PracticeKind } from '../practice/questions';
import { h, holdsFocus, rest } from './dom';
import { helpWithLinks } from './notice';
import type { EarState } from './talk';

const TITLES: Readonly<Record<PracticeKind, string>> = { interview: 'Your interview', talk: 'Your talk' };

/** What to do now, by what the microphone is doing. */
function invitation(ear: EarState, learned: number): string {
  if (ear === 'off') return 'The microphone is off. Turn it on below, or type your answer.';
  if (ear === 'learning') return `Still learning to hear, ${Math.round(learned * 100)}%. You can type your answer for now.`;
  return { listening: 'Listening. Say “I am done” at the end.', hearing: 'I can hear you.', covered: 'Listen first.' }[ear];
}

/** Minutes and seconds, as on a clock. */
export const onTheClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** What Mossback asked, how long somebody has been speaking for, and how it went. */
export class PracticeCard {
  readonly element = h('section', { class: 'practice', hidden: true, attrs: { 'aria-label': 'Practice' } });
  private readonly clock = h('p', { class: 'practice-clock', attrs: { role: 'timer', 'aria-label': 'Time since you could begin' } });
  private readonly count = h('p', { class: 'practice-count' });
  private readonly invitation = h('p', { class: 'practice-ear' });
  private ticking: ReturnType<typeof setInterval> | undefined;

  show(view: PracticeView | null): void {
    clearInterval(this.ticking);
    const isInUse = holdsFocus(this.element);
    this.element.hidden = view === null;
    this.element.replaceChildren(...(view ? this.contents(view) : []));
    this.element.scrollTop = 0;
    if (view?.state === 'listening') this.start();
    // What was in use is no longer there.
    if (isInUse && view) rest(this.element);
  }

  private contents(view: PracticeView): readonly Node[] {
    const title = h('h2', {}, view.question ?? TITLES[view.kind]);
    if (view.state === 'review') return [title, ...this.results(view)];
    if (view.state === 'measuring') return [title, h('p', {}, 'Writing down your last words.')];
    return [title, ...(view.state === 'listening' ? [this.clock, this.count] : []), this.invitation];
  }

  /** Shows that something has arrived. The words themselves would only distract. */
  setCount(words: number): void {
    this.count.hidden = words === 0;
    this.count.textContent = `${words} ${words === 1 ? 'word' : 'words'} so far`;
  }

  /** `learned` is how much of the hearing model has arrived, 0..1. */
  setEar(ear: EarState, learned: number): void {
    const now = invitation(ear, learned);
    if (this.invitation.textContent !== now) this.invitation.textContent = now;
  }

  private start(): void {
    this.setCount(0);
    const since = Date.now();
    const tick = (): void => void (this.clock.textContent = onTheClock((Date.now() - since) / 1000));
    tick();
    this.ticking = setInterval(tick, 1000);
  }

  private results({ advice, facts, pieces, report, mayBeGrave }: Review): readonly Node[] {
    return [
      h('p', {}, advice),
      ...(report.seconds ? [shapeOf(pieces), h('p', { class: 'practice-note' }, 'Your answer from beginning to end. The thin line is silence.')] : []),
      ...(facts.length > 0 ? [h('dl', {}, ...facts.map(({ name, value, note }) => h('div', {}, h('dt', {}, name), h('dd', {}, value, note && h('span', {}, note)))))] : []),
      ...(pieces.length > 0 ? [h('details', {}, h('summary', {}, 'Read what I heard'), h('p', { dir: 'auto' }, ...this.transcript({ pieces, report })))] : []),
      ...(mayBeGrave ? [h('p', { class: 'practice-note' }, 'If some of this was more than practice, you do not have to be alone with it. ', ...helpWithLinks())] : []),
      h('p', { class: 'practice-note' }, 'None of this is saved or sent anywhere.'),
    ];
  }

  private transcript({ pieces, report }: Pick<Review, 'pieces' | 'report'>): readonly (Node | string)[] {
    const silences = silencesIn(pieces);
    return pieces.flatMap(({ text }, i) => [
      ...(silences[i] >= A_PAUSE ? [h('span', { class: 'practice-silence' }, `${Math.round(silences[i])} s of silence`), ' '] : []),
      ...showing(text, report.habits).map((part) => (part.isHabit ? h('mark', {}, part.text) : part.text)),
      ' ',
    ]);
  }
}

/** Speech and silence, one after the other, as long as they were. Everything it shows is written next to it as well. */
function shapeOf(pieces: readonly Piece[]): HTMLElement {
  const silences = silencesIn(pieces);
  const part = (kind: 'said' | 'silent', seconds: number): HTMLElement => {
    const element = h('span', { class: kind });
    element.style.flexGrow = seconds.toFixed(2);
    return element;
  };
  return h('div', { class: 'practice-shape', attrs: { 'aria-hidden': 'true' } },
    ...pieces.flatMap(({ spoken }, i) => (spoken ? [...(silences[i] > 0 ? [part('silent', silences[i])] : []), part('said', Math.max(0.1, spoken.to - spoken.from))] : [])));
}
