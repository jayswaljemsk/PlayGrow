import { Mail } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { DemoBanner } from '../app/chrome';
import { useFamily } from '../app/family';
import { Button, Card, Field, inputClass, Logo, Notice, PasswordInput } from '../components/ui';
import { MIN_PASSWORD, UserFacingError } from '../data';
import { ACCOUNT_EXISTS, EMAIL_NOT_CONFIRMED, WRONG_LOGIN } from '../data/friendlyError';
import { looksLikeEmail } from '../domain/names';
import { config } from '../lib/env';
import { inAppBrowserNow } from '../lib/inAppBrowser';

const EMAIL_LOOKS_WRONG = 'That email doesn’t look right. Please check it, like name@gmail.com.';

/** A parent who joined with Google has no password, so a password error needs this pointer. */
function withGoogleHint(message: string) {
  const relevant = message === WRONG_LOGIN || message === ACCOUNT_EXISTS;
  return relevant && config.googleSignIn
    ? `${message} If you joined with Google, use the Google button above.`
    : message;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-6 shrink-0" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/** Works the same for new and returning parents: /welcome sends each to the right place. */
function GoogleSignIn({ returned, blocked }: { returned: string | null; blocked: boolean }) {
  const { store } = useFamily();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Coming back from Google's screen can restore this page with the button still spinning.
  useEffect(() => {
    const reset = () => setBusy(false);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  async function start() {
    setError(null);
    // Without this, the browser would show its own "no internet" page.
    if (!navigator.onLine) {
      setError('No internet connection. Please try again.');
      return;
    }
    setBusy(true);
    try {
      await store.signInWithGoogle();
    } catch (err) {
      setError(
        err instanceof UserFacingError ? err.message : 'Google sign-in didn’t start. Please try again.',
      );
      setBusy(false);
    }
  }

  if (blocked) {
    return (
      <Notice>
        Google sign-in doesn’t work inside this app’s browser. To use it, open PlayGrow in Chrome or Safari.
        You can also use your email below.
      </Notice>
    );
  }

  const failed = returned === 'failed';
  const message =
    error ??
    (failed
      ? 'Google sign-in didn’t finish. Please try again, or use your email below.'
      : returned === 'cancelled'
        ? 'Google sign-in was cancelled. You can try again, or use your email below.'
        : null);

  return (
    <div className="space-y-3">
      {message ? <Notice tone={error || failed ? 'warn' : 'info'}>{message}</Notice> : null}
      <Button type="button" variant="google" size="xl" busy={busy} onClick={start}>
        <GoogleMark /> Continue with Google
      </Button>
      <p className="text-center text-xs text-ink-3">
        Google will show an address ending in supabase.co. That’s our secure sign-in service.
      </p>
    </div>
  );
}

/** Supabase sends one address at most one email a minute. */
const RESEND_WAIT_SECONDS = 60;

/** A countdown for buttons the server has asked us to hold back: secondsLeft reaches 0 when they can be tapped. */
function useCooldown(initialSeconds = 0) {
  const [until, setUntil] = useState(() => (initialSeconds ? Date.now() + initialSeconds * 1000 : 0));
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((until - now) / 1000));

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const start = (seconds: number) => {
    setUntil(Date.now() + seconds * 1000);
    setNow(Date.now());
  };
  return { secondsLeft, start };
}

/** Starts the countdown when the server said how long to wait. */
const waitFrom = (err: unknown) => (err instanceof UserFacingError ? err.retryAfterSeconds : undefined);

/**
 * Shown once a new account is waiting for its email to be confirmed. The sign-up form is
 * gone, so a parent can't send it again by tapping "Create account" a second time.
 */
function CheckEmail({
  email,
  onSignIn,
  onChangeEmail,
}: {
  email: string;
  onSignIn: () => void;
  onChangeEmail: () => void;
}) {
  const { store } = useFamily();
  const { secondsLeft, start } = useCooldown(RESEND_WAIT_SECONDS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function resend() {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await store.resendConfirmation(email);
      setInfo('A new link is on its way. Please check spam too.');
      start(RESEND_WAIT_SECONDS);
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not send the email. Please try again.');
      start(waitFrom(err) ?? 0);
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
          <h1 className="text-4xl font-semibold">Check your email</h1>
          <p className="mt-2 text-ink-2">Your account is ready. One last step: confirm your email.</p>
        </div>
        <Card className="space-y-4 p-5">
          <p>
            We sent a link to <strong className="break-all">{email}</strong>. Tap it, then come back here and
            sign in.
          </p>
          <p className="text-sm text-ink-2">
            It can take a minute to arrive. If you can’t see it, look in your spam or promotions folder.
          </p>
          {error ? <Notice tone="warn">{error}</Notice> : null}
          {info ? <Notice tone="ok">{info}</Notice> : null}
          <Button type="button" size="lg" onClick={onSignIn}>
            I’ve confirmed, sign in
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            busy={busy}
            disabled={secondsLeft > 0}
            onClick={resend}
          >
            {secondsLeft > 0 ? `Send the email again in ${secondsLeft}s` : 'Send the email again'}
          </Button>
          <button
            type="button"
            onClick={onChangeEmail}
            className="tap w-full text-center text-sm font-semibold text-neel hover:underline"
          >
            Wrong email? Change it
          </button>
        </Card>
      </div>
    </div>
  );
}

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
  /** Google refuses to sign anyone in inside apps like Instagram, so email is the way in there. */
  const [inAppBrowser] = useState(inAppBrowserNow);
  /**
   * When joining, Google comes first and the email form waits behind a button. Each Google
   * sign-up saves a confirmation email, and our sender can only send so many a day.
   */
  const [emailChosen, setEmailChosen] = useState(false);
  const showEmailForm =
    mode === 'signin' || !config.googleSignIn || inAppBrowser || linkFailed || emailChosen;
  const nameInput = useRef<HTMLInputElement>(null);
  // Tapping "Sign up with email" means they want to type, so start them on the first box.
  useEffect(() => {
    if (emailChosen) nameInput.current?.focus();
  }, [emailChosen]);
  /** Where the confirmation email went. While set, the form is replaced so it can't be sent twice. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  /** Hold buttons back for as long as the server asked, with the seconds shown on them. */
  const submitWait = useCooldown();
  const emailWait = useCooldown();
  const emailIn = emailWait.secondsLeft > 0 ? ` in ${emailWait.secondsLeft}s` : '';

  if (account) return <Navigate to="/today" replace />;

  if (sentTo && mode === 'signup') {
    return (
      <CheckEmail
        email={sentTo}
        onSignIn={() => {
          setSentTo(null);
          setError(null);
          setInfo(null);
          setParams({});
        }}
        onChangeEmail={() => {
          setEmailChosen(true);
          setSentTo(null);
          setError(null);
          setInfo(null);
        }}
      />
    );
  }

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (form.email.trim() && !looksLikeEmail(form.email)) {
      setError(EMAIL_LOOKS_WRONG);
      return;
    }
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
          setSentTo(form.email.trim());
          return;
        }
      } else {
        await store.signIn({ email: form.email, password: form.password });
      }
      await refresh();
      navigate(mode === 'signup' ? '/welcome' : '/today', { replace: true });
    } catch (err) {
      setError(
        err instanceof UserFacingError
          ? withGoogleHint(err.message)
          : 'Something went wrong. Please try again.',
      );
      if (err instanceof UserFacingError && err.message === EMAIL_NOT_CONFIRMED) setCanResend(true);
      submitWait.start(waitFrom(err) ?? 0);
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
    if (!looksLikeEmail(form.email)) {
      setError(EMAIL_LOOKS_WRONG);
      return;
    }
    setBusy(true);
    try {
      await store.resendConfirmation(form.email);
      setInfo('If that email still needs confirming, a new link is on its way. Please check spam too.');
      emailWait.start(RESEND_WAIT_SECONDS);
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not send the email. Please try again.');
      emailWait.start(waitFrom(err) ?? 0);
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    if (!form.email) {
      setError('Type your email first, then tap “Forgot password”.');
      return;
    }
    if (!looksLikeEmail(form.email)) {
      setError(EMAIL_LOOKS_WRONG);
      return;
    }
    setBusy(true);
    try {
      await store.sendPasswordReset(form.email);
      setInfo('If that email has an account, a reset link is on its way.');
      emailWait.start(RESEND_WAIT_SECONDS);
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not send the email. Please try again.');
      emailWait.start(waitFrom(err) ?? 0);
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
          {config.googleSignIn ? (
            <>
              <GoogleSignIn returned={params.get('google')} blocked={inAppBrowser} />
              <div className="my-5 flex items-center gap-3 text-xs font-semibold text-ink-3" aria-hidden>
                <span className="h-px flex-1 bg-line" /> {showEmailForm ? 'or use your email' : 'or'}{' '}
                <span className="h-px flex-1 bg-line" />
              </div>
            </>
          ) : null}
          {showEmailForm ? null : (
            <Button
              type="button"
              variant="ghost"
              className="w-full border border-line"
              onClick={() => setEmailChosen(true)}
            >
              <Mail className="size-5" aria-hidden /> Sign up with email
            </Button>
          )}
          {showEmailForm ? (
            <>
              <form onSubmit={submit} className="space-y-4" noValidate>
                {mode === 'signup' ? (
                  <Field label="Your name" hint="What should we call you?">
                    {(id) => (
                      <input
                        id={id}
                        ref={nameInput}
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
                    <PasswordInput
                      id={id}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      required
                      minLength={mode === 'signup' ? MIN_PASSWORD : undefined}
                      value={form.password}
                      onChange={set('password')}
                    />
                  )}
                </Field>
                {error ? <Notice tone="warn">{error}</Notice> : null}
                {info ? <Notice tone="ok">{info}</Notice> : null}
                <Button type="submit" size="lg" busy={busy} disabled={submitWait.secondsLeft > 0}>
                  {submitWait.secondsLeft > 0
                    ? `Try again in ${submitWait.secondsLeft}s`
                    : mode === 'signup'
                      ? 'Create account'
                      : 'Sign in'}
                </Button>
              </form>
              {canResend ? (
                <button
                  type="button"
                  onClick={resend}
                  disabled={busy || emailWait.secondsLeft > 0}
                  className="tap mt-3 w-full text-center text-sm font-semibold text-neel hover:underline disabled:text-ink-3 disabled:no-underline"
                >
                  Send a new confirmation email{emailIn}
                </button>
              ) : null}
              {mode === 'signin' ? (
                <button
                  type="button"
                  onClick={forgot}
                  disabled={busy || emailWait.secondsLeft > 0}
                  className="tap mt-3 w-full text-center text-sm font-semibold text-ink-3 hover:text-ink disabled:hover:text-ink-3"
                >
                  Forgot password?{emailIn}
                </button>
              ) : null}
            </>
          ) : null}
        </Card>
        <p className="mt-6 text-center text-sm text-ink-2">
          {mode === 'signup' ? 'Already have an account?' : 'New to PlayGrow?'}{' '}
          <button
            type="button"
            className="tap font-semibold text-neel hover:underline"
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
