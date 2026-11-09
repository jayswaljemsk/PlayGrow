import { expect, setUpFamily, test } from './helpers';

// On phones and tablets, Back works like an Android app: up a level, then Today, then a
// second press within 2 seconds to leave. Desktop browsers keep their usual Back.

// biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructuring pattern here
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name === 'desktop', 'Desktop keeps the browser’s own Back');
});

test('back goes up a level, then to Today, not through every page visited', async ({ page }) => {
  await setUpFamily(page);
  // Wander: Journey, Moments, Family, then a page inside Family.
  await page.getByRole('link', { name: 'Journey' }).last().click();
  await expect(page).toHaveURL(/\/journey$/);
  await page.getByRole('link', { name: 'Moments' }).last().click();
  await expect(page).toHaveURL(/\/moments$/);
  await page.getByRole('link', { name: 'Family' }).last().click();
  await expect(page).toHaveURL(/\/family$/);
  await page.getByRole('link', { name: /Reminders & voice/ }).click();
  await expect(page).toHaveURL(/\/family\/details$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/family$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/today$/);
});

test('one back on Today only warns; the app stays open', async ({ page }) => {
  await setUpFamily(page);
  await page.getByRole('link', { name: 'Moments' }).last().click();
  await expect(page).toHaveURL(/\/moments$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/today$/);

  await page.goBack();
  await expect(page.getByText('Press back again to close PlayGrow')).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // After the hint has gone, a single press warns again rather than leaving.
  await expect(page.getByText('Press back again to close PlayGrow')).toBeHidden({ timeout: 4000 });
  await page.goBack();
  await expect(page.getByText('Press back again to close PlayGrow')).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
});

test('two quick presses on Today leave the app', async ({ page }) => {
  await setUpFamily(page);
  await page.goBack();
  await expect(page.getByText('Press back again to close PlayGrow')).toBeVisible();
  await page.goBack();
  await expect(page).not.toHaveURL(/\/today$/);
});

test('back from a game goes to Today', async ({ page }) => {
  await setUpFamily(page);
  await page.getByRole('link', { name: 'Let’s play' }).click();
  await expect(page).toHaveURL(/\/play\//);
  await page.goBack();
  await expect(page).toHaveURL(/\/today$/);
});
