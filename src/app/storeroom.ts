import type { OfflineCopy } from '../offline/copy';
import { CUPBOARD } from '../offline/cupboard';
import { isFilled } from '../shared/kept';
import { MODEL_CACHE, MODELS, type Fetchable, type ModelName } from '../shared/models';
import type { AbilityView } from '../ui/downloads';
import type { Abilities } from './abilities';

export interface StoreroomOptions {
  /** Whether a model is put away again once it has arrived, as on the website, where nobody talks. */
  readonly putsAway: boolean;
  /** Somebody else on this page brings the offline copy up to date. */
  readonly looksOnly?: boolean;
  readonly caches: CacheStorage | undefined;
  readonly onChange: () => void;
}

type Learning = Pick<Abilities, 'view' | 'fetch' | 'had' | 'putAway' | 'forget'>;

const BYTES_PER_MEGABYTE = 1e6;
const sum = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0);

/** Everything a visitor can keep on their own computer: the island itself, and what it can learn. */
export class Storeroom {
  /** How much of the island itself has arrived, 0..1. */
  private arrived = 0;
  /** What did arrive, but this browser had no room to keep. */
  private homeless: ReadonlySet<ModelName> = new Set();
  /** Whether a cache holds anything, which may be parts of something that never arrived completely. */
  private filled = false;

  constructor(private readonly abilities: Learning, private readonly copy: OfflineCopy, private readonly options: StoreroomOptions) {}

  view(): readonly AbilityView[] {
    const learned = this.abilities.view();
    return [this.program(), ...(this.options.putsAway ? learned.map((view) => this.kept(view)) : learned)];
  }

  /** What still has to come, as far as this device can use it. */
  get megabytes(): number {
    return sum(this.missing().map(({ name }) => this.sizeOf(name)));
  }

  /** How much of everything is here, 0..1. */
  get share(): number {
    const usable = this.usable();
    const here = usable.map(({ name, state, progress }) => this.sizeOf(name) * (state === 'ready' ? 1 : state === 'loading' ? progress : 0));
    return sum(here) / sum(usable.map(({ name }) => this.sizeOf(name)));
  }

  get busy(): boolean {
    return this.view().some(({ state }) => state === 'loading');
  }

  get complete(): boolean {
    return this.missing().length === 0;
  }

  get empty(): boolean {
    return this.view().every(({ state }) => state !== 'ready');
  }

  /** Whether there is anything to delete. */
  get removable(): boolean {
    return this.filled || !this.empty;
  }

  /** Finds out what is here from an earlier visit, and then brings it up to date. */
  async look(): Promise<void> {
    await this.copy.look();
    await this.takeStock();
    if (!this.options.looksOnly) await this.copy.refresh((share) => this.follow(share));
    this.options.onChange();
  }

  async fetch(name: Fetchable): Promise<boolean> {
    const arrived = await (name === 'program' ? this.fetchProgram() : this.learn(name));
    await this.takeStock();
    return arrived;
  }

  /** One after another, so that the island is complete before what it can learn. */
  async fetchAll(): Promise<void> {
    for (const { name } of this.missing()) await this.fetch(name);
  }

  /** Deletes every download. What Mossback remembers is something else, and stays. */
  async clear(): Promise<void> {
    await this.copy.remove();
    await this.options.caches?.delete(MODEL_CACHE);
    this.abilities.forget();
    this.homeless = new Set();
    await this.takeStock();
  }

  private async fetchProgram(): Promise<boolean> {
    try {
      const fetching = this.copy.fetch((share) => this.follow(share));
      this.options.onChange();
      await fetching;
      return true;
    } catch (error) {
      console.warn('The island could not be kept for later.', error);
      return false;
    }
  }

  /** On the website nobody talks, so there a model that arrived is only of use if it has been kept. */
  private async learn(name: ModelName): Promise<boolean> {
    const arrived = await this.abilities.fetch(name);
    if (!this.options.putsAway) return arrived;
    this.abilities.putAway(name);
    const kept = this.abilities.had(name);
    this.homeless = new Set([...this.homeless].filter((other) => other !== name).concat(arrived && !kept ? name : []));
    return arrived && kept;
  }

  /** Tells the page how far along the island is, but only when there is something to see. */
  private follow(share: number): void {
    const moved = Math.floor(share * 100) !== Math.floor(this.arrived * 100);
    this.arrived = share;
    if (moved) this.options.onChange();
  }

  private async takeStock(): Promise<void> {
    const filled = await Promise.all([CUPBOARD, MODEL_CACHE].map((name) => isFilled(name, this.options.caches)));
    this.filled = filled.includes(true);
    this.options.onChange();
  }

  /** Shows whether a model has been kept, whatever its worker is doing. While that is not certain yet, it is still arriving. */
  private kept(view: AbilityView<ModelName>): AbilityView {
    if (view.state !== 'off' && view.state !== 'ready') return view;
    if (this.abilities.had(view.name)) return { ...view, state: 'ready' };
    if (this.homeless.has(view.name)) return { ...view, state: 'failed' };
    return view.state === 'ready' ? { ...view, state: 'loading' } : view;
  }

  private usable(): readonly AbilityView[] {
    return this.view().filter(({ blocked }) => !blocked);
  }

  private missing(): readonly AbilityView[] {
    return this.usable().filter(({ state }) => state !== 'ready');
  }

  private sizeOf(name: Fetchable): number {
    return name === 'program' ? Math.ceil(this.copy.bytes / BYTES_PER_MEGABYTE) : MODELS[name].megabytes;
  }

  private program(): AbilityView {
    const { state, possible } = this.copy;
    const size = this.sizeOf('program');
    return {
      name: 'program', title: 'Open without the internet', detail: `${size ? `${size} MB. ` : ''}Keeps the whole island in this browser.`,
      state, progress: this.arrived, blocked: possible ? null : 'This browser does not keep pages for later.',
    };
  }
}
