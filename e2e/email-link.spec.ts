import { expect, test } from './helpers';

const FAILED_LINK =
  '/welcome#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired';

test('an expired email link explains itself and offers a new one', async ({ page }) => {
  await page.goto(FAILED_LINK);

  await expect(page).toHaveURL(/\/auth\?link=expired/);
  await expect(page.getByText('That email link has expired or was already used.')).toBeVisible();

  const resend = page.getByRole('button', { name: 'Send a new confirmation email' });
  await resend.click();
  await expect(page.getByText('Type your email first')).toBeVisible();

  await page.getByLabel('Email').fill('parent@example.test');
  await resend.click();
  await expect(page.getByText('a new link is on its way')).toBeVisible();
});

test('the normal sign-in page does not offer a new confirmation email', async ({ page }) => {
  await page.goto('/auth');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send a new confirmation email' })).toHaveCount(0);
});
