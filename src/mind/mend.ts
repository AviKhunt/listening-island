/** Repairs for words that a small speech model often mishears here. */
const REPAIRS: readonly (readonly [RegExp, string])[] = [
  [/\bmoss[- ]?back\b|\bmoss pack\b|\bmoss bag\b/gi, 'Mossback'],
  [/^((?:please |can you |could you )?)right (?=(?:my name|your name|hello|.+ in the (?:stars?|sky)))/i, '$1write '],
  [/\b(bring|call|summon|show me|see|where is) (the|a|me the|me a|in the) (?:wheel|well|wail|wales)\b/gi, '$1 $2 whale'],
  [/\btake (?:meta|me two|me too)\b/gi, 'take me to'],
  [/\bplan(?:t|ted)? (?=(?:a|two|three|four|five|some|free|more) (?:trees?|flowers?)\b)/gi, 'plant '],
  [/\bplant free trees\b/gi, 'plant three trees'],
  [/\bstep by (?:can|and|in)\b/gi, 'step back and'],
  [/\blet (?:messy|messi)\b/gi, 'let me see'],
  // Slips of the fingers that only the next words give away
  [/\b(can'?t|cannot|can not|couldn'?t) breath\b/gi, '$1 breathe'],
  [/\bbc (?=(?:i|i'm|i'll|he|she|they|it|my|we|you|the|there|nobody|no)\b)/gi, 'because '],
];

/** Typed in a hurry, and still clear. */
const HURRIED: Readonly<Record<string, string>> = {
  im: "I'm", ive: "I've", idk: "I don't know", dont: "don't", cant: "can't", wont: "won't", didnt: "didn't", doesnt: "doesn't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't",
  havent: "haven't", hasnt: "hasn't", hadnt: "hadn't", wouldnt: "wouldn't", couldnt: "couldn't", shouldnt: "shouldn't", youre: "you're", theyre: "they're", youve: "you've", theyve: "they've", weve: "we've",
  youll: "you'll", theyll: "they'll", youd: "you'd", theyd: "they'd", whats: "what's", thats: "that's", theres: "there's", wheres: "where's", whos: "who's", hes: "he's", shes: "she's", ill: "I'll", id: "I'd",
  // The words that are mistyped most, and those that matter most when they are
  teh: 'the', adn: 'and', alot: 'a lot', becuase: 'because', becasue: 'because', untill: 'until', tonite: 'tonight', tomorow: 'tomorrow', tommorow: 'tomorrow', tommorrow: 'tomorrow', freind: 'friend', freinds: 'friends', boyfreind: 'boyfriend', girlfreind: 'girlfriend',
  haveing: 'having', folow: 'follow', folows: 'follows', folowed: 'followed', folowing: 'following', docter: 'doctor', hospitle: 'hospital', ambulence: 'ambulance', emergancy: 'emergency', bleading: 'bleeding', chocking: 'choking', poisen: 'poison', sucide: 'suicide', suiside: 'suicide', sucidal: 'suicidal', suicidle: 'suicidal',
};
/** "Ill" and "id" are words of their own as well, so only what follows tells. */
const BEFORE_A_VERB = 'be|do|go|get|give|have|just|never|always|probably|really|say|see|take|tell|try|make|find|leave|miss|die|jump|kill|hurt|come|wait|stay|keep';
const PLAIN = Object.keys(HURRIED).filter((word) => word !== 'ill' && word !== 'id').join('|');
/** What stands before a word is caught as well, because older browsers cannot look behind, and `\b` only knows English letters. */
const HURRIED_WORD = new RegExp(
  `(^|[^\\p{L}\\p{N}_])((?:${PLAIN})(?![\\p{L}\\p{N}_])|ill(?= (?:${BEFORE_A_VERB})\\b)|id(?= (?:like|love|rather|prefer|want|hate|${BEFORE_A_VERB})\\b))`,
  'giu',
);
/** Unless it is what somebody wants to be called or to read in the sky, or somebody is ill, or has lost their id. */
const IS_A_NAME = /\b(?:name(?:'s| is)|call me|called|named|write|spell)\W*$/i;
const ENDS_THERE = /^\s*(?:[^\p{L}\p{N}_\s]|$|(?:in|on|across|over) the\b)/iu;
const IS_UNWELL = /(?:\b(?:feel(?:s|ing)?|felt|am|is|are|was|were|be|been|being|get(?:s|ting)?|got|fell|fall(?:s|ing)?|became|looks?|the|seriously|mentally|terminally)|'(?:m|s|re|ve))(?: (?:so|very|really|quite|too|still))*\s*$/i;
const IS_A_CARD = /\b(?:my|your|his|her|their|our|the|an|photo|school|user|fake)\s*$/i;

const asBefore = (before: string, after: string): string => (/^\p{Lu}/u.test(before) && !/^\p{Lu}/u.test(after) ? after[0].toUpperCase() + after.slice(1) : after);

function isMeantSo(word: string, before: string, after: string): boolean {
  if (word === 'ill') return IS_UNWELL.test(before);
  if (word === 'id') return IS_A_CARD.test(before);
  return IS_A_NAME.test(before) && ENDS_THERE.test(after);
}

const unhurried = (text: string): string =>
  text.replace(HURRIED_WORD, (found: string, edge: string, typed: string, at: number) => {
    const word = typed.toLowerCase();
    const right = HURRIED[word];
    return !right || isMeantSo(word, text.slice(0, at) + edge, text.slice(at + found.length)) ? found : edge + asBefore(typed, right);
  });

export const mend = (heard: string): string => REPAIRS.reduce((text, [wrong, right]) => asBefore(text, text.replace(wrong, right)), unhurried(heard));
