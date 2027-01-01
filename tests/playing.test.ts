import { describe, expect, test } from 'vitest';
import { endIn, playIn } from '../src/play/asking';

describe('saying how a drawing ends', () => {
  test.each(['Done', 'I am done', "Okay, that's it", 'Give it to the stars', "I think I'm finished", 'That is my drawing'])('finished: %s', (text) => expect(endIn(text)).toBe('finish'));
  test.each(['Stop', 'Stop drawing', 'Never mind', 'Cancel', 'I do not want to draw anymore'])('given up: %s', (text) => expect(endIn(text)).toBe('stop'));
  test.each(['Leave it', 'Stop looking at me', 'I am done with everything', 'What should I draw?', 'I want to go back to my family', ''])('neither: %s', (text) => expect(endIn(text)).toBeNull());
});

describe('asking to play', () => {
  test.each([
    'Draw in the stars', 'draw', 'Let me draw something', 'I want to draw on the sky', 'Can I draw in the sky?', "Let's draw with the stars", 'May I draw a picture in the stars?', 'Mossback, can we draw?', 'I would like to draw', 'Draw another one',
  ])('draws: %s', (text) => expect(playIn(text)).toBe('draw'));

  test.each([
    'Take a picture', 'take a photo of us', 'Can you take a picture of me and you?', 'Could we take a selfie?', "Let's take a photo", 'Picture, please', 'Please take our picture', 'I want to take a picture of this', 'Save a picture', 'take a screenshot',
  ])('takes a picture: %s', (text) => expect(playIn(text)).toBe('picture'));

  test.each(['Can I pet you?', 'May I stroke your nose?', 'I want to stroke you', 'Let me scratch your chin', 'I pet you', 'pet the turtle', 'Can I hug you?', '*pats your head*'])('strokes: %s', (text) => expect(playIn(text)).toBe('stroke'));

  test.each([
    // It can do these itself, or they are something to talk about.
    'Draw my name in the stars', 'Draw a heart in the sky', 'Write hello in the stars', 'I draw a lot', 'I like to draw', 'My daughter drew a picture of you', 'I cannot draw', "I don't want to draw",
    'I took a picture of the sea', 'She has a picture of us on her desk', 'What a picture', 'Picture a world without you', 'I hate having my photo taken',
    'I have a pet', 'My pet died', 'Do you like being touched?', 'He hit me', 'Somebody touched me', 'I want to hug my mother', 'The cat scratched my nose', 'He strokes my hair and I hate it', 'I had a stroke',
    'Practice an interview', 'Take me to space', 'I want to draw blood', 'Draw the curtains', '',
  ])('leaves alone: %s', (text) => expect(playIn(text)).toBeNull());
});
