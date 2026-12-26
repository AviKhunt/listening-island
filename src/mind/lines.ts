import { CHATTER, COURTESIES } from './topics/chatter';
import { DAYS } from './topics/days';
import { FACTS } from './topics/facts';
import { HURTING } from './topics/hurting';
import { ITSELF } from './topics/itself';
import { THINGS } from './topics/things';
import type { Topic } from './topics/topic';

export type { Gesture, Topic } from './topics/topic';

const lightly = (topics: readonly Topic[]): readonly Topic[] => topics.map((topic) => ({ ...topic, light: true }));

/** The order matters: the first that fits is used, so what hurts comes first, and the particular before the general. */
export const TOPICS: readonly Topic[] = [...HURTING, ...FACTS, ...DAYS, ...ITSELF, ...CHATTER, ...lightly([...THINGS, ...COURTESIES])];

/** For what nobody foresaw. It could be anything, so nothing here agrees or cheers. `{thing}` is a word borrowed from the visitor. */
export const PUZZLED = {
  thing: [
    'A {thing}. I have not met one of those. Is it heavy?',
    'Tell me more about the {thing}. I have time. Time is mostly what I have.',
    'We had something like a {thing}, before the ice. It was slower. Everything was.',
  ],
  question: [
    'I do not know that one. I thought I had run out of things I do not know.',
    'I asked an owl that once. She only asked me back.',
    'Some questions are seeds. Leave that one with me, and look again in a few years.',
  ],
  statement: [
    'I turned that over, like a stone. There was something alive under it. Go on.',
    'Hm. The pines heard you too. They have gone quiet, and they only do that to listen. Go on.',
    'That is new to me. Tell me the rest of it.',
    'I will be thinking about that until spring.',
  ],
} as const;

/** What Mossback says when a wish comes true. */
export const ACKNOWLEDGEMENTS: Readonly<Record<string, readonly string[]>> = {
  'weather:rain': ['Rain. Yes. The ferns have been asking.', 'Here it comes. Put your face up. I am told that it helps.'],
  'weather:storm': ['Loud, is it not? That is only the sky clearing its throat.', 'Hold on to a tree. They like to be asked.'],
  'weather:snow': ['Hush, everyone. It is doing it.', 'Snow, then. Each one is different. I check.'],
  'weather:mist': ['Then I will breathe out.', 'There. Now we are a secret.'],
  'weather:clear': ['There. I blew them off.', 'Off you go, clouds. Come back when you are interesting.'],
  'weather:cloudy': ['A blanket, then. A grey one. They are the softest.'],
  'season:spring': ['Wake up, wake up, all of you. We have a visitor.', 'Spring. The trees have been rehearsing.'],
  'season:summer': ['Ah. The warm side of the year.'],
  'season:autumn': ['Let go, everyone. They always make such a show of it.', 'Autumn. Watch the maples. They have waited all year to be looked at.'],
  'season:winter': ['Sleep now, trees. I will keep the count.'],
  'summon:aurora': ['I will draw the curtains. Look north.', 'Those are the lights I used to steer by. Then I stopped steering. They kept shining. I thought that was generous.'],
  'summon:whale': ['Here she comes. She is shy. Do not tell her that she is large.', 'I called. She will take her time. She learned it from me.'],
  'summon:fireflies': ['Small lights. Large opinions.', 'Come out, come out. They like you.'],
  'summon:butterflies': ['They were caterpillars this morning. Be gentle. They are still getting used to it.'],
  'summon:lanterns': ['Somewhere, somebody is hoping for something. This is where it goes.', 'Pick one, {name}. That one is yours now.'],
  'summon:meteors': ['Quick, a wish. No, not out loud.', 'The sky is letting go of a few things. It does that when it feels safe.'],
  'summon:rainbow': ['It is only there because you are standing where you are standing. I think about that a great deal.'],
  'summon:fireworks': ['Cover the ears of the owls. Now.', 'Loud flowers. Very short summer. Look up, {name}.'],
  dismiss: ['Enough, then. They have gone home.', 'Hush now. There. Only the wind.'],
  'travel:space': ['Hold on to something. A tree. Trees are good. Up we go.', 'I have not swum this far up since I was young and foolish. Eight thousand or so. Come.'],
  'travel:sea': ['A deep breath, little one. You will not need it, but it is polite.', 'Down, then. Down to where the noise stops.'],
  'travel:sky': ['Home. Where the rain knows my name.'],
  'view:fly': ['Step back, then. Further. A little further. There I am.', 'Very well. Do not be alarmed. I am mostly friendly.'],
  'view:stand': ['Come down. The grass has missed you.'],
  'visit:pond': ['This way. Mind the edge. The fish will pretend that they were not waiting.', 'The pond. It began as one very long rain, and it never quite left.'],
  'visit:tree': ['Up the hill, then. Do not ask its age. It will only start telling you.', 'Come and meet the old one. Walk slowly. It likes to be approached.'],
  'visit:face': ['Closer, then. Do not mind the breath. It is mostly moss.', 'Here I am. All the years are in the wrinkles. You may count them.'],
  'time:night': ['Give the sun a moment. It does not like to be hurried. There. Night.', 'Close your eyes. Now open them. I have always liked that trick.'],
  'time:dawn': ['Morning, then. The birds will want to take credit.'],
  'time:day': ['Up you come, sun. That is it. Mind the trees.'],
  'time:dusk': ['The best part of the day is how slowly it leaves.', 'Look west, {name}. It is showing off for you.'],
  write: ['Give them a moment. They have never had to spell before.', 'There. Now it is official. The sky has it.'],
  'write:none': ['Back to your places, all of you. That was very good.'],
  grow: ['Here. Something small. Everything on me was small once.', 'There. It will be taller than you by the time you have finished being surprised.'],
  'grow:full': ['There is no room left on me, little one. Come and lean on the ones you have already planted.'],
  sing: ['I know only the one song. It is long. Here is a corner of it.'],
  calm: ['Shh. There. Only us, and the wind.'],
};

/** Said to the air when nobody has spoken for a while. */
export const REMARKS: readonly string[] = [
  'You are quiet. Good. So am I.',
  'If you like, ask me for snow. I have been saving some.',
  'Do you see the stones by the pond? They are not doing anything either.',
  'Somebody planted a word in me once, and it came up as a birch. Tell me something. I would like another birch.',
  'You could ask me to step back. Most people do not realise what they are standing on.',
  'I can write with the stars, you know. They are out of practice, but willing.',
  'A leaf just fell. I felt it. It was very polite.',
];
