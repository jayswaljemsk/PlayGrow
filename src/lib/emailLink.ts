/**
 * Where to send a signed-out parent who arrives at /welcome. Supabase returns
 * here from email links and from Google, and reports a failure in the address:
 * `#error=access_denied&error_code=otp_expired` for a used email link, or
 * `error=access_denied` when a parent backs out of Google's screen.
 */
export function authPageAfterReturn(search: string, hash: string): string {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  for (const [key, value] of new URLSearchParams(search)) params.set(key, value);

  const error = params.get('error');
  const code = params.get('error_code');
  if (!error && !code) return '/auth';
  if (code === 'otp_expired' || /email link/i.test(params.get('error_description') ?? '')) {
    return '/auth?link=expired';
  }
  return error === 'access_denied' ? '/auth?google=cancelled' : '/auth?google=failed';
}
