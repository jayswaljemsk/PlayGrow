export const EMAIL_NOT_CONFIRMED = 'Please confirm your email first. Check your inbox.';
export const WRONG_CURRENT_PASSWORD = 'That isn’t your current password. Please try again.';
export const SAME_PASSWORD = 'Your new password must be different from your current one.';
export const WRONG_LOGIN = 'Email or password is not right.';
export const ACCOUNT_EXISTS = 'An account with this email already exists. Please sign in.';
/** Supabase emails one address at most once a minute, so a second tap is refused, not failed. */
export const EMAIL_JUST_SENT =
  'We’ve just sent an email to this address. Please check your inbox and spam folder, or try again in a minute.';

/**
 * How long Supabase asked to wait, for a countdown on the button. "Only request this after
 * 34 seconds" gives 34; a general rate limit gives a minute, matching its message.
 */
export function retryAfterSeconds(m: string): number | undefined {
  const asked = /only request this after (\d+) seconds?/i.exec(m);
  if (asked) return Number(asked[1]);
  if (/rate limit|too many/i.test(m)) return 60;
  return undefined;
}

/** Turns a database or auth error into a short, kind message for parents. */
export function friendlyMessage(m: string): string {
  if (/different from the old password/i.test(m)) return SAME_PASSWORD;
  if (/already done/i.test(m)) return 'Today’s new game is already done. Come back tomorrow!';
  if (/locked/i.test(m)) return 'That day is not open yet.';
  if (/Invalid login credentials/i.test(m)) return WRONG_LOGIN;
  if (/already registered|already exists/i.test(m)) return ACCOUNT_EXISTS;
  if (/Email not confirmed/i.test(m)) return EMAIL_NOT_CONFIRMED;
  if (/password/i.test(m) && /characters|weak|short/i.test(m)) {
    return 'Please choose a stronger password (at least 8 characters).';
  }
  if (/only request this after/i.test(m)) return EMAIL_JUST_SENT;
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Please wait a minute and try again.';
  // The mail server refused or failed: nothing the parent typed is wrong.
  if (/error sending .*email|smtp|5\.7\.\d/i.test(m)) {
    return 'We couldn’t send the email just now. Please try again in a few minutes.';
  }
  if (/fetch|network/i.test(m)) return 'No internet connection. Please try again.';
  return 'Something went wrong. Please try again.';
}
