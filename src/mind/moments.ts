import { OFFER } from './offer';

/** Lines for things that happen between Mossback and a visitor, rather than things that are said. */
export const MOMENTS = {
  /** `{name}` is always known here. */
  named: [
    '{name}. A good name. It has edges, and a middle. I will not lose it. Look up.',
    '{name}. Let me say it again, slowly, so that it stays. {name}. Now look up.',
  ],
  /** When they said something else as well, and that is answered next. */
  met: ['{name}. A good name. I will not lose it.', 'Hello, {name}. I will keep that somewhere dry.'],
  /** When they said something worth keeping as well. */
  metAndPlanted: [
    '{name}. A good name. The rest of that, I have planted by your feet. But first, look up.',
    '{name}. I will not lose it. The rest, I have planted where the light is good. Now look up.',
  ],
  renamed: ['{name}, then. The stars will need a moment. They had already learned the other one.'],
  nameless: ['Then I will call you little one. Most things are little, to me.'],
  asksName: ['I would write it, if I knew it. What are you called?'],
  planted: [
    'I will keep that. Look, it is already coming up.',
    'I have planted that where the light is good. I will not forget it. It has roots now.',
    'Thank you. Everything I am told grows into something. That one is going to flower.',
  ],
  toldBefore: ['You told me. It has grown since then.', 'I remember. I would not mind hearing it a third time.', 'Yes. I kept that. It is taller now.'],
  forgotAll: ['There. I have let it all go. You are new to me again, and I am pleased to meet you.'],
  forgotName: ['It is gone, and the stars have let go of it too. I will call you little one.'],
  forgotLast: ['Gone. The wind has it, and the wind never remembers anything.'],
  /** When it could also have meant something from another day, which is still there. */
  rooted: ['What you just said is gone. Anything older has roots. Touch its flower, and then tell me to forget it. Or pull it up yourself, from the menu in the corner.'],
  /** Something that cannot be told apart by ear, so nothing has been forgotten yet. */
  unsure: ['I cannot pick out one thing by ear, so I still have it. Open the menu in the corner. What you told me is there, and what we said, and you can make me forget either.'],
  /** It could be a small thing or a very heavy one, and nobody can tell from the words. */
  doubt: [
    `I am old, and I cannot always hear how heavy a thing is. ${OFFER}`,
    `That could be a small thing or a very large one, and I would rather not guess. ${OFFER}`,
  ],
  /** It was a small one. */
  light: ['Good. Then I worried for nothing, and I do not mind. Go on.', 'Good. Small things are welcome too. Tell me the rest of it.'],
  returning: [
    '{name}. You came back. I kept your place warm.',
    'Ah, {name}. The moss said it was your step. The moss is never wrong about steps.',
    'There you are, {name}. I was only a hundred years into missing you.',
  ],
  /** The last sentence is left out for somebody who has just said it, and the rest has to stay true then. */
  returningUnnamed: ['You came back. I practiced hoping, while you were gone, and had no name to hope for. What are you called?'],
  touched: [
    'That is my nose. Hello.',
    'Careful. I have not been scratched there since the ice melted. Oh. A little to the left.',
    'Your hand is very small, and very warm. Leave it there a moment.',
  ],
  recalling: ['You told me that {memory}. I have been looking after it.', 'I was just thinking about that. You said that {memory}.', '{Memory}. That one has grown well.'],
} as const;
