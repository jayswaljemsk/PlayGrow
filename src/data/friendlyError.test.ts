import { describe, expect, it } from 'vitest';
import { friendlyMessage } from './friendlyError';

const EMAIL_FAILED = 'We couldn’t send the email just now. Please try again in a few minutes.';

describe('friendlyMessage', () => {
  it.each([
    'Error sending confirmation email',
    'Error sending recovery email',
    'Error sending email change email',
    '534 5.7.9 Please log in with your web browser and then try again. - gsmtp',
    'smtp: connection refused',
  ])('says the email failed for "%s"', (raw) => {
    expect(friendlyMessage(raw)).toBe(EMAIL_FAILED);
  });

  it('keeps the existing messages', () => {
    expect(friendlyMessage('Invalid login credentials')).toBe('Email or password is not right.');
    expect(friendlyMessage('User already registered')).toBe(
      'An account with this email already exists. Please sign in.',
    );
    expect(friendlyMessage('Email not confirmed')).toBe('Please confirm your email first. Check your inbox.');
    expect(friendlyMessage('Password should be at least 8 characters')).toBe(
      'Please choose a stronger password (at least 8 characters).',
    );
    expect(friendlyMessage('email rate limit exceeded')).toBe(
      'Too many tries. Please wait a minute and try again.',
    );
    expect(friendlyMessage('For security purposes, you can only request this after 42 seconds.')).toBe(
      'Too many tries. Please wait a minute and try again.',
    );
    expect(friendlyMessage('Failed to fetch')).toBe('No internet connection. Please try again.');
  });

  it('explains that a new password must differ from the old one', () => {
    expect(friendlyMessage('New password should be different from the old password.')).toBe(
      'Your new password must be different from your current one.',
    );
  });

  it('never shows raw details for an unknown error', () => {
    expect(friendlyMessage('relation "plays" does not exist')).toBe(
      'Something went wrong. Please try again.',
    );
  });
});
