import { describe, expect, it } from 'vitest';
import { emailLinkFailed } from './emailLink';

describe('emailLinkFailed', () => {
  it('spots an expired or already used link', () => {
    expect(
      emailLinkFailed(
        '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
      ),
    ).toBe(true);
  });

  it('ignores a working link and an empty address', () => {
    expect(emailLinkFailed('#access_token=abc&type=signup')).toBe(false);
    expect(emailLinkFailed('')).toBe(false);
  });
});
