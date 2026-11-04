import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { useFamily } from '../app/family';
import { DemoBanner, FullPageSpinner } from '../app/Shell';
import { Card, Logo, Notice, PageHeader } from '../components/ui';
import { UserFacingError } from '../data';

type Counts = Record<string, number>;

/** Founder dashboard: aggregate pilot numbers only, never individual families. */
export function Admin() {
  const { store, account, accountLoading } = useFamily();
  const q = useQuery({
    queryKey: ['pilot-summary'],
    queryFn: () => store.pilotSummary(),
    enabled: Boolean(account),
    retry: false,
  });
  if (accountLoading) return <FullPageSpinner />;
  if (!account) return <Navigate to="/auth" replace />;
  const s = q.data as Record<string, Counts | number> | undefined;

  return (
    <div className="min-h-dvh">
      <DemoBanner />
      <div className="mx-auto max-w-3xl px-5 py-6">
        <Logo />
        <div className="mt-8">
          <PageHeader eyebrow="Founders" title="Pilot at a glance">
            Totals only. Individual families and children are never shown here.
          </PageHeader>
        </div>
        {q.isPending ? <FullPageSpinner /> : null}
        {q.error ? (
          <Notice tone="warn">
            {q.error instanceof UserFacingError ? q.error.message : 'Could not load.'}
          </Notice>
        ) : null}
        {s ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Stat label="Families" value={s.families as number} />
            <Breakdown title="Children by band" data={s.children_by_band as Counts} />
            <Breakdown title="Plays by day" data={s.plays_by_day as Counts} sort="num" />
            <Breakdown title="Child enjoyed?" data={s.enjoyment as Counts} />
            <Breakdown title="Level fit" data={s.level_fit as Counts} />
            <Breakdown title="Why not today" data={s.skip_reasons as Counts} />
            {s.events_7d ? <Breakdown title="Feature use (7 days)" data={s.events_7d as Counts} /> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-ink-3">{label}</p>
      <p className="font-display text-5xl font-semibold text-neel">{value}</p>
    </Card>
  );
}

function Breakdown({ title, data, sort }: { title: string; data: Counts; sort?: 'num' }) {
  const rows = Object.entries(data ?? {}).sort(([a], [b]) =>
    sort === 'num' ? Number(a) - Number(b) : a.localeCompare(b),
  );
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return (
    <Card className="p-5">
      <p className="mb-3 font-semibold">{title}</p>
      {rows.length === 0 ? <p className="text-sm text-ink-3">No data yet.</p> : null}
      <ul className="space-y-1.5">
        {rows.map(([k, v]) => (
          <li key={k} className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-2 text-sm">
            <span className="truncate text-ink-2">{k.replace(/_/g, ' ')}</span>
            <span className="h-2 rounded-full bg-neel" style={{ width: `${(v / max) * 100}%` }} />
            <span className="text-right tabular-nums text-ink-2">{v}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
