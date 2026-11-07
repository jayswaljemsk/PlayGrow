import { Eye, EyeOff } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { DemoBanner } from '../app/chrome';
import { useFamily } from '../app/family';
import { Button, Card, Field, inputClass, Logo, Notice } from '../components/ui';
import { UserFacingError } from '../data';
import { EMAIL_NOT_CONFIRMED } from '../data/friendlyError';

// Must match Supabase → Authentication → Email → Minimum password length.
export const MIN_PASSWORD = 8;

export function Auth() {
  const { store, account, refresh } = useFamily();
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'signup' ? 'signup' : 'signin';
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linkFailed = params.get('link') === 'expired';
  const [info, setInfo] = useState<string | null>(
    linkFailed
      ? 'That email link has expired or was already used. If you’ve already confirmed, just sign in. If not, type your email below and we’ll send a new link.'
      : null,
  );
  const [canResend, setCanResend] = useState(linkFailed);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);

  if (account) return <Navigate to="/today" replace />;

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (mode === 'signup' && form.password.length < MIN_PASSWORD) {
      setError(`Please use at least ${MIN_PASSWORD} characters for your password.`);
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { needsEmailConfirm } = await store.signUp({
          email: form.email,
          password: form.password,
          displayName: form.name,
        });
        if (needsEmailConfirm) {
          setCanResend(true);
          setInfo(
            'Almost there! We sent you an email. Tap the link in it to confirm, then come back and sign in.',
          );
          return;
        }
      } else {
        await store.signIn({ email: form.email, password: form.password });
      }
      await refresh();
      navigate(mode === 'signup' ? '/welcome' : '/today', { replace: true });
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Something went wrong. Please try again.');
      if (err instanceof UserFacingError && err.message === EMAIL_NOT_CONFIRMED) setCanResend(true);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(null);
    setInfo(null);
    if (!form.email) {
      setError('Type your email first, then tap “Send a new confirmation email”.');
      return;
    }
    setBusy(true);
    try {
      await store.resendConfirmation(form.email);
      setInfo('If that email still needs confirming, a new link is on its way. Please check spam too.');
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not send the email. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    if (!form.email) {
      setError('Type your email first, then tap “Forgot password”.');
      return;
    }
    setBusy(true);
    try {
      await store.sendPasswordReset(form.email);
      setInfo('If that email has an account, a reset link is on its way.');
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not send the email. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-print">
      <DemoBanner />
      <div className="mx-auto flex max-w-md flex-col px-5 py-6">
        <Link to="/" className="self-start">
          <Logo />
        </Link>
        <div className="animate-rise mt-10 mb-6">
          <h1 className="text-4xl font-semibold">{mode === 'signup' ? 'Join the pilot' : 'Welcome back'}</h1>
          <p className="mt-2 text-ink-2">
            {mode === 'signup'
              ? 'Create a parent account. Your child’s details come next, and we only ask for a nickname and birth month.'
              : 'Sign in to see today’s game.'}
          </p>
        </div>
        <Card className="p-5">
          <form onSubmit={submit} className="space-y-4" noValidate>
            {mode === 'signup' ? (
              <Field label="Your name" hint="What should we call you?">
                {(id) => (
                  <input
                    id={id}
                    className={inputClass}
                    autoComplete="given-name"
                    required
                    maxLength={60}
                    value={form.name}
                    onChange={set('name')}
                    placeholder="e.g. Priya"
                  />
                )}
              </Field>
            ) : null}
            <Field label="Email">
              {(id) => (
                <input
                  id={id}
                  className={inputClass}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  value={form.email}
                  onChange={set('email')}
                  placeholder="you@example.com"
                />
              )}
            </Field>
            <Field
              label="Password"
              hint={
                mode === 'signup'
                  ? `At least ${MIN_PASSWORD} characters. A short sentence works well.`
                  : undefined
              }
            >
              {(id) => (
                <div className="relative">
                  <input
                    id={id}
                    className={`${inputClass} pr-12`}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={mode === 'signup' ? MIN_PASSWORD : undefined}
                    value={form.password}
                    onChange={set('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-1 grid w-11 place-items-center rounded-xl text-ink-3 hover:text-ink"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
              )}
            </Field>
            {error ? <Notice tone="warn">{error}</Notice> : null}
            {info ? <Notice tone="ok">{info}</Notice> : null}
            <Button type="submit" size="lg" busy={busy}>
              {mode === 'signup' ? 'Create account' : 'Sign in'}
            </Button>
          </form>
          {canResend ? (
            <button
              type="button"
              onClick={resend}
              disabled={busy}
              className="mt-3 w-full text-center text-sm font-semibold text-neel hover:underline"
            >
              Send a new confirmation email
            </button>
          ) : null}
          {mode === 'signin' ? (
            <button
              type="button"
              onClick={forgot}
              className="mt-3 w-full text-center text-sm font-semibold text-ink-3 hover:text-ink"
            >
              Forgot password?
            </button>
          ) : null}
        </Card>
        <p className="mt-6 text-center text-sm text-ink-2">
          {mode === 'signup' ? 'Already have an account?' : 'New to PlayGrow?'}{' '}
          <button
            type="button"
            className="font-semibold text-neel hover:underline"
            onClick={() => {
              setError(null);
              setInfo(null);
              setParams(mode === 'signup' ? {} : { mode: 'signup' });
            }}
          >
            {mode === 'signup' ? 'Sign in' : 'Join the free pilot'}
          </button>
        </p>
        <p className="mt-4 text-center text-xs text-ink-3">
          By continuing you agree to how we handle data in our{' '}
          <Link to="/privacy" className="underline">
            privacy notice
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
