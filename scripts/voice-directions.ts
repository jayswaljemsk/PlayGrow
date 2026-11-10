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

  // Days 11–20 (written 10 Nov 2026). Age 2–3
  'P-A-11': {
    mood: 'Proud and encouraging on the little jobs, with heartfelt thanks in her voice. Then she slows right down and goes soft and soothing for teddy breathing, rising and falling with the breath.',
  },
  'P-A-12': {
    mood: 'Bright and organised, like a cheerful game of tidying. Clear on "here" and "there", delighted on big socks and small socks, and giggly in spirit on the silly version.',
  },
  'P-A-13': {
    mood: 'Calm, gentle and reassuring: a phone-free meal should feel easy, not strict. Playful on the colour hunt and the bite counting, deeply understanding on the line about crying for the phone.',
    safety: { hi: 'Zabardasti mat khilaiye.', en: 'Never force-feed.' },
  },
  'P-A-14': {
    mood: 'Big Family Day energy. Excited about the favourite replay, then playful and rumbly for Papa Mountain, with a clear, firm-but-friendly magic word "Stop".',
    safety: {
      hi: 'Upar uchhaalna nahi, sab zameen pe aur aaram se.',
      en: 'No throwing or lifting high. Keep it gentle and on the floor.',
    },
  },
  'P-A-15': {
    mood: 'Sing-song and affectionate. She half-sings the rhyme lines, leaves a real, inviting pause before the last word, and sounds touched at the idea of grandparents sharing their own rhymes.',
  },
  'P-A-16': {
    mood: 'Treasure-hunt excitement, hushed and secretive as the toy is hidden, then triumphant on each find. She says under, on and in very clearly, like magic words.',
  },
  'P-A-17': {
    mood: 'Messy-fun and tactile: a satisfying rip on the tearing, playful on scrunching and throwing, then slow and careful on spooning, with a cheerful clean-up at the end.',
    safety: {
      hi: 'Bas dhyaan rahe: chhote bachchon ke liye chawal, dal ya chana nahi.',
      en: 'Remember: no rice, lentils or beans for under-threes.',
    },
  },
  'P-A-18': {
    mood: 'Gentle and rhythmic, like a little song of turns. Warm "my turn, your turn" every time, patient on waiting, and welcoming when an older sibling joins in.',
  },
  'P-A-19': {
    mood: 'Musical and joyful. She plays with loud and soft in her own voice, makes a dramatic stop when the song stops, and finishes with a happy parade feeling.',
    safety: {
      hi: 'Kaanch ki cheezein nahi, aur chhote bachchon ke liye chawal wale shaker nahi.',
      en: 'No glass, and no rice shakers for little ones.',
    },
  },
  'P-A-20': {
    mood: 'Day 20: celebratory and moved. Joyful congratulations, nostalgic and smiling on the memories, and truly heartfelt on "I loved playing with you" and the thank-you.',
  },

  // Days 11–20. Age 3–4
  'P-B-11': {
    mood: 'Mission-briefing fun on the two-step jobs, proud and grateful each time. Then calm and slow for balloon breath, with a long, soft "sssss" as the balloon shrinks.',
  },
  'P-B-12': {
    mood: 'Clever and playful, like a puzzle game. Clear on each rule, a little "aha" when the same sock changes basket, and easy laughter about mistakes.',
  },
  'P-B-13': {
    mood: 'Cosy and playful at the table. Curious and teasing on guessing the taste, storytelling fun for the roti’s journey, and kind and calm about the phone.',
    safety: { hi: 'Zabardasti kabhi nahi.', en: 'Never force-feed.' },
  },
  'P-B-14': {
    mood: 'Family Day excitement. Cheerful on the favourite game, then thrilling on Papa Bridge closing slowly, a playful "hurry!", and a clear, friendly magic word "Stop".',
    safety: {
      hi: 'Sab zameen pe, naram jagah pe, upar uchhaalna nahi.',
      en: 'Keep it on a soft floor, and no throwing.',
    },
  },
  'P-B-15': {
    mood: 'Rhythmic and bouncy. She claps the syllables with her voice, clearly and evenly, sounds delighted as the child guesses, and warm about grandparents’ rhymes.',
  },
  'P-B-16': {
    mood: 'Adventure-quest energy: secretive while hiding, clear and step-by-step on each two-part clue, and proud when the child repeats it back.',
  },
  'P-B-17': {
    mood: 'Focused and gentle, like quiet concentration time. Satisfying on the pinch and clip, slow and careful on pouring, and completely relaxed about spills.',
    safety: {
      hi: 'Paani ke khel mein aap haath bhar ki doori pe rahiye!',
      en: "Stay within arm's reach during water play!",
    },
  },
  'P-B-18': {
    mood: 'Warm dinner-table storytelling. Clear and fair on the spoon rule, genuinely interested in each answer, and grateful to every speaker.',
  },
  'P-B-19': {
    mood: 'Rhythmic and playful. She says the beats with clear timing and little pauses, sounds impressed when the child copies, and finishes with parade energy.',
  },
  'P-B-20': {
    mood: 'Day 20: celebratory and tender. Happy congratulations, nostalgic on the memories, proud as the child teaches someone, and heartfelt on the hug and thank-you.',
  },

  // Days 11–20. Age 4–5
  'P-C-11': {
    mood: 'Encouraging and grown-up, as if the child is now a real member of the household team. Thoughtful and steady on the feelings thermometer colours, and calm on the calm-down tools.',
  },
  'P-C-12': {
    mood: 'Brain-game fun. Clear on each sorting rule, a playful clap on "switch the rule", and genuinely curious when the child explains why.',
  },
  'P-C-13': {
    mood: 'Relaxed, friendly mealtime chatter. Playful on I-Spy, wondering on where the roti came from, warm on sharing about the day, and gentle throughout.',
    safety: { hi: 'Zabardasti kabhi nahi.', en: 'Never force-feed.' },
  },
  'P-C-14': {
    mood: 'Family Day fun. She does a light, robotic voice for Papa Robot and a funny "Error!", then sounds delighted when the roles swap and the robot freezes.',
  },
  'P-C-15': {
    mood: 'Playful wordplay. Thumbs-up cheer for a rhyme, a jokey "nope" for a non-rhyme, bouncy on the rhyme chain, and happy that silly words are allowed.',
  },
  'P-C-16': {
    mood: 'Thoughtful and focused, like a memory challenge. A quiet count while looking, a mysterious tone as the dupatta covers it, and pleased curiosity on comparing.',
  },
  'P-C-17': {
    mood: 'Calm and careful, like craft time. Patient on the tongs and counting, sweet about making a garland, and pleased about the surprise on the door handle.',
  },
  'P-C-18': {
    mood: 'Fun and fair-minded. Rising suspense as the tower grows, a cheerful "No problem!" with lightness when it falls, and warm sportsmanship on "Well played!"',
    safety: { hi: 'Kaanch ki cheezein bilkul nahi.', en: 'No glass items, please.' },
  },
  'P-C-19': {
    mood: 'Detective fun. Curious and leading on "what comes next?", playfully sly about the planted mistake, and energetic when patterns turn into actions.',
  },
  'P-C-20': {
    mood: 'Day 20: celebratory and loving. Joyful congratulations, smiling and nostalgic on the memories, proud of the drawing, and heartfelt on "my play partner".',
  },

  // Days 11–20. Age 5–6
  'P-D-11': {
    mood: 'Encouraging and warm on the helper plan and the surprise kindness. Then gentle and thoughtful for the puppet story, asking the four questions slowly, and very soft on just listening.',
  },
  'P-D-12': {
    mood: 'Curious, like a fun science game. Playfully secretive about the hidden rule, encouraging on testing ideas, and reassuring that wrong guesses are how scientists learn.',
  },
  'P-D-13': {
    mood: 'Lively and warm family dinner. Fun and curious on the question chits, inviting when the child asks everyone, and playful about phones getting the day off.',
  },
  'P-D-14': {
    mood: 'Big Family Day energy, like a sports day. Lively on each relay station, proud when the child invents station four, and clear on "Stop".',
  },
  'P-D-15': {
    mood: 'Playful word-game energy. Clear and slightly exaggerated on first sounds, fun and quick on Word Antakshari, and delighted at the silly new verse.',
  },
  'P-D-16': {
    mood: 'Curious and inventive, like a young engineer’s workshop. Puzzled "why?" when the paper sags, encouraging on each try, and admiring that failures teach.',
  },
  'P-D-17': {
    mood: 'Calm, careful and encouraging, like a craft class. Clear on how to hold the scissors, playful on the crocodile and lion’s mane, and step-by-step on folding the boat.',
    safety: {
      hi: 'Kainchi ke time aap bagal mein baithiye, aur baad mein jagah pe rakhiye.',
      en: 'Sit right beside your child while they cut, and put the scissors away afterwards.',
    },
  },
  'P-D-18': {
    mood: 'Thoughtful and fun. The child is the rule-maker, so she sounds respectful of their ideas, gently wondering on what is fair for a little sibling, and open on what to change.',
  },
  'P-D-19': {
    mood: 'Calm and creative, with a sense of beauty. Wondering on what repeats, admiring on the child’s own pattern, and gently curious on whether it meets up.',
  },
  'P-D-20': {
    mood: 'Day 20: celebratory and proud. Joyful congratulations, admiring as the child teaches a game, nostalgic on the timeline of memories, and heartfelt on the final hug.',
  },
};
