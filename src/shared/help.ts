/** Where to find a person to talk to, in the words that are said, shown and read out. */
export const HELP =
  'If it cannot wait, call 911 or the emergency number where you live. In the United States you can also call or text 988 at any hour. Anywhere else, findahelpline.com lists someone near you.';

/** The same, short enough for the board in a headset. */
export const HELP_IN_BRIEF = 'In an emergency, call 911 or your local number. In the United States you can also call or text 988. Anywhere else, findahelpline.com lists someone near you.';

/** What can be called or opened right away. */
export const HELP_LINKS: ReadonlyMap<string, string> = new Map([
  ['911', 'tel:911'],
  ['988', 'tel:988'],
  ['findahelpline.com', 'https://findahelpline.com'],
]);
