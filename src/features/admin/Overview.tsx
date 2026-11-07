import { useQuery } from '@tanstack/react-query';
import { ChevronRight, HandHeart } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { FullPageSpinner } from '../../app/chrome';
import { useFamily } from '../../app/family';
import { Card, cx, Notice } from '../../components/ui';
import { type ResultScope, UserFacingError } from '../../data';
import { countsInResults, daysBetween, funnel, lastPlayed, needsAHand } from '../../domain/families';
import { MIN_SAMPLE, type PilotSummary, type Status, scorecard } from '../../domain/pilot';
import { PortalHeader } from './AdminApp';
import { Bars, Columns, type Point } from './Charts';
import { ScopeSwitch, shortDate, useAdminFamilies } from './shared';

type Counts = Record<string, number>;
type Summary = PilotSummary & {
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

const toPoints = (counts: Counts = {}): Point[] =>
  Object.entries(counts).map(([label, value]) => ({ label, value }));

/** The last two weeks, with quiet days shown as gaps rather than left out. */
function lastTwoWeeks(byDate: Counts = {}, today: string): Point[] {
  return Array.from({ length: 14 }, (_, i) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - (13 - i));
    const key = date.toISOString().slice(0, 10);
    return { label: shortDate(key), value: byDate[key] ?? 0 };
  });
}

const pilotDays = (byDay: Counts = {}): Point[] =>
  Array.from({ length: 20 }, (_, i) => ({
    label: `Day ${i + 1}`,
    value: byDay[String(i + 1)] ?? 0,
  }));

export function Overview() {
  const { store, today } = useFamily();
  const [scope, setScope] = useState<ResultScope>('all');
  const families = useAdminFamilies();
  const summary = useQuery({
    queryKey: ['pilot-summary', scope],
    queryFn: () => store.pilotSummary(scope),
    retry: false,
    refetchInterval: 60_000,
  });

  const error = families.error ?? summary.error;
  const s = summary.data as Summary | undefined;
  const all = families.data ?? [];
  const counted = all.filter((f) => countsInResults(f, scope));
  const playedToday = counted.filter((f) => lastPlayed(f) === today).length;
  const active7 = counted.filter((f) => {
    const last = lastPlayed(f);
    return last ? daysBetween(last, today) < 7 : false;
  }).length;
  const helping = needsAHand(all, today).filter((h) => countsInResults(h.family, scope));
  const hidden = all.length - counted.length;

  return (
    <div>
      <PortalHeader title="Pilot at a glance" action={<ScopeSwitch value={scope} onChange={setScope} />}>
        {families.data
          ? `${playedToday} of ${counted.length} ${counted.length === 1 ? 'family has' : 'families have'} played today${
              helping.length ? `, and ${helping.length} may need a hand` : ''
            }.`
          : 'Loading the latest numbers…'}
      </PortalHeader>
      {error ? (
        <Notice tone="warn">
          {error instanceof UserFacingError ? error.message : 'Could not load the numbers.'}
        </Notice>
      ) : null}
      {families.isPending || summary.isPending ? <FullPageSpinner /> : null}

      {s && families.data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Families" value={counted.length} />
            <Tile label="Played today" value={playedToday} />
            <Tile label="Active, last 7 days" value={active7} />
            <Tile label="Games played" value={s.metrics?.plays ?? 0} />
          </div>
          {hidden > 0 ? (
            <p className="text-sm text-ink-3">
              Leaving out {hidden} {hidden === 1 ? 'account' : 'accounts'}:{' '}
              {scope === 'recruited' ? 'anyone not tagged Recruited, ' : 'test accounts '}and founders.
              Results and exports leave them out too.
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Bars
              title="How far families have come"
              note="Each step counts everyone who reached it. The percentage is of everyone who joined."
              rows={funnel(counted).map((step) => ({ label: step.label, value: step.count }))}
              showShare
            />
            <Card className="p-5">
              <div className="flex items-center gap-2">
                <HandHeart className="size-5 text-terra" aria-hidden />
                <p className="font-semibold">May need a hand</p>
              </div>
              {helping.length === 0 ? (
                <p className="mt-3 text-sm text-ink-3">Nobody is stuck right now.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line/70">
                  {helping.slice(0, 6).map(({ family, reason }) => (
                    <li key={family.id}>
                      <Link
                        to={`/admin/families?family=${family.id}`}
                        className="flex items-center gap-3 py-2.5 hover:text-neel"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{family.name}</span>
                          <span className="block truncate text-sm text-ink-3">{reason}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {helping.length > 6 ? (
                <Link to="/admin/families" className="mt-2 inline-block text-sm font-semibold text-neel">
                  See all {helping.length}
                </Link>
              ) : null}
            </Card>
          </div>

          <Scorecard s={s} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Columns title="Games played, last 14 days" rows={lastTwoWeeks(s.plays_by_date, today)} />
            <Columns
              title="Games played by pilot day"
              note="A falling line shows where families stop."
              rows={pilotDays(s.plays_by_day)}
            />
            <ByBand s={s} />
            <Bars title="Why not today" rows={toPoints(s.skip_reasons)} />
            <Bars title="Child enjoyed?" rows={toPoints(s.enjoyment)} />
            <Bars title="Level fit" rows={toPoints(s.level_fit)} />
            <Bars title="Survey responses" rows={toPoints(s.surveys?.responses)} />
            <Bars title="Feature use, last 7 days" rows={toPoints(s.events_7d)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <p className="font-display text-4xl font-semibold text-neel tabular-nums">{value}</p>
      <p className="text-sm text-ink-2">{label}</p>
    </Card>
  );
}

function Scorecard({ s }: { s: Summary }) {
  return (
    <Card className="overflow-hidden">
      <div className="p-5 pb-3">
        <h2 className="text-xl font-semibold">Go / no-go scorecard</h2>
        <p className="text-sm text-ink-3">
          Targets from the pilot plan. “Too early” means fewer than {MIN_SAMPLE} data points.
        </p>
      </div>
      <ul className="divide-y divide-line/70">
        {scorecard(s).map((r) => (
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
              <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', BADGE[r.status].cls)}>
                {BADGE[r.status].label}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ByBand({ s }: { s: Summary }) {
  const bands = Object.entries(s.by_band ?? {}).sort(([a], [b]) => a.localeCompare(b));
  return (
    <Card className="p-5">
      <p className="mb-3 font-semibold">By age group</p>
      {bands.length === 0 ? (
        <p className="text-sm text-ink-3">No data yet.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-ink-3">
            <tr>
              <th className="pb-2 font-semibold">Group</th>
              <th className="pb-2 font-semibold">Children</th>
              <th className="pb-2 font-semibold">Day 1</th>
              <th className="pb-2 font-semibold">Week 3</th>
              <th className="pb-2 font-semibold">Median days</th>
            </tr>
          </thead>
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
      )}
    </Card>
  );
}
