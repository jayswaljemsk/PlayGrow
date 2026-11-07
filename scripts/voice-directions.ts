// How each voice note should feel. Read together with her character in voice-plan.ts.
import type { Direction } from './voice-plan';

export const DIRECTIONS: Record<string, Direction> = {
  'P-A-02': {
    mood: 'This game is bouncing with fun. She acts out each animal with her voice: big and slow for the elephant, quick and light for the rabbit, hissing for the snake, then soft and sleepy for the lion.',
  },
  'P-A-04': {
    mood: 'Tender and loving. She makes each feeling audible as she names it: bright for happy, soft for sad, amazed for surprised, then melting into warmth for the hug.',
  },
  'P-A-07': {
    mood: 'Playful and full of suspense, as if she is already peeking around a curtain. Sing-song on the peekaboo lines, and delighted when the child is found.',
    safety: {
      hi: 'Dhyaan rahe: almaari, sandook ya balcony ke paas kabhi nahi chhupna.',
      en: 'Safety: never hide in cupboards or trunks, or near balconies.',
    },
  },
  'P-B-05': {
    mood: 'Full of wonder, like sharing a magic trick. Hushed and secretive as the bowls move, curious on the question, and reassuring when a guess is wrong.',
  },
  'P-C-04': {
    mood: 'Gentle and thoughtful, like telling a small story. Real sympathy in the questions about the feeling, and quiet care on the last line.',
  },
  'P-D-01': {
    mood: 'Bright and lively, with a playful news-reporter flourish. Proud of the child as the reporter, and grandly funny on the sign-off.',
  },
};
