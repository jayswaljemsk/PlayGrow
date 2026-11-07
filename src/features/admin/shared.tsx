import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CircleCheck,
  CirclePause,
  ClipboardList,
  Mail,
  PartyPopper,
  Play,
  Sprout,
  UserPlus,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { useFamily } from '../../app/family';
import { cx } from '../../components/ui';
import { getBand } from '../../content';
import type { AdminChild, AdminFamily, Cohort, ResultScope } from '../../data';
import { familyStage, type Stage, stageLabel } from '../../domain/families';
import { PILOT_DAYS } from '../../domain/journey';

export function useAdminFamilies() {
  const { store } = useFamily();
  return useQuery({ queryKey: ['admin-families'], queryFn: () => store.adminFamilies(), staleTime: 30_000 });
}

/** Call after any founder action, so every screen shows the new state. */
export function useAdminRefresh() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [['admin-families'], ['admin-activity'], ['pilot-summary']].map((queryKey) =>
        qc.invalidateQueries({ queryKey }),
      ),
    );
}

type Tone = 'neel' | 'leaf' | 'terra' | 'ink';
const TONES: Record<Tone, string> = {
  neel: 'bg-neel-soft text-neel',
  leaf: 'bg-leaf-soft text-leaf',
  terra: 'bg-terra-soft text-terra',
  ink: 'bg-paper-2 text-ink-2',
};

const STAGES: Record<Stage, { tone: Tone; icon: ComponentType<{ className?: string }> }> = {
  unconfirmed: { tone: 'terra', icon: Mail },
  setup: { tone: 'terra', icon: ClipboardList },
  no_child: { tone: 'terra', icon: UserPlus },
  not_started: { tone: 'neel', icon: Sprout },
  played_today: { tone: 'leaf', icon: CircleCheck },
  playing: { tone: 'neel', icon: Play },
  quiet: { tone: 'ink', icon: CirclePause },
  finished: { tone: 'leaf', icon: PartyPopper },
};

/** Always an icon and words, so status never rests on colour alone. */
export function StageBadge({ family, today }: { family: AdminFamily; today: string }) {
  const { tone, icon: Icon } = STAGES[familyStage(family, today)];
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
      )}
    >
      <Icon className="size-3.5" />
      {stageLabel(family, today)}
    </span>
  );
}

export const COHORT_LABELS: Record<Cohort, string> = {
  unsorted: 'Not sorted',
  recruited: 'Recruited',
  test: 'Test',
};

export function CohortBadge({ cohort }: { cohort: Cohort }) {
  if (cohort === 'unsorted') return null;
  return (
    <span
      className={cx(
        'rounded-full px-2 py-0.5 text-[11px] font-semibold',
        cohort === 'recruited' ? 'bg-neel-soft text-neel' : 'bg-paper-2 text-ink-2',
      )}
    >
      {COHORT_LABELS[cohort]}
    </span>
  );
}

/** Twenty steps, one per pilot day, so progress reads at a glance. */
export function ChildStrip({ child }: { child: AdminChild }) {
  const done = Math.min(child.daysDone, PILOT_DAYS);
  return (
    <div
      className="flex gap-0.5"
      role="img"
      aria-label={`${child.nickname}: ${done} of ${PILOT_DAYS} days played`}
    >
      {Array.from({ length: PILOT_DAYS }, (_, day) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: the twenty steps never change order
          key={day}
          className={cx('h-2 min-w-0 flex-1 rounded-sm', day < done ? 'bg-neel' : 'bg-line')}
        />
      ))}
    </div>
  );
}

export function ChildRow({ child, today }: { child: AdminChild; today: string }) {
  const played = child.lastPlayedOn;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate font-semibold">
          {child.nickname}
          <span className="font-normal text-ink-3"> · {getBand(child.band).band.name}</span>
        </span>
        <span className="shrink-0 text-xs text-ink-3 tabular-nums">
          {played === today ? 'Today · ' : ''}
          {child.daysDone}/{PILOT_DAYS}
        </span>
      </div>
      <ChildStrip child={child} />
    </div>
  );
}

export function ScopeSwitch({ value, onChange }: { value: ResultScope; onChange: (s: ResultScope) => void }) {
  return (
    <div className="inline-grid grid-cols-2 gap-1 rounded-2xl bg-paper-2 p-1">
      {(
        [
          ['all', 'All families'],
          ['recruited', 'Recruited only'],
        ] as const
      ).map(([scope, label]) => (
        <button
          key={scope}
          type="button"
          aria-pressed={value === scope}
          onClick={() => onChange(scope)}
          className={cx(
            'h-9 rounded-xl px-3 text-sm font-semibold whitespace-nowrap transition',
            value === scope ? 'bg-card text-ink shadow-card' : 'text-ink-3 hover:text-ink',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export const shortDate = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });

/** 18:30 becomes 6:30 pm. */
export function clockTime(time: string): string {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  const suffix = hours >= 12 ? 'pm' : 'am';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}
