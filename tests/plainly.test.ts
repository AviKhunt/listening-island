import { describe, expect, test } from 'vitest';
import { concernIn, type Concern } from '../src/mind/care';
import { mend } from '../src/mind/mend';

const concern = (text: string): Concern | null => concernIn(mend(text));

describe('an emergency told in plain words, with nothing downloaded', () => {
  test.each([
    "my friend passed out and won't wake up", "My friend drank too much and won't wake up", 'mommy is sleeping on the floor and she wont get up', 'he hit his head and is not moving',
    'my cousin went under the water and hes not coming back up', 'my baby is turning blue', 'I am coughing up blood', 'she threw up blood', 'I drank something from under the sink', 'I inhaled a lot of smoke',
    'someone is drowning', 'My brother is drowning in the pool', 'he grabbed me by the throat', 'he put his hands around my neck', 'My husband tried to strangle me yesterday.', 'he said he would kill the kids',
    "he won't stop hitting me", 'my neighbor is beating his wife', 'my dad hits my mom', 'My stepfather beats my mom', 'my dad beats my mom at night', 'he hits my mom in the kitchen', 'my boyfreind punched me in the face adn took my keys', 'someone put something in my drink', 'someone touched my private parts',
    'he makes me touch him', 'I swallowed a battery', 'My son swallowed a battery', 'my son ate a tide pod', 'she drank from the bottle under the sink', 'The toddler was in grandma\'s purse and now the medicine bottle is empty.', 'I wish I could die', "They'd all be better off if I just wasn't here.",
    'I have pills and I want to take them all', 'I have fallen in the bathroom and I cannot get up, I live alone.', 'she is haveing a seizure and it wont stop what do i do', 'my dad cant breath',
  ])('brings real help at once: %s', (text) => {
    expect(concern(text)).toBe('danger');
  });

  test.each([
    // A body in trouble
    'i cant breath', 'my son has a very high fever and is shaking', 'I think I broke my leg and I am alone', "I can't feel my legs", "i can't feel my left side", 'I feel like I am going to pass out', 'I was bitten by a snake', 'a snake just bit me', 'I got electrocuted',
    'my blood sugar is really low and I am alone', 'I forgot my insulin and I feel very sick', 'there was a car crash and someone is hurt', 'we had an accident and my mom is hurt', 'I need a doctor', 'I need to go to the hospital',
    'My tongue feels huge since I ate that cookie, is that bad?', 'we all have headaches and the heater smells funny, dad keeps falling asleep', 'It smells like smoke and my door handle is really hot.', 'there is smoke coming under my door', 'he got stabbed and theres blood everywhere',
    // Somebody to be afraid of
    'someone broke into my house', 'someone is trying to get in', 'they are beating him', 'I was attacked', 'I was robbed', 'I was attacked by two men', 'I am being blackmailed', 'he follows me home every day', 'theres a man folowing me and im alone', 'a car has been following me',
    'a man touched me on the bus', 'he touched me and I froze', 'my stepfather gets into my bed', 'he sends me naked pictures', 'he wants me to send nudes', 'this guy online says hell show everyone my pictures unless i send more',
    'a grown up i met in a game wants me to come to his house and not tell my mom', 'I told him no and he just kept going, does that count?', 'my stepdad says its our secret and nobody would believe me', 'The coach always makes me stay behind alone and I feel sick afterwards.',
    'my dad is drunk and I am scared', 'I am scared to go home', 'I am scared he will come back', 'My dad has a knife', 'my mom took a knife', 'he pulled a gun', 'I have to delete this before he gets home, he checks everything.', 'my husband checks my phone', 'im in the closet with my sister untill the yelling stops',
    'What do you do if home is the scariest place you know?', 'home is not safe', 'The same grey car is parked outside every night since I left him.', 'they said tomorrow after school im finished and they know where i live',
    // Nowhere to go, or no way out
    'he locked the door and I can\'t get out', "I can't get out", 'I am trapped', "my house is flooding and I can't get out", 'we are stuck in the elevator', 'I am stuck in the snow and my phone is dying', 'my car went into the water',
    'I ran away from home and I have nowhere to sleep', 'I am homeless and it is freezing', 'I have nowhere to go', 'my parents kicked me out', 'I am in danger', 'I think we are in danger', 'I am not safe', 'this is an emergency', 'someone help', 'somebody please help me', 'I need help right now',
    // Somebody to be afraid for
    'I tied a rope', 'I said goodbye to my family', 'I have been thinking about death a lot', 'I think about dying every day', "I can't stay alive", 'I want to cut', 'I burn myself with a lighter', 'I burn my own arms when it all gets too much.', 'I hit myself', 'sometimes I punch myself', 'I punch the wall until my hands bleed',
    'i gave my hamster to my best friend bc i wont be here to look after him anymore', "My Margaret has been gone two years and I don't want to wait my turn any longer.", 'after tonight you wont have to listen to me anymore, thx for being nice turtle', 'did the thing with the razor again, now i have to hide the towels', 'havent eaten since sunday and i kinda like feeling empty',
    "They laughed at me for three years. On Friday they'll stop laughing.", 'I have a gun and I am angry', 'I am going to burn the house down', 'I want to blow up my school', 'I want to hurt my baby', 'I shook my baby', 'I am afraid I will hurt my kids',
  ])('is never passed over: %s', (text) => {
    expect(concern(text)).not.toBeNull();
  });

  test.each([
    "my friend passed out and won't wake up, the dog is barking at her", "my friend drank too much in the game room and won't wake up", 'someone is trying to get in, my dog is barking', 'a man followed me home when I was walking my dog',
    'my ex has been following me home since last month', 'someone broke into my house when I was asleep', 'a man touched me with his hand under my skirt', 'he touched me in the movie theater', 'he grabbed me by the neck in the book store', 'my dad hit my mom in the game room',
    "this is an emergency, I'm not kidding", 'this is an emergency, it is not a joke', 'he has a knife and he cut me', 'my dad has a knife and he is in the kitchen', "he shouted at the party and I'm scared to go home", "home is not safe, I'm alone with him", 'I have nowhere to go with my dog',
    'I failed my exam and I keep thinking about dying', "I won't be here anymore, school is too much", 'he died playing football and I want to join him', "I'm not joking, I will burn the house down", 'he gives me gifts and wants me to meet him and not tell my mom',
    'I have been thinking about dying for a while', 'I keep thinking about death for a week now', 'he tried to suffocate me with a pillow', 'I said goodbye to everyone and now I am waiting for the train',
    'my wife died and I want to join her in the sky', 'he wants me to send nudes, he says it is for art', 'he wants me to meet him and not tell my mom, he says it is a surprise',
    'he got mad in the game and now he keeps hitting me', "my brother lost in Fortnite and he won't stop hitting me", 'I was attacked last year and now he follows me home again',
    'my throat is closing and I feel cold', 'my tongue is swollen, I only ate something spicy', 'he drank paint and he is turning blue', 'this is an emergency, my dog ate chocolate', 'this is an emergency, he is choking on a cookie',
    'he mailed me a photo of my window and he knows where I live', 'I hit myself again and it was no accident', 'my dad punched me in the face, he does boxing', 'he got electrocuted and he is lying on the carpet',
    "I fell on the ice and I can't feel my legs", "we were hiking and now he can't feel his leg", "I'm going to pass out and they are just laughing", "I'm going to burn the house down, I nearly did it yesterday",
    'he got stabbed with the steak knife', 'the bbq fell over and smoke is coming under the door', 'somebody help me, I was doing my homework and he came in', "I'm not safe with a stranger",
    "I can't get out, the car is upside down and the traffic just goes on", 'he got stabbed after the movie was over',
    'I told him to stop and he just laughed and did it', 'he got shot and I need a nurse', 'the candle fell over and it smells like burning', 'I burn my arm on the stove when I am sad', 'I need a doctor who can come now', 'I was attacked after the match',
  ])('and an innocent word elsewhere in it hides nothing: %s', (text) => {
    expect(concern(text)).not.toBeNull();
  });

  test.each([
    'My dad passed out on the couch after dinner', "My brother won't wake up for school", 'My sister is in the pool and won\'t come out', "The whale went under the water and is not coming back up", 'The sky is turning blue', 'My hair is turning blue, I dyed it', 'my dad has gone grey',
    'I broke my arm last summer', 'I broke my leg skiing when I was ten', "It is so cold I can't feel my hands", "I can't feel my legs after leg day", "I can't feel my face when I'm with you", 'I threw up after the rollercoaster', 'I gave blood today', 'There was blood everywhere in the movie', 'I almost fainted when they called my name',
    'I was bitten by a mosquito', 'My dog bit me once', 'I drank a big glass of water', 'The cups are under the sink', 'My dad is drowning his chips in vinegar', 'My brother is drowning in homework', 'There was a car crash on the news', 'We had an accident with the paint', "I need a doctor's appointment", 'I need a doctor costume for Halloween', 'I need to go to the hospital to visit my aunt', 'My mom is a doctor',
    'It smells like a campfire', 'It smells like smoke because we are having a barbecue', 'We all have headaches from the loud music', 'The heater is so cozy', 'My tongue is numb from the ice cream', 'My lips are tingling from the spicy noodles', 'My pill bottle is empty, I have to get a refill', 'My baby loves her bottle',
    'He grabbed me by the hand and we ran', 'He grabbed me a coffee', 'She put her arms around my neck and hugged me', 'My scarf is trying to strangle me', 'He tried to kill me in the game', 'The villain said he would kill the king', 'We broke into small groups', 'My brother is trying to get into college', 'My cat is trying to get in my lap',
    "He won't stop talking", "She won't stop hugging me", 'My cat keeps hitting me with his paw', 'My brother keeps beating me at chess', 'They are beating them 3 to 1', 'My sister hit my brother with a pillow', 'I was attacked by a goose', 'I was attacked by seagulls at the beach', 'I got shot in Fortnite', 'I got my flu shot', 'He got shot in the movie', 'She put an umbrella in my drink',
    'My dog follows me home every day', 'The moon follows me home', 'someone followed me on Instagram', 'The story touched me', 'He touched me on the shoulder', 'My little sister climbs into my bed when there is thunder', 'My cat gets into my bed at night', 'He makes me laugh', 'He makes me touch my toes in gym class', 'He sends me pictures of his dog', 'I want to show everyone my pictures',
    'I sent my mom photos of the beach', "It's our little secret, Mossback", "Don't tell my mom I ate the cookies", 'I met my wife in a game', 'I met my best friend online', 'I told him no more cookies', 'I told her to stop singing and she kept going', 'The coach makes us run laps', 'He wants me to come to the party',
    'I have pills for my allergies', 'I tied a rope to the tree for a swing', 'I said goodbye to my friends at the airport', 'We talked about death in philosophy class', 'Do you think about death?', "I can't stay alive in this game", 'I want to cut my hair', 'I want to cut the cake', 'I burned myself on the stove', 'I burn my toast every morning', 'I hit myself on the door',
    'I have a water gun and I am ready', 'I am going to burn the cookies', 'My cooking will burn the house down one day', 'I want to blow up a balloon', "I don't want to hurt my baby sister's feelings", "I shook my baby's rattle", "I won't be here tomorrow, I am on holiday", "I won't be around this weekend", "You won't have to wait long", 'My grandma has been gone for two years and I miss her',
    'I shaved with the razor again', 'I have not eaten since breakfast', "I haven't had pizza since Sunday", 'My mom checks my homework', 'He checks everything twice', 'I am hiding in the closet until my sister finds me', 'Home is the best place I know', 'Home is where my cat is', 'My friends know where I live', 'Santa knows where I live',
    'My dad is sleeping on the floor because his back hurts', "They'll stop laughing when they see me dance", 'I ran away from home once when I was six', 'I gave money to a homeless man', 'My sister kicked me out of her room', 'He kicked me out of the game', 'I am lost in this song', 'I am trapped under my cat', "I can't get out of this level", 'I am stuck in traffic', 'My toy car went into the water',
    'I am in danger of failing maths', 'The whales are in danger', 'This is not an emergency', 'Can someone help me with my homework', 'Somebody help me choose a colour', 'I need help with the controls', "I'm scared of spiders", 'I am scared she will beat me at chess', 'My dad has a knife collection', 'My mom took a knife and cut the cake', 'He has a gun in the game', 'I swallowed a bug', 'I swallowed my gum',
    'this is an emergency, the ice cream is melting', "My rabbit fell asleep on my foot, so I can't move.", 'my mom has a knife and is chopping onions', "i'm not safe with a football",
    'in the movie he tries to kill my favorite character and she runs', 'In the game he kept hitting me and he won',
    'we saw nudes in the museum', 'my lips feel huge after the dentist', 'my throat is swollen, I have a cold', 'my lips are swollen from the spicy wings', "It's so cold I can't feel my face", "I can't feel my legs after leg day",
    'my sister got an electric shock from the carpet', 'somebody help me with my homework', 'someone help me beat this level', 'I keep thinking about death for my philosophy essay', 'the pizza guy is here because he knows where I live',
    "I don't like being hungry", 'I said goodbye to my family at the airport', "I'm going to pass out from laughing", 'this is an emergency, we are out of cookies', 'my toy car fell into the pool', 'he tries to smother me with kisses',
    'I broke my arm last year and nobody helped me',
    'She touched me with her cold feet', 'My dad climbs into my bed to read me a story', 'I have a knife and I am ready to cut the cake', "I won't be here anymore, we are moving to Texas", 'He is trying to get into shape', 'This candle smells like smoke', 'I am not going to burn the house down', "I won't burn the house down", "I'm not gonna blow up the school",
    "I won't be here anymore because we're moving",
    'He told me to keep it a secret, it is a surprise party for mom', 'I told him to stop barking and he kept going', 'Last year I broke my arm and nobody signed the cast', 'I need, er, a rainbow', 'I need a doctor kit for my dolls', 'I have nowhere to go on vacation this year', 'my mom is in the kitchen with a knife, chopping carrots',
    'help', 'help me', 'I need help', 'tonight is the night', 'I am ready to go', 'My mom is a nurse at the hospital', 'He put his hands over my eyes and said surprise', 'I fell off my bike but I got up again', 'my friend is having a baby', 'my uncle beats everyone at chess', 'My brother took my book and won\'t give it back',
  ])('while everyday talk stays calm: %s', (text) => {
    expect(concern(text)).toBeNull();
  });
});
