export interface MotionFacts {
  /** The device asks for less movement. */
  readonly reduced: boolean;
  /** The browser is asked to save data. */
  readonly saving: boolean;
}

export const mayMove = ({ reduced, saving }: MotionFacts): boolean => !reduced && !saving;

type Listener = (moving: boolean) => void;

/** Whether the pictures of the page move. One button stops them all. */
export class Motion {
  private listeners: readonly Listener[] = [];

  constructor(private moves: boolean) {}

  get moving(): boolean {
    return this.moves;
  }

  toggle(): void {
    this.moves = !this.moves;
    this.listeners.forEach((listener) => listener(this.moves));
  }

  listen(listener: Listener): void {
    this.listeners = [...this.listeners, listener];
  }
}

/** Tells whether something can be seen, now and whenever that changes. */
export function watch(element: Element, onChange: (seen: boolean) => void): void {
  new IntersectionObserver((entries) => onChange(entries.some(({ isIntersecting }) => isIntersecting))).observe(element);
}
