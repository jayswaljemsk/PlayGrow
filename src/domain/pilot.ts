// Go/no-go scorecard for the pilot (research Doc 08 §1 thresholds, §7 decisions).

export type Status = 'met' | 'below' | 'early' | 'manual';

export interface ScoreRow {
  id: string;
  question: string;
  metric: string;
  value: string;
  target: string;
  status: Status;
  /** How many families or responses the number rests on. */
  n: number | null;
}

type Counts = Record<string, number>;

export interface PilotSummary {
  families?: number;
  families_with_child?: number;
  enjoyment?: Counts;
  level_fit?: Counts;
  metrics?: {
    children?: number;
    plays?: number;
    median_days?: number | null;
    families_played_day1?: number;
    children_reached_week3?: number;
    phone_down_started?: number;
    families_second_caregiver?: number;
  };
  surveys?: {
    confidence_baseline?: number | null;
    confidence_endline?: number | null;
    handover_days_baseline?: number | null;
    handover_days_endline?: number | null;
    substitution_yes?: number;
    very_disappointed?: number;
    nps_promoters?: number;
    nps_detractors?: number;
    endline_total?: number;
  };
}

/** Under this many data points a percentage says little: show it, but don't judge it. */
export const MIN_SAMPLE = 5;

const sum = (c: Counts = {}) => Object.values(c).reduce((a, b) => a + b, 0);
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);
const showPct = (v: number | null) => (v === null ? '–' : `${v}%`);

function judge(value: number | null, target: number, n: number): Status {
  if (value === null || n < MIN_SAMPLE) return 'early';
  return value >= target ? 'met' : 'below';
}

export function scorecard(s: PilotSummary): ScoreRow[] {
  const m = s.metrics ?? {};
  const v = s.surveys ?? {};
  const families = s.families_with_child ?? 0;
  const children = m.children ?? 0;
  const plays = m.plays ?? 0;
  const endline = v.endline_total ?? 0;
  const enjoyN = sum(s.enjoyment);
  const fitN = sum(s.level_fit);

  const day1 = pct(m.families_played_day1 ?? 0, families);
  const median = m.median_days ?? null;
  const week3 = pct(m.children_reached_week3 ?? 0, children);
  const joy = pct(s.enjoyment?.happy ?? 0, enjoyN);
  const fit = pct(s.level_fit?.right ?? 0, fitN);
  const substitution = pct(v.substitution_yes ?? 0, endline);
  const phoneDown = pct(m.phone_down_started ?? 0, plays);
  const caregiver = pct(m.families_second_caregiver ?? 0, families);
  const hasConfidence = v.confidence_baseline != null && v.confidence_endline != null;
  const confidence = hasConfidence ? Number(v.confidence_endline) - Number(v.confidence_baseline) : null;
  const disappointed = pct(v.very_disappointed ?? 0, endline);
  const nps =
    endline > 0 ? Math.round((((v.nps_promoters ?? 0) - (v.nps_detractors ?? 0)) / endline) * 100) : null;

  return [
    {
      id: 'H1',
      question: 'Will parents start?',
      metric: 'Families who played Day 1',
      value: showPct(day1),
      target: '≥ 85%',
      status: judge(day1, 85, families),
      n: families,
    },
    {
      id: 'H2',
      question: 'Will they keep going?',
      metric: 'Median days played of 20',
      value: median === null ? '–' : String(median),
      target: '≥ 12',
      status: judge(median, 12, children),
      n: children,
    },
    {
      id: 'H2',
      question: 'Still playing in week 3?',
      metric: 'Children who reached Day 15',
      value: showPct(week3),
      target: '≥ 60%',
      status: judge(week3, 60, children),
      n: children,
    },
    {
      id: 'H3',
      question: 'Do children love it?',
      metric: 'Plays rated “Loved it”',
      value: showPct(joy),
      target: '≥ 70%',
      status: judge(joy, 70, enjoyN),
      n: enjoyN,
    },
    {
      id: 'H3',
      question: 'Is the level right?',
      metric: 'Plays rated “Just right”',
      value: showPct(fit),
      target: '≥ 60%',
      status: judge(fit, 60, fitN),
      n: fitN,
    },
    {
      id: 'H4',
      question: 'Does it replace the phone?',
      metric: 'Played instead of giving the phone',
      value: showPct(substitution),
      target: '≥ 50%',
      status: judge(substitution, 50, endline),
      n: endline,
    },
    {
      id: 'H5',
      question: 'Is the phone kept down?',
      metric: 'Phone-Down starts per play',
      value: showPct(phoneDown),
      target: '≥ 50%',
      status: judge(phoneDown, 50, plays),
      n: plays,
    },
    {
      id: 'H6',
      question: 'Does it spread in the family?',
      metric: 'Families with a 2nd caregiver',
      value: showPct(caregiver),
      target: '≥ 40%',
      status: judge(caregiver, 40, families),
      n: families,
    },
    {
      id: 'H7',
      question: 'Do parents feel more capable?',
      metric: 'Confidence change (1–5 scale)',
      value: confidence === null ? '–' : `${confidence >= 0 ? '+' : ''}${confidence.toFixed(1)}`,
      target: '≥ +0.5',
      status: judge(confidence, 0.5, endline),
      n: endline,
    },
    {
      id: 'H8',
      question: 'Would they miss it?',
      metric: '“Very disappointed” without it',
      value: showPct(disappointed),
      target: '≥ 40%',
      status: judge(disappointed, 40, endline),
      n: endline,
    },
    {
      id: 'H8',
      question: 'Would they recommend it?',
      metric: 'Net Promoter Score',
      value: nps === null ? '–' : String(nps),
      target: '≥ 40',
      status: judge(nps, 40, endline),
      n: endline,
    },
    {
      id: 'H9',
      question: 'Would they pay?',
      metric: 'Price range, from the survey export',
      value: 'See export',
      target: '₹99–149 for ≥ 30%',
      status: 'manual',
      n: endline,
    },
    {
      id: 'H10',
      question: 'Is it safe?',
      metric: 'Incidents and near-misses (your log)',
      value: 'See log',
      target: 'Zero',
      status: 'manual',
      n: null,
    },
  ];
}

/**
 * CSV for spreadsheets. Parents' free text is untrusted: a cell starting with
 * = + - @ would run as a formula when a founder opens the file, so it's neutralised.
 */
export function toCsv(rows: Record<string, unknown>[]): string {
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return '';
    let text = typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [columns.join(','), ...rows.map((r) => columns.map((c) => cell(r[c])).join(','))].join('\r\n');
}

/** One row per survey response, with each answer as its own column. */
export function flattenSurveys(surveys: Record<string, unknown>[]): Record<string, unknown>[] {
  return surveys.map(({ answers, ...rest }) => ({ ...rest, ...(answers as Record<string, unknown>) }));
}
