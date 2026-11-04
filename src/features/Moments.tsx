import { Award, NotebookPen } from 'lucide-react';
import { useChildJourney, useFamily } from '../app/family';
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

export function Moments() {
  const { children: kids, activeChildId, profile } = useFamily();
  const child = kids.find((c) => c.id === activeChildId) ?? kids[0];
  const { plays, state } = useChildJourney(child);
  if (!child) return null;
  const withNotes = plays.filter((p) => p.note);
  const people = [...new Set(plays.map((p) => p.who).filter(Boolean))] as (keyof typeof WHO)[];

  return (
    <div>
      <PageHeader eyebrow="Moments" title={`Playing with ${child.nickname}`}>
        Your private journal. Only you can see it.
      </PageHeader>

      {state.complete ? (
        <Card className="mb-6 overflow-hidden">
          <div className="bg-print relative bg-neel p-6 text-on-neel md:p-10">
            <Award className="size-9 text-haldi" />
            <p className="mt-4 text-xs font-semibold tracking-[0.2em] uppercase opacity-80">PlayGrow</p>
            <h2 className="mt-1 text-[34px] leading-tight font-semibold">20 days of play together</h2>
            <p className="mt-3 text-lg opacity-90">
              {child.nickname} &amp; {profile?.displayName}
              {people.length ? ` · with ${people.map((p) => WHO[p]).join(', ')}` : ''}
            </p>
            <p className="mt-4 text-sm opacity-75">
              Time together is the whole point. Thank you for every minute of it.
            </p>
          </div>
        </Card>
      ) : null}

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Card className="p-4">
          <p className="font-display text-4xl font-semibold text-neel">{plays.length}</p>
          <p className="text-sm text-ink-2">days of play together</p>
        </Card>
        <Card className="p-4">
          <p className="font-display text-4xl font-semibold text-terra">
            {plays.filter((p) => p.enjoyment === 'happy').length}
          </p>
          <p className="text-sm text-ink-2">games {child.nickname} loved</p>
        </Card>
        <Card className="col-span-2 p-4 md:col-span-1">
          <p className="font-display text-4xl font-semibold text-leaf">{people.length}</p>
          <p className="text-sm text-ink-2">
            {people.length ? `played: ${people.map((p) => WHO[p]).join(', ')}` : 'family members played'}
          </p>
        </Card>
      </div>

      <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
        <NotebookPen className="size-5 text-neel" /> Moment Notes
      </h2>
      {withNotes.length === 0 ? (
        <Card className="p-5 text-[15px] leading-relaxed text-ink-2">
          After each game you can write one line about what you noticed. On Day {PILOT_DAYS} you’ll read them
          back together like a story.
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[...withNotes].reverse().map((p) => {
            const g = getGame(child.band, p.day);
            return (
              <li key={p.id}>
                <Card className="p-4">
                  <p className="flex items-center justify-between text-xs font-semibold text-ink-3">
                    <span>
                      Day {p.day} · {g?.title}
                    </span>
                    <span>
                      {new Date(`${p.playedOn}T12:00:00`).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </p>
                  <p className="mt-2 font-display text-lg leading-snug">
                    {p.enjoyment ? <span className="mr-1.5">{JOY[p.enjoyment]}</span> : null}“{p.note}”
                  </p>
                  {p.who ? <p className="mt-1 text-sm text-ink-3">Played with {WHO[p.who]}</p> : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
