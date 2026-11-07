import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseStore } from './supabaseStore';
import { UserFacingError } from './types';

const auth = {
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
};

vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }));

const change = () =>
  createSupabaseStore().changePassword({ currentPassword: 'old sentence', newPassword: 'new sentence' });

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
