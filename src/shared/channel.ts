/** A queue between something that calls back and something that waits. */
export class Channel<T> {
  private readonly waiting: T[] = [];
  private wake: ((item: T) => void) | null = null;

  put(item: T): void {
    if (!this.wake) {
      this.waiting.push(item);
      return;
    }
    const { wake } = this;
    this.wake = null;
    wake(item);
  }

  /** Resolves with the next item, or gives up after `patience` milliseconds. */
  take(patience = Infinity): Promise<T> {
    if (this.waiting.length > 0) return Promise.resolve(this.waiting.shift() as T);
    return new Promise((resolve, reject) => {
      const giveUp = (): void => {
        this.wake = null;
        reject(new Error('The answer took too long.'));
      };
      const timer = Number.isFinite(patience) ? setTimeout(giveUp, patience) : undefined;
      this.wake = (item) => {
        clearTimeout(timer);
        resolve(item);
      };
    });
  }
}
