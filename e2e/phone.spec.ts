import type { Page } from '@playwright/test';
import { addChild, createAccount, expect, setUpFamily, test } from './helpers';

const numberBox = (page: Page) => page.getByLabel('WhatsApp number (optional)');
const country = (page: Page) => page.getByLabel('Country');
const BAD = 'Please check this number.';

async function tickConsent(page: Page) {
  await page.getByText('I am 18 or older.').click();
  await page.getByText('I am the parent or legal guardian').click();
}

const save = (page: Page) => page.getByRole('button', { name: 'Save changes' });

async function openDetails(page: Page) {
  await setUpFamily(page);
  await page.goto('/family/details');
  await expect(numberBox(page)).toHaveValue('');
}

test.describe('during setup', () => {
  test('a parent can skip it', async ({ page }) => {
    await createAccount(page);
    await tickConsent(page);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Who will you play with?' })).toBeVisible();
  });

  test('a wrong number is caught before anything is saved, then a right one carries through', async ({
    page,
  }) => {
    await createAccount(page);
    await tickConsent(page);
    await numberBox(page).fill('12345');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText(BAD)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Who will you play with?' })).toHaveCount(0);

    await numberBox(page).fill('98765 43210');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Who will you play with?' })).toBeVisible();

    await addChild(page, 'Chiku');
    await page.getByRole('button', { name: 'Start Day 1' }).click();
    await page.goto('/family/details');
    await expect(numberBox(page)).toHaveValue('9876543210');
    await expect(country(page)).toHaveValue('+91');
  });
});

test.describe('in family settings', () => {
  test('a number can be added, and stays after reloading', async ({ page }) => {
    await openDetails(page);
    await numberBox(page).fill('098765-43210');
    await save(page).click();
    await expect(page.getByText('Your settings are saved')).toBeVisible();

    await page.reload();
    await expect(numberBox(page)).toHaveValue('9876543210');
    await expect(save(page)).toBeDisabled();
  });

  test('a Nepali number keeps its country', async ({ page }) => {
    await openDetails(page);
    await country(page).selectOption('+977');
    await numberBox(page).fill('9812345678');
    await save(page).click();
    await expect(page.getByText('Your settings are saved')).toBeVisible();

    await page.reload();
    await expect(country(page)).toHaveValue('+977');
    await expect(numberBox(page)).toHaveValue('9812345678');
  });

  test('a number from anywhere else works when it starts with +', async ({ page }) => {
    await openDetails(page);
    await numberBox(page).fill('+44 7700 900123');
    await save(page).click();
    await expect(page.getByText('Your settings are saved')).toBeVisible();

    await page.reload();
    await expect(numberBox(page)).toHaveValue('+447700900123');
  });

  test('a wrong number is refused and nothing is saved', async ({ page }) => {
    await openDetails(page);
    await numberBox(page).fill('12345');
    await save(page).click();
    await expect(page.getByText(BAD)).toBeVisible();
    await expect(page.getByText('Your settings are saved')).toHaveCount(0);

    await page.reload();
    await expect(numberBox(page)).toHaveValue('');
  });

  test('Cancel puts back the saved number', async ({ page }) => {
    await openDetails(page);
    await numberBox(page).fill('9876543210');
    await save(page).click();
    await expect(page.getByText('Your settings are saved')).toBeVisible();

    await numberBox(page).fill('12345');
    await save(page).click();
    await expect(page.getByText(BAD)).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(numberBox(page)).toHaveValue('9876543210');
    await expect(page.getByText(BAD)).toHaveCount(0);
  });

  test('clearing the box removes the number', async ({ page }) => {
    await openDetails(page);
    await numberBox(page).fill('9876543210');
    await save(page).click();
    await expect(page.getByText('Your settings are saved')).toBeVisible();

    await numberBox(page).fill('');
    await save(page).click();
    await page.reload();
    await expect(numberBox(page)).toHaveValue('');
  });

  test('it comes with the parent’s data download', async ({ page }) => {
    await openDetails(page);
    await numberBox(page).fill('9876543210');
    await save(page).click();
    await expect(page.getByText('Your settings are saved')).toBeVisible();

    await page.goto('/family/privacy');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download my data/ }).click();
    const file = await (await download).createReadStream();
    let text = '';
    for await (const chunk of file) text += chunk;
    expect(JSON.parse(text).profile.phone).toBe('+919876543210');
  });
});

test('the privacy notice explains the number', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByText('Your WhatsApp number, only if you share it')).toBeVisible();
});
