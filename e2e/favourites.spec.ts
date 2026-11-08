import { expect, openTodaysGame, saveTheGame, setUpFamily, test } from './helpers';

// Parents can heart a game they've played, and take the heart off again.

test('the game page has a heart once the game is played, and no script share', async ({ page }) => {
  await setUpFamily(page);
  const child = await openTodaysGame(page);
  await expect(page.getByRole('button', { name: /Share with family/ })).toHaveCount(0);
  // Nothing to heart before the game is played.
  await expect(page.getByRole('button', { name: /favourite/i })).toHaveCount(0);

  await saveTheGame(page);
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.goto(`/play/${child}/1`);
  const heart = page.getByRole('button', { name: 'Add to favourites' });
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  await heart.click();
  await expect(page.getByText('Added to Favourites')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Favourite' })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/moments');
  await expect(page.getByRole('link', { name: /Day 1/ })).toBeVisible();
});

test('“Loved it” adds a favourite, and the heart can take it off again', async ({ page }) => {
  await setUpFamily(page);
  const child = await openTodaysGame(page);
  await saveTheGame(page);
  await page.getByRole('button', { name: 'Loved it' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.goto(`/play/${child}/1`);

  const heart = page.getByRole('button', { name: 'Favourite' });
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await heart.click();
  await expect(page.getByText('Removed from Favourites')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to favourites' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  // It stays off after a reload, even though the game was rated "Loved it".
  await page.reload();
  await expect(page.getByRole('button', { name: 'Add to favourites' })).toBeVisible();
  await page.goto('/moments');
  await expect(page.getByText('Games your child loves will collect here.')).toBeVisible();
});
