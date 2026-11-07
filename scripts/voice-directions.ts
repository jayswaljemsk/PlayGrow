// How each voice note should feel. Read together with her character in voice-plan.ts.
// Safety lines that open "Dhyaan rahe:" or "Safety:" at the end of a script are found
// automatically. The sentences named here are warnings in a script's own words.
import type { Direction } from './voice-plan';

export const DIRECTIONS: Record<string, Direction> = {
  // Age 2–3
  'P-A-01': {
    mood: 'Welcoming, because this is the very first game. Reassuring that it is easy, then bursting into playful cricket-commentator excitement on the commentary lines and the cheer at the end.',
  },
  'P-A-02': {
    mood: 'This game is bouncing with fun. She acts out each animal with her voice: big and slow for the elephant, quick and light for the rabbit, hissing for the snake, then soft and sleepy for the lion.',
  },
  'P-A-03': {
    mood: 'Bright and patient. She counts slowly and clearly, taking delight in each number, and sounds pleased at the discovery that numbers are everywhere.',
  },
  'P-A-04': {
    mood: 'Tender and loving. She makes each feeling audible as she names it: bright for happy, soft for sad, amazed for surprised, then melting into warmth for the hug.',
  },
  'P-A-05': {
    mood: 'Curious and suspenseful, like a tiny mystery. A hushed question on where it went, pure joy when it is found, and theatrical drama on the search.',
  },
  'P-A-06': {
    mood: 'Cosy and tactile, as if her own hands are in the dough. Soft and satisfied on squeezing and rolling, with a sweet, playful goodbye as the clay goes home.',
    safety: {
      hi: 'Bas dhyaan rahe, kachcha aata khaana nahi.',
      en: 'Remember, no eating raw dough.',
    },
  },
  'P-A-07': {
    mood: 'Playful and full of suspense, as if she is already peeking around a curtain. Sing-song on the peekaboo lines, and delighted when the child is found.',
    safety: {
      hi: 'Dhyaan rahe: almaari, sandook ya balcony ke paas kabhi nahi chhupna.',
      en: 'Safety: never hide in cupboards or trunks, or near balconies.',
    },
  },
  'P-A-08': {
    mood: 'Snuggly and gentle, like sitting with a child on her lap. She makes the animal sounds with affection, leaves real waiting in the fill-in, and is warmly reassuring at the end.',
  },
  'P-A-09': {
    mood: 'Energetic and cheering. She bounces through the numbers as if jumping along, and gives a real little victory cheer at five.',
    safety: {
      hi: 'Akhbaar use kar rahe hain to tape se chipka dijiye, phisalna nahi chahiye!',
      en: 'If you use newspaper, tape it down so nobody slips!',
    },
  },
  'P-A-10': {
    mood: 'Full of musical fun. Lively on the dancing, then a sudden dramatic stop on Statue, followed by a playful countdown. Warm and easy-going about wobbly statues.',
  },

  // Age 3–4
  'P-B-01': {
    mood: 'A cheerful show-opener. Commentator energy on the swap to the child, amused at the silly actions, and a little fanfare on showtime.',
  },
  'P-B-02': {
    mood: 'A great contrast game. Very slow and drawn-out for the tortoise, then quick and thrilling for the cheetah. Playfully secretive on the guessing, and sleepy for the cat.',
    safety: {
      hi: 'Floor saaf rakhiye, phisalna nahi!',
      en: 'Keep the floor clear so nobody slips!',
    },
  },
  'P-B-03': {
    mood: 'Friendly and game-like, like a little shopkeeper asking for spoons. Clear on the counting, and cheekily conspiratorial about making a mistake on purpose.',
  },
  'P-B-04': {
    mood: 'Warm and playful. She lets each feeling colour its own word, is amused about guessing wrong, and turns soft and truly attentive for the last question and listening.',
  },
  'P-B-05': {
    mood: 'Full of wonder, like sharing a magic trick. Hushed and secretive as the bowls move, curious on the question, and reassuring when a guess is wrong.',
  },
  'P-B-06': {
    mood: 'Sweet and homely, enjoying the kitchen play. She becomes a playful little customer at the sweet shop, and is affectionate about giving one to teddy.',
    safety: {
      hi: 'Bas, kachcha aata khaana nahi!',
      en: 'Just no eating raw dough!',
    },
  },
  'P-B-07': {
    mood: 'A happy whole-family feeling. Clear on the simple rule, a sing-song call on the coming line, and mischievous about looking in the wrong places first.',
    safety: {
      hi: 'Almaari, sandook, balcony ya paani ki tanki ke paas kabhi nahi chhupna!',
      en: 'Never hide in cupboards or trunks, or near balconies or water tanks!',
    },
  },
  'P-B-08': {
    mood: 'Curious and interested, like reading together for the pleasure of it. Warm, encouraging delight on the yes, and an inviting, unfinished lift on the fill-in.',
  },
  'P-B-09': {
    mood: 'Enthusiastic, as this game is extra special. Careful and clear on how to play, with a little competitive sparkle about who reaches ten first.',
  },
  'P-B-10': {
    mood: 'Lively and rhythmic. Quick on fast, stretched out on slow, and a dramatic hush on Statue. Theatrical and funny about being a wobbly statue.',
  },

  // Age 4–5
  'P-C-01': {
    mood: 'Bright and wordy, enjoying the describing words themselves and giving each its own colour. A little ceremony for the best word award.',
  },
  'P-C-02': {
    mood: 'Adventurous and sporty. She names the animal chain with a fun rhythm, trusts the child to lead on the way back, and is excited about the brand-new animal.',
  },
  'P-C-03': {
    mood: 'Curious, like a friendly puzzle. Thinking along on the questions, energetic on the jumping count, and gently encouraging about the tricky teens.',
  },
  'P-C-04': {
    mood: 'Gentle and thoughtful, like telling a small story. Real sympathy in the questions about the feeling, and quiet care on the last line.',
  },
  'P-C-05': {
    mood: 'Mysterious magician energy, a step up from a simple trick. Teasing on the questions, calm and reassuring about wrong answers, and playful as the child tests her.',
  },
  'P-C-06': {
    mood: 'Creative and encouraging, like a craft afternoon together. Pleased about the child’s own letter, and proud on the best creation.',
  },
  'P-C-07': {
    mood: 'Pure traditional fun for the family. Quick calls on the bird lines, comically surprised on the buffalo, and warmly nostalgic about Dadi playing this as a child.',
  },
  'P-C-08': {
    mood: 'Warm and interested, treating the child as a real storyteller. Sincerely curious on the questions, and tender on the final question.',
  },
  'P-C-09': {
    mood: 'Calm and clear on the setup, so a parent can follow every number, then playful during the game. Light-hearted and comforting about meeting a snake.',
  },
  'P-C-10': {
    mood: 'Crisp and playful, like a game leader giving signals. Mock surprise when the rule flips, and amused on mistakes and poses.',
    safety: {
      hi: 'Daudna nahi, dheere chalna.',
      en: "Walk, don't run.",
    },
  },

  // Age 5–6
  'P-D-01': {
    mood: 'Bright and lively, with a playful news-reporter flourish. Proud of the child as the reporter, and grandly funny on the sign-off.',
  },
  'P-D-02': {
    mood: 'Sporty and cheering, like a friendly coach at a relay. Excited about beating their own count, and proud on the family performance.',
  },
  'P-D-03': {
    mood: 'Storytelling and clever. A little story voice on the sums, fair and friendly on sharing, and pleased as the child sets a sum for her.',
  },
  'P-D-04': {
    mood: 'Expressive like an actor, giving each feeling word its own colour, then becoming thoughtful and gentle on two feelings at once and on listening.',
  },
  'P-D-05': {
    mood: 'Adventurous and suspenseful, like a real treasure hunt. Cool on cold, warming up, and truly excited on very hot.',
  },
  'P-D-06': {
    mood: 'Imaginative and encouraging, building a tiny world together. Wondering on the plans, and storytelling on the beginning, problem and ending.',
  },
  'P-D-07': {
    mood: 'Happy family energy, giving the child the lead. Playfully puzzled about the aeroplane, thoughtful about the rule, and laughing in spirit about laugh points without laughing out loud.',
  },
  'P-D-08': {
    mood: 'Curious and thoughtful, like a friend wondering what comes next. Warm that right or different are both great, and tender on the last question.',
  },
  'P-D-09': {
    mood: 'Friendly game-night energy. Clear on the question about where you will land, lively on the numbers, and easy-going about a snake bite.',
  },
  'P-D-10': {
    mood: 'Fun and rhythmic. Clear on the poses, a dramatic stop as the picture goes up, and playfully challenging on the tricky round.',
  },
};
