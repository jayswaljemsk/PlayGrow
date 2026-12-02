import type { Page } from '@playwright/test';
import { addChild, createAccount, expect, giveConsent, test } from './helpers';

const googleButton = (page: Page) => page.getByRole('button', { name: 'Continue with Google' });

async function joinWithGoogle(page: Page, from = '/auth') {
  await page.goto(from);
  await googleButton(page).click();
  await expect(page.getByRole('heading', { name: 'Namaste, Meera!' })).toBeVisible();
}

async function finishSetUp(page: Page) {
  await giveConsent(page);
  await addChild(page, 'Chiku');
  await page.getByRole('button', { name: 'Start Day 1' }).click();
  await expect(page).toHaveURL(/\/today$/);
}

async function signOut(page: Page) {
  await page.goto('/family/account');
  await page.getByRole('button', { name: /Sign out/ }).click();
  await expect(page.getByRole('heading', { name: /One small game a day/ })).toBeVisible();
}

test.describe('continuing with Google', () => {
  test('a new parent on the sign-in page simply gets an account, and consents like everyone else', async ({
    page,
  }) => {
    await joinWithGoogle(page, '/auth');
    await expect(page.getByText(/not found|no account|error/i)).toHaveCount(0);
    await finishSetUp(page);
  });

  test('it works from the sign-up page too', async ({ page }) => {
    await joinWithGoogle(page, '/auth?mode=signup');
  });

  test('a returning parent goes straight to Today with their family', async ({ page }) => {
    await joinWithGoogle(page);
    await finishSetUp(page);
    await signOut(page);

    await page.goto('/auth');
    await googleButton(page).click();
    await expect(page).toHaveURL(/\/today$/);
    await expect(page.getByText('Chiku').locator('visible=true').first()).toBeVisible();
  });

  test('a parent who left during setup picks up where they stopped', async ({ page }) => {
    await joinWithGoogle(page);
    await signOutFromSetup(page);

    await page.goto('/auth');
    await googleButton(page).click();
    await expect(page.getByRole('heading', { name: 'Namaste, Meera!' })).toBeVisible();
    await finishSetUp(page);
  });

  test('a failure to start explains itself and can be tried again', async ({ page }) => {
    await page.goto('/auth');
    await page.evaluate(() => sessionStorage.setItem('playgrow-demo-fail', '1'));
    await googleButton(page).click();
    await expect(page.getByText('No internet connection. Please try again.')).toBeVisible();

    await page.evaluate(() => sessionStorage.removeItem('playgrow-demo-fail'));
    await googleButton(page).click();
    await expect(page.getByRole('heading', { name: 'Namaste, Meera!' })).toBeVisible();
  });

  test('with no signal it says so instead of leaving for a browser error page', async ({ page, context }) => {
    await page.goto('/auth');
    await context.setOffline(true);
    await googleButton(page).click();
    await expect(page.getByText('No internet connection. Please try again.')).toBeVisible();
    await expect(page).toHaveURL(/\/auth$/);
    await context.setOffline(false);
  });
});

test.describe('coming back from Google without signing in', () => {
  for (const [name, address] of [
    ['in the query', '/welcome?error=access_denied&error_description=The+user+denied+access'],
    ['in the hash', '/welcome#error=access_denied&error_description=The+user+denied+access'],
  ]) {
    test(`backing out, reported ${name}, is treated kindly`, async ({ page }) => {
      await page.goto(address as string);
      await expect(page.getByText('Google sign-in was cancelled.')).toBeVisible();
      await googleButton(page).click();
      await expect(page.getByRole('heading', { name: 'Namaste, Meera!' })).toBeVisible();
    });
  }

  test('any other failure offers another try and the email route', async ({ page }) => {
    await page.goto('/welcome#error=server_error&error_description=Database+error+saving+new+user');
    await expect(page.getByText('Google sign-in didn’t finish.')).toBeVisible();
    await expect(googleButton(page)).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
  });

  test('an expired email link is still explained as an email link', async ({ page }) => {
    await page.goto('/welcome#error=access_denied&error_code=otp_expired');
    await expect(page.getByText('That email link has expired')).toBeVisible();
    await expect(page.getByText('Google sign-in was cancelled.')).toHaveCount(0);
  });
});

test.describe('inside another app’s browser', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 Instagram 300.0',
  });

  test('it warns instead of leading to Google’s error page, and email still works', async ({ page }) => {
    await page.goto('/auth');
    await expect(googleButton(page)).toHaveCount(0);
    await expect(page.getByText('Google sign-in doesn’t work inside this app’s browser.')).toBeVisible();
  });

  test('joining shows the email form straight away, since Google can’t be used here', async ({ page }) => {
    await page.goto('/auth?mode=signup');
    await expect(page.getByRole('button', { name: 'Sign up with email' })).toHaveCount(0);
    await page.getByLabel('Your name').fill('Priya');
    await page.getByLabel('Email').fill('parent@example.test');
    await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Namaste, Priya!' })).toBeVisible();
  });
});

test.describe('joining puts Google first', () => {
  test('the email form waits behind a button, and opens ready to type', async ({ page }) => {
    await page.goto('/auth?mode=signup');
    await expect(googleButton(page)).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveCount(0);

    await page.getByRole('button', { name: 'Sign up with email' }).click();
    await expect(page.getByLabel('Your name')).toBeFocused();
    await expect(page.getByRole('button', { name: 'Sign up with email' })).toHaveCount(0);
    await expect(googleButton(page)).toBeVisible();
  });

  test('signing in still shows the email form at once, for parents who joined with email', async ({
    page,
  }) => {
    await page.goto('/auth');
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign up with email' })).toHaveCount(0);
  });
});

test.describe('mixing Google and email', () => {
  const HINT = 'If you joined with Google, use the Google button above.';

  test('a wrong email sign-in points to Google without revealing anything', async ({ page }) => {
    await page.goto('/auth');
    await page.getByLabel('Email').fill('nobody@example.test');
    await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText(`Email or password is not right. ${HINT}`)).toBeVisible();
  });

  test('signing up with an email already in use says so', async ({ page }) => {
    await createAccount(page);
    await giveConsent(page);
    await addChild(page, 'Chiku');
    await page.getByRole('button', { name: 'Start Day 1' }).click();
    await signOut(page);

    await page.goto('/auth?mode=signup');
    await page.getByRole('button', { name: 'Sign up with email' }).click();
    await page.getByLabel('Your name').fill('Priya');
    await page.getByLabel('Email').fill('parent@example.test');
    await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(
      page.getByText(`An account with this email already exists. Please sign in. ${HINT}`),
    ).toBeVisible();
  });

  test('a Google parent is offered a password by email, not asked for one they never had', async ({
    page,
  }) => {
    await joinWithGoogle(page);
    await finishSetUp(page);
    await page.goto('/family/account');
    await expect(page.getByRole('button', { name: /Change password/ })).toHaveCount(0);

    await page.getByRole('button', { name: /Add a password/ }).click();
    await expect(page.getByLabel('Current password')).toHaveCount(0);
    await page.getByRole('button', { name: 'Email me a link' }).click();
    await expect(page.getByText('The link is on its way.')).toBeVisible();
  });

  test('a parent who used email still gets the normal change-password sheet', async ({ page }) => {
    await createAccount(page);
    await giveConsent(page);
    await addChild(page, 'Chiku');
    await page.getByRole('button', { name: 'Start Day 1' }).click();
    await page.goto('/family/account');
    await expect(page.getByRole('button', { name: /Add a password/ })).toHaveCount(0);
    await page.getByRole('button', { name: /Change password/ }).click();
    await expect(page.getByLabel('Current password', { exact: true })).toBeVisible();
  });
});

/** Setup has no sign-out button, so this clears the session the way a signed-out phone would. */
async function signOutFromSetup(page: Page) {
  await page.evaluate(() => {
    const key = 'playgrow-demo-v1';
    const db = JSON.parse(localStorage.getItem(key) ?? '{}');
    localStorage.setItem(key, JSON.stringify({ ...db, currentEmail: null }));
  });
}
