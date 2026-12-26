import { Channel } from './channel';

/** What the page says to a helper. */
export type ToHelper<Q> = { readonly kind: 'load' } | { readonly kind: 'ask'; readonly id: number; readonly ask: Q } | { readonly kind: 'stop'; readonly id: number };

/** What a helper says back. */
export type FromHelper<A> =
  | { readonly kind: 'progress'; readonly loaded: number; readonly total: number }
  | { readonly kind: 'ready' }
  | { readonly kind: 'failed'; readonly why: string }
  | { readonly kind: 'part'; readonly id: number; readonly part: A }
  | { readonly kind: 'end'; readonly id: number }
  | { readonly kind: 'error'; readonly id: number; readonly why: string };

/** The little of a Worker that is needed here, so that tests can stand in for one. */
export interface Port {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((event: { readonly data: never }) => void) | null;
}

/** A worker, as the page sees it. */
export interface Hired extends Port {
  /** There is no message when the worker's own file could not be fetched. */
  onerror: ((event: { readonly message?: string }) => void) | null;
  terminate(): void;
}

export type HelperState = 'off' | 'loading' | 'ready' | 'failed';

/** The page's side of a model that runs in a worker: load it once, then ask it things. */
export class Helper<Q, A> {
  state: HelperState = 'off';
  private port: Hired | null = null;
  private loading: Promise<void> | null = null;
  private settle: { readonly resolve: () => void; readonly reject: (error: Error) => void } | null = null;
  private onProgress: (share: number) => void = () => undefined;
  private readonly inboxes = new Map<number, Channel<FromHelper<A>>>();
  private last = 0;

  /** `onLost` hears about a worker that fell over after it had been ready. */
  constructor(private readonly hire: () => Hired, private readonly onLost: () => void = () => undefined) {}

  /** `onProgress` receives 0..1. */
  load(onProgress?: (share: number) => void): Promise<void> {
    if (onProgress) this.onProgress = onProgress;
    this.loading ??= this.begin();
    return this.loading;
  }

  /** Lets the worker go, and with it the memory it takes. What it has downloaded stays in the browser. */
  dismiss(): void {
    if (this.state !== 'ready') return;
    this.port?.terminate();
    this.port = null;
    this.loading = null;
    this.state = 'off';
  }

  async *ask(question: Q, { patience = Infinity, transfer = [] }: { readonly patience?: number; readonly transfer?: Transferable[] } = {}): AsyncGenerator<A> {
    const { port } = this;
    if (!port || this.state !== 'ready') throw new Error('This helper is not ready yet.');
    const id = ++this.last;
    const inbox = new Channel<FromHelper<A>>();
    this.inboxes.set(id, inbox);
    port.postMessage({ kind: 'ask', id, ask: question } satisfies ToHelper<Q>, transfer);
    let done = false;
    try {
      while (true) {
        const message = await inbox.take(patience);
        if (message.kind === 'part') {
          yield message.part;
          continue;
        }
        done = true;
        if (message.kind === 'error') throw new Error(message.why);
        return;
      }
    } finally {
      this.inboxes.delete(id);
      if (!done) port.postMessage({ kind: 'stop', id } satisfies ToHelper<Q>);
    }
  }

  private begin(): Promise<void> {
    this.state = 'loading';
    this.port ??= this.hire();
    this.port.onmessage = ({ data }) => this.receive(data);
    this.port.onerror = ({ message }) => this.fall(message || 'The helper could not be started.');
    this.port.postMessage({ kind: 'load' } satisfies ToHelper<Q>);
    return new Promise((resolve, reject) => {
      this.settle = { resolve, reject };
    });
  }

  /** A worker that fell over does not get up again, so the next try hires another. */
  private fall(why: string): void {
    const wasReady = this.state === 'ready';
    this.port?.terminate();
    this.port = null;
    this.receive({ kind: 'failed', why });
    [...this.inboxes].forEach(([id, inbox]) => inbox.put({ kind: 'error', id, why }));
    if (wasReady) this.onLost();
  }

  private receive(message: FromHelper<A>): void {
    switch (message.kind) {
      case 'progress':
        this.onProgress(message.total > 0 ? Math.min(1, message.loaded / message.total) : 0);
        return;
      case 'ready':
        this.state = 'ready';
        this.settle?.resolve();
        return;
      case 'failed':
        this.state = 'failed';
        this.loading = null;
        this.settle?.reject(new Error(message.why));
        return;
      default:
        this.inboxes.get(message.id)?.put(message);
    }
  }
}
