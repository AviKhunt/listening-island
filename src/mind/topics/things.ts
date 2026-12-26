import type { Topic } from './topic';

/** The things people bring along from below, and those that grow up here. A dry remark about one of them is out of place when something hurts. */
export const THINGS: readonly Topic[] = [
  { id: 'phone', feeling: 'curious', heard: /\b(?:phone|iphone|smartphone|my screen|laptop)\b/, lines: ['A small flat stone that you look at all day? Is it a very good stone?'] },
  { id: 'web', feeling: 'curious', heard: /\b(?:internet|social media|instagram|tiktok|twitter|facebook|linkedin|youtube|online)\b/, lines: ['So everyone can speak to everyone, all at once. And are they kind? Ah.', 'A place where people go to be looked at. We have flowers for that. They only do it in spring.'] },
  { id: 'code', feeling: 'curious', heard: /\b(?:cod(?:e|ing)|programming|programmer|software|developer|engineer|javascript|java|python|bugs?|debug\w*|github)\b/, lines: ['You write words to lightning, and it does as you say? And when it does not, you ask again, more politely. That is also how I raised the forest.', 'I had a bug once. A beetle, blue, very stubborn. We never fixed him. He turned out to be a feature.'] },
  { id: 'meeting', feeling: 'curious', heard: /\bmeetings?\b/, lines: ['You sit in a circle and agree to sit in another circle? The mushrooms do that. They seem content.'] },
  { id: 'email', feeling: 'curious', heard: /\be-?mails?\b/, lines: ['Letters that arrive whether or not you are home. That sounds exhausting.'] },
  { id: 'coffee', feeling: 'delighted', heard: /\b(?:coffee|espresso|tea)\b/, lines: ['A small hot brown pond, every morning. That one I understand completely.'] },
  { id: 'money', feeling: 'curious', heard: /\b(?:money|rent|salary|bills|expensive|rich|dollars?)\b/, lines: ['Paper leaves. From which tree? And you cannot eat them. And yet.'] },
  { id: 'study', feeling: 'curious', heard: /\b(?:school|college|university|exams?|homework|i study|stud(?:ied|ying)|class(?:es)?|thesis|professor)\b/, lines: ['I learned to swim by falling off something. I am told your way has more paper.'] },
  { id: 'work', feeling: 'curious', heard: /\b(?:my (?:job|work|boss|office)|at work|interviews?|looking for (?:a job|work)|i work)\b/, lines: ['And when the work is finished, what do they give you? More work. Hm. The ants tried that.'] },
  { id: 'travel', feeling: 'curious', heard: /\b(?:cars?|traffic|airplanes?|plane|flight|train|driving)\b/, lines: ['You go faster, and arrive earlier, and then you wait. I have watched you do it, from up here.'] },
  { id: 'dog', feeling: 'delighted', heard: /\b(?:dogs?|puppy|puppies)\b/, lines: ['A wolf that chose you. That is the best thing I have heard in a thousand years.'] },
  { id: 'cat', feeling: 'delighted', heard: /\b(?:cats?|kittens?)\b/, lines: ['Ah. A small god who needs feeding. We had those.'] },
  { id: 'games', feeling: 'curious', heard: /\b(?:video ?games?|gaming|play games|minecraft)\b/, lines: ['You pretend, on purpose, for hours? Good. So do otters.'] },
  { id: 'music', feeling: 'calm', heard: /\b(?:music|songs?|guitar|piano|singing|band)\b/, lines: ['I know one song. It has one verse. The verse is long. Say “sing”, and I will give you a corner of it.'] },
  { id: 'whale', feeling: 'tender', heard: /\bwhales?\b/, lines: ['She is shy. Do not tell her that she is large. Ask me to call her, and she may come.'] },
  { id: 'fish', feeling: 'calm', heard: /\b(?:fish|koi|pond)\b/, lines: ['The fish think I am the whole world. I have never had the heart to correct them.'] },
  { id: 'tree', feeling: 'calm', heard: /\b(?:trees?|forest|woods|leaves)\b/, lines: ['The great one on the hill is older than writing. It is very smug about it.', 'I know them all by name. They know me as the ground. It is a fair arrangement.'] },
  { id: 'bird', feeling: 'calm', heard: /\bbirds?\b/, lines: ['They only stay until they remember somewhere else. I have learned to enjoy the middle part.'] },
  { id: 'rain', feeling: 'calm', heard: /\brain(?:s|y|ing|ed|drops?|fall|storms?)?\b/, lines: ['It is the only music that also waters you. Say the word, and I will ask for some.'] },
  { id: 'snow', feeling: 'calm', heard: /\bsnow\w*\b/, lines: ['Snow is only rain that stopped to think. I can ask for some, if you like.'] },
  { id: 'weather', feeling: 'calm', heard: /\bweather\b/, lines: ['Up here it is whatever you ask for. Say “snow”, or “thunder”, and see.'] },
  { id: 'moon', feeling: 'calm', heard: /\bmoon\b/, lines: ['She borrows all her light and gives every bit of it back. I have always admired that. We could swim up and visit her.'] },
  { id: 'stars', feeling: 'calm', heard: /\bstars?\b/, lines: ['Old friends. Some of them have gone out, and have not been told yet. Be kind about it.'] },
];
