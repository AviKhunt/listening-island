/** Thumbsticks rarely rest at exactly zero. */
const WOBBLE = 0.18;
const PUSHED = 0.7;
const LET_GO = 0.35;

/** Ignores the wobble of a stick at rest, and runs smoothly to 1 from there. */
export function steady(value: number): number {
  const size = Math.abs(value);
  return size <= WOBBLE ? 0 : (Math.sign(value) * (size - WOBBLE)) / (1 - WOBBLE);
}

/** Reports one push of a stick once, however long it is held. */
export class Flick {
  private held = false;

  feed(value: number): -1 | 0 | 1 {
    const size = Math.abs(value);
    if (this.held) {
      this.held = size > LET_GO;
      return 0;
    }
    if (size < PUSHED) return 0;
    this.held = true;
    return value > 0 ? 1 : -1;
  }
}
