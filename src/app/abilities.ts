import type { Helpers } from '../mind/brain';
import type { Meaning, Remark } from '../mind/meaning';
import type { Shelf } from '../mind/memory';
import type { Message } from '../mind/persona';
import { Helper, type Hired, type HelperState } from '../shared/helper';
import { isKept, type IsKept } from '../shared/kept';
import { MODELS, type ModelName } from '../shared/models';
import { inTurn } from '../shared/turns';
import type { AbilityView } from '../ui/downloads';
import { murmur } from '../voice/murmur';
import type { VoiceSource } from '../voice/speaker';

const KEY = 'mossback.abilities';
/** A language model that has not begun to answer by now has probably lost the graphics card. */
const PATIENCE_MS = 12000;

const WORDS: Readonly<Record<ModelName, { readonly title: string; readonly detail: string }>> = {
  voice: { title: 'Speak in words', detail: 'Until then it hums, and you can read what it means.' },
  hearing: { title: 'Understand your voice', detail: 'Needs a microphone.' },
  instinct: { title: 'Catch your meaning', detail: 'Helps when you put things in your own way.' },
  mind: { title: 'Talk about anything', detail: 'A language model that runs on your graphics card.' },
};
const NAMES = Object.keys(WORDS) as ModelName[];
/** Notices when somebody needs real help. The language model does not, so it never answers without this one. */
const GUARD = 'instinct' satisfies ModelName;

/** What "Say hello" needs, and in what order. */
export const FOR_TALKING: readonly ModelName[] = ['voice', 'hearing', 'instinct'];

const worker = (make: () => Worker) => (): Hired => make() as unknown as Hired;

/** What was fetched on an earlier visit. */
function noted(shelf: Shelf): ModelName[] {
  try {
    const saved: unknown = JSON.parse(shelf.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? NAMES.filter((n) => saved.includes(n)) : [];
  } catch {
    return [];
  }
}

function note(shelf: Shelf, names: readonly ModelName[]): void {
  try {
    if (names.length > 0) shelf.setItem(KEY, JSON.stringify(names));
    else shelf.removeItem(KEY);
  } catch (error) {
    console.warn('This browser would not remember the download.', error);
  }
}

/** Takes off the list whatever the browser has thrown away since, so that nothing large is ever fetched again without being asked for. */
export async function forgetLost(shelf: Shelf, stillHere: IsKept = isKept): Promise<void> {
  const names = noted(shelf);
  const found = await Promise.all(names.map((name) => stillHere(name)));
  const here = names.filter((_, i) => found[i]);
  note(shelf, here.filter((name) => name !== 'mind' || here.includes(GUARD)));
}

/** The larger things Mossback can learn to do, each fetched only when somebody asks for it. */
export class Abilities {
  readonly hearing = new Helper<Float32Array, string>(worker(() => new Worker(new URL('../voice/hearing.worker.ts', import.meta.url), { type: 'module' })), () => this.onChange());
  private readonly voice = new Helper<string, Float32Array>(worker(() => new Worker(new URL('../voice/speech.worker.ts', import.meta.url), { type: 'module' })), () => this.onChange());
  private readonly instinct = new Helper<Remark, Meaning>(worker(() => new Worker(new URL('../mind/instinct.worker.ts', import.meta.url), { type: 'module' })), () => this.onChange());
  private readonly mind = new Helper<readonly Message[], string>(worker(() => new Worker(new URL('../mind/language.worker.ts', import.meta.url), { type: 'module' })), () => this.onChange());
  private progress: Readonly<Partial<Record<ModelName, number>>> = {};
  /** Waiting until it has been fetched somewhere else. */
  private queued: ReadonlySet<ModelName> = new Set();
  private hums = 0;

  constructor(private readonly shelf: Shelf, private readonly mindBlocked: string | null, private readonly onChange: () => void, private readonly stillHere: IsKept = isKept) {}

  view(): AbilityView<ModelName>[] {
    return NAMES.map((name) => ({
      name, title: WORDS[name].title, detail: `${this.sizeInWords(name)}. ${WORDS[name].detail}`,
      state: this.stateOf(name), progress: this.shareOf(name), blocked: name === 'mind' ? this.mindBlocked : null,
    }));
  }

  stateOf(name: ModelName): HelperState {
    return this.queued.has(name) ? 'loading' : this[name].state;
  }

  /** How much of it has arrived, 0..1. */
  shareOf(name: ModelName): number {
    return this.progress[name] ?? 0;
  }

  /** Fetched on an earlier visit, so already in this browser's cache. */
  had(name: ModelName): boolean {
    return noted(this.shelf).includes(name);
  }

  /** What still has to be downloaded before it can hear and speak. */
  get megabytesToTalk(): number {
    return FOR_TALKING.filter((n) => !this.had(n)).reduce((sum, n) => sum + MODELS[n].megabytes, 0);
  }

  /** What still has to be downloaded before it can do this. */
  megabytesFor(name: ModelName): number {
    return this.together(name).reduce((sum, n) => sum + MODELS[n].megabytes, 0);
  }

  async fetch(name: ModelName): Promise<boolean> {
    if (name === 'mind' && this.mindBlocked) return false;
    const [arrived] = await Promise.all(this.together(name).map((each) => this.load(each)));
    return arrived;
  }

  /** What is fetched when somebody asks for this. */
  private together(name: ModelName): readonly ModelName[] {
    return name === 'mind' && !this.had(GUARD) ? [name, GUARD] : [name];
  }

  private sizeInWords(name: ModelName): string {
    const [own, ...others] = this.together(name).map((n) => ({ title: WORDS[n].title, size: `${MODELS[n].megabytes} MB` }));
    return [own.size, ...others.map(({ title, size }) => `plus ${size} for “${title}”`)].join(', ');
  }

  private async load(name: ModelName): Promise<boolean> {
    const load = (): Promise<void> => this[name].load((share) => {
      const before = this.progress[name] ?? 0;
      this.progress = { ...this.progress, [name]: share };
      if (Math.floor(share * 100) !== Math.floor(before * 100)) this.onChange();
    });
    const isHere = this[name].state === 'ready' || this[name].state === 'loading';
    const loading = isHere ? load() : this.inTurn(name, load);
    this.onChange();
    try {
      await loading;
      // It works from here on, but only what this browser had room for will be here next time.
      const kept = await this.stillHere(name);
      note(this.shelf, NAMES.filter((n) => (n === name ? kept : this.had(n))));
      return true;
    } catch (error) {
      console.warn(`Could not load "${name}".`, error);
      return false;
    } finally {
      this.onChange();
    }
  }

  /** The website has a second list of downloads, and other tabs have their own. */
  private inTurn(name: ModelName, load: () => Promise<void>): Promise<void> {
    this.queued = new Set([...this.queued, name]);
    return inTurn(name, () => {
      this.queued = new Set([...this.queued].filter((other) => other !== name));
      return load();
    });
  }

  /** Frees the memory a model takes, for a page where nobody talks. */
  putAway(name: ModelName): void {
    this[name].dismiss();
    if (name === 'mind') this[GUARD].dismiss();
  }

  /** The files are gone from the browser, so nothing has been fetched any more. */
  forget(): void {
    note(this.shelf, []);
    this.progress = {};
  }

  /** One after another, so that the most useful arrives first. */
  async fetchAll(names: readonly ModelName[]): Promise<void> {
    for (const name of names) await this.fetch(name);
  }

  /** Everything fetched on an earlier visit is still in this browser, so it can come back without being asked for. */
  async recall(): Promise<void> {
    await this.fetchAll(noted(this.shelf));
  }

  helpers(): Helpers {
    const isGuarded = this[GUARD].state === 'ready';
    return {
      ponder: isGuarded && this.mind.state === 'ready' ? (messages) => this.mind.ask(messages, { patience: PATIENCE_MS }) : undefined,
      grasp: isGuarded ? (text, asking) => this.graspOf({ text, asking }) : undefined,
    };
  }

  /** Words when the voice has arrived, humming until then, and humming again if it ever fails. */
  readonly speak: VoiceSource = (sentence) => (this.voice.state === 'ready' ? this.words(sentence) : this.hum(sentence));

  private async *words(sentence: string): AsyncGenerator<Float32Array> {
    let began = false;
    try {
      for await (const piece of this.voice.ask(sentence, { patience: PATIENCE_MS })) {
        began = true;
        yield piece;
      }
    } catch (error) {
      console.warn('The voice stopped working, so Mossback is humming instead.', error);
      if (!began) yield* this.hum(sentence);
    }
  }

  private async *hum(sentence: string): AsyncGenerator<Float32Array> {
    yield await murmur(sentence, ++this.hums);
  }

  private async graspOf(remark: Remark): Promise<Meaning> {
    let found: Meaning = {};
    // Read to its end, because leaving early would tell the worker to stop something it has already finished.
    for await (const meaning of this.instinct.ask(remark, { patience: PATIENCE_MS })) found = meaning;
    return found;
  }
}
