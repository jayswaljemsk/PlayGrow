import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { DemoBanner, FullPageSpinner, LoadFailed } from '../app/chrome';
import { useFamily } from '../app/family';
import { ChildAvatar } from '../components/ChildSwitcher';
import { BAD_PHONE, PhoneField } from '../components/PhoneField';
import { TOUR_START } from '../components/QuickTour';
import { Button, Card, cx, Field, inputClass, Logo, Notice } from '../components/ui';
import { getBand } from '../content';
import { type Language, UserFacingError } from '../data';
import { bandFor } from '../domain/journey';
import { formatName } from '../domain/names';
import { emptyPhone, normalizePhone } from '../domain/phone';
import { authPageAfterReturn } from '../lib/emailLink';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function Onboarding() {
  const {
    store,
    account,
    accountLoading,
    loading,
    loadFailed,
    consented,
    children: kids,
    profile,
  } = useFamily();
  const { hash, search } = useLocation();
  // A founder's own account isn't a family, so it doesn't need the parent's setup steps.
  const askFounder = Boolean(account) && !loading && !consented && !search.includes('as=parent');
  const founder = useQuery({
    queryKey: ['is-admin', account?.id],
    queryFn: () => store.isAdmin(),
    enabled: askFounder,
    staleTime: Number.POSITIVE_INFINITY,
  });
  if (accountLoading || (account && loading)) return <FullPageSpinner />;
  if (!account) return <Navigate to={authPageAfterReturn(search, hash)} replace />;
  if (loadFailed) return <LoadFailed />;
  if (askFounder && founder.isPending) return <FullPageSpinner />;
  if (askFounder && founder.data) return <Navigate to="/admin" replace />;
  return (
    <OnboardingSteps alreadySetUp={consented && kids.length > 0 && Boolean(profile)} consented={consented} />
  );
}

function OnboardingSteps({ alreadySetUp, consented }: { alreadySetUp: boolean; consented: boolean }) {
  // Captured once: a family that was already set up goes straight to Today, but a
  // parent who just added their first child stays here to add siblings.
  const [skip] = useState(alreadySetUp);
  if (skip) return <Navigate to="/today" replace />;
  const step = consented ? 'child' : 'consent';

  return (
    <div className="min-h-dvh">
      <DemoBanner />
      <div className="mx-auto max-w-md px-5 py-6">
        <Logo />
        <div className="mt-8 mb-6">
          <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
            Step {step === 'consent' ? 1 : 2} of 2 · {step === 'consent' ? 'Your consent' : 'Your children'}
          </p>
          <ol className="flex gap-2" aria-hidden>
            {['consent', 'child'].map((s, i) => (
              <li
                key={s}
                className={cx(
                  'h-1.5 flex-1 rounded-full transition-colors',
                  step === s || (step === 'child' && i === 0) ? 'bg-neel' : 'bg-line',
                )}
              />
            ))}
          </ol>
        </div>
        {step === 'consent' ? <ConsentStep /> : <ChildStep />}
      </div>
    </div>
  );
}

function ConsentStep() {
  const { store, profile, refresh } = useFamily();
  const [adult, setAdult] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [research, setResearch] = useState(false);
  const [language, setLanguage] = useState<Language>(profile?.language ?? 'hi');
  const [phone, setPhone] = useState(() => emptyPhone());
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!adult || !guardian) {
      setError('Please confirm both statements to continue.');
      return;
    }
    const number = normalizePhone(phone);
    setPhoneError(number === undefined ? BAD_PHONE : null);
    if (number === undefined) return;
    setBusy(true);
    setError(null);
    try {
      // The details go first, so a failure here doesn't leave a consent to repeat on retry.
      // A name from Google arrives as Google has it, so this is its first chance to be tidied.
      const name = profile?.displayName ?? '';
      await store.updateProfile({
        language,
        ...(number ? { phone: number } : {}),
        ...(name && formatName(name) !== name ? { displayName: name } : {}),
      });
      await store.recordConsent({ isAdult: true, isParentOrGuardian: true, pilotResearch: research });
      await refresh();
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="animate-rise space-y-5">
      <div>
        <h1 className="text-[34px] leading-tight font-semibold">
          Namaste{profile ? `, ${profile.displayName}` : ''}!
        </h1>
        <p className="mt-2 text-ink-2">
          Before we start, a few promises from us and two quick confirmations from you.
        </p>
      </div>
      <Card className="space-y-3 p-5 text-[15px] leading-relaxed text-ink-2">
        <p className="font-semibold text-ink">What we keep, and why</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Your name and email, to sign you in.</li>
          <li>Your WhatsApp number, only if you share it, for reminders and help.</li>
          <li>
            Your child’s nickname and birth month and year, to choose games for their age. No full name, no
            photos.
          </li>
          <li>
            Which games you played and your quick feedback, to choose the next level and improve PlayGrow.
          </li>
        </ul>
        <p>
          No ads, no ad trackers, and we never sell data. You can download or delete everything from the
          Family tab at any time.{' '}
          <Link to="/privacy" className="font-semibold text-neel underline">
            Read the privacy notice
          </Link>
        </p>
      </Card>
      <fieldset className="space-y-3">
        <legend className="sr-only">Confirmations</legend>
        <Tick checked={adult} onChange={setAdult} label="I am 18 or older." />
        <Tick
          checked={guardian}
          onChange={setGuardian}
          label="I am the parent or legal guardian of the child I will add, and I agree to PlayGrow using their details as described above."
        />
        <Tick
          checked={research}
          onChange={setResearch}
          label="Join the pilot research (optional): a few short surveys on Days 0, 7, 14 and 21. Our report uses only combined, anonymous results. You can change this any time."
          optional
        />
      </fieldset>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 block text-sm font-semibold text-ink-2">Voice notes in</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['hi', 'Hinglish'],
              ['en', 'English'],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              aria-pressed={language === v}
              onClick={() => setLanguage(v)}
              className={cx(
                'h-12 rounded-2xl border font-semibold transition',
                language === v ? 'border-neel bg-neel-soft text-neel' : 'border-line bg-card text-ink-2',
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="text-xs text-ink-3">
          Game steps and talk lines stay the same whichever you choose: simple English with easy Hinglish
          lines to say.
        </p>
      </fieldset>
      <PhoneField value={phone} onChange={setPhone} error={phoneError} />
      {error ? <Notice tone="warn">{error}</Notice> : null}
      <Button type="submit" size="lg" busy={busy}>
        Continue
      </Button>
    </form>
  );
}

function Tick({
  checked,
  onChange,
  label,
  optional,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  optional?: boolean;
}) {
  return (
    <label
      className={cx(
        'flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-[15px] leading-snug transition',
        checked ? 'border-neel bg-neel-soft' : 'border-line bg-card',
        optional && 'text-ink-2',
      )}
    >
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden
        className={cx(
          'mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition peer-focus-visible:ring-4 peer-focus-visible:ring-haldi',
          checked ? 'border-neel bg-neel text-on-neel' : 'border-ink-3',
        )}
      >
        {checked ? <Check className="size-3.5" strokeWidth={3} /> : null}
      </span>
      {label}
    </label>
  );
}

export function ChildForm({
  onDone,
  submitLabel = 'Add child',
}: {
  onDone?: () => void;
  submitLabel?: string;
}) {
  const { store, refresh } = useFamily();
  const now = new Date();
  const [nickname, setNickname] = useState('');
  const [year, setYear] = useState<number | ''>('');
  const [month, setMonth] = useState<number | ''>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const years = Array.from({ length: 7 }, (_, i) => now.getFullYear() - 1 - i);
  const result = year && month ? bandFor(year, month, now) : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nickname.trim()) return setError('Please add a nickname.');
    if (!result) return setError('Please choose the birth month and year.');
    if (!result.ok) {
      return setError(
        result.reason === 'too_young'
          ? 'The pilot is for children from 2 years (24 months). We’d love to have you back soon!'
          : 'The pilot is for children up to 5 years 11 months. Games for older children are coming later.',
      );
    }
    setBusy(true);
    try {
      await store.addChild({
        nickname,
        birthYear: Number(year),
        birthMonth: Number(month),
        band: result.band,
      });
      await refresh();
      setNickname('');
      setYear('');
      setMonth('');
      onDone?.();
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const band = result?.ok ? getBand(result.band).band : null;
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Child’s nickname" hint="A pet name is perfect. We don’t need a full name.">
        {(id) => (
          <input
            id={id}
            className={inputClass}
            maxLength={30}
            value={nickname}
            onChange={(e) => {
              setError(null);
              setNickname(e.target.value);
            }}
            placeholder="e.g. Chiku"
            autoComplete="off"
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Birth month">
          {(id) => (
            <select
              id={id}
              className={inputClass}
              value={month}
              onChange={(e) => {
                setError(null);
                setMonth(e.target.value ? Number(e.target.value) : '');
              }}
            >
              <option value="">Month</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Birth year">
          {(id) => (
            <select
              id={id}
              className={inputClass}
              value={year}
              onChange={(e) => {
                setError(null);
                setYear(e.target.value ? Number(e.target.value) : '');
              }}
            >
              <option value="">Year</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      {band && result?.ok ? (
        <Notice tone="ok">
          <span className="font-semibold">
            {Math.floor(result.months / 12)} years {result.months % 12} months → {band.name}
          </span>
          <br />
          <span className="text-ink-2">
            Games for {band.months[0]}–{band.months[1]} months. Short, simple and age-right.
          </span>
        </Notice>
      ) : null}
      {error ? <Notice tone="warn">{error}</Notice> : null}
      <Button type="submit" size="lg" busy={busy}>
        <Plus className="size-5" /> {submitLabel}
      </Button>
    </form>
  );
}

function ChildStep() {
  const { children: kids, store, refresh } = useFamily();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [addingAnother, setAddingAnother] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const hasKids = kids.length > 0;

  async function remove(id: string) {
    setRemoveError(null);
    try {
      await store.removeChild(id);
      await refresh();
    } catch (err) {
      setRemoveError(err instanceof UserFacingError ? err.message : 'Could not remove. Please try again.');
    }
  }

  async function start(path: string) {
    setBusy(true);
    store.track('onboarding_completed', { children: kids.length });
    await refresh();
    navigate(path, { replace: true });
  }

  return (
    <div className="animate-rise space-y-5">
      <div>
        <h1 className="text-[34px] leading-tight font-semibold">
          {hasKids ? 'All set!' : 'Who will you play with?'}
        </h1>
        <p className="mt-2 text-ink-2">
          {hasKids
            ? 'Your first game is ready. You can add a brother or sister now or any time later.'
            : 'Add each child aged 2–5. Siblings get the same game at their own level.'}
        </p>
      </div>
      {hasKids ? (
        <ul className="space-y-2">
          {kids.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-card px-4 py-3 shadow-card">
              <ChildAvatar child={c} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.nickname}</span>
                <span className="block truncate text-sm text-ink-3">
                  Age {Math.floor(getBand(c.band).band.months[0] / 12)} · {getBand(c.band).band.name}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Remove ${c.nickname}`}
                className="grid size-10 place-items-center rounded-full text-ink-3 hover:bg-paper-2"
                onClick={() => remove(c.id)}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {removeError ? <Notice tone="warn">{removeError}</Notice> : null}

      {hasKids ? (
        <div className="space-y-2">
          <Button size="lg" disabled={busy} onClick={() => void start(TOUR_START)}>
            Take a quick tour <ArrowRight className="size-5" />
          </Button>
          <Button size="lg" variant="secondary" busy={busy} onClick={() => void start('/today')}>
            Start Day 1
          </Button>
        </div>
      ) : null}

      {!hasKids || addingAnother ? (
        <Card className="p-5">
          {hasKids ? <p className="mb-4 font-semibold">Add a brother or sister</p> : null}
          <ChildForm
            submitLabel={hasKids ? 'Add child' : 'Add child'}
            onDone={() => setAddingAnother(false)}
          />
        </Card>
      ) : (
        <button
          type="button"
          onClick={() => setAddingAnother(true)}
          className="flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-neel hover:bg-neel-soft"
        >
          <Plus className="size-4" /> Add a brother or sister
        </button>
      )}
    </div>
  );
}
