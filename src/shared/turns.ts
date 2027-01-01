/** One after another, in this tab and in every other one. Whoever comes second finds what the first one has fetched, and does not fetch it again. */
export function inTurn<T>(name: string, work: () => Promise<T>, locks: Pick<LockManager, 'request'> | undefined = globalThis.navigator?.locks): Promise<T> {
  return locks ? (locks.request(`mossback.${name}`, work) as Promise<T>) : work();
}
