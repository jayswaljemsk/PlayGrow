// Pilot surveys, from research Doc 08 §6.1 (baseline/endline) and §6.3 (weekly).
// The ids below are read by the pilot_summary() database function: renaming one
// means changing the migration too.

export type SurveyKind = 'baseline' | 'week1' | 'week2' | 'endline';

export type Question =
  | {
      id: string;
      type: 'single';
      text: string;
      options: [string, string][];
      optional?: boolean;
      note?: string;
    }
  | { id: string; type: 'multi'; text: string; options: [string, string][]; max?: number; optional?: boolean }
  | { id: string; type: 'scale5'; text: string; low: string; high: string; optional?: boolean; note?: string }
  | { id: string; type: 'count'; text: string; min: number; max: number; optional?: boolean }
  | { id: string; type: 'text'; text: string; optional?: boolean }
  | { id: string; type: 'price'; text: string; optional?: boolean };

export interface Survey {
  kind: SurveyKind;
  title: string;
  intro: string;
  minutes: number;
  questions: Question[];
}

const agree = { low: 'Strongly disagree', high: 'Strongly agree' };

/** Same items at baseline and endline, so change can be measured. */
const core: Question[] = [
  {
    id: 'screen_days',
    type: 'count',
    text: 'On how many of the last 7 days did your child use a phone, TV or tablet?',
    min: 0,
    max: 7,
  },
  {
    id: 'screen_hours',
    type: 'single',
    text: 'About how many hours a day, on a typical day?',
    options: [
      ['0', 'None'],
      ['lt_half', 'Less than ½ hour'],
      ['half_1', '½ to 1 hour'],
      ['1_2', '1 to 2 hours'],
      ['2_3', '2 to 3 hours'],
      ['3_plus', 'More than 3 hours'],
    ],
  },
  {
    id: 'handover_days',
    type: 'count',
    text: 'On how many of the last 7 days did you give your phone to your child to keep them busy or calm?',
    min: 0,
    max: 7,
  },
  {
    id: 'handover_when',
    type: 'single',
    text: 'When do you most often give the phone?',
    options: [
      ['eating', 'While eating'],
      ['cooking', 'While cooking'],
      ['calls', 'During work or calls'],
      ['travel', 'While travelling'],
      ['tantrums', 'During tantrums'],
      ['tired', 'When I’m tired'],
      ['other', 'Something else'],
      ['never', 'I don’t give the phone'],
    ],
  },
  {
    id: 'know_play',
    type: 'scale5',
    text: 'I know what kinds of play help my child’s development.',
    ...agree,
  },
  {
    id: 'ideas_tired',
    type: 'scale5',
    text: 'Even when I’m tired, I have ideas for playing with my child.',
    ...agree,
  },
  { id: 'enjoy_play', type: 'scale5', text: 'I enjoy playing with my child.', ...agree },
  {
    id: 'play_minutes',
    type: 'single',
    text: 'On a typical day, about how many minutes do you spend playing with your child (not screens)?',
    options: [
      ['0', 'None'],
      ['lt_10', 'Less than 10'],
      ['10_20', '10 to 20'],
      ['20_40', '20 to 40'],
      ['40_plus', 'More than 40'],
    ],
  },
  {
    id: 'who_plays',
    type: 'multi',
    text: 'Who in your home plays with your child regularly?',
    options: [
      ['mummy', 'Mummy'],
      ['papa', 'Papa'],
      ['grandparent', 'Dadi / Nani / Dada / Nana'],
      ['sibling', 'Brother or sister'],
      ['helper', 'Nanny or helper'],
      ['other', 'Someone else'],
    ],
  },
  {
    id: 'wellbeing',
    type: 'scale5',
    text: 'How are you doing these days?',
    low: 'Very stressed',
    high: 'Doing well',
    optional: true,
    note: 'Optional. If things feel heavy, Tele-MANAS is free and open 24 hours: call 14416. You are not alone.',
  },
];

export const SURVEYS: Record<SurveyKind, Survey> = {
  baseline: {
    kind: 'baseline',
    title: 'Before Day 1',
    intro:
      'A few questions about your days right now, so we can learn what changes. There are no right answers. Many families use phones to get through busy moments, and we’re here to add options.',
    minutes: 3,
    questions: core,
  },
  week1: {
    kind: 'week1',
    title: 'Week 1 check-in',
    intro: 'Three quick questions about this week.',
    minutes: 1,
    questions: weekly(),
  },
  week2: {
    kind: 'week2',
    title: 'Week 2 check-in',
    intro: 'Three quick questions about this week.',
    minutes: 1,
    questions: weekly(),
  },
  endline: {
    kind: 'endline',
    title: 'Your 20 days: final survey',
    intro:
      'Your honest answers decide what PlayGrow becomes. The first questions repeat the ones from Day 0, so we can see what changed.',
    minutes: 7,
    questions: [
      ...core,
      {
        id: 'disappointed',
        type: 'single',
        text: 'How would you feel if you could no longer use PlayGrow?',
        options: [
          ['very', 'Very disappointed'],
          ['somewhat', 'Somewhat disappointed'],
          ['not', 'Not disappointed'],
          ['stopped', 'I no longer use it'],
        ],
      },
      {
        id: 'nps',
        type: 'count',
        text: 'How likely are you to recommend PlayGrow to a friend? (0 = not at all, 10 = definitely)',
        min: 0,
        max: 10,
      },
      {
        id: 'instead_of_phone',
        type: 'single',
        text: 'Did you ever play a PlayGrow game instead of giving the phone?',
        options: [
          ['never', 'Never'],
          ['once', 'Once'],
          ['few', '2 to 5 times'],
          ['often', 'Often'],
        ],
      },
      { id: 'favourites', type: 'text', text: 'Which were your 3 favourite games?', optional: true },
      {
        id: 'least_favourite',
        type: 'text',
        text: 'Which game did you like least, and why?',
        optional: true,
      },
      {
        id: 'hard_days',
        type: 'multi',
        text: 'What made it hard to play on some days?',
        options: [
          ['no_time', 'No time'],
          ['not_interested', 'Child wasn’t interested'],
          ['missing_items', 'Missing items'],
          ['forgot', 'Forgot'],
          ['tired', 'Too tired'],
          ['app', 'The app was difficult'],
          ['other', 'Something else'],
        ],
        optional: true,
      },
      {
        id: 'price_too_cheap',
        type: 'price',
        text: 'At what price per month would PlayGrow be so cheap you’d doubt its quality?',
      },
      { id: 'price_bargain', type: 'price', text: 'At what price per month would it be a bargain?' },
      {
        id: 'price_expensive',
        type: 'price',
        text: 'At what price per month would it be getting expensive, but you’d still consider it?',
      },
      {
        id: 'price_too_expensive',
        type: 'price',
        text: 'At what price per month would it be too expensive to consider?',
      },
      {
        id: 'plan',
        type: 'multi',
        text: 'Which of these would interest you?',
        options: [
          ['monthly', 'Paying monthly'],
          ['yearly', 'Paying yearly'],
          ['family', 'A family plan'],
          ['gift', 'Gifting it to someone'],
        ],
        optional: true,
      },
      {
        id: 'top_features',
        type: 'multi',
        text: 'Which 3 features mattered most to you?',
        max: 3,
        options: [
          ['audio', 'Voice notes'],
          ['sos', 'Busy Parent SOS'],
          ['calm', 'Calm Corner'],
          ['notes', 'Moment Notes'],
          ['family_day', 'Family Day'],
          ['festival', 'Festival games'],
          ['progress', 'Seeing our progress'],
          ['share', 'Sharing with Dadi / Nani'],
        ],
        optional: true,
      },
      {
        id: 'continue',
        type: 'single',
        text: 'Would you like to continue after the pilot?',
        options: [
          ['free', 'Yes, if it’s free'],
          ['paid', 'Yes, even if it’s paid'],
          ['no', 'No'],
        ],
      },
    ],
  },
};

function weekly(): Question[] {
  return [
    {
      id: 'helped_phone_moment',
      type: 'single',
      text: 'This week, did PlayGrow help at a moment you’d usually give the phone?',
      options: [
        ['yes', 'Yes'],
        ['no', 'No'],
      ],
    },
    { id: 'loved', type: 'text', text: 'One thing you loved this week.', optional: true },
    { id: 'change', type: 'text', text: 'One thing we should change.', optional: true },
  ];
}
