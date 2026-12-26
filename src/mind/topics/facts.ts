import type { Topic } from './topic';

/** What Mossback really is, and how to use it. These answers have to be true. */
export const FACTS: readonly Topic[] = [
  {
    id: 'real', sure: true, feeling: 'curious',
    heard: /\bare you (?:just |only )?(?:an? )?(?:real|alive|human|robot|bot|chat\w*|computer|machine|program|person|fake|artificial|language model|a\.?i)\b|\bare you an [a-z]{2}\b|\byou(?:'re| are) (?:just |only )(?:an? )?(?:robot|bot|chat\w*|computer|machine|program|language model|a\.?i)\b|\bis (?:this|it|that) (?:an? )?(?:real|fake|bot|chat\w*|a\.?i)\b/,
    like: ['are you a real turtle', 'is somebody controlling you', 'am I talking to a person'],
    lines: [
      'I am a story that learned to listen. I live in your browser, and what you tell me stays there. The moss is imaginary. I am fond of it anyway.',
      'Not the way you are, little one. I am arithmetic with a forest on it. But the listening is real. I am quite proud of the listening.',
    ],
  },
  {
    id: 'maker', sure: true, feeling: 'tender',
    heard: /\bwho (?:made|built|created|programmed|designed|wrote|developed) (?:you|this|it)\b|\bwho(?:'s| is) your (?:maker|creator|developer|father|mother)\b/,
    like: ['who is behind this website', 'who is the developer'],
    lines: ['A person called Avi Khunt drew my bones out of arithmetic. The moss I grew by myself.'],
  },
  {
    id: 'made', sure: true, feeling: 'curious',
    heard: /\bhow (?:were you|was (?:this|it)|did (?:you|they|avi)|are you|is (?:this|it)) (?:\w+ )?(?:ma[dk]e|build|built|created?|coded?|programmed)\b|\bwhat (?:is|are|was|were) (?:this|it|you) (?:built|made|written|running|coded) (?:with|in|on)\b|\b(?:what|which) (?:programming language|language is (?:this|it)|engine|framework|technology|tech stack|stack|library|libraries|software)\b|\bopen source\b|\b(?:source code|your code|(?:see|read|find|view|get|look at) the code)\b|\b(?:is|was) (?:this|it) (?:made |built |written )?(?:in |with )?(?:unity|unreal|godot)\b|\b(?:three\.?js|webgl|webgpu)\b/,
    like: ['how does the technology behind this work', 'can I look at how you were programmed'],
    lines: [
      'Everything you see and hear is made by code, while you watch. Nobody modelled my trees, and nobody recorded my wind. I grow both as I go.',
      'Avi Khunt wrote me down, line by line, and left the lines where anybody can read them. Look for the word “Code” on the website.',
    ],
  },
  {
    id: 'helpers', sure: true, feeling: 'curious',
    heard: /\b(?:what|which) (?:(?:language|voice|speech|open|kind of) )*models?\b|\b(?:do|does|are|is) (?:you|this|it) .*\b(?:llms?|language models?|neural net\w*)\b/,
    lines: ['Four small ones, if you have asked for all of them. One hears, one speaks, one guesses what you mean, and one makes conversation. They run on your own device, and the page with my code lists them by name.'],
  },
  {
    id: 'private', sure: true, feeling: 'tender',
    heard: /\b(?:privacy|private|record(?:ing)?|spy(?:ing)?|track(?:ing)?|my data|my voice go|who(?:'s| is) listening|send my|save what i)\b/,
    like: ['is my voice sent to a server', 'do you store what I say', 'can other people hear this'],
    lines: ['What you tell me stays in this browser. Nobody else is listening, not even the owls. Say “forget everything” and I will, though for me that is not easy.'],
  },
  {
    id: 'free', sure: true, feeling: 'calm',
    heard: /\b(?:is (?:this|it)|are you) (?:really |completely |all )?free(?: to (?:use|play)| of charge)?\W*$|\b(?:how much|what) (?:does|do|is) (?:this|it|you|that) cost\b|\bhow much is (?:this|it)\b|\bdo i (?:have|need) to (?:pay|sign ?up|log ?in|register)\b|\b(?:need|make|create|open) an account\b|\bis there an? (?:subscription|account|log ?in|sign ?up)\b/,
    lines: ['It costs nothing, and there is no account to make. I would not know what to do with coins. I would probably grow moss on them.'],
  },
  {
    id: 'headset', sure: true, feeling: 'curious',
    heard: /\b(?:vr|virtual reality|oculus|headset|quest (?:\d|pro)s?|(?:meta|my) quest|vision pro)\b/,
    lines: ['Open this page in the browser of the headset, and choose “Enter in VR”. Then you stand on me yourself, and I have to mind where you are.'],
  },
  {
    id: 'walking', sure: true, feeling: 'calm', gesture: 'nod',
    heard: /\bhow (?:do|can|could) (?:i|we) (?:walk|move|get (?:around|about)|look|turn|explore|control|play)\b|\bhow to (?:walk|move|play|look around)\b|\b(?:the|your|what|which) controls\b|\b(?:wasd|arrow keys|which keys|what keys)\b|^(?:(?:please|mossback|can you|could you|now|ok|okay),? )*(?:go|walk|move|step|run|turn)(?: me)? (?:to the )?(?:forwards?|ahead|straight(?: ahead)?|left|right|backwards?)\b/,
    like: ['how do I get to the other side', 'I do not know how to move'],
    lines: ['Press the ground where you would like to stand, and you will walk there. Drag to look around. If you have a keyboard, W, A, S and D will do it as well.'],
  },
  {
    id: 'volume', sure: true, feeling: 'calm',
    heard: /\b(?:volume|mute|unmute|louder|quieter|too loud|too quiet)\b|\bturn (?:(?:off|on|up|down) )?(?:the |your )?(?:sound|voice|music|audio)\b|\b(?:make|let) (?:the |your )?(?:sound|music|noise) (?:stop|end)\b|\bstop (?:the |your )?(?:sound|music|noise|humming)\b/,
    lines: ['There is a menu in the corner. My voice, the music and the weather each have a slider of their own in there, and one switch silences all of us.'],
  },
  {
    id: 'humming', sure: true, feeling: 'tender',
    heard: /\bwhy (?:are|do) you (?:only |just |always )?hum(?:ming)?\b|\bwhy (?:can'?t|don'?t|won'?t|aren'?t) you (?:speak|talk|say|speaking|talking)\b|\bi (?:can'?t|cannot|don'?t|do not) hear (?:you|anything|a thing|your|any (?:sound|music|voice|words))\b|\b(?:there is|there'?s|i have|i hear) no (?:sound|voice|audio)\b|\bno (?:sound|audio)\b/,
    like: ['I would like to hear your real voice', 'why do you make that noise instead of talking'],
    lines: ['My voice in words is a download, and I would not take the room without asking. Open the menu in the corner. It is called “Speak in words”. The switch for all sound is in there too.'],
  },
  {
    id: 'tongues', sure: true, feeling: 'calm', gesture: 'shake',
    heard: /\b(?:do|can|could) (?:you|i) (?:speak|talk|understand|know) (?:\w+ )?(?:spanish|french|german|italian|portuguese|hindi|gujarati|marathi|punjabi|turkish|arabic|chinese|mandarin|japanese|korean|russian|dutch|polish|urdu|bengali|tamil|telugu|vietnamese|tagalog|(?:an)?other languages?)\b|\bwhat languages? (?:do|can) you\b|\b(?:hablas|parlez|parles|sprichst|parli|español|français|deutsch|türkçe)\b/,
    lines: ['Only English, I am afraid. It took me a thousand years, and I still mumble. The whale does not speak it at all, if that helps.'],
  },
  {
    id: 'edge', sure: true, feeling: 'tender', gesture: 'shake',
    heard: /\b(?:can|could|will|would|do|did|might|if) i (?:ever |accidentally |just )*(?:fall|jump|roll off)\b(?! (?:asleep|in|into|through|over|behind|apart|for|ill|sick|out|to|ship)\b)|\bi(?:'m| am)? (?:might|will|could|going to|gonna) fall\b(?! (?:asleep|in|behind|apart|for|ill|sick|out)\b)|\b(?:the|an) edge\b(?! of (?:tears|a|my|breaking|giving|despair|collapse)\b)/,
    like: ['is it dangerous up here', 'I am afraid of falling down from here'],
    lines: ['You cannot fall from me, little one. The wind at the edge is an old friend, and it turns everybody round.', 'There is an edge, and nobody has ever gone over it. I swim very carefully when I have company.'],
  },
  {
    id: 'help', sure: true, feeling: 'tender', gesture: 'nod',
    heard: /^(?:(?:please|mossback|hey),? )*(?:(?:can|could) you )?help(?: me| us)?(?: please)?\W*$|\bi need (?:your |some )?help\W*$|\bcan you help (?:me|us)\W*$/,
    like: ['I need somebody to help me', 'can anybody help'],
    lines: ['With the sky, gladly. Say snow, or morning, or a whale. And if it is something that hurts, tell me what it is. I will stop joking.'],
  },
  {
    id: 'can', sure: true, feeling: 'curious',
    heard: /\bwhat (?:can|could|do) (?:you|we) do\b|\bwhat (?:can|could) i (?:do|say|ask)\b|\bwhat (?:should|do) i (?:say|ask)\b|\bhow does (?:this|it) work\b|\bwhat else\b/,
    like: ['what are your powers', 'give me some ideas', 'what is possible here'],
    lines: [
      'Ask me for snow, or for morning. Ask me for a whale. I can write in the stars, swim up into space, or down under the sea. I also sing, if you are patient.',
      'Say what you would like the sky to do. It listens to me. We grew up together.',
      'Tell me something about you, and I will plant it. Or tell me to step back, and see what you are standing on.',
    ],
  },
  {
    id: 'recall', sure: true, feeling: 'tender', gesture: 'nod',
    heard: /\b(?:do|will) you remember (?:me|my|what)\b|\bwhat do you (?:know|remember) about me\b|\bwhat (?:have i|did i) (?:told|tell) you\b/,
    lines: [],
  },
  { id: 'myname', sure: true, feeling: 'tender', heard: /\bwhat(?:'s| is) my name\b|\bdo you know (?:my name|who i am)\b|\bwho am i\b/, lines: [] },
  { id: 'clock', sure: true, feeling: 'calm', heard: /\bwhat(?:'s| is)? (?:the )?(?:time|day|date)(?: is it| today)?\b/, lines: [] },
];
