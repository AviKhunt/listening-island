const SUM = /(-?\d+(?:\.\d+)?)\s*(plus|\+|minus|-|times|x|\*|×|multiplied by|divided by|\/|÷)\s*(-?\d+(?:\.\d+)?)/i;
const ASKED = /^(?:and |so |ok |hey |mossback )*(?:what|what's|whats|how much|calculate|compute|do you know|can you|tell me)\b|=/i;

const WORK: Readonly<Record<string, (a: number, b: number) => number>> = {
  plus: (a, b) => a + b, '+': (a, b) => a + b,
  minus: (a, b) => a - b, '-': (a, b) => a - b,
  times: (a, b) => a * b, x: (a, b) => a * b, '*': (a, b) => a * b, '×': (a, b) => a * b, 'multiplied by': (a, b) => a * b,
  'divided by': (a, b) => a / b, '/': (a, b) => a / b, '÷': (a, b) => a / b,
};

/** Simple sums. Language models are poor at them, and ferns are not. */
export function reckon(text: string): number | null {
  const found = ASKED.test(text.trim().replace(/’/g, "'")) ? text.match(SUM) : null;
  if (!found) return null;
  const answer = WORK[found[2].toLowerCase()](Number(found[1]), Number(found[3]));
  return Number.isFinite(answer) ? Math.round(answer * 100) / 100 : null;
}
