export const EMAIL_NOT_CONFIRMED = 'Please confirm your email first. Check your inbox.';
export const WRONG_CURRENT_PASSWORD = 'That isn’t your current password. Please try again.';
export const SAME_PASSWORD = 'Your new password must be different from your current one.';
export const WRONG_LOGIN = 'Email or password is not right.';
export const ACCOUNT_EXISTS = 'An account with this email already exists. Please sign in.';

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
  if (/rate limit|too many|only request this after/i.test(m))
    return 'Too many tries. Please wait a minute and try again.';
  // The mail server refused or failed: nothing the parent typed is wrong.
  if (/error sending .*email|smtp|5\.7\.\d/i.test(m)) {
    return 'We couldn’t send the email just now. Please try again in a few minutes.';
  }
  if (/fetch|network/i.test(m)) return 'No internet connection. Please try again.';
  return 'Something went wrong. Please try again.';
}
