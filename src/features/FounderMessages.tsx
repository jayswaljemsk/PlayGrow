import { Check, Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, cx, Field, inputClass, Notice } from '../components/ui';
import { getBand, keepAsideFor, personalizeGame } from '../content';
import type { BandId } from '../content/types';
import { PILOT_DAYS } from '../domain/journey';
import { gameMessage, keepAsideMessage, NAME_BLANK } from '../domain/messages';

const BANDS: BandId[] = ['A', 'B', 'C', 'D'];
const bandNames = Object.fromEntries(BANDS.map((id) => [id, getBand(id).band.name])) as Record<
  BandId,
  string
>;
// Doc 08: the list goes out on Days 0, 7 and 14, for the weeks starting on Days 1, 8 and 15.
const WEEK_STARTS = [1, 8, 15];

type Kind = 'game' | 'keepAside';

/** Ready-to-paste WhatsApp messages: the fallback for families struggling with the app (Doc 08 §4). */
export function FounderMessages() {
  const [kind, setKind] = useState<Kind>('game');
  const [bandId, setBandId] = useState<BandId>('A');
  const [day, setDay] = useState(1);
  const [weekStart, setWeekStart] = useState(1);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const content = getBand(bandId);
  const game = content.games[day - 1];
  const week = keepAsideFor(weekStart);
  const message =
    kind === 'game'
      ? game
        ? gameMessage(personalizeGame(game, NAME_BLANK), content.band)
        : ''
      : week
        ? keepAsideMessage(week, bandNames)
        : '';
  const unreviewed = kind === 'game' ? [bandId].filter(isDraft) : BANDS.filter(isDraft);

  async function copy() {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <Card className="p-5">
      <h2 className="text-xl font-semibold">WhatsApp messages</h2>
      <p className="mt-1 text-sm text-ink-3">
        Copy any day’s game for a family struggling with the app, or the weekly keep-aside list for the
        community.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-paper-2 p-1 sm:max-w-sm">
        {(
          [
            ['game', 'A day’s game'],
            ['keepAside', 'Keep-aside list'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            onClick={() => setKind(value)}
            className={cx(
              'h-10 rounded-xl text-sm font-semibold transition',
              kind === value ? 'bg-card text-ink shadow-card' : 'text-ink-3 hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:max-w-md sm:grid-cols-2">
        {kind === 'game' ? (
          <>
            <Field label="Age group">
              {(id) => (
                <select
                  id={id}
                  className={inputClass}
                  value={bandId}
                  onChange={(e) => setBandId(e.target.value as BandId)}
                >
                  {BANDS.map((b) => (
                    <option key={b} value={b}>
                      {bandNames[b]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Day">
              {(id) => (
                <select
                  id={id}
                  className={inputClass}
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                >
                  {Array.from({ length: PILOT_DAYS }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      Day {d}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </>
        ) : (
          <Field label="Week">
            {(id) => (
              <select
                id={id}
                className={inputClass}
                value={weekStart}
                onChange={(e) => setWeekStart(Number(e.target.value))}
              >
                {WEEK_STARTS.map((start, i) => (
                  <option key={start} value={start}>
                    Week {i + 1} (send on Day {start - 1})
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
      </div>

      {unreviewed.length ? (
        <div className="mt-4">
          <Notice tone="warn">
            <strong className="font-semibold">Not reviewed yet.</strong> Scripts for{' '}
            {unreviewed.map((b) => bandNames[b]).join(', ')} are still drafts. The pilot plan says no script
            reaches a family until it’s signed off.
          </Notice>
        </div>
      ) : null}

      <pre className="mt-4 rounded-2xl bg-paper-2 p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink-2">
        {message}
      </pre>

      {kind === 'game' && game ? (
        <p className="mt-2 text-xs text-ink-3">
          Voice notes to attach, if recorded: {game.id}-hi.mp3 and {game.id}-en.mp3
        </p>
      ) : null}
      {copyFailed ? (
        <div className="mt-3">
          <Notice tone="warn">Couldn’t copy automatically. Please select the text above and copy it.</Notice>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <Button onClick={copy}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? 'Copied' : 'Copy message'}
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-card px-5 text-[15px] font-semibold text-ink shadow-card transition hover:bg-paper-2"
        >
          <MessageCircle className="size-4" /> Open in WhatsApp
        </a>
      </div>
    </Card>
  );
}

function isDraft(band: BandId) {
  const { status } = getBand(band);
  return status !== 'APPROVED' && status !== 'PUBLISHED';
}
