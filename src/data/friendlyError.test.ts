import { describe, expect, it } from 'vitest';
import { friendlyMessage, retryAfterSeconds } from './friendlyError';

describe('retryAfterSeconds', () => {
  it('reads how long Supabase asked to wait', () => {
    expect(retryAfterSeconds('For security purposes, you can only request this after 34 seconds.')).toBe(34);
    expect(retryAfterSeconds('For security purposes, you can only request this after 1 second.')).toBe(1);
  });

  it('waits a minute after a general rate limit, as its message says', () => {
    expect(retryAfterSeconds('email rate limit exceeded')).toBe(60);
  });

  it('asks for no wait on other errors', () => {
    expect(retryAfterSeconds('Invalid login credentials')).toBeUndefined();
  });
});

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
    expect(friendlyMessage('Failed to fetch')).toBe('No internet connection. Please try again.');
  });

  it('says an email was just sent when Supabase asks to wait before sending another', () => {
    expect(friendlyMessage('For security purposes, you can only request this after 42 seconds.')).toBe(
      'We’ve just sent an email to this address. Please check your inbox and spam folder, or try again in a minute.',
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
