/** An interview, or anything else that is said in one go: a talk, a pitch, a toast. */
export const PRACTICE_KINDS = ['interview', 'talk'] as const;
export type PracticeKind = (typeof PRACTICE_KINDS)[number];

/** Nearly every interview begins with this one. */
const FIRST = 'Tell me about yourself.';
const OTHERS: readonly string[] = [
  'Why do you want this job?',
  'Tell me about something you built, and what you would do differently now.',
  'Tell me about a time when something went wrong. What did you do?',
  'What is the hardest problem you have solved, and where did you begin?',
  'Tell me about a disagreement with somebody you worked with.',
  'What are you good at, and what are you still learning?',
  'Tell me about a time when you had to learn something quickly.',
  'How do you decide what to do first, when everything is urgent?',
  'Tell me about somebody you helped at work.',
  'What do people get wrong about you?',
  'Why should we choose you?',
];

/** What to ask next: first the usual one, then any that was not asked yet, and then all of them again. */
export function nextQuestion(asked: readonly string[], chance: () => number): string {
  if (asked.length === 0) return FIRST;
  const all = [FIRST, ...OTHERS];
  const round = asked.slice(asked.length - (asked.length % all.length));
  const left = all.filter((question) => !round.includes(question) && question !== asked.at(-1));
  return left[Math.min(left.length - 1, Math.floor(chance() * left.length))];
}
