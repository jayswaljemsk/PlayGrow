import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseStore } from './supabaseStore';
import { UserFacingError } from './types';

const auth = {
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOAuth: vi.fn(),
  signUp: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
};

vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }));

const change = () =>
  createSupabaseStore().changePassword({ currentPassword: 'old sentence', newPassword: 'new sentence' });

describe('Google sign-in', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('location', { origin: 'https://app.example.test' });
    auth.signInWithOAuth.mockReset().mockResolvedValue({ error: null });
  });

  it('returns to /welcome, which sends each parent on to the right place', async () => {
    await createSupabaseStore().signInWithGoogle();
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: 'https://app.example.test/welcome',
        queryParams: { prompt: 'select_account' },
      },
    });
  });

  it('gives a kind message if it cannot start', async () => {
    auth.signInWithOAuth.mockResolvedValue({ error: { message: 'Failed to fetch' } });
    await expect(createSupabaseStore().signInWithGoogle()).rejects.toThrow(
      'No internet connection. Please try again.',
    );
  });

  it.each([
    [['google'], true],
    [['email'], false],
    [['email', 'google'], false],
    [[], false],
  ])('for sign-in methods %j, marks Google-only as %s', async (providers, googleOnly) => {
    auth.getSession.mockReset().mockResolvedValue({
      data: {
        session: { user: { id: 'u1', email: 'p@example.test', app_metadata: { providers } } },
      },
    });
    await expect(createSupabaseStore().getAccount()).resolves.toEqual({
      id: 'u1',
      email: 'p@example.test',
      googleOnly,
    });
  });
});

describe('signUp', () => {
  const signUp = () =>
    createSupabaseStore().signUp({ email: 'p@example.test', password: 'a sentence', displayName: 'P' });

  beforeEach(() => {
    vi.stubGlobal('location', { origin: 'https://app.example.test' });
    auth.signUp.mockReset();
  });

  it('says so when the email is already in use, instead of promising an email', async () => {
    auth.signUp.mockResolvedValue({ data: { user: { identities: [] }, session: null }, error: null });
    await expect(signUp()).rejects.toThrow('An account with this email already exists. Please sign in.');
  });

  it('tidies the name and email before they are saved', async () => {
    auth.signUp.mockResolvedValue({
      data: { user: { identities: [{ provider: 'email' }] }, session: null },
      error: null,
    });
    await createSupabaseStore().signUp({
      email: '  Parent@GMAIL.com ',
      password: 'a sentence',
      displayName: 'pRiYa   sHARMA',
    });
    expect(auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'parent@gmail.com',
        options: expect.objectContaining({ data: { display_name: 'Priya Sharma' } }),
      }),
    );
  });

  it('asks a new parent to confirm their email', async () => {
    auth.signUp.mockResolvedValue({
      data: { user: { identities: [{ provider: 'email' }] }, session: null },
      error: null,
    });
    await expect(signUp()).resolves.toEqual({ needsEmailConfirm: true });
  });
});

describe('changePassword', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    auth.getSession.mockReset().mockResolvedValue({
      data: { session: { user: { id: 'u1', email: 'parent@example.test' } } },
    });
    auth.signInWithPassword.mockReset().mockResolvedValue({ error: null });
    auth.updateUser.mockReset().mockResolvedValue({ error: null });
    auth.signOut.mockReset().mockResolvedValue({ error: null });
  });

  it('checks the current password, saves the new one, then signs out other devices', async () => {
    await change();
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'parent@example.test',
      password: 'old sentence',
    });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new sentence' });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' });
    const [check] = auth.signInWithPassword.mock.invocationCallOrder;
    const [save] = auth.updateUser.mock.invocationCallOrder;
    const [others] = auth.signOut.mock.invocationCallOrder;
    expect(check).toBeLessThan(save as number);
    expect(save).toBeLessThan(others as number);
  });

  it('changes nothing when the current password is wrong', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } });
    await expect(change()).rejects.toThrow('That isn’t your current password. Please try again.');
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('changes nothing when the current password cannot be checked', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { message: 'Failed to fetch' } });
    await expect(change()).rejects.toThrow('No internet connection. Please try again.');
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('keeps other devices signed in when the new password is refused', async () => {
    auth.updateUser.mockResolvedValue({
      error: { message: 'New password should be different from the old password.' },
    });
    await expect(change()).rejects.toThrow('Your new password must be different from your current one.');
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('still succeeds if signing out other devices fails', async () => {
    auth.signOut.mockResolvedValue({ error: { message: 'Failed to fetch' } });
    await expect(change()).resolves.toBeUndefined();
  });

  it('asks the parent to sign in again if the session has gone', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    const failure = await change().catch((err: unknown) => err);
    expect(failure).toBeInstanceOf(UserFacingError);
    expect((failure as Error).message).toBe('Please sign in again.');
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });
});

describe('signing out', () => {
  beforeEach(() => {
    auth.signOut.mockReset().mockResolvedValue({ error: null });
  });

  it('signs out only this device, so the account stays signed in on other phones and browsers', async () => {
    await createSupabaseStore().signOut();
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});
