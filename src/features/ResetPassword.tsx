import { Eye, EyeOff } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { FullPageSpinner } from '../app/chrome';
import { useFamily } from '../app/family';
import { Button, Card, Field, inputClass, Logo, Notice } from '../components/ui';
import { UserFacingError } from '../data';
import { MIN_PASSWORD } from './Auth';

/** Where the "forgot password" email lands: the link signs the parent in for this one step. */
export function ResetPassword() {
  const { store, account, accountLoading } = useFamily();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (accountLoading) return <FullPageSpinner />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) {
      setError(`Please use at least ${MIN_PASSWORD} characters for your password.`);
      return;
    }
    setBusy(true);
    try {
      await store.updatePassword(password);
      navigate('/today', { replace: true });
    } catch (err) {
      setError(
        err instanceof UserFacingError ? err.message : 'Could not save your password. Please try again.',
      );
      setBusy(false);
    }
  }

  return (
    <div className="bg-print min-h-dvh">
      <div className="mx-auto flex max-w-md flex-col px-5 py-6">
        <Link to="/" className="self-start">
          <Logo />
        </Link>
        {account ? (
          <>
            <div className="mt-10 mb-6">
              <h1 className="text-4xl font-semibold">Choose a new password</h1>
              <p className="mt-2 text-ink-2">Signed in as {account.email}.</p>
            </div>
            <Card className="p-5">
              <form onSubmit={submit} className="space-y-4" noValidate>
                <Field
                  label="New password"
                  hint={`At least ${MIN_PASSWORD} characters. A short sentence works well.`}
                >
                  {(id) => (
                    <div className="relative">
                      <input
                        id={id}
                        className={`${inputClass} pr-12`}
                        type={show ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShow((v) => !v)}
                        className="absolute inset-y-0 right-1 grid w-11 place-items-center rounded-xl text-ink-3 hover:text-ink"
                        aria-label={show ? 'Hide password' : 'Show password'}
                        aria-pressed={show}
                      >
                        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                      </button>
                    </div>
                  )}
                </Field>
                {error ? <Notice tone="warn">{error}</Notice> : null}
                <Button type="submit" size="lg" busy={busy}>
                  Save new password
                </Button>
              </form>
            </Card>
          </>
        ) : (
          <div className="mt-10 space-y-4">
            <h1 className="text-4xl font-semibold">This link has expired</h1>
            <p className="text-ink-2">
              Reset links work once and last an hour. Go to sign in and tap “Forgot password?” for a new one.
            </p>
            <Link to="/auth" className="inline-block font-semibold text-neel underline">
              Go to sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
