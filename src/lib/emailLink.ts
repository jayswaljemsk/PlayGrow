/**
 * True when Supabase sent the parent back from an email link that failed,
 * usually because it was already used or has expired. It reports this in the
 * address, for example `#error=access_denied&error_code=otp_expired`.
 */
export function emailLinkFailed(hash: string): boolean {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return params.has('error') || params.has('error_code');
}
