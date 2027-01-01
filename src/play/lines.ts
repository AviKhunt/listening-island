/** What Mossback says while somebody plays. None of it is kept with the conversation. */
export const DRAWN = [
  'I have never seen that one before. It may stay.',
  'The stars had to ask each other what it is. I knew at once.',
  'Eleven thousand years of sky, and nobody has drawn me that.',
] as const;

export const PHOTOGRAPHED = [
  'There. Was I blinking?',
  'I held still for that. I am good at holding still.',
  'Did you get my good side? It is the one with the trees.',
] as const;

export const STROKED = [
  'Mm. I felt that all the way down to the roots.',
  'Do not stop on my account.',
  'That is the spot. Nobody has found it since the ice melted.',
] as const;

export const oneOf = <T>(lines: readonly T[], chance: () => number): T => lines[Math.min(lines.length - 1, Math.floor(chance() * lines.length))];
