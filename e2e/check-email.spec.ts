import type { Page } from '@playwright/test';
import { expect, test } from './helpers';

/** The demo store asks for email confirmation like the real one when this is set. */
async function signUpNeedingConfirmation(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('playgrow-demo-confirm', '1'));
  await page.clock.install();
  await page.goto('/auth?mode=signup');
  await page.getByRole('button', { name: 'Sign up with email' }).click();
  await page.getByLabel('Your name').fill('Akanksha');
  await page.getByLabel('Email').fill('akanksha@example.test');
  await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
  await page.getByRole('button', { name: 'Create account' }).click();
}

test('after signing up, the form gives way to a check-your-email page that cannot send twice', async ({
  page,
}) => {
  await signUpNeedingConfirmation(page);

  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await expect(page.getByText('akanksha@example.test')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create account' })).toHaveCount(0);

  // Supabase emails one address once a minute, so resending waits and says how long.
  const resend = page.getByRole('button', { name: /Send the email again in \d+s/ });
  await expect(resend).toBeDisabled();
  // The fake clock still ticks on its own, so allow a few seconds of drift.
  await expect(resend).toHaveText(/in (5\d|60)s$/);
  await page.clock.runFor(25_000);
  await expect(resend).toHaveText(/in (2\d|3[0-5])s$/);
  await page.clock.runFor(36_000);

  const ready = page.getByRole('button', { name: 'Send the email again' });
  await expect(ready).toBeEnabled();
  await ready.click();
  await expect(page.getByText('A new link is on its way.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Send the email again in \d+s/ })).toBeDisabled();
});

test('a parent can fix a mistyped email or go to sign in from the check-your-email page', async ({
  page,
}) => {
  await signUpNeedingConfirmation(page);
  await page.getByRole('button', { name: 'Wrong email? Change it' }).click();
  await expect(page.getByLabel('Email')).toHaveValue('akanksha@example.test');
  await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();

  await page.getByLabel('Email').fill('akanksha.s@example.test');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'I’ve confirmed, sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});
