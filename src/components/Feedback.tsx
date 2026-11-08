import { useState } from 'react';
import { useFamily } from '../app/family';
import { type Enjoyment, type LevelFit, type Play, UserFacingError, type Who } from '../data';
import { Button, cx, Notice } from './ui';

const WHO_OPTIONS: [Who, string][] = [
  ['mummy', 'Mummy'],
  ['papa', 'Papa'],
  ['grandparent', 'Dadi / Nani'],
  ['sibling', 'Sibling'],
  ['other', 'Other'],
];
const JOY: [Enjoyment, string, string][] = [
  ['happy', '😀', 'Loved it'],
  ['neutral', '😐', 'Okay'],
  ['sad', '☹️', 'Not really'],
];
const FIT: [LevelFit, string, string][] = [
  ['easy', '😴', 'Too easy'],
  ['right', '😊', 'Just right'],
  ['hard', '😣', 'Too hard'],
];

function Choice<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: [T, string, string?][];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, a, b]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={cx(
              'flex min-h-11 items-center gap-1.5 rounded-2xl border px-3.5 text-sm font-semibold transition active:scale-95',
              value === v
                ? 'border-neel bg-neel-soft text-neel'
                : 'border-line bg-card text-ink-2 hover:border-neel/40',
            )}
          >
            {b ? <span className="text-lg">{a}</span> : a}
            {b ? <span>{b}</span> : null}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export const hasFeedback = (p: Play) => Boolean(p.who || p.enjoyment || p.levelFit || p.note);

/** The ≤15-second feedback from Doc 08 §6.2. Also opens later for a skipped or past day. */
export function FeedbackForm({
  play,
  saveLabel = 'Save',
  onSaved,
  onSkip,
  skipLabel = 'Skip for now',
}: {
  play: Play;
  saveLabel?: string;
  onSaved: () => void;
  onSkip?: () => void;
  skipLabel?: string;
}) {
  const { store } = useFamily();
  const [who, setWho] = useState<Who | null>(play.who);
  const [joy, setJoy] = useState<Enjoyment | null>(play.enjoyment);
  const [fit, setFit] = useState<LevelFit | null>(play.levelFit);
  const [note, setNote] = useState(play.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await store.saveFeedback(play.id, { who, enjoyment: joy, levelFit: fit, note: note.trim() || null });
      store.track('feedback_submitted', { day: play.day });
      if (fit && fit !== 'right') store.track('level_changed', { to: fit === 'hard' ? 'easier' : 'harder' });
      onSaved();
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not save. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Choice label="Did your child enjoy it?" options={JOY} value={joy} onChange={setJoy} />
      <Choice label="The level was…" options={FIT} value={fit} onChange={setFit} />
      <Choice
        label="Who played?"
        options={WHO_OPTIONS.map(([v, l]) => [v, l] as [Who, string])}
        value={who}
        onChange={setWho}
      />
      <div>
        <label htmlFor={`moment-${play.id}`} className="mb-2 block text-sm font-semibold text-ink-2">
          Moment Note <span className="font-normal text-ink-3">(optional, only you can see it)</span>
        </label>
        <textarea
          id={`moment-${play.id}`}
          maxLength={280}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What did you notice today?"
          className="block w-full rounded-2xl border border-line bg-card p-3 text-[15px] focus:border-neel focus:ring-4 focus:ring-neel/15 focus:outline-none"
        />
        <p className="mt-1 text-right text-xs text-ink-3">{note.length}/280</p>
      </div>
      {error ? <Notice tone="warn">{error}</Notice> : null}
      {/* Pinned to the bottom of the sheet, so Save is always in sight without scrolling. */}
      <div className="sticky bottom-0 -mx-5 -mb-8 space-y-1 border-t border-line/60 bg-paper px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
        <Button size="lg" busy={busy} onClick={save} disabled={!joy && !fit && !who && !note.trim()}>
          {saveLabel}
        </Button>
        {onSkip ? (
          <button
            type="button"
            className="tap w-full py-2 text-center text-sm font-semibold text-ink-3"
            onClick={onSkip}
          >
            {skipLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
