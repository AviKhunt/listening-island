import type { FeelingName } from '../../creature/feelings';
import type { Wish } from '../../world/state';

export type Gesture = 'nod' | 'shake' | 'chuckle' | 'bow';

/** Something people say to Mossback, and what Mossback says back. `{name}` disappears when there is no name yet. */
export interface Topic {
  readonly id: string;
  readonly heard: RegExp;
  /** Other ways of putting it, for matching by meaning rather than by words. */
  readonly like?: readonly string[];
  readonly lines: readonly string[];
  readonly feeling: FeelingName;
  readonly gesture?: Gesture;
  readonly wishes?: readonly Wish[];
  /** Always answered with these lines, even when a language model could answer instead. */
  readonly sure?: boolean;
  /** Cheerful, or dry. Never said when something hurts. */
  readonly light?: boolean;
}
