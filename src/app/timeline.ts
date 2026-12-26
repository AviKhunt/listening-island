interface Step {
  elapsed: number;
  readonly seconds: number;
  readonly draw: (share: number) => void;
  readonly done: () => void;
}

/** Runs scenes in the world's own time, so that a hidden tab pauses the story instead of skipping it. */
export class Timeline {
  private steps: readonly Step[] = [];

  /** Calls `draw` with 0..1 until the time is up. */
  tween(seconds: number, draw: (share: number) => void): Promise<void> {
    return new Promise((done) => {
      this.steps = [...this.steps, { elapsed: 0, seconds, draw, done }];
    });
  }

  wait(seconds: number): Promise<void> {
    return this.tween(seconds, () => undefined);
  }

  update(dt: number): void {
    const { steps } = this;
    const ended = steps.filter((s) => {
      s.elapsed += dt;
      s.draw(Math.min(1, s.elapsed / s.seconds));
      return s.elapsed >= s.seconds;
    });
    if (ended.length === 0) return;
    this.steps = this.steps.filter((s) => !ended.includes(s));
    ended.forEach((s) => s.done());
  }
}
