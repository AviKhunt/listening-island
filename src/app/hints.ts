import type { World } from '../world/state';
import type { EarState } from '../ui/talk';

const SHOWN = 3;

/** The useful one, which nobody would guess. */
const PRACTICE = 'Practice an interview';
const AT_HOME: readonly string[] = [
  'How big are you?', 'Take me to space', 'Make it snow', 'I had a hard day', 'Call the whale', 'Show me the northern lights', 'Dive under the sea', 'Tell me a story', 'Show me the pond',
  'Turn it to autumn', 'Sing to me', 'Bring a thunderstorm', 'Plant a cherry tree', 'Light the lanterns', 'What do you remember about me?', 'Write hello in the stars', 'Make it morning', 'Are you real?',
];
const IN_SPACE: readonly string[] = ['Call the whale', 'Write hello in the stars', 'Show me shooting stars', 'Are you ever lonely?', 'How big are you?'];
const IN_THE_SEA: readonly string[] = ['Call the whale', 'Light the lanterns', 'What do you dream about?', 'Sing to me', 'How big are you?'];

/** For when Mossback has offered help: one that takes it, and one that does not need it. */
export const HEAVY_OR_NOT = ['It is too much', 'No, it is nothing heavy'] as const;

const isShowing = (world: World, hint: string): boolean =>
  (world.view === 'fly' && hint === 'How big are you?') || (world.weather === 'snow' && /snow/.test(hint)) || (world.wonders.aurora && /northern/.test(hint)) || (world.season === 'autumn' && /autumn/.test(hint));

/** Three things worth trying from here. The way back always comes first. */
export function hintsFor(world: World, tried: ReadonlySet<string>, chance: () => number): readonly string[] {
  const back = world.view === 'fly' ? ['Put me back down'] : world.realm === 'sky' ? [] : ['Take me home'];
  const all = world.realm === 'space' ? IN_SPACE : world.realm === 'sea' ? IN_THE_SEA : AT_HOME;
  const possible = all.filter((h) => !isShowing(world, h));
  const untried = possible.filter((h) => !tried.has(h));
  const from = untried.length >= SHOWN ? untried : possible;
  const start = Math.floor(chance() * Math.min(3, from.length));
  const useful = world.realm !== 'sky' || tried.has(PRACTICE) ? [] : [PRACTICE];
  return [...back, ...useful, ...from.slice(start), ...from.slice(0, start)].slice(0, SHOWN);
}

/** What the board in the headset says about the microphone. */
export function noteFor(ear: EarState, learned: number): string {
  if (ear === 'off') return 'The microphone is off. Point at a suggestion to say it.';
  if (ear === 'learning') return `Learning to hear, ${Math.round(learned * 100)}%. Point at a suggestion for now.`;
  return { listening: 'Listening', hearing: 'I can hear you', covered: '' }[ear];
}
