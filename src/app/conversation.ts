import type { FeelingName } from '../creature/feelings';
import { asksName, think, type Helpers, type Thought } from '../mind/brain';
import { needsCare } from '../mind/care';
import { fill, freshTalk, idleRemark, pick, type Setting, type Talk } from '../mind/dialogue';
import { lastPart, type Line } from '../mind/diary';
import { isOnlyHello } from '../mind/hello';
import type { Gesture } from '../mind/lines';
import type { Book, Memory } from '../mind/memory';
import { mend } from '../mind/mend';
import { MOMENTS } from '../mind/moments';
import { firstName } from '../mind/names';
import { isOffered } from '../mind/offer';
import { sentencesOf } from '../mind/sentences';
import type { Wish, World } from '../world/state';

/** Everything a conversation can see and move. */
export interface Company {
  book(): Book;
  world(): World;
  helpers(): Helpers;
  keep(book: Book): void;
  grant(wishes: readonly Wish[]): void;
  feel(feeling: FeelingName): void;
  act(gesture: Gesture): void;
  /** Speaks, calling `began` as each sentence starts. Resolves with what was said. */
  say(sentences: AsyncIterable<string>): Promise<string>;
  sing(): Promise<void>;
  showVisitor(text: string): void;
  quiet(): void;
  offerHelp(): void;
  /** Mossback had no good answer. */
  puzzled(): void;
  /** All of the conversation was let go of but `rest`, and should not turn up anywhere else either. */
  forgotten(rest: readonly Line[]): void;
  /** Everything that was said so far, whenever there is more of it. */
  noted(history: readonly Line[]): void;
}

/** Longer than anybody can type or say in one go. */
const LONGEST = 2000;
const FIRST_GREETING = '…Oh. Hello, little one. Nobody has spoken to me in a very long time. What are you called?';
/** An answer slower than this is worth a thoughtful look. */
const PONDER_MS = 260;

async function* one(text: string): AsyncGenerator<string> {
  yield* sentencesOf(text);
}

/** Something that was said, and in which turn. The last thing the visitor said is what they mean by "that". */
interface Said {
  readonly turn: number;
  readonly text: string;
}

const isTheirs = ({ role }: Line): boolean => role === 'user';
const turnOf = ({ turn = 0 }: Line): number => turn;

/** Everything up to the last thing the visitor said. It may still be on its way to being written down, and then nothing is missing. */
const upTo = (that: Said | null, history: readonly Line[]): readonly Line[] =>
  that && that.turn > 0 ? history.filter((line) => turnOf(line) < that.turn) : history.slice(0, Math.max(0, history.findLastIndex(isTheirs)));

/** Keeps the thread of a conversation: who said what, what was asked, and whose turn it is. */
export class Conversation {
  /** Milliseconds, from the same clock as `Date.now()`. */
  lastWords = Date.now();
  private talk: Talk = freshTalk;
  private asked = false;
  private touchedId: string | null = null;
  private turn = 0;
  /** Grows whenever something is forgotten, so that whatever was under way before then is not kept. */
  private forgettings = 0;
  private busy = 0;
  /** What the visitor said and is still having answered, by turn. None of it is in `history` yet. */
  private unanswered: ReadonlyMap<number, string> = new Map();
  /** What Mossback is saying at the moment. It is only written down once it has finished. */
  private saying: Said | null = null;

  /** `history` is what was said on earlier visits. */
  constructor(private readonly company: Company, private history: readonly Line[] = []) {}

  get talking(): boolean {
    return this.busy > 0;
  }

  /** Mossback has asked for a name and is waiting to hear it. */
  get waitingForName(): boolean {
    return this.asked;
  }

  /** Mossback has asked for a name, or offered help. Nothing else should come in between. */
  get waitingForAnswer(): boolean {
    return this.asked || isOffered(this.history, this.saying?.text);
  }

  /** The first words after waking, which also answer whatever woke it. */
  async greet(heard: readonly string[] = []): Promise<void> {
    const said = heard.map(mend);
    const cry = said.find(needsCare);
    if (cry) return this.hear(cry);
    const greeting = this.greeting();
    const request = said.filter((text) => !isOnlyHello(text)).at(-1);
    if (request) return this.answer(request, greeting);
    this.asked = asksName(greeting);
    return this.speak(greeting);
  }

  hear(text: string): Promise<void> {
    return this.answer(text);
  }

  /** Lets go of everything said so far, or of all but `rest`, and of whatever is being said right now. */
  forget(rest: readonly Line[] = []): void {
    this.letGo(rest);
    this.company.forgotten(rest);
  }

  /** The same, for something that was forgotten in another tab, which has told everybody already. */
  letGo(rest: readonly Line[]): void {
    this.history = rest;
    this.touchedId = null;
    this.saying = null;
    this.forgettings++;
  }

  /** Another tab went on with the conversation. It is the same one everywhere. */
  follow(history: readonly Line[]): void {
    this.history = history;
  }

  /** Somebody touched a memory. */
  recall(memory: Memory): Promise<void> {
    this.touchedId = memory.id;
    const text = this.moment('recalling').replace('{memory}', memory.text).replace('{Memory}', memory.text[0].toUpperCase() + memory.text.slice(1));
    return this.speak(text, 'tender');
  }

  /** Somebody reached out and touched its face. */
  touched(): Promise<void> {
    this.company.act('chuckle');
    return this.speak(this.moment('touched'), 'delighted');
  }

  /** Something to say when nobody has spoken for a while. */
  idle(): Promise<void> {
    const { reply, talk } = idleRemark(this.setting());
    this.talk = talk;
    return this.speak(reply.text, reply.feeling);
  }

  private greeting(): string {
    const { name, visits } = this.company.book();
    if (name) return this.moment('returning');
    return visits > 1 ? this.moment('returningUnnamed') : FIRST_GREETING;
  }

  /** Thinks about something the visitor said and answers it, after a greeting if there has not been one yet. */
  private async answer(raw: string, greeting: string | null = null): Promise<void> {
    const { company, touchedId, forgettings } = this;
    const text = mend(raw.trim().slice(0, LONGEST));
    if (!text) return;
    const that = this.lastSaid();
    const turn = this.begin();
    this.unanswered = new Map([...this.unanswered, [turn, text]]);
    company.showVisitor(text);
    this.touchedId = null;
    const pondering = setTimeout(() => turn === this.turn && company.feel('thinking'), PONDER_MS);
    try {
      const thought = await think(text, { ...this.setting(), history: this.history, asked: this.asked, touched: touchedId, said: that?.text, saying: this.saying?.text }, company.helpers());
      if (turn !== this.turn || forgettings !== this.forgettings) return;
      this.settleMatters(thought, that);
      const words = this.withGestures({ ...thought, sentences: this.untilInterrupted(turn, thought.sentences) }, () => clearTimeout(pondering));
      // Somebody who needs help does not have to sit through a greeting first.
      const answer = await this.say(turn, greeting && !thought.care ? this.untilInterrupted(turn, this.afterGreeting(greeting, words)) : words);
      this.note(turn, forgettings, [{ role: 'user', content: text, sore: thought.sore }, { role: 'assistant', content: answer }]);
      this.settle(turn);
      if (turn === this.turn && thought.wishes.some((w) => w.kind === 'sing')) await company.sing();
    } finally {
      clearTimeout(pondering);
      this.settle(turn);
      this.end(turn);
    }
  }

  /** An answer can take so long that something said later is written down first. */
  private lastSaid(): Said | null {
    const noted = this.history.findLast(isTheirs);
    const [turn, text] = [...this.unanswered].at(-1) ?? [0, ''];
    if (turn > (noted ? turnOf(noted) : 0)) return { turn, text };
    return noted ? { turn: turnOf(noted), text: noted.content } : null;
  }

  /** Whatever was said in a turn has been answered and written down, or never will be. */
  private settle(turn: number): void {
    this.unanswered = new Map([...this.unanswered].filter(([other]) => other !== turn));
  }

  /** Says hello, answers what woke it, and only then asks for a name, unless it has just offered help. */
  private async *afterGreeting(greeting: string, answer: AsyncIterable<string>): AsyncGenerator<string> {
    const lines = [...sentencesOf(greeting)];
    yield* lines.filter((line) => !asksName(line));
    yield* answer;
    const question = lines.find(asksName);
    if (!question || this.waitingForAnswer || this.company.book().name) return;
    this.asked = true;
    yield question;
  }

  /** Says something that has nothing to do with the conversation, and is not kept with it. */
  tell(text: string): Promise<void> {
    this.asked = false;
    return this.speak(text, 'calm', false);
  }

  private async speak(text: string, feeling: FeelingName = 'tender', isKept = true): Promise<void> {
    const turn = this.begin();
    const { forgettings } = this;
    try {
      this.company.feel(feeling);
      const said = await this.say(turn, this.untilInterrupted(turn, one(text)));
      this.note(turn, forgettings, isKept ? [{ role: 'assistant', content: said }] : []);
    } finally {
      this.end(turn);
    }
  }

  private settleMatters(thought: Thought, that: Said | null): void {
    const { company } = this;
    this.talk = thought.talk;
    this.asked = thought.asksName;
    if (thought.book !== company.book()) company.keep(thought.book);
    if (thought.forgot) this.forget(thought.forgot === 'justNow' ? upTo(that, this.history) : []);
    if (thought.care) company.offerHelp();
    if (thought.puzzled) company.puzzled();
  }

  /** Speaks, and keeps track of how far it has come. */
  private say(turn: number, sentences: AsyncIterable<string>): Promise<string> {
    return this.company.say(this.followed(turn, sentences));
  }

  private async *followed(turn: number, sentences: AsyncIterable<string>): AsyncGenerator<string> {
    let text = '';
    for await (const sentence of sentences) {
      text = text ? `${text} ${sentence}` : sentence;
      this.saying = { turn, text };
      yield sentence;
    }
  }

  /** Stops in the middle of a thought as soon as somebody else has the turn, or it could be about something that was just forgotten. */
  private async *untilInterrupted(turn: number, sentences: AsyncIterable<string>, since = this.forgettings): AsyncGenerator<string> {
    for await (const sentence of sentences) {
      if (turn !== this.turn || since !== this.forgettings) return;
      yield sentence;
    }
  }

  /** The face changes and wishes come true as the first words are spoken, not before. */
  private async *withGestures(thought: Thought, began: () => void): AsyncGenerator<string> {
    let first = true;
    for await (const sentence of thought.sentences) {
      if (first) {
        began();
        this.company.feel(thought.feeling);
        if (thought.gesture) this.company.act(thought.gesture);
        if (thought.wishes.length > 0) this.company.grant(thought.wishes);
      }
      first = false;
      yield sentence;
    }
  }

  /** Adds to the thread of the conversation in the order it was said in, unless something was forgotten since it began. */
  private note(turn: number, since: number, lines: readonly Line[]): void {
    if (this.saying?.turn === turn) this.saying = null;
    if (since !== this.forgettings) return;
    const added = lines.filter(({ content }) => content).map((line) => ({ ...line, turn }));
    this.history = lastPart([...this.history, ...added].sort((a, b) => turnOf(a) - turnOf(b)));
    this.company.noted(this.history);
  }

  private moment(key: keyof typeof MOMENTS): string {
    const setting = this.setting();
    const { line, talk } = pick(`moment:${key}`, MOMENTS[key], setting);
    this.talk = talk;
    const { name } = setting.book;
    return fill(line, name && firstName(name));
  }

  private setting(): Setting {
    return { book: this.company.book(), world: this.company.world(), talk: this.talk, chance: Math.random, now: new Date() };
  }

  private begin(): number {
    this.busy++;
    this.lastWords = Date.now();
    return ++this.turn;
  }

  private end(turn: number): void {
    this.busy--;
    this.lastWords = Date.now();
    if (turn !== this.turn) return;
    this.company.feel('calm');
    this.company.quiet();
  }
}
