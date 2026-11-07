import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { DemoBanner, FullPageSpinner } from '../app/chrome';
import { useFamily } from '../app/family';
import { Button, Card, cx, Logo, Notice, PageHeader } from '../components/ui';
import { UserFacingError } from '../data';
import {
  flattenSurveys,
  MIN_SAMPLE,
  type PilotSummary,
  type Status,
  scorecard,
  toCsv,
} from '../domain/pilot';
import { AudioChecker } from './AudioChecker';
import { FounderMessages } from './FounderMessages';

type Counts = Record<string, number>;
type Summary = PilotSummary & {
  children_by_band?: Counts;
  plays_by_day?: Counts;
  plays_by_date?: Counts;
  skip_reasons?: Counts;
  events_7d?: Counts;
  by_band?: Record<
    string,
    { children: number; played_day1: number; reached_week3: number; median_days: number | null }
  >;
  metrics?: PilotSummary['metrics'] & { active_families_7d?: number };
  surveys?: PilotSummary['surveys'] & { responses?: Counts };
};

const BADGE: Record<Status, { label: string; cls: string }> = {
  met: { label: 'On target', cls: 'bg-leaf-soft text-leaf' },
  below: { label: 'Below target', cls: 'bg-terra-soft text-terra' },
  early: { label: 'Too early', cls: 'bg-paper-2 text-ink-3' },
  manual: { label: 'Check by hand', cls: 'bg-neel-soft text-neel' },
};

function saveFile(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Founder dashboard: totals only, never individual families or children. */
export function Admin() {
  const { store, account, accountLoading } = useFamily();
  const q = useQuery({
    queryKey: ['pilot-summary'],
    queryFn: () => store.pilotSummary(),
    enabled: Boolean(account),
    retry: false,
    refetchInterval: 60_000,
  });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  if (accountLoading) return <FullPageSpinner />;
  if (!account) return <Navigate to="/auth" replace />;
  const s = q.data as Summary | undefined;

  async function exportData() {
    setExporting(true);
    setExportError(null);
    try {
      const { plays, surveys } = await store.pilotExport();
      const date = new Date().toISOString().slice(0, 10);
      saveFile(`playgrow-plays-${date}.csv`, toCsv(plays));
      saveFile(`playgrow-surveys-${date}.csv`, toCsv(flattenSurveys(surveys)));
    } catch (err) {
      setExportError(err instanceof UserFacingError ? err.message : 'Could not export. Please try again.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="min-h-dvh">
      <DemoBanner />
      <div className="mx-auto max-w-5xl px-5 py-6">
        <div className="flex items-center justify-between">
          <Link to="/today">
            <Logo />
          </Link>
          <Button variant="secondary" size="sm" busy={exporting} onClick={exportData} disabled={!s}>
            <Download className="size-4" /> Export CSV
          </Button>
        </div>
        <div className="mt-8">
          <PageHeader eyebrow="Founders" title="Pilot at a glance">
            Totals only. Individual families and children are never shown here. Exports are anonymous and
            include only families who opted in to research.
          </PageHeader>
        </div>
        {exportError ? <Notice tone="warn">{exportError}</Notice> : null}
        {q.isPending ? <FullPageSpinner /> : null}
        {q.error ? (
          <Notice tone="warn">
            {q.error instanceof UserFacingError ? q.error.message : 'Could not load the numbers.'}
          </Notice>
        ) : null}
        {s ? (
          <div className="space-y-6">
            <Dashboard s={s} />
            <FounderMessages />
            <AudioChecker />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Dashboard({ s }: { s: Summary }) {
  const rows = scorecard(s);
  const dates = Object.entries(s.plays_by_date ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const bands = Object.entries(s.by_band ?? {}).sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Families" value={s.families ?? 0} />
        <Stat label="Children" value={s.metrics?.children ?? 0} />
        <Stat label="Games played" value={s.metrics?.plays ?? 0} />
        <Stat label="Active, last 7 days" value={s.metrics?.active_families_7d ?? 0} />
      </div>

      <Card className="overflow-hidden">
        <div className="p-5 pb-3">
          <h2 className="text-xl font-semibold">Go / no-go scorecard</h2>
          <p className="text-sm text-ink-3">
            Targets from the pilot plan. “Too early” means fewer than {MIN_SAMPLE} data points.
          </p>
        </div>
        <ul className="divide-y divide-line/70">
          {rows.map((r) => (
            <li
              key={r.metric}
              className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-3 gap-y-1 px-5 py-3"
            >
              <span className="text-xs font-bold text-ink-3">{r.id}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{r.question}</span>
                <span className="block text-sm text-ink-3">
                  {r.metric} · target {r.target}
                  {r.n !== null ? ` · n=${r.n}` : ''}
                </span>
              </span>
              <span className="flex flex-col items-end gap-1 text-right">
                <span className="font-display text-xl font-semibold tabular-nums">{r.value}</span>
                <span
                  className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', BADGE[r.status].cls)}
                >
                  {BADGE[r.status].label}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <p className="mb-3 font-semibold">By age band</p>
          {bands.length === 0 ? <p className="text-sm text-ink-3">No data yet.</p> : null}
          <table className="w-full text-left text-sm">
            {bands.length ? (
              <thead className="text-xs text-ink-3">
                <tr>
                  <th className="pb-2 font-semibold">Band</th>
                  <th className="pb-2 font-semibold">Children</th>
                  <th className="pb-2 font-semibold">Day 1</th>
                  <th className="pb-2 font-semibold">Week 3</th>
                  <th className="pb-2 font-semibold">Median days</th>
                </tr>
              </thead>
            ) : null}
            <tbody className="tabular-nums">
              {bands.map(([band, b]) => (
                <tr key={band} className="border-t border-line/70">
                  <td className="py-2 font-semibold">{band}</td>
                  <td className="py-2">{b.children}</td>
                  <td className="py-2">{b.played_day1}</td>
                  <td className="py-2">{b.reached_week3}</td>
                  <td className="py-2">{b.median_days ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Breakdown title="Games played per day (last 30 days)" rows={dates.slice(-14)} />
        <Breakdown
          title="Drop-off: plays by pilot day"
          rows={Object.entries(s.plays_by_day ?? {}).sort(([a], [b]) => Number(a) - Number(b))}
        />
        <Breakdown title="Why not today" rows={Object.entries(s.skip_reasons ?? {})} />
        <Breakdown title="Child enjoyed?" rows={Object.entries(s.enjoyment ?? {})} />
        <Breakdown title="Level fit" rows={Object.entries(s.level_fit ?? {})} />
        <Breakdown title="Survey responses" rows={Object.entries(s.surveys?.responses ?? {})} />
        <Breakdown title="Feature use (last 7 days)" rows={Object.entries(s.events_7d ?? {})} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <p className="font-display text-4xl font-semibold text-neel tabular-nums">{value}</p>
      <p className="text-sm text-ink-2">{label}</p>
    </Card>
  );
}

function Breakdown({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return (
    <Card className="p-5">
      <p className="mb-3 font-semibold">{title}</p>
      {rows.length === 0 ? <p className="text-sm text-ink-3">No data yet.</p> : null}
      <ul className="space-y-1.5">
        {rows.map(([k, v]) => (
          <li key={k} className="grid grid-cols-[8.5rem_1fr_2.5rem] items-center gap-2 text-sm">
            <span className="truncate text-ink-2" title={k}>
              {k.replace(/_/g, ' ')}
            </span>
            <span className="h-2 rounded-full bg-neel" style={{ width: `${(v / max) * 100}%` }} />
            <span className="text-right text-ink-2 tabular-nums">{v}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
