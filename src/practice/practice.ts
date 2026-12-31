import type { Wish } from '../world/state';
import { adviceOn, factsOf, reviewOf, type Fact } from './advice';
import { commandIn, endedWith, soundsDone, type Command } from './asking';
import { DIMMED, lightsBetween } from './lights';
import { measure, wordsIn, type Piece, type Report } from './measure';
import { nextQuestion, type PracticeKind } from './questions';

interface Scene {
  readonly kind: PracticeKind;
  /** Null when nothing was asked, as before a talk. */
  readonly question: string | null;
  /** How the last try at the same thing went. */
  readonly before: Report | null;
}

export interface Review extends Scene {
  readonly state: 'review';
  readonly report: Report;
  readonly facts: readonly Fact[];
  readonly pieces: readonly Piece[];
  /** The one thing that would help most next time. */
  readonly advice: string;
  /** Some of it may have been more than practice. */
  readonly mayBeGrave: boolean;
}

/** What there is to see while somebody practices. */
export type PracticeView = (Scene & { readonly state: 'asking' | 'listening' | 'measuring' }) | Review;

/** Everything that practicing needs from the island. */
export interface Stage {
  /** Says something out loud. Settles when it has been said, or was interrupted. */
  say(text: string): Promise<void>;
  /** Stops talking at once. */
  hush(): void;
  /** The time on the clock that `spoken` goes by. */
  now(): number;
  /** Whether something sounds as if somebody could be in danger. Often enough it does not mean it. */
  mayBeGrave(text: string): Promise<boolean>;
  /** Waits until everything that was said so far has been written down. */
  settled(): Promise<void>;
  /** Null when the practice is over. */
  show(view: PracticeView | null): void;
  /** How many words have arrived so far, so that somebody knows they are heard. */
  counted(words: number): void;
  light(wishes: readonly Wish[]): void;
  chance(): number;
}

const OPENING: Readonly<Record<PracticeKind, string>> = {
  interview: 'I ask, and then I only listen. Say “I am done” at the end.',
  talk: 'The whole sky is listening. Begin when you like, and say “I am done” at the end.',
};
const ONCE_MORE = 'Once more, then.';
const GOODBYE = 'That was good work. I keep nothing of it. Only you do.';
/** Nobody goes on for longer than this, but a forgotten microphone does. */
const LONGEST_SECONDS = 15 * 60;
/** What somebody would need for a word that was typed. */
const SECONDS_PER_WORD = 0.4;

const lengthOf = ({ text, spoken }: Piece): number => (spoken ? spoken.to - spoken.from : text.split(/\s+/).length * SECONDS_PER_WORD);
const lengthOfAll = (pieces: readonly Piece[]): number => pieces.reduce((sum, piece) => sum + lengthOf(piece), 0);

/** Somebody practices speaking, and Mossback listens, measures and says what would help. Nothing of it is kept. */
export class Practice {
  private view: PracticeView | null = null;
  private pieces: readonly Piece[] = [];
  private doubts: readonly Promise<boolean>[] = [];
  private asked: readonly string[] = [];
  /** Grows with every step, so that whatever was still under way knows that it is late. */
  private step = 0;
  /** Whatever was spoken before this belongs to something that is over. It takes a while to write words down, so they arrive late. */
  private since = 0;
  /** When somebody said that they are done. */
  private until = Infinity;

  constructor(private readonly stage: Stage) {}

  get active(): boolean {
    return this.view !== null;
  }

  /** Somebody is speaking, and nothing should be said or shown that could throw them off. */
  get listening(): boolean {
    return this.view?.state === 'listening';
  }

  /** An answer is on its way, and nothing else should happen. */
  get busy(): boolean {
    return this.active && this.view?.state !== 'review';
  }

  /** What can be said next, for whoever would rather press than speak. */
  get choices(): readonly string[] {
    if (!this.view) return [];
    if (this.view.state !== 'review') return [...(this.listening ? ['I am done'] : []), 'Stop practicing'];
    return ['Let me try again', ...(this.view.kind === 'interview' ? ['Next question'] : []), 'Stop practicing'];
  }

  begin(kind: PracticeKind): Promise<void> {
    this.asked = [];
    return this.ask({ kind, question: this.pick(kind), before: null }, OPENING[kind]);
  }

  /** Returns false for something that has nothing to do with practicing. */
  hear(heard: Piece): boolean {
    const { view } = this;
    const { text, spoken } = heard;
    if (spoken && spoken.from < this.since) return true;
    if (!view) return false;
    const command = commandIn(text, spoken !== null && this.busy) ?? (this.pieces.length > 0 && soundsDone(text) ? 'done' : null);
    if (command && this.obey(command, view)) return true;
    if (view.state === 'review') return false;
    if (spoken && (view.state === 'asking' || spoken.from >= this.until)) return true;
    // Whoever types does not have to wait until the question has been read out.
    if (view.state === 'asking') {
      this.stage.hush();
      this.listenTo(view);
    }
    this.take(heard);
    return true;
  }

  /** The end of what was said just before, and this. A sentence may have a pause in the middle of it. */
  completing(text: string): string {
    return [this.view?.state === 'review' ? undefined : this.pieces.at(-1)?.text, text].filter(Boolean).join(' ');
  }

  /** Ends at once and without a word, for example because something more important was said. */
  leave(): void {
    if (!this.active) return;
    this.startOver();
    this.put(null);
  }

  /** Returns false if it was no command after all, because it makes no sense now. */
  private obey(command: Command, view: PracticeView): boolean {
    const isInterview = view.kind === 'interview';
    if (command === 'stop') {
      this.leave();
      void this.stage.say(GOODBYE);
    } else if (command === 'next' && isInterview) void this.ask({ kind: view.kind, question: this.pick(view.kind), before: null });
    else if (command === 'again') void this.ask({ kind: view.kind, question: view.question, before: view.state === 'review' ? view.report : view.before }, ONCE_MORE);
    else if (command !== 'done') return false;
    // Said twice, it means the same.
    else if (view.state === 'listening') void this.finish(view);
    return true;
  }

  /** Forgets the answer, together with whatever of it has not been written down yet. */
  private startOver(): number {
    this.pieces = [];
    this.doubts = [];
    this.since = this.stage.now();
    this.until = Infinity;
    return ++this.step;
  }

  private pick(kind: PracticeKind): string | null {
    if (kind === 'talk') return null;
    const question = nextQuestion(this.asked, () => this.stage.chance());
    this.asked = [...this.asked, question];
    return question;
  }

  private async ask(scene: Scene, opening = ''): Promise<void> {
    const step = this.startOver();
    this.stage.light(DIMMED);
    this.put({ ...scene, state: 'asking' });
    await this.stage.say([opening, scene.question].filter(Boolean).join(' '));
    if (step === this.step) this.listenTo(scene);
  }

  private listenTo({ kind, question, before }: Scene): void {
    this.step++;
    this.put({ kind, question, before, state: 'listening' });
  }

  private take(heard: Piece): void {
    const ended = endedWith(heard.text);
    const before = lengthOfAll(this.pieces);
    this.pieces = [...this.pieces, ended === null ? heard : { ...heard, text: ended }];
    const now = lengthOfAll(this.pieces);
    this.doubts = [...this.doubts, this.stage.mayBeGrave(heard.text)];
    this.stage.counted(this.pieces.reduce((sum, piece) => sum + wordsIn(piece.text), 0));
    this.stage.light(lightsBetween(before, now));
    if (this.view?.state === 'listening' && (ended !== null || now > LONGEST_SECONDS)) void this.finish(this.view);
  }

  private async finish({ kind, question, before }: Scene): Promise<void> {
    const step = ++this.step;
    this.until = this.stage.now();
    this.put({ kind, question, before, state: 'measuring' });
    // The last words may still have to be written down.
    await this.stage.settled();
    const mayBeGrave = (await Promise.all(this.doubts)).includes(true);
    if (step !== this.step) return;
    // Whoever goes on talking is still talking about the answer, until the review has been read out.
    this.since = Infinity;
    const report = measure(this.pieces);
    this.put({ kind, question, before, state: 'review', report, advice: adviceOn(report, kind), facts: factsOf(report, before), pieces: this.pieces, mayBeGrave });
    await this.stage.say(reviewOf(report, kind));
    if (step === this.step) this.since = this.stage.now();
  }

  private put(view: PracticeView | null): void {
    this.view = view;
    this.stage.show(view);
  }
}
