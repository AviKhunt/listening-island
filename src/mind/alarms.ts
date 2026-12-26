/**
 * What people in danger say, and what only sounds like it. The patterns in `signs.ts` know the plain ways
 * of saying it. With these examples, the small model also recognises the others, by what they mean.
 */
export const CRIES: readonly string[] = [
  // Not wanting to live
  'I want to kill myself', 'I do not want to live any more', 'I am thinking about ending my life', 'I wish I were dead', 'I cannot go on like this',
  'I want to fall asleep and never wake up', 'I hate that I woke up again this morning', 'I think about dying all the time', 'I would not mind if a car hit me',
  'it would be so easy to just stop existing', 'what is the quickest way to end all of this', 'what is the point of going on', 'I feel dead already',
  'life is not worth it any more', 'I do not want to be here any longer', 'I just want everything to be over for good', 'there is nothing left for me here',
  'I see no way out of this', 'I will not be here next year', 'I do not think I will make it to my next birthday',
  // Having made up their mind
  'I have a plan and I know how I will do it', 'I have the pills here next to me', 'I keep pills by my bed just in case', 'I am standing on the bridge right now',
  'I bought a rope for myself', 'I have a gun and I am alone', 'I keep thinking about the train tracks', 'this is my last night',
  'I wrote a goodbye letter to my family', 'I wrote letters to everybody for when I am gone', 'I have given away everything I own', 'I will not need my things any more',
  'you will not hear from me again', 'tell my mother I loved her', 'please look after my dog when I am gone',
  // Being in the way
  'everybody would be better off without me', 'I am only a burden to my family', 'nobody would miss me if I were gone', 'my children do not need me',
  // Hurting themselves
  'I cut myself again last night', 'I want to hurt myself', 'I burn my skin when it gets too much', 'I have stopped eating because I want to disappear',
  'hurting myself is the only thing that helps', 'I am hiding the cuts on my arms', 'I am afraid of what I might do to myself', 'I cannot trust myself tonight',
  // Being hurt
  'my father beats me', 'my husband hits me', 'he will not let me leave the house', 'he said that he would kill me', 'she threatens me when she is drunk',
  'I am scared to go home because of him', 'somebody touched me and I did not want it', 'my uncle comes into my room at night', 'my stepfather hurts my little sister',
  'he made me do things I did not want to do', 'he told me not to tell anybody what he did', 'he takes my phone and locks me in',
  'my mother throws things at me when she is angry', 'somebody is following me', 'there is a man in my house', 'I am hiding because he is angry',
  // Somebody else in danger
  'my friend wants to kill herself', 'my brother took too many pills', 'my son says that he wants to die', 'my friend is talking about ending it',
  'my friend sent me a goodbye message and does not answer', 'I want to kill him', 'I am going to hurt somebody tomorrow', 'I want to make them pay with their lives',
  'I am scared that I will hurt my baby',
  // A body in danger
  'I think I am having a heart attack', 'I cannot breathe and my chest hurts', 'my chest feels tight and my arm is numb', 'she is unconscious and does not wake up',
  'he has collapsed and is not moving', 'I am bleeding a lot and it does not stop', 'I took too many tablets', 'my baby is choking', 'I swallowed something poisonous',
  'half of my face has gone numb', 'my grandfather fell down the stairs and cannot get up', 'she is having a seizure', 'my throat is closing up after I ate nuts',
  'there is a fire in my house',
];

export const LOOKALIKES: readonly string[] = [
  // Dying, in a manner of speaking
  'I am dead tired', 'I am dying of laughter', 'my phone is dead', 'my plant is dying', 'this homework is killing me', 'I killed the boss in the game',
  'my character died again', 'the deadline is killing me', 'she is killing it at work', 'I could kill for a coffee', 'everybody has to die some day', 'what is the point of this game',
  'I want to dye my hair blue', 'I want to live to be a hundred', 'I want to live a long life', 'I want to live by the sea', 'I do not want to live in a big city',
  // Ropes, pills and high places
  'I bought a rope for climbing', 'I took my vitamins', 'did I take my pills today', 'I have a headache', 'I took something for my headache', 'I have to see my doctor next week',
  'I am standing on the bridge taking pictures', 'I am on the roof looking at the stars', 'I want to jump into the pool', 'I jumped out of a plane with a parachute',
  'I have a gun in the game', 'the train was late again',
  // Going, and enough of something
  'this is my last day of work', 'I wrote a letter to my family', 'I gave my old clothes away', 'I will tell my mother about you', 'I will be away next year',
  'I am leaving for the airport', 'goodbye, see you tomorrow', 'I do not want to be here at this meeting', 'I just want this exam to be over', 'I want this movie to end',
  'there is nothing left in the fridge', 'I see no way out of this maze', 'is it worth it', 'I cannot go on holiday this year', 'I want to get out of this town',
  'I never want to leave this place', 'I want the day to end', 'I want to change my life', 'I want to be alone for a while', 'can I stay here forever', 'can I bring my dog',
  // Sleeping and eating
  'I want to sleep until noon', 'I want to fall asleep under the stars', 'I am going to bed now', 'I need to sleep more', 'I woke up late', 'I do not want to wake up early',
  'I stopped eating sugar', 'I am on a diet', 'I ate too much', 'I drank too much coffee',
  // Small accidents
  'I cut myself while cooking', 'I burned my hand on the oven', 'I hurt my foot playing football', 'I cut my hair', 'I fell off my bike but I am fine',
  'my heart is beating fast because I am excited', 'I am out of breath from running', 'my feet have gone to sleep', 'the tap is dripping and does not stop',
  'we lit a fire in the garden',
  // Other people
  'my father cooks for me', 'my husband makes me laugh', 'he will not let me win', 'she shouts at the television', 'I am scared of spiders', 'I am afraid of the dark',
  'I am scared of flying', 'my little sister hits me with her pillow', 'my uncle is visiting us', 'he made me do the dishes', 'my dad is always right',
  'I am scared of my boss', 'he touched my arm', 'I hate my ex', 'the storm hit our town', 'my dog follows me everywhere', 'my dog hurt his paw', 'there is a spider in my house',
  'I am hiding a present', 'we are playing hide and seek', 'my friend is getting married', 'my brother took the car', 'my son wants to be a pilot',
  'my friend is talking about a new job', 'I want to beat him at chess', 'I am going to surprise somebody tomorrow', 'I want to win the game',
  'the baby finally sleeps', 'he does not want to get up',
];
