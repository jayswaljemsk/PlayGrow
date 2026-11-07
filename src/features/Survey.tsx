import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useFamily } from '../app/family';
import { useAppUi } from '../app/ui';
import { Button, Card, cx, inputClass, Notice } from '../components/ui';
import { type Question, SURVEYS, type SurveyKind } from '../content/surveys';
import { UserFacingError } from '../data';

type Answers = Record<string, unknown>;
const draftKey = (kind: string) => `playgrow-survey-draft-${kind}`;

function loadDraft(kind: string): Answers {
  try {
    return JSON.parse(localStorage.getItem(draftKey(kind)) ?? '{}') as Answers;
  } catch {
    return {};
  }
}

export function SurveyPage() {
  const { kind = '' } = useParams();
  const survey = SURVEYS[kind as SurveyKind];
  const { store, refresh, surveysAnswered, researchOptIn } = useFamily();
  const { toast } = useAppUi();
  const navigate = useNavigate();
  const [answers, setAnswers] = useState<Answers>(() => loadDraft(kind));
  const [index, setIndex] = useState(0);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep answers across an interruption (a child needs you; the screen locks).
  useEffect(() => {
    try {
      localStorage.setItem(draftKey(kind), JSON.stringify(answers));
    } catch {
      /* ignore */
    }
  }, [answers, kind]);

  if (!survey || !researchOptIn || surveysAnswered.includes(kind)) return <Navigate to="/today" replace />;

  const total = survey.questions.length;
  const q = survey.questions[index] as Question;
  const value = answers[q.id];
  const answered = Array.isArray(value) ? value.length > 0 : value !== undefined && value !== '';
  const last = index === total - 1;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await store.submitSurvey(kind, answers);
      try {
        localStorage.removeItem(draftKey(kind));
      } catch {
        /* ignore */
      }
      await refresh();
      toast('Thank you. That really helps.');
      navigate('/today', { replace: true });
    } catch (err) {
      setError(
        err instanceof UserFacingError
          ? `${err.message} Your answers are saved on this phone.`
          : 'Could not send your answers. They are saved on this phone, so please try again.',
      );
      setBusy(false);
    }
  }

  if (!started) {
    return (
      <div className="mx-auto max-w-xl">
        <p className="text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
          About {survey.minutes} {survey.minutes === 1 ? 'minute' : 'minutes'} · {total} questions
        </p>
        <h1 className="mt-2 text-[34px] leading-tight font-semibold">{survey.title}</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-ink-2">{survey.intro}</p>
        <p className="mt-3 text-sm text-ink-3">
          Your answers are used only for the pilot, and our report shows combined results, never your family.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button onClick={() => setStarted(true)} className="px-8">
            {Object.keys(answers).length ? 'Continue' : 'Start'} <ArrowRight className="size-4" />
          </Button>
          <Link
            to="/today"
            className="rounded-full px-4 py-3 text-sm font-semibold text-ink-3 hover:text-ink"
          >
            Not now
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-6 flex items-center gap-3">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
          <span
            className="block h-full rounded-full bg-neel transition-[width] duration-300"
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </span>
        <span className="text-sm font-semibold text-ink-3 tabular-nums">
          {index + 1}/{total}
        </span>
      </div>

      <Card className="p-5 md:p-7">
        <h1 key={q.id} className="animate-fade text-2xl leading-snug font-semibold">
          {q.text}
        </h1>
        <div className="mt-5">
          <Input q={q} value={value} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
        </div>
        {'note' in q && q.note ? (
          <p className="mt-4 rounded-2xl bg-neel-soft p-3 text-sm text-ink-2">{q.note}</p>
        ) : null}
      </Card>

      {error ? (
        <div className="mt-4">
          <Notice tone="warn">{error}</Notice>
        </div>
      ) : null}

      <div className="mt-5 flex items-center gap-3">
        <Button
          variant="secondary"
          onClick={() => (index ? setIndex(index - 1) : setStarted(false))}
          aria-label="Previous question"
        >
          <ArrowLeft className="size-5" />
        </Button>
        <div className="flex-1" />
        {q.optional && !answered && !last ? (
          <Button variant="ghost" onClick={() => setIndex(index + 1)}>
            Skip
          </Button>
        ) : null}
        {last ? (
          <Button onClick={submit} busy={busy} disabled={!q.optional && !answered} className="px-8">
            <Check className="size-5" /> Send
          </Button>
        ) : (
          <Button onClick={() => setIndex(index + 1)} disabled={!answered} className="px-8">
            Next <ArrowRight className="size-5" />
          </Button>
        )}
      </div>
    </div>
  );
}

const pick = (on: boolean) =>
  cx(
    'rounded-2xl border font-semibold transition active:scale-[0.98]',
    on ? 'border-neel bg-neel-soft text-neel' : 'border-line bg-card text-ink-2 hover:border-neel/40',
  );

function Input({ q, value, onChange }: { q: Question; value: unknown; onChange: (v: unknown) => void }) {
  if (q.type === 'single') {
    return (
      <div className="grid gap-2">
        {q.options.map(([v, label]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={cx(pick(value === v), 'min-h-12 px-4 py-3 text-left')}
          >
            {label}
          </button>
        ))}
      </div>
    );
  }
  if (q.type === 'multi') {
    const list = (Array.isArray(value) ? value : []) as string[];
    const full = q.max !== undefined && list.length >= q.max;
    return (
      <div className="grid gap-2">
        {q.max ? (
          <p className="text-sm text-ink-3">Choose up to {q.max}.</p>
        ) : (
          <p className="text-sm text-ink-3">Choose all that apply.</p>
        )}
        {q.options.map(([v, label]) => {
          const on = list.includes(v);
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => onChange(on ? list.filter((x) => x !== v) : [...list, v])}
              className={cx(pick(on), 'min-h-12 px-4 py-3 text-left disabled:opacity-40')}
            >
              {label}
            </button>
          );
        })}
      </div>
    );
  }
  if (q.type === 'count' || q.type === 'scale5') {
    const min = q.type === 'count' ? q.min : 1;
    const max = q.type === 'count' ? q.max : 5;
    const nums = Array.from({ length: max - min + 1 }, (_, i) => min + i);
    return (
      <div>
        <div className={cx('grid gap-2', max - min > 5 ? 'grid-cols-4 sm:grid-cols-6' : 'grid-cols-5')}>
          {nums.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={value === n}
              onClick={() => onChange(n)}
              className={cx(pick(value === n), 'h-14 text-center text-lg tabular-nums')}
            >
              {n}
            </button>
          ))}
        </div>
        {q.type === 'scale5' ? (
          <div className="mt-2 flex justify-between text-xs text-ink-3">
            <span>{q.low}</span>
            <span>{q.high}</span>
          </div>
        ) : null}
      </div>
    );
  }
  if (q.type === 'price') {
    return (
      <label className="flex items-center gap-2">
        <span className="text-xl font-semibold text-ink-2">₹</span>
        <input
          className={`${inputClass} max-w-40`}
          type="number"
          inputMode="numeric"
          min={0}
          max={100000}
          value={typeof value === 'number' ? value : ''}
          onChange={(e) => onChange(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))}
          aria-label="Price in rupees per month"
        />
        <span className="text-sm text-ink-3">per month</span>
      </label>
    );
  }
  return (
    <textarea
      rows={3}
      maxLength={500}
      value={typeof value === 'string' ? value : ''}
      onChange={(e) => onChange(e.target.value)}
      className="block w-full rounded-2xl border border-line bg-card p-3 text-[15px] focus:border-neel focus:ring-4 focus:ring-neel/15 focus:outline-none"
    />
  );
}
