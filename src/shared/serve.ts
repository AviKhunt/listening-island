import type { FromHelper, Port, ToHelper } from './helper';

/** Something a worker can do. */
export interface Skill<Q, A> {
  load(progress: (loaded: number, total: number) => void): Promise<void>;
  answer(ask: Q, stopped: () => boolean): AsyncIterable<A>;
}

const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Sound is handed over rather than copied. */
const transferable = (part: unknown): Transferable[] => (part instanceof Float32Array && part.buffer instanceof ArrayBuffer ? [part.buffer] : []);

/** The worker's side: answers questions one at a time, and stops early when nobody is listening. */
export function serve<Q, A>(skill: Skill<Q, A>, port: Port): void {
  const stopped = new Set<number>();
  let queue: Promise<void> = Promise.resolve();
  const tell = (message: FromHelper<A>, transfer: Transferable[] = []): void => port.postMessage(message, transfer);

  const answer = async (id: number, ask: Q): Promise<void> => {
    try {
      for await (const part of skill.answer(ask, () => stopped.has(id))) {
        if (stopped.has(id)) break;
        tell({ kind: 'part', id, part }, transferable(part));
      }
      tell({ kind: 'end', id });
    } catch (error) {
      tell({ kind: 'error', id, why: reason(error) });
    } finally {
      stopped.delete(id);
    }
  };

  const load = async (): Promise<void> => {
    try {
      await skill.load((loaded, total) => tell({ kind: 'progress', loaded, total }));
      tell({ kind: 'ready' });
    } catch (error) {
      tell({ kind: 'failed', why: reason(error) });
    }
  };

  port.onmessage = ({ data }: { readonly data: ToHelper<Q> }) => {
    if (data.kind === 'stop') stopped.add(data.id);
    else queue = queue.then(() => (data.kind === 'load' ? load() : answer(data.id, data.ask)));
  };
}
