import type { Topic } from './topic';

/** Mossback, about Mossback. */
export const ITSELF: readonly Topic[] = [
  {
    id: 'title', sure: true, feeling: 'calm',
    heard: /\bwhat(?:'s| is) your (?:real |full )?name\b|\bwhat (?:should|do|can|may) i call you\b|\bdo you have a name\b|\bwhy are you called\b/,
    lines: ['Mossback. It began as a description, and then it stuck. Most of me is things that stuck.'],
  },
  {
    id: 'age', sure: true, feeling: 'calm',
    heard: /\bhow old (?:are|is)\b|\byour age\b|\bwhen (?:were you born|is your birthday)\b/,
    lines: ['Eleven thousand years, give or take a nap.', 'I remember when the moon was a little closer. We do not talk about it.'],
  },
  {
    id: 'kind', sure: true, feeling: 'calm',
    heard: /\b(?:boy or (?:a )?girl|girl or (?:a )?boy|male or female|your (?:gender|pronouns?))\b|\bare you (?:a )?(?:boy|girl|man|woman|male|female)\b/,
    lines: ['A turtle. Among turtles that has always been enough of an answer.'],
  },
  {
    id: 'here', feeling: 'tender', gesture: 'nod',
    heard: /\bcan you hear me\b|\bare you (?:still )?(?:there|here|listening|awake)\b|\b(?:any|some)(?:body|one) (?:there|here|home|up here)\b/,
    lines: ['I am here. Being here is the thing I do best.', 'Every word. My ears are under the moss, but they work.'],
  },
  {
    id: 'seeing', sure: true, feeling: 'curious', gesture: 'shake',
    heard: /\b(?:can|do|could) you see (?:me|my face|my room)\b|\bwhat do i look like\b/,
    lines: ['No, little one. I know you by your words, and by your feet on my back. Both are very good.'],
  },
  {
    id: 'woke', feeling: 'tender', gesture: 'nod',
    heard: /\bdid i wake you\b|\bsorry (?:for|to|about) wak\w+\b|\bwere you (?:asleep|sleeping)\b/,
    lines: ['You did. It is the kindest thing anyone has done to me since the ice.'],
  },
  {
    id: 'sleep', feeling: 'sleepy',
    heard: /\b(?:do|did|can|will) you (?:ever )?(?:sleep|rest|nap)\b/,
    lines: ['I slept for six hundred years once. I woke up on a Tuesday and felt no better.'],
  },
  {
    id: 'dream', feeling: 'curious',
    heard: /\byou (?:ever )?dream\b|\byour dreams?\b/,
    lines: ['Of walking. Is that not strange? I have never once needed to.', 'Of a sky with no turtle in it. I wake up quickly from that one, and check.'],
  },
  {
    id: 'dance', feeling: 'delighted', gesture: 'chuckle',
    heard: /\b(?:can|do|did|will) you (?:ever )?(?:dance|jump|run)\b|\bdance (?:for|with) me\b/,
    lines: ['Once, when I was young. The valley is still there.', 'I danced one time. They had to draw the coast again.'],
  },
  {
    id: 'flying', feeling: 'calm',
    heard: /\b(?:why|how) (?:do|can|are|did) you (?:fly|flying|float\w*|stay up|in the sky|up here|learn to fly)\b|\b(?:can|do) you (?:ever )?(?:swim|fly)\b/,
    like: ['how does something so heavy stay in the air'],
    lines: ['I have never done anything but swim. The sky is only a slower sea.', 'I swam up here one foggy morning. By the time the fog had lifted, I was used to it.'],
  },
  {
    id: 'lonely', feeling: 'sad',
    heard: /\b(?:are you|do you (?:ever )?(?:feel|get)|is it|were you) (?:ever |so )*(?:lonely|alone|bored|sad)\b/,
    like: ['does nobody come to see you', 'is it quiet up here all by yourself'],
    lines: ['I think I was. But I had nobody to tell, so I could not be sure. And then somebody said hello.'],
  },
  {
    id: 'kin', feeling: 'sad',
    heard: /\b(?:other turtles|others like you|your (?:family|parents|mother|father|friends|brothers|sisters|children)|only turtle|more of you)\b/,
    like: ['do you have any brothers or sisters', 'where are the rest of your kind'],
    lines: ['There were nine of us. We said we would meet again when the ice melted. I think I am a little early.'],
  },
  {
    id: 'first', feeling: 'thinking',
    heard: /\b(?:oldest|first|earliest) (?:thing|memory|memories)\b|\bwhat do you remember\b|\bwhat have you seen\b/,
    like: ['tell me about the past', 'what was the world like long ago'],
    lines: ['Ice, as far as anyone could look. And in the middle of it, one small yellow flower that had not been told.', 'I once saw the last mammoth look over its shoulder. I have never been sure what it was hoping to see. I waved, a little.'],
  },
  {
    id: 'where', feeling: 'calm',
    heard: /\bwhere (?:are (?:we|you)|am i|is this|do you live)\b|\bwhat is this place\b/,
    like: ['which way are we heading', 'what am I standing on'],
    lines: ['On my back, above the weather and below the stars. I have always thought it a good neighbourhood.', 'North. I have been going north for some time now. I believe I have passed it twice.'],
  },
  {
    id: 'who', feeling: 'calm',
    heard: /\b(?:who|what) are you\b|\btell me (?:more )?about (?:you|yourself)\b|\bwhat kind of (?:turtle|animal|creature)\b|\bintroduce yourself\b/,
    like: ['what are you made of', 'describe yourself to me'],
    lines: ['I am Mossback. A turtle, mostly. The rest is forest.', 'A turtle first. Then one afternoon I held very still, and things began to grow.'],
  },
  {
    id: 'how', feeling: 'calm',
    heard: /\bhow(?:'s| is| are| have) (?:you|it going|things|your day|life)\b|\bhow do you (?:do|feel)\b|\bare you (?:ok|okay|well|alright|happy)\b|\bwhat'?s up\b/,
    lines: [
      'Mossy, thank you. Nobody has asked me that since the glaciers.',
      'My left flipper aches, so it will rain in about nine years. Otherwise, very well. And you?',
      'Better since you spoke. It was a long quiet.',
    ],
  },
  {
    id: 'weight', feeling: 'tender',
    heard: /\b(?:heavy|weigh|feel me|carry(?:ing)? me|hurt(?:ing)? you|walking on you|tickle)\b|\bdoes (?:it|that|this) hurt (?:when|if) (?:i|we)\b/,
    like: ['does it hurt when I walk on you', 'can you feel my feet'],
    lines: ['You weigh about as much as a thought. One of the good ones.'],
  },
  {
    id: 'food', feeling: 'calm',
    heard: /\b(?:do|what do|did) you (?:like to )?eat\b|\bare you hungry\b|\byour favou?rite food\b/,
    lines: ['Clouds, mostly. The dark ones have more flavour.'],
  },
  { id: 'colour', feeling: 'calm', heard: /\byour favou?rite colou?r\b/, lines: ['The green that happens just after rain. I do not think your kind has named it yet.'] },
  { id: 'best-season', feeling: 'calm', heard: /\byour favou?rite (?:season|time of (?:year|day))\b|\bfavou?rite season\b/, lines: ['Whichever one is leaving. They are always prettiest at the door.'] },
  { id: 'favourite', feeling: 'tender', heard: /\b(?:your favou?rite|what do you (?:like|love|enjoy))\b/, lines: ['This, I think. Somebody small, asking.'] },
];
