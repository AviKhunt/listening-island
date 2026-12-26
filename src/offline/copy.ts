import type { HelperState } from '../shared/helper';
import { CUPBOARD } from './cupboard';
import { LIST, readProgram, sizeOf, type Program, type ProgramFile } from './program';
import type { Surroundings } from './surroundings';

const WORKER = 'sw.js';
/** Files on their way at the same time. */
const AT_ONCE = 4;
/** How often it starts over because the site has changed meanwhile. */
const MOST_TRIES = 3;
/** Straight from the site. On a bad connection the copy that is here would answer otherwise, and its old pages would be kept as new ones. */
const ANEW: RequestInit = { cache: 'no-store' };

type Report = (bytes: number) => void;
type OnProgress = (share: number) => void;

const same = (a: Program, b: Program): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Waits for all of a file, and counts what arrives. With less than about 4 GB free, Chrome keeps no larger file that is still on its way.
 * The headers stay, because the page cannot use several processor threads without them.
 */
async function whole(response: Response, report: Report): Promise<Response> {
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  const meter = new WritableStream<Uint8Array<ArrayBuffer>>({
    write(piece) {
      report(piece.byteLength);
      pieces.push(piece);
    },
  });
  await response.body?.pipeTo(meter);
  const { status, headers } = response;
  return new Response(new Blob(pieces), { status, headers });
}

/** The whole site, kept in the browser of somebody who asked for it, so that it opens without a connection. */
export class OfflineCopy {
  state: HelperState = 'off';
  /** What it takes to keep all of it, or 0 while that is not known. */
  bytes = 0;
  private busy: Promise<void> | null = null;

  constructor(private readonly around: Surroundings) {}

  /** Private windows and old browsers keep nothing. */
  get possible(): boolean {
    return this.around.caches !== undefined && this.around.workers !== undefined;
  }

  /** Finds out whether there is a copy already, and how large one is. */
  async look(): Promise<void> {
    const kept = await this.kept();
    if (kept && !this.busy) this.state = 'ready';
    if (!this.possible) return;
    try {
      this.bytes = sizeOf(kept ?? (await this.newest()));
    } catch (error) {
      console.warn('Nobody knows how large a copy would be.', error);
    }
  }

  /** Fetches whatever is not here yet. `onProgress` receives 0..1. */
  fetch(onProgress: OnProgress = () => undefined): Promise<void> {
    this.busy ??= this.gather(onProgress).finally(() => (this.busy = null));
    return this.busy;
  }

  /** Brings a copy up to date. Does nothing for somebody who never asked for one. */
  async refresh(onProgress?: OnProgress): Promise<void> {
    const kept = await this.kept();
    if (!kept) return;
    this.state = 'ready';
    try {
      const newest = await this.newest();
      if (same(newest, kept)) await this.tidy(kept);
      // Somebody may have deleted it meanwhile.
      else if (await this.kept()) await this.fetch(onProgress);
    } catch (error) {
      console.warn('The copy could not be brought up to date. The one that is here still works.', error);
    }
    this.state = (await this.kept()) ? 'ready' : 'off';
  }

  async remove(): Promise<void> {
    const { caches, workers, root } = this.around;
    // Something that is still arriving would say in the end that it is here.
    await this.busy?.catch(() => undefined);
    await caches?.delete(CUPBOARD);
    await (await workers?.getRegistration(root))?.unregister();
    this.state = 'off';
  }

  private async gather(onProgress: OnProgress): Promise<void> {
    const { caches, workers, root } = this.around;
    if (!caches || !workers) throw new Error('This browser does not keep anything.');
    this.state = 'loading';
    onProgress(0);
    try {
      const cupboard = await caches.open(CUPBOARD);
      const program = await this.collect(cupboard, onProgress);
      await workers.register(new URL(WORKER, root), { scope: root.href });
      await workers.ready;
      // Last, because it says that everything else is here.
      await cupboard.put(new URL(LIST, root), Response.json(program));
      this.state = 'ready';
      onProgress(1);
    } catch (error) {
      this.state = 'failed';
      throw error;
    }
  }

  /** Fetches everything. If the site changes meanwhile it starts over, so that pages and files belong together. */
  private async collect(cupboard: Cache, onProgress: OnProgress): Promise<Program> {
    let program = await this.newest();
    for (let tries = 0; tries < MOST_TRIES; tries++) {
      this.bytes = sizeOf(program);
      const problem = await this.fill(cupboard, program, onProgress).catch((error: unknown) => ({ error }));
      const now = await this.newest();
      if (same(now, program)) {
        if (problem) throw problem.error;
        return program;
      }
      program = now;
    }
    throw new Error('The site keeps changing.');
  }

  /** The pages come after the files they need, so that there is never a page without them. */
  private async fill(cupboard: Cache, { files, pages }: Program, onProgress: OnProgress): Promise<void> {
    let arrived = 0;
    const report: Report = (bytes) => {
      arrived += bytes;
      onProgress(Math.min(1, arrived / Math.max(1, this.bytes)));
    };
    const here = new Set((await cupboard.keys()).map(({ url }) => url));
    const missing = files.filter(({ path }) => !here.has(this.addressOf(path)));
    report(sizeOf({ files, pages: [] }) - sizeOf({ files: missing, pages: [] }));
    await this.fetchAll(cupboard, missing, report);
    // Their names stay the same when they change, unlike those of the files.
    await this.fetchAll(cupboard, pages, report, ANEW);
  }

  private async fetchAll(cupboard: Cache, files: readonly ProgramFile[], report: Report, how?: RequestInit): Promise<void> {
    const queue = [...files];
    const carry = async (): Promise<void> => {
      for (let next = queue.shift(); next; next = queue.shift()) await this.keep(cupboard, next.path, report, how);
    };
    // Whatever can arrive does, so that there is less to fetch next time, and nothing is still on its way when this ends.
    const carried = await Promise.allSettled(Array.from({ length: AT_ONCE }, carry));
    const failed = carried.find(({ status }) => status === 'rejected') as PromiseRejectedResult | undefined;
    if (failed) throw failed.reason;
  }

  private async keep(cupboard: Cache, path: string, report: Report, how?: RequestInit): Promise<void> {
    const response = await this.around.fetch(this.addressOf(path), how);
    if (!response.ok) throw new Error(`"${path}" could not be fetched (${response.status}).`);
    await cupboard.put(this.addressOf(path), await whole(response, report));
  }

  /** Throws away what only an older version needed. This waits for the next visit, because a page of that version may still be open. */
  private async tidy({ files, pages }: Program): Promise<void> {
    const cupboard = await this.around.caches?.open(CUPBOARD);
    if (!cupboard) return;
    const wanted = new Set([...files.map(({ path }) => path), ...pages.map(({ path }) => path), LIST].map((path) => this.addressOf(path)));
    const old = (await cupboard.keys()).filter(({ url }) => !wanted.has(url));
    await Promise.all(old.map((request) => cupboard.delete(request)));
  }

  /** What the copy consists of, or null when there is none, or none that could be used. */
  private async kept(): Promise<Program | null> {
    const { caches } = this.around;
    try {
      const list = this.possible ? await caches?.match(this.addressOf(LIST), { cacheName: CUPBOARD }) : null;
      return list ? readProgram(await list.json()) : null;
    } catch (error) {
      console.warn('The copy cannot be read, so it counts as gone.', error);
      return null;
    }
  }

  private async newest(): Promise<Program> {
    const response = await this.around.fetch(this.addressOf(LIST), ANEW);
    if (!response.ok) throw new Error(`The list of files could not be fetched (${response.status}).`);
    return readProgram(await response.json());
  }

  private addressOf(path: string): string {
    return new URL(path, this.around.root).href;
  }
}
