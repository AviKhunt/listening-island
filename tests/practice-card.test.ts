// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { factsOf } from '../src/practice/advice';
import { measure, type Piece } from '../src/practice/measure';
import type { Review } from '../src/practice/practice';
import { onTheClock, PracticeCard } from '../src/ui/practice';

const QUESTION = 'Tell me about yourself.';
const scene = { kind: 'interview', question: QUESTION, before: null } as const;
const review = (pieces: readonly Piece[]): Review => {
  const report = measure(pieces);
  return { ...scene, state: 'review', report, pieces, facts: factsOf(report, null), advice: 'I would change nothing.', mayBeGrave: false };
};
const SPOKEN: readonly Piece[] = [
  { text: 'Basically I am a software engineer, and I build the parts of a website that nobody sees.', spoken: { from: 1, to: 9 } },
  { text: '<b>Basically</b> I like it when things are fast.', spoken: { from: 13, to: 21 } },
];

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('the card of a practice', () => {
  test('is not there until somebody practices, and gone again afterwards', () => {
    const card = new PracticeCard();
    expect(card.element.hidden).toBe(true);
    card.show({ ...scene, state: 'asking' });
    expect(card.element.hidden).toBe(false);
    card.show(null);
    expect(card.element.hidden).toBe(true);
  });

  test('says where to find help if some of it may have been serious, and only then', () => {
    const card = new PracticeCard();
    card.show(review(SPOKEN));
    expect(card.element.textContent).not.toContain('988');
    card.show({ ...review(SPOKEN), mayBeGrave: true });
    expect(card.element.textContent).toContain('more than practice');
    expect(card.element.querySelector('a[href="tel:988"]')).not.toBeNull();
  });

  test('whoever reads it with the keyboard does not lose their place when it changes', () => {
    const card = new PracticeCard();
    document.body.append(card.element);
    card.show(review(SPOKEN));
    card.element.querySelector('summary')?.focus();
    card.show({ ...scene, state: 'asking' });
    expect(document.activeElement).toBe(card.element);
    card.element.remove();
  });

  test('shows the question, and how long somebody has been speaking for', () => {
    const card = new PracticeCard();
    card.show({ ...scene, state: 'asking' });
    expect(card.element.querySelector('h2')?.textContent).toBe(QUESTION);
    expect(card.element.querySelector('[role=timer]')).toBeNull();
    card.show({ ...scene, state: 'listening' });
    vi.advanceTimersByTime(65_000);
    expect(card.element.querySelector('[role=timer]')?.textContent).toBe('1:05');
    card.show(null);
    expect(card.element.hidden).toBe(true);
    expect(card.element.textContent).toBe('');
    expect(vi.getTimerCount(), 'nothing goes on ticking').toBe(0);
  });

  test('shows that words arrive, and begins at none every time', () => {
    const card = new PracticeCard();
    const count = (): HTMLElement | null => card.element.querySelector('.practice-count');
    card.show({ ...scene, state: 'listening' });
    expect(count()?.hidden).toBe(true);
    card.setCount(1);
    expect(count()?.textContent).toBe('1 word so far');
    card.setCount(12);
    expect(count()?.textContent).toBe('12 words so far');
    card.show({ ...scene, state: 'listening' });
    expect(count()?.hidden).toBe(true);
  });

  test('says what to do when it cannot hear', () => {
    const card = new PracticeCard();
    card.show({ ...scene, state: 'listening' });
    card.setEar('off', 0);
    expect(card.element.textContent).toContain('type your answer');
    card.setEar('learning', 0.4);
    expect(card.element.textContent).toContain('40%');
    card.setEar('hearing', 1);
    expect(card.element.textContent).toContain('I can hear you.');
  });

  test('draws speech and silence as long as they were', () => {
    const card = new PracticeCard();
    card.show(review(SPOKEN));
    const shape = [...card.element.querySelectorAll<HTMLElement>('.practice-shape span')].map((part) => [part.className, Number(part.style.flexGrow)]);
    expect(shape).toEqual([['said', 8], ['silent', 4], ['said', 8]]);
  });

  test('shows every number, and what was heard, with the words somebody leans on', () => {
    const card = new PracticeCard();
    card.show(review(SPOKEN));
    expect([...card.element.querySelectorAll('dt')].map((name) => name.textContent)).toEqual(['Length', 'Pace', 'Longest silence', 'Words you lean on']);
    expect([...card.element.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual(['Basically', 'Basically']);
    expect(card.element.querySelector('details')?.textContent).toContain('4 s of silence');
    expect(card.element.textContent).toContain('None of this is saved');
  });

  test('what was heard can never become markup', () => {
    const card = new PracticeCard();
    card.show(review(SPOKEN));
    expect(card.element.querySelector('b')).toBeNull();
  });

  test('draws nothing for words that were typed or never came', () => {
    const card = new PracticeCard();
    card.show(review([{ text: 'I am a baker.', spoken: null }]));
    expect(card.element.querySelector('.practice-shape')).toBeNull();
    card.show(review([]));
    expect(card.element.querySelector('details')).toBeNull();
    expect(card.element.querySelector('dl')).toBeNull();
  });
});

test.each([[0, '0:00'], [9.9, '0:09'], [60, '1:00'], [754, '12:34']])('%f seconds are %s on the clock', (seconds, shown) => expect(onTheClock(seconds)).toBe(shown));
