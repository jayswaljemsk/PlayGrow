import { describe, expect, it } from 'vitest';
import { authPageAfterReturn } from './emailLink';

describe('authPageAfterReturn', () => {
  it('spots an expired or already used email link', () => {
    expect(
      authPageAfterReturn(
        '',
        '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
      ),
    ).toBe('/auth?link=expired');
  });

  it('spots a parent backing out of Google, wherever the error is reported', () => {
    expect(authPageAfterReturn('', '#error=access_denied&error_description=The+user+denied')).toBe(
      '/auth?google=cancelled',
    );
    expect(authPageAfterReturn('?error=access_denied', '')).toBe('/auth?google=cancelled');
  });

  it('treats anything else from a failed return as a Google problem', () => {
    expect(authPageAfterReturn('', '#error=server_error&error_description=Database+error')).toBe(
      '/auth?google=failed',
    );
    expect(authPageAfterReturn('?error_code=bad_oauth_state', '')).toBe('/auth?google=failed');
  });

  it('ignores a normal visit and a working link', () => {
    expect(authPageAfterReturn('', '#access_token=abc&type=signup')).toBe('/auth');
    expect(authPageAfterReturn('', '')).toBe('/auth');
  });
});
