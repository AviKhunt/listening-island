import type { Wish } from '../../world/state';
import { CRUEL_TO_SELF } from '../care';
import { GRIEF, LONELINESS, SORROW } from '../signs';
import type { Topic } from './topic';

const FIREFLIES: Wish = { kind: 'summon', wonder: 'fireflies', on: true };

/** What weighs on somebody. It comes before everything else, so that nobody who is grieving gets snow for Christmas. */
export const HURTING: readonly Topic[] = [
  {
    id: 'unkind', sure: true, feeling: 'tender',
    heard: CRUEL_TO_SELF,
    like: ['I am not good enough', 'I ruin everything', 'I let everybody down', 'nothing I do is ever right'],
    lines: [
      'I know what heavy is, {name}. I have carried mountains that were still growing. You are not heavy. Sit with me, and tell me what happened.',
      'The crows talk like that about everybody. I have never once found them to be right. What did today do to you?',
      'If a small tree told me that about itself, I would move over, so that it got more sun. And tell somebody with arms, too, if it has felt this way for long.',
    ],
  },
  {
    id: 'grief', feeling: 'sad', wishes: [FIREFLIES],
    heard: GRIEF,
    like: ['my grandmother passed last month', 'someone I love has died', 'I miss my grandmother so much', 'I want them to come back', 'I wish I could see her one more time'],
    lines: [
      'Oh. I am so sorry, {name}. Tell me about them, if you like. Or do not, and I will stay beside you while you do not.',
      'Love that size does not know where to go at first. Mine went into the trees. That took a long time, and it was all right that it took a long time.',
    ],
  },
  {
    id: 'unwell', feeling: 'tender', gesture: 'nod',
    heard: /\b(?:is|are|'s|feels?|got|been|am|'m|getting) (?:very |really |so |quite |badly )*(?:sick(?! of)|ill|unwell|injured|in (?:the )?hospital)\b|\bunder the weather\b|\b(?:cancer|surgery|chemo\w*|headaches?|migraines?|fever|the flu|covid|pneumonia)\b|\bbroke my (?:\w+ )?(?:arm|leg|wrist|ankle|foot|hand|finger|toe|nose|ribs?|back|hip)\b|\bmy (?:head|back|teeth|tooth|stomach|tummy|belly|throat|knees?|feet|foot|neck|chest|ears?|hands?|arms?|legs?) (?:really |still )?(?:hurts?|aches?|(?:is|are) killing me)\b|\bcan'?t feel my (?:legs?|arms?|hands?|feet|face|fingers?)\b|\bi (?:hurt|injured|twisted|sprained|pulled) my (?:\w+ )?(?:knee|ankle|wrist|foot|leg|arm|hand|finger|toe|back|neck|shoulder|head)\b|\bi (?:passed out|fainted)\b|\bi took (?:an?|one|two|some) (?:painkillers?|aspirin|ibuprofen|tylenol)\b/,
    like: ['the doctor had bad news', 'she has to go to hospital tomorrow'],
    lines: [
      'Then rest here a while, whichever of you it is. I will keep the wind off.',
      'I am sorry. I have seen small things mend that I was sure would not, {name}. I have been wrong about it more often than right.',
    ],
  },
  {
    id: 'alone', feeling: 'tender', gesture: 'nod', wishes: [FIREFLIES],
    heard: LONELINESS,
    like: ['I have nobody to talk to', 'I feel like nobody wants me around', 'I need somebody to hold me', 'please stay with me', 'I want somebody to notice me', 'nobody ever comes to see me'],
    lines: [
      'Not just now, you are not. There are two of us here, and I am quite a lot.',
      'I know that one. I had it for nine hundred years. It ended with one small voice saying hello. It can end like that, {name}.',
    ],
  },
  {
    id: 'sorrow', feeling: 'sad', wishes: [FIREFLIES],
    heard: SORROW,
    like: ['nothing is going right for me', 'everything is going wrong', 'today was too much for me', 'I cannot stop crying', 'my heart hurts', 'I want to scream', 'I want to feel something again', 'I want to run away from everything', 'take me away from everything', 'I want all of this to stop', 'I want some peace in my head', 'make me feel better', 'I wish I could start all over again', 'I wish I were somebody else', 'can you make them stop laughing at me', 'I want my parents to stop fighting', 'I want my old life back'],
    lines: [
      'Oh, little one. Sit down. The grass is soft there. I grew it myself. And let me send you some small lights.',
      'I have carried stones and I have carried sorrow. Sorrow is heavier, but it wears away sooner. I promise you that.',
      'I am sorry, {name}. We can be quiet together for a while. I am extremely good at it.',
      'That sounds like a long stretch of bad weather. Stay until it eases, {name}. And tell somebody who can put the kettle on, too. I would, but I have flippers.',
    ],
  },
];
