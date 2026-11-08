import { Heart } from 'lucide-react';
import { Link } from 'react-router';
import { useChildJourney } from '../app/family';
import { getGame } from '../content';
import type { Child } from '../data';
import { isFavourite } from '../domain/favourites';
import { AreaArt } from './AreaArt';
import { Card } from './ui';

/**
 * Games the parent hearted, or rated "Loved it" without changing the heart, for the
 * Favourite Replay on Days 14 and 20 and for Moments. Newest first.
 */
export function Favourites({
  child,
  title = 'Favourites',
  hint,
}: {
  child: Child;
  title?: string;
  hint?: string;
}) {
  const { plays } = useChildJourney(child);
  const games = plays
    .filter(isFavourite)
    .reverse()
    .map((p) => getGame(child.band, p.day))
    .filter((g) => g !== undefined);
  return (
    <section>
      <h2 className="mb-1 flex items-center gap-2 text-xl font-semibold">
        <Heart className="size-5 text-terra" /> {title}
      </h2>
      {hint ? <p className="mb-3 text-sm text-ink-3">{hint}</p> : <div className="mb-3" />}
      {games.length === 0 ? (
        <Card className="p-5 text-[15px] leading-relaxed text-ink-2">
          Games your child loves will collect here. Tap the heart on a game you’ve played, or choose “Loved
          it” after playing.
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {games.map((g) => (
            <li key={g.id}>
              <Link
                to={`/play/${child.id}/${g.day}`}
                className="block h-full overflow-hidden rounded-3xl border border-line/60 bg-card shadow-card transition hover:-translate-y-0.5"
              >
                <AreaArt area={g.area} className="h-20" />
                <span className="block p-3">
                  <span className="block text-[11px] font-semibold text-ink-3">Day {g.day}</span>
                  <span className="line-clamp-2 block text-sm leading-snug font-semibold">{g.title}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
