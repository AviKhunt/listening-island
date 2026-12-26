import type { Wish } from '../../world/state';
import { MOMENTS } from '../moments';
import type { Topic } from './topic';

const FIREFLIES: Wish = { kind: 'summon', wonder: 'fireflies', on: true };
const FIREWORKS: Wish = { kind: 'summon', wonder: 'fireworks', on: true };
const LANTERNS: Wish = { kind: 'summon', wonder: 'lanterns', on: true };

/** How somebody’s day is going, and which day it is. */
export const DAYS: readonly Topic[] = [
  {
    id: 'triumph', light: true, feeling: 'delighted', gesture: 'nod', wishes: [FIREWORKS],
    heard: /\bi (?:just |finally )*(?:got (?:the|a|my) (?:new )?(?:job|offer|promotion|part|scholarship|visa)|got (?:accepted|promoted|hired|engaged|married)|got in(?=\W*$|[,.!]| (?:and|at)\b)|got into (?:the (?:program|university|college|team|school)\b|(?!(?:an?|the|my|his|her|their|it|trouble|debt|drugs)\b))|passed(?! (?:out|away|by|gas|on)\b)|won(?!'t)|did it(?! (?:again|on purpose|wrong|to|for|because)\b)|graduated|made it(?! (?:rain|snow|up|worse|night|day)\b))\b|\b(?:good|great|amazing) news\b|\b(?:i'm|i am|we're|we are) getting married\b/,
    like: ['I finally finished what I was building', 'I launched my app today', 'they offered me the position', 'I was accepted into university', 'we are having a baby', 'my project finally works'],
    lines: [
      'Oh! Say it again, slower. I want to keep it. And look up, {name}. This deserves some noise.',
      'You did? You did! The trees are doing the thing with their leaves. That is applause.',
    ],
  },
  {
    id: 'failed', feeling: 'tender', wishes: [FIREFLIES],
    heard: /\b(?:i|they|he|she|we)\b.*\b(?:failed|rejected|didn't get|did not get|fired me|got fired|laid (?:me )?off|lost (?:my|the) (?:job|game|match)|bombed|messed up|screwed up|turned me down)\b/,
    like: ['they chose somebody else for the job', 'my application was turned down', 'the interview went badly', 'I was not chosen', 'nobody will hire me', 'I made a big mistake'],
    lines: [
      'They had an hour with you and did not see it. I have had ten minutes, and I would carry you anywhere.',
      'I have watched forests burn, {name}. And I have stayed to watch what comes up afterwards. Stay a little.',
      'Then today was a stone. Put it down here. I collect them, and nobody will know which one was yours.',
    ],
  },
  {
    id: 'deadline', feeling: 'curious',
    heard: /\bdeadlines?\b/,
    lines: ['A line that is dead. And you run towards it? Little one, turn around.'],
  },
  {
    id: 'worry', feeling: 'tender',
    heard: /\b(?:anxious|anxiety|nervous|stressed|stress(?:ful)?|worried|worry|overwhelmed|panic\w*|scared|afraid|burn(?:ed|t) out|burnout|too much work)\b/,
    like: ['I have so much to do', 'I cannot calm down', 'my heart is racing about tomorrow', 'I want to stop thinking', 'can you turn off my thoughts'],
    lines: [
      'Breathe with me. In. And out. That one was mine, but you may keep it.',
      'Put it down for a minute. It will not go anywhere. Worries never do. That is how you know it is safe to rest.',
      'When the whole ocean is too much, {name}, I look at the next wave. Only that one. Then there is another, but by then I am a turtle who has done one.',
    ],
  },
  {
    id: 'tired', feeling: 'sleepy',
    heard: /\bi(?:'m| am| feel)\b.*\b(?:tired|exhausted|sleepy|worn out|drained)\b|\bi can'?t sleep\b|\binsomnia\b/,
    like: ['I barely slept', 'I need some rest'],
    lines: [
      'Then rest here. I will swim smoothly. I can do that, if I think about it.',
      'Lie back in the grass. Count the clouds, not the sheep. We do not have sheep. They kept falling off.',
    ],
  },
  {
    id: 'birthday', light: true, feeling: 'delighted', gesture: 'nod', wishes: [FIREWORKS],
    heard: /\b(?:it's|it is|today is|today's) my birthday\b|\bmy birthday is today\b/,
    lines: ['A whole year, all at once? Then the sky should hear about it. Happy birthday, {name}.'],
  },
  {
    id: 'christmas', light: true, feeling: 'delighted', gesture: 'nod', wishes: [{ kind: 'weather', weather: 'snow' }],
    heard: /\b(?:merry|happy) (?:christmas|xmas|holidays)\b|\b(?:it's|it is) (?:almost |nearly )?christmas\b/,
    lines: [
      'Merry Christmas, {name}. I have no chimney. I do have snow.',
      'Somebody explained Christmas to me once. A tree comes indoors, and so does everybody you love. I liked both halves.',
    ],
  },
  {
    id: 'new-year', light: true, feeling: 'delighted', gesture: 'nod', wishes: [FIREWORKS],
    heard: /\bhappy new year\b/,
    lines: ['Another one already? They come so quickly now. Happy new year, {name}.', 'Happy new year. I have seen a great many of them, and I still look up.'],
  },
  {
    id: 'feast', light: true, feeling: 'delighted', gesture: 'nod', wishes: [LANTERNS],
    heard: /\bhappy (?:thanksgiving|halloween|easter|diwali|deepavali|navratri|hanukkah|chanukah|eid|holi|nowruz|lunar new year|chinese new year|valentine'?s(?: day)?)\b|\beid mubarak\b/,
    lines: ['The same to you, {name}. We keep a few lights up here for days like that. Look.'],
  },
  {
    id: 'pat', sure: true, feeling: 'delighted', gesture: 'chuckle',
    heard: /\b(?:pat|pet|stroke|touch|scratch|tickle|rub|boop|poke|hug|cuddle|kiss)(?:ing)? (?:you|your (?:\w+ )?(?:head|nose|face|chin|cheek|neck|beak|shell|back|moss))\b/,
    lines: MOMENTS.touched,
  },
  {
    id: 'loved', feeling: 'tender', gesture: 'bow',
    heard: /\bi (?:really |think i )?love you\b|\bi (?:just )?(?:want to|wanna) be with you\b(?! again)|\byou(?:'re| are) my (?:best )?friend\b|\bmarry me\b/,
    like: ['you mean a lot to me'],
    lines: ['Oh. I have loved a great many things that fit on my back, {name}. You fit very well.', 'I felt that all the way down to the barnacles. I love you too, small one.'],
  },
  {
    id: 'fondness', feeling: 'tender', gesture: 'nod',
    heard: /\bdo you (?:love|like|hate|miss) me\b|\bare we friends\b/,
    lines: ['You said hello to an island, just to be polite. Yes. I like you very much.'],
  },
  {
    id: 'stay', feeling: 'tender', gesture: 'nod',
    heard: /\b(?:never|don'?t|do not) (?:ever )?want to leave\b|\bnever want to go (?:home|back|away)\b|\b(?:can|could|may) (?:i|we) (?:please )?(?:stay|live|move in)(?: (?:up )?here| with you)?(?: for ?ever| for good| a while| tonight)?\W*$|\b(?:want to|would like to|i'd like to|wish i could|could) (?:stay|live|remain) (?:up )?here\b|\bwant this (?:moment|day|night|dream|evening) to (?:last|never end|go on)\b/,
    lines: ['Then stay. I have nowhere to be, and I am getting there slowly.', 'There is room behind the great tree, {name}. The rent is one good story a year.'],
  },
  {
    id: 'joy', light: true, feeling: 'delighted', gesture: 'nod',
    heard: /\bi(?:'m| am| feel|'m feeling) (?:so |really |very |feeling |quite |pretty )*(?:happy|great|good|excited|amazing|wonderful|fantastic|fine|well|better|okay|ok|proud)\b|\b(?:best|great|good|lovely) day\b/,
    like: ['today was wonderful', 'I feel like dancing', 'life is good'],
    lines: [
      'Good. Stay in it a while, {name}. People leave happiness so early, as if somebody else needed the chair.',
      'I can tell. The flowers are leaning towards you. They are terrible gossips.',
    ],
  },
  {
    id: 'bored', feeling: 'curious',
    heard: /\bi(?:'m| am| feel| get) (?:so |a bit |a little |really |very |just )*bored\b|\bthis is (?:so |a bit |really )?boring\b/,
    lines: ['Good. Boredom is how I came by the forest. Ask me for a whale, and see what that does to the afternoon.'],
  },
];
