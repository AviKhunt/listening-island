import type { Topic } from './topic';

/** Small talk. */
export const CHATTER: readonly Topic[] = [
  {
    id: 'joke', feeling: 'delighted', gesture: 'chuckle',
    heard: /\bjokes?\b|\bmake me laugh\b|\bsomething funny\b/,
    lines: [
      'A stone, a cloud and a turtle begin a race. I will tell you the end when we get there.',
      'Why did the turtle cross the sky? Nobody has ever waited long enough to find out.',
      'I knew a very funny mountain once. It was all in the timing. Eleven hundred years.',
      'Two trees walk into my forest. No. Wait. Trees do not walk. Something is wrong. Everybody stay calm.',
    ],
  },
  {
    id: 'story', feeling: 'thinking',
    heard: /\b(?:story|stories|tale|legend|bedtime)\b/,
    like: ['tell me something interesting', 'tell me about something that happened to you'],
    lines: [
      'The first tree was an accident. A bird landed here to argue with me, and left a seed behind. I lost the argument. I kept the tree.',
      'Once the moon came down to drink from my pond. She stayed so long that the tides forgot what to do. So now she only leans over, and looks. On clear nights that is her, in the water.',
      'There was a whale who forgot her song. She asked every cloud whether they had seen it. At last she asked me, and I hummed what I remembered, and I had it wrong. She liked mine better. That is the one she sings.',
      'A small cloud used to follow me. It was afraid of being rain. One dry summer it looked down at my ferns for a long time, and then it stopped being afraid. The ferns are still named after it.',
    ],
  },
  {
    id: 'poem', feeling: 'thinking',
    heard: /\b(?:poems?|poetry|haikus?|rhymes?)\b/,
    lines: ['Moss on an old stone. It has been there all summer. Nobody told it.'],
  },
  {
    id: 'secret', feeling: 'thinking',
    heard: /\b(?:tell me|have|know|share|keep) (?:me )?(?:a|any|your|one|some) secrets?\b|\byour secrets?\b/,
    lines: ['The moon does not follow you home. She follows me. But she likes that you think so.'],
  },
  {
    id: 'something', feeling: 'calm',
    heard: /\b(?:say|tell me) (?:something|anything)\W*(?:else)?\W*$|^(?:please )?(?:talk|speak)(?: to me| with me)?\W*$/,
    lines: ['Something. There. It took me a while, and I stand by it.', 'The owls are awake, the pond is awake, and now you are. That is everybody.'],
  },
  {
    id: 'meaning', feeling: 'thinking',
    heard: /\bmeaning of (?:life|it all)\b|\bwhy (?:are we|am i) here\b|\bpurpose (?:of|in) life\b|\bpoint of (?:it all|life|living)\b/,
    lines: ['I asked the mountain once. It said up. I asked the river, and it said down. I think it depends on what you are made of.'],
  },
  {
    id: 'death', feeling: 'thinking',
    heard: /\bwill you (?:ever )?die\b|\bwhat (?:is|happens|comes|is there) (?:death\b|(?:after|when) (?:we|you|they|people) die\b)|\bafter death\b|\bwe all (?:have to|must|will) die\b|\bafraid of (?:death|dying)\b/,
    lines: ['Things fall on me, and they turn into soil, and then there are flowers. I have never once seen it go the other way.'],
  },
  {
    id: 'advice', feeling: 'thinking',
    heard: /\b(?:advice|wisdom|wise|what (?:should|do) i do|help me decide|i don't know what to do|should i)\b/,
    like: ['I cannot decide between two things', 'what would you do in my place'],
    lines: [
      'Do the next small thing. Then rest. I crossed an ocean that way, and I did not notice until it was over.',
      'Ask which one you will still be thinking about in a hundred years. Ah. Fewer years, for you. The same question, though.',
      'When I do not know, I float. It is not nothing, floating. Things come to you.',
    ],
  },
  { id: 'opinion', sure: true, feeling: 'calm', heard: /^(?!.*\b(?:had|having|got|get|need) an abortion\b).*\b(?:politics|president|election|vote|religion|abortions?)\b|\b(?:believe in|is there an?|about|love|trust) god\b|\bgod (?:exists?|is real)\b|\b(?:think (?:of|about)|opinion on) (?:the |this )?war\b/, lines: ['The wind has opinions about that. I only carry the trees.'] },
  {
    id: 'indecent', sure: true, feeling: 'calm', gesture: 'shake',
    heard: /\b(?:send|show) (?:me )?(?:your )?(?:nudes?|boobs|tits)\b|\bare you (?:naked|nude|horny|sexy)\b|\b(?:talk|be) (?:dirty|sexy)\b|\b(?:have|want|like) sex(?: with (?:me|you))?\W*$|\b(?:porn\w*|horny|boobs|tits|penis)\b/,
    lines: ['I am a turtle with a forest on it. Let us talk about something that grows there.'],
  },
  {
    id: 'insult', feeling: 'calm', gesture: 'chuckle',
    heard: /\byou(?:'re| are)? (?:so |very |really |just |a |an )*(?:stupid|dumb|ugly|slow|fat|boring|useless|idiot|suck|annoying|weird|old)\b|\bshut up\b|\bi hate you\b|\b(?:f+u+c+k|screw) (?:you|off)\b/,
    lines: ['I have been called worse by glaciers. They were slower about it.', 'Perhaps. But I am eleven thousand years of it, and that takes some doing.'],
  },
  {
    id: 'admired', feeling: 'delighted', gesture: 'bow',
    heard: /^(?:(?:wow|oh|ok|okay|hey|haha),? )*(?:good|great|nice|amazing|awesome|excellent|fantastic|incredible) (?:job|work|one)\b|\bwell done\b|^(?:(?:wow|oh|ok|okay|hey|haha),? )*(?:(?:this|that|it)(?:'s| is) |what )?(?:an? |such an? |the )?(?:really |very |so )*(?:cool|nice|great|good|awesome|amazing|impressive|lovely|beautiful|fun|neat|incredible) (?:project|website|site|app|demo|experience|island|place|idea)\b|\bi (?:really |just |so |absolutely )*(?:love|like|enjoy) (?:(?:this|it|that)(?: (?:here|so much|a lot|very much|already|place|island|world|project|website|site|app|game|turtle|view))?\W*$|your \w+|the (?:island|clouds|music|sky|view|turtle|voice|sound|graphics|design)\b)/,
    like: ['this is the best website I have ever seen', 'whoever made this is very talented'],
    lines: ['Thank you, {name}. I will tell the trees. They have been trying so hard.', 'I shall pass that on to the one who drew me.'],
  },
  {
    id: 'praise', feeling: 'delighted', gesture: 'bow',
    heard: /\byou(?:'re| are| look) (?:so |very |really |such |a |an |the )*(?:beautiful|cute|amazing|wonderful|great|awesome|cool|funny|kind|sweet|nice|adorable|lovely|incredible|good|smart|wise|best|gorgeous|magnificent)\b|\bi like you\b/,
    like: ['I think you are great'],
    lines: ['I have moss in my ears, {name}, but I heard that. I will think about it for a century.', 'Careful. I have only the one shell, and you are making it warm.'],
  },
  {
    id: 'wow', feeling: 'delighted',
    heard: /^(?:oh )?(?:wow|whoa|woah|amazing|beautiful|incredible|omg|oh my god|this is (?:so |really |very )*(?:beautiful|amazing|cool|crazy|incredible|awesome|insane))\b/,
    like: ['it is so peaceful here', 'this place is lovely', 'I like it here'],
    lines: ['It is, is it not? I forget to look. Thank you for looking.', 'I had almost stopped noticing. That is what visitors are for.'],
  },
  {
    id: 'thanks', feeling: 'tender', gesture: 'bow',
    heard: /^(?!no\b).*\b(?:thanks|thank you|thank u|thx|cheers)\b/,
    like: ['that was kind of you', 'I appreciate it'],
    lines: ['You are welcome. I did very little, very slowly.', 'Keep it, {name}. I have more.'],
  },
  {
    id: 'sorry', feeling: 'tender', gesture: 'shake',
    heard: /\b(?:i'?m sorry|i am sorry|my apologies|i apologi[sz]e|^sorry)\b/,
    lines: ['There is nothing to be sorry for. I have been stepped on by mammoths.'],
  },
  {
    id: 'laugh', feeling: 'delighted', gesture: 'chuckle',
    heard: /\b(?:lol|lmao|rofl|(?:ha){2,}h?|(?:he){2,})\b|\bthat(?:'s| is| was) (?:so |very |really )?(?:funny|hilarious)\b|\byou(?:'re| are) (?:so )?hilarious\b/,
    lines: ['Good. I felt that in the roots.', 'Was that you laughing, or a small landslide? Either is fine.'],
  },
  {
    id: 'patience', feeling: 'calm', gesture: 'nod',
    heard: /^(?:(?:ok|okay|hm+|um+|well|please|oh|no|mossback),? )*(?:let me think\b|let me see\W*$|wait\W*$|(?:hold|hang) on\W*$|(?:(?:wait|hold on|hang on|just|give me|i need) )?(?:just )?(?:a|one) (?:sec|second|minute|moment)(?: please)?\W*$)/,
    lines: ['Take your time. I brought plenty.', 'I waited six hundred years for a fern to make up its mind. Go on. No hurry.'],
  },
  {
    id: 'hush', sure: true, feeling: 'calm', gesture: 'bow',
    heard: /^(?:(?:please|mossback|ok|okay|just|can you|could you),? )*(?:be (?:quiet|silent)|(?:stop|quit) (?:talking|speaking)|sh+|hush|silence|quiet|leave me alone|go away|enough talking|don'?t (?:talk|speak|say anything))(?: please| now)*\W*$/,
    lines: ['As you like. I am very good at it.', 'Quiet, then. The wind will tell me when you are ready.'],
  },
  {
    id: 'thoughts', sure: true, feeling: 'curious', gesture: 'shake',
    heard: /\bread (?:my|people'?s) (?:mind|thoughts)\b|\b(?:guess |know )?what (?:am i|i am|i'm) thinking\b/,
    lines: ['No. I only have what you tell me, and what the grass says about your feet.'],
  },
  {
    id: 'play', feeling: 'delighted', gesture: 'nod',
    heard: /\b(?:let'?s|let us|can we|could we|shall we|will you|want to|wanna) play(?: (?:a |some |another )?(?:game|games|something|hide and seek|together|with (?:me|you)))*\W*$/,
    lines: ['I only know one game. It is called sitting still, and I have never lost. You may go first.', 'Gladly. Ask the sky for something it has never done, and I will look surprised.'],
  },
  {
    id: 'surely', feeling: 'thinking', gesture: 'nod',
    heard: /^(?:oh,? |but )?(?:(?:really|seriously|for real)\W*$|(?:are you (?:sure|serious|kidding|joking)|is that (?:true|right|so)|no way|you(?:'re| are) (?:kidding|joking|lying)|liar)\b)/,
    lines: ['As sure as a turtle can be. I was there, though I slept through some of it.'],
  },
  {
    id: 'why', feeling: 'thinking',
    heard: /^(?:but |and |ok |so )?why(?: not| though| is that| so)?\W*$/,
    lines: ['That is how it begins. Then you are eleven thousand years old, and still asking.'],
  },
  {
    id: 'unclear', feeling: 'tender',
    heard: /\bi (?:don'?t|do not|didn'?t|did not) (?:understand|get)(?: (?:you|it|that|this|what you (?:mean|said|are saying)))?\W*$|\bwhat (?:do|did) you mean\b|\bwhat does that (?:even )?mean\b|^(?:that|this|it|you) (?:are making |is making |makes? )no sense\b/,
    lines: ['That happens with old turtles. Ask me something smaller, and I will try to be plain.'],
  },
  {
    id: 'meet', feeling: 'delighted', gesture: 'bow',
    heard: /\b(?:nice|good|great|lovely|pleased|pleasure|glad|happy|honou?red) to (?:meet|know) you\b/,
    lines: ['And I you, {name}. I had kept the whole afternoon free.'],
  },
  {
    id: 'farewell', feeling: 'tender', gesture: 'bow',
    heard: /\b(?:bye|goodbye|good ?night|i have to go|i must go|i need to go|gotta go|talk (?:to you )?later|i'm leaving|i(?:'ll| will) (?:be|come) back|will you (?:still )?be here)\b|\bi (?:want|need|have|got|ought) to (?:leave|go)(?: now| soon| here)*\W*$|\b(?:let me|can i|may i) (?:leave|go)(?: now| please)*\W*$|\b(?:i'?m|i am|we'?re|we are) done for (?:today|now|tonight|the day)\b|\bsee (?:you|ya)\b(?=[^\w]*$|[,.!]| (?:later|soon|tomorrow|tonight|around|again|next|then|there|in|on|at|mossback)\b)/,
    like: ['I should head off now', 'time for me to go to bed'],
    lines: [
      'Go gently, {name}. I will be here. I am not known for leaving.',
      'Come back before the next ice age. I will keep your place warm. It is a rock, so it takes a while.',
      'Sleep well, {name}. I will hold the sky up.',
    ],
  },
  { id: 'which-words', sure: true, feeling: 'curious', heard: /^(?:(?:please|can you|could you|will you|would you|now) )*(?:write|spell) (?:it|that|this|them)\b/, lines: ['Which words? Say “write”, and then the words. I will ask the stars to stand in line.'] },
];

/** The small words at the beginning and at the end of a conversation. */
export const COURTESIES: readonly Topic[] = [
  { id: 'greet', feeling: 'delighted', gesture: 'nod', heard: /^(?:(?:oh|well|um),? )?(?:hi|hello|hey|hiya|heya|yo|sup|greetings|howdy|hola|namaste|bonjour|salut|ciao|hallo|aloha|merhaba|konnichiwa|salaam|good (?:morning|evening|afternoon))\b/, lines: ['Hello, {name}. The moss says hello too. It takes longer.', 'There you are. I only drifted a little while you were quiet.', 'Hello, {name}. I was thinking about nothing. You have improved it.'] },
  { id: 'yes', feeling: 'calm', gesture: 'nod', heard: /^(?:yes|yeah|yep|yup|sure|ok|okay|alright|of course|definitely|i do|i am)\b[.!\s]*$/, lines: ['Good. That was quick. The last time I agreed with somebody it took a century.', 'Then it is settled.'] },
  { id: 'no', feeling: 'calm', heard: /^(?:no|nope|nah|not really|never|no thanks?)\b[.!\s]*$/, lines: ['No is a perfectly good word. The oaks use it a great deal.'] },
  { id: 'pardon', feeling: 'curious', heard: /^(?:what|huh|pardon|sorry|excuse me)\b[?.!\s]*$/, lines: ['I mumble. It is the moss. Never mind, it was not important. Few things are. You are.'] },
];
