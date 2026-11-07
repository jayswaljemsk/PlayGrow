import { Award, NotebookPen } from 'lucide-react';
import { useChildJourney, useFamily } from '../app/family';
import { shortName } from '../components/ChildSwitcher';
import { Favourites } from '../components/Favourites';
import { TipsLibrary } from '../components/TipsLibrary';
import { Card, PageHeader } from '../components/ui';
import { getGame } from '../content';
import { PILOT_DAYS } from '../domain/journey';

const JOY = { happy: '😀', neutral: '😐', sad: '☹️' } as const;
const WHO = {
  mummy: 'Mummy',
  papa: 'Papa',
  grandparent: 'Dadi / Nani',
  sibling: 'Sibling',
  other: 'Family',
} as const;
type WhoKey = keyof typeof WHO;

export function Moments() {
  const { children: kids, activeChildId, profile } = useFamily();
  const child = kids.find((c) => c.id === activeChildId) ?? kids[0];
  const { plays, state } = useChildJourney(child);
  if (!child) return null;
  const name = shortName(child.nickname);
  const withNotes = plays.filter((p) => p.note);
  const loved = plays.filter((p) => p.enjoyment === 'happy').length;
  // Who played, most frequent first.
  const counts = new Map<WhoKey, number>();
  for (const p of plays) if (p.who) counts.set(p.who, (counts.get(p.who) ?? 0) + 1);
  const people = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div>
      <PageHeader eyebrow="Moments" title={`Moments with ${name}`}>
        Your private journal. Only you can see it.
      </PageHeader>

      {state.complete ? (
        <Card className="mb-6 overflow-hidden">
          <div className="bg-print relative bg-neel p-6 text-on-neel md:p-10">
            <Award className="size-9 text-haldi" />
            <p className="mt-4 text-xs font-semibold tracking-[0.2em] uppercase opacity-80">PlayGrow</p>
            <h2 className="mt-1 text-[30px] leading-tight font-semibold md:text-[36px]">
              20 days of play together
            </h2>
            <p className="mt-3 text-lg opacity-90">
              {child.nickname} &amp; {profile?.displayName}
            </p>
            <p className="mt-4 text-sm opacity-75">
              Time together is the whole point. Thank you for every minute of it.
            </p>
          </div>
        </Card>
      ) : null}

      <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="grid grid-cols-2 gap-3 md:col-span-2">
          <Stat value={`${plays.length}`} suffix={`/${PILOT_DAYS}`} label="Days played" tone="text-neel" />
          <Stat value={`${loved}`} label={`${name} loved it`} tone="text-terra" />
        </div>
        <Card className="p-4">
          <p className="text-sm font-semibold text-ink-2">Played with {name}</p>
          {people.length ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {people.map(([who, n]) => (
                <li
                  key={who}
                  className="rounded-full bg-leaf-soft px-2.5 py-1 text-xs font-semibold text-ink"
                >
                  {WHO[who]} <span className="text-ink-3 tabular-nums">· {n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-ink-3">Shows up after you tell us who played.</p>
          )}
        </Card>
      </div>

      <div className="mb-8">
        <Favourites child={child} hint="Tap one to play it again." />
      </div>

      <TipsLibrary />

      <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
        <NotebookPen className="size-5 text-neel" /> Moment Notes
      </h2>
      {withNotes.length === 0 ? (
        <Card className="p-5 text-[15px] leading-relaxed text-ink-2">
          After each game you can write one line about what you noticed. On Day {PILOT_DAYS} you’ll read them
          back together like a story.
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[...withNotes].reverse().map((p) => {
            const g = getGame(child.band, p.day);
            return (
              <li key={p.id}>
                <Card className="flex h-full flex-col p-4">
                  <p className="flex items-center justify-between gap-3 text-xs font-semibold text-ink-3">
                    <span className="min-w-0 truncate">
                      Day {p.day} · {g?.title}
                    </span>
                    <span className="shrink-0">
                      {new Date(`${p.playedOn}T12:00:00`).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </p>
                  <p className="mt-2 font-display text-lg leading-snug">
                    {p.enjoyment ? <span className="mr-1.5">{JOY[p.enjoyment]}</span> : null}“{p.note}”
                  </p>
                  {p.who ? <p className="mt-auto pt-2 text-sm text-ink-3">Played with {WHO[p.who]}</p> : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({
  value,
  suffix,
  label,
  tone,
}: {
  value: string;
  suffix?: string;
  label: string;
  tone: string;
}) {
  return (
    <Card className="p-4">
      <p className={`font-display text-4xl font-semibold ${tone}`}>
        {value}
        {suffix ? <span className="text-lg text-ink-3">{suffix}</span> : null}
      </p>
      <p className="mt-0.5 truncate text-sm text-ink-2">{label}</p>
    </Card>
  );
}
