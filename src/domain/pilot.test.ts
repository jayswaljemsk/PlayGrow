import { describe, expect, it } from 'vitest';
import { flattenSurveys, scorecard, toCsv } from './pilot';

const row = (rows: ReturnType<typeof scorecard>, metric: string) => {
  const r = rows.find((x) => x.metric === metric);
  if (!r) throw new Error(`missing ${metric}`);
  return r;
};

describe('scorecard', () => {
  it('holds back a verdict until there is enough data', () => {
    const rows = scorecard({ families_with_child: 1, metrics: { families_played_day1: 1 } });
    expect(row(rows, 'Families who played Day 1')).toMatchObject({ value: '100%', status: 'early' });
  });

  it('marks thresholds met and below', () => {
    const rows = scorecard({
      families_with_child: 20,
      enjoyment: { happy: 8, neutral: 2 },
      level_fit: { right: 5, hard: 5 },
      metrics: {
        children: 20,
        plays: 100,
        families_played_day1: 18,
        median_days: 11,
        phone_down_started: 60,
      },
    });
    expect(row(rows, 'Families who played Day 1')).toMatchObject({ value: '90%', status: 'met' });
    expect(row(rows, 'Median days played of 20')).toMatchObject({ value: '11', status: 'below' });
    expect(row(rows, 'Plays rated “Loved it”')).toMatchObject({ value: '80%', status: 'met' });
    expect(row(rows, 'Plays rated “Just right”')).toMatchObject({ value: '50%', status: 'below' });
    expect(row(rows, 'Phone-Down starts per play')).toMatchObject({ value: '60%', status: 'met' });
  });

  it('computes NPS and confidence change from the surveys', () => {
    const rows = scorecard({
      surveys: {
        endline_total: 10,
        nps_promoters: 6,
        nps_detractors: 1,
        very_disappointed: 5,
        confidence_baseline: 3,
        confidence_endline: 3.6,
      },
    });
    expect(row(rows, 'Net Promoter Score')).toMatchObject({ value: '50', status: 'met' });
    expect(row(rows, '“Very disappointed” without it')).toMatchObject({ value: '50%', status: 'met' });
    expect(row(rows, 'Confidence change (1–5 scale)')).toMatchObject({ value: '+0.6', status: 'met' });
  });

  it('shows dashes, not zeros or errors, with no data at all', () => {
    const rows = scorecard({});
    expect(row(rows, 'Families who played Day 1').value).toBe('–');
    expect(rows.filter((r) => r.status === 'met' || r.status === 'below')).toHaveLength(0);
  });
});

describe('CSV export', () => {
  it('quotes commas, quotes and new lines', () => {
    expect(toCsv([{ a: 'x, y', b: 'say "hi"', c: 'two\nlines' }])).toBe(
      'a,b,c\r\n"x, y","say ""hi""","two\nlines"',
    );
  });
  it('neutralises spreadsheet formulas in parents’ free text', () => {
    expect(toCsv([{ loved: '=HYPERLINK("http://evil")' }])).toContain(`"'=HYPERLINK`);
    expect(toCsv([{ loved: '@cmd' }])).toContain("'@cmd");
    expect(toCsv([{ nps: 9 }])).toBe('nps\r\n9');
  });
  it('gives each survey answer its own column', () => {
    const flat = flattenSurveys([{ family: 'abc', kind: 'endline', answers: { nps: 9, plan: ['monthly'] } }]);
    expect(flat[0]).toEqual({ family: 'abc', kind: 'endline', nps: 9, plan: ['monthly'] });
  });
});
