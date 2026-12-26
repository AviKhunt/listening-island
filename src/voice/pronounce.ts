/** The voice reads by spelling alone and gets some names wrong. These spellings make it say them right. */
const SOUNDS_LIKE: ReadonlyMap<string, string> = new Map([['avi', 'Ahvi']]);

/** What the voice is given to read. The words on the screen keep their own spelling. */
export const forTheEar = (text: string): string => text.replace(/[\p{L}\p{M}]+/gu, (word) => SOUNDS_LIKE.get(word.toLowerCase()) ?? word);
