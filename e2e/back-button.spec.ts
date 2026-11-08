import { expect, openTodaysGame, saveTheGame, setUpFamily, test } from './helpers';

// The phone's back button closes a full-screen view instead of leaving the game.

test('back closes step-by-step and stays on the game', async ({ page }) => {
  await setUpFamily(page);
  await openTodaysGame(page);
  const game = page.url();
  await page
    .getByRole('button', { name: /Step-by-step/ })
    .first()
    .click();
  const player = page.getByRole('dialog', { name: /step by step/ });
  await expect(player).toBeVisible();

  await page.goBack();
  await expect(player).toBeHidden();
  expect(page.url()).toBe(game);

  // The next back leaves the game as normal.
  await page.goBack();
  await expect(page).toHaveURL(/\/today$/);
});

test('closing step-by-step in the app leaves no extra back step behind', async ({ page }) => {
  await setUpFamily(page);
  await openTodaysGame(page);
  await page
    .getByRole('button', { name: /Step-by-step/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Close step-by-step' }).click();
  await expect(page.getByRole('dialog', { name: /step by step/ })).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(/\/today$/);
});

test('back closes Phone-Down Mode, even when it was opened from step-by-step', async ({ page }) => {
  await setUpFamily(page);
  await openTodaysGame(page);
  const game = page.url();
  await page
    .getByRole('button', { name: /Step-by-step/ })
    .first()
    .click();
  await page
    .getByRole('dialog', { name: /step by step/ })
    .getByRole('button', { name: 'Phone-Down Mode' })
    .click();
  const phoneDown = page.getByRole('dialog', { name: 'Phone-Down Mode' });
  await expect(phoneDown).toBeVisible();

  await page.goBack();
  await expect(phoneDown).toBeHidden();
  await expect(page.getByRole('dialog', { name: /step by step/ })).toBeHidden();
  expect(page.url()).toBe(game);
  await page.goBack();
  await expect(page).toHaveURL(/\/today$/);
});

test('back from a replayed game’s step-by-step returns to the game, not Journey', async ({ page }) => {
  await setUpFamily(page);
  await openTodaysGame(page);
  const game = page.url();
  await saveTheGame(page);
  await page.getByRole('button', { name: 'Skip for now' }).click();
  // Day 1 is done, so opening it from Journey is a replay.
  await page.goto('/journey');
  await page.goto(game);
  await expect(page.getByText(/Replay/i).first()).toBeVisible();
  await page
    .getByRole('button', { name: /Step-by-step/ })
    .first()
    .click();
  await page.goBack();
  await expect(page.getByRole('dialog', { name: /step by step/ })).toBeHidden();
  expect(page.url()).toBe(game);
});

test('the feedback form’s Save button is in sight without scrolling', async ({ page }) => {
  await setUpFamily(page);
  await openTodaysGame(page);
  await saveTheGame(page);
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Skip for now' })).toBeInViewport({ ratio: 1 });
});
