import { describe, expect, test } from 'vitest';
import { mend } from '../src/mind/mend';
import { learn, emptyBook } from '../src/mind/memory';
import { MOST_TURNS, promptFor } from '../src/mind/persona';
import { initialWorld } from '../src/world/state';

describe('what the language model is told', () => {
  const book = learn({ ...emptyBook, name: 'Avi Khunt' }, 'I love thunderstorms', 0).book;

  test('who it is, who it is with, and what is around them', () => {
    const [system] = promptFor({ book, world: initialWorld, history: [], said: 'Hello' });
    expect(system.role).toBe('system');
    expect(system.content).toContain('Mossback');
    expect(system.content).toContain('Avi');
    expect(system.content).not.toContain('Khunt');
    expect(system.content).toContain('you love thunderstorms');
    expect(system.content).toContain('dawn in summer');
  });

  test('ends with what was just said, after examples and recent talk only', () => {
    const history = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `line ${i}` }) as const);
    const prompt = promptFor({ book: emptyBook, world: initialWorld, history, said: 'And now?' });
    expect(prompt.at(-1)).toEqual({ role: 'user', content: 'And now?' });
    expect(prompt.filter((m) => m.content.startsWith('line'))).toHaveLength(MOST_TURNS);
    expect(prompt.at(-2)?.content).toBe('line 39');
  });

  test('roles take turns, whatever the history looks like', () => {
    const history = [{ role: 'assistant', content: 'Hello.' }, { role: 'assistant', content: 'Still here.' }, { role: 'user', content: 'Yes' }] as const;
    const roles = promptFor({ book: emptyBook, world: initialWorld, history, said: 'Good' }).slice(1).map((m) => m.role);
    roles.forEach((role, i) => expect(role).toBe(i % 2 ? 'assistant' : 'user'));
  });

  test('something very long is cut short', () => {
    const prompt = promptFor({ book: emptyBook, world: initialWorld, history: [], said: 'a '.repeat(5000) });
    expect(prompt.at(-1)?.content.length).toBeLessThan(700);
  });
});

test('the model is shown how to admit what it cannot do, since a small one agrees to everything', () => {
  const answers = promptFor({ book: emptyBook, world: initialWorld, history: [], said: 'Can you wash my car?' }).filter(({ role }) => role === 'assistant');
  expect(answers.filter(({ content }) => /\b(?:cannot|so no)\b/.test(content))).toHaveLength(2);
});

describe('mending what was misheard', () => {
  test.each([
    ['Right my name in the stars.', 'Write my name in the stars.'],
    ['Can you bring the wheel?', 'Can you bring the whale?'],
    ['Take Meta space.', 'Take me to space.'],
    ['Plan three trees.', 'Plant three trees.'],
    ['Plant free trees', 'Plant three trees'],
    ['Step by can let messy all of you.', 'Step back and let me see all of you.'],
    ['Hello Moss Back', 'Hello Mossback'],
    // Typed in a hurry
    ['im so tired and i dont know why', "I'm so tired and i don't know why"], ['Dont go, youre funny', "Don't go, you're funny"], ['whats your name', "what's your name"], ['idk what to say', "I don't know what to say"],
    ['id like some rain', "I'd like some rain"], ['ill be back when its dark', "I'll be back when its dark"], ['Theyre here and she wont leave', "They're here and she won't leave"],
    ['teh whale adn my freind', 'the whale and my friend'], ['I cant breath', "I can't breathe"], ['stay bc im sad', "stay because I'm sad"], ['Folowing the docter untill tommorow', 'Following the doctor until tomorrow'],
    ['so ill just go', "so I'll just go"], ['hes gone, shes sad', "he's gone, she's sad"], ['write that im sorry in the stars', "write that I'm sorry in the stars"],
  ])('%s', (heard, meant) => expect(mend(heard)).toBe(meant));

  test.each([
    'You are right my friend', 'I fell off the wheel', 'My plan is simple', 'I passed by the free market',
    'I feel ill just thinking about it', 'He is ill be gentle', 'the ill just need rest', 'My name is Im', 'Call me Im', 'write Hes in the stars', 'Kéim and Zoéim', 'I live in BC', 'one breath at a time', 'write teh', 'my id be checked',
  ])('leaves alone: %s', (text) => {
    expect(mend(text)).toBe(text);
  });
});
