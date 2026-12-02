import {
  addChild,
  beFounder,
  createAccount,
  DAY_TWO,
  expect,
  freezeDate,
  giveConsent,
  openTodaysGame,
  saveTheGame,
  setUpFamily,
  test,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await freezeDate(page);
});

test('sign-up refuses a short password', async ({ page }) => {
  await page.goto('/auth?mode=signup');
  await page.getByRole('button', { name: 'Sign up with email' }).click();
  await page.getByLabel('Your name').fill('Priya');
  await page.getByLabel('Email').fill('parent@example.test');
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Please use at least 8 characters')).toBeVisible();
});

test('consent needs both confirmations and leaves research unticked', async ({ page }) => {
  await createAccount(page);
  await page.getByText('I am 18 or older.').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Please confirm both statements to continue.')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Join the pilot research/ })).not.toBeChecked();
});

test('children outside the pilot ages are turned away kindly', async ({ page }) => {
  await createAccount(page);
  await giveConsent(page);
  await page.getByLabel('nickname').fill('Tiny');
  await page.getByLabel('Birth month').selectOption({ label: 'Mar' });
  await page.getByLabel('Birth year').selectOption({ label: '2025' });
  await page.getByRole('button', { name: 'Add child' }).click();
  await expect(page.getByText('The pilot is for children from 2 years')).toBeVisible();
});

test('the quick tour follows the real controls and leaves Day 1 ready', async ({ page }) => {
  await createAccount(page);
  await giveConsent(page);
  await addChild(page, 'Chiku');
  const takeTour = page.getByRole('button', { name: 'Take a quick tour' });
  const tour = page.getByRole('complementary', { name: 'PlayGrow quick tour' });
  const spotlight = page.locator('[data-tour-spotlight]');
  await takeTour.click();
  await expect(page).toHaveURL(/\/today\?tour=1$/);
  await expect(tour.getByText(/Step 1 of 5/)).toBeVisible();
  await expect(spotlight).toHaveCount(1);
  await page.getByRole('link', { name: 'Let’s play' }).click();
  await expect(page).toHaveURL(/\/play\/.*\?tour=1$/);
  await expect(tour.getByText(/Step 2 of 5/)).toBeVisible();
  await page.getByRole('button', { name: 'Read the script', exact: true }).click();
  await expect(tour.getByText(/Step 3 of 5/)).toBeVisible();
  await page.getByRole('button', { name: /Phone[- ]down/i }).click();
  const phoneDown = page.getByRole('dialog', { name: 'Phone-Down Mode' });
  await expect(phoneDown.getByText(/Step 4 of 5/)).toBeVisible();
  await expect(spotlight).toHaveCount(1);
  await phoneDown.getByRole('button', { name: 'Press and hold to come back' }).press('Enter');
  await expect(tour.getByText(/Step 5 of 5/)).toBeVisible();
  await page.getByRole('button', { name: 'We played!' }).click();
  await expect(page.getByText(/This is just practice/)).toBeVisible();
  await expect(spotlight).toHaveCount(0);
  await page.getByRole('button', { name: 'The full game' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(tour).toBeHidden();
  await expect(spotlight).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Let’s play' })).toBeVisible();
  await expect(page.getByText('Played today. Shabash!')).toBeHidden();

  await page.goto('/family/help');
  await page.getByRole('link', { name: /PlayGrow quick tour/ }).click();
  await expect(tour.getByText(/Step 1 of 5/)).toBeVisible();
  await tour.getByRole('link', { name: 'End tour' }).click();
  await expect(tour).toBeHidden();
});

test('a parent plays Day 1, gives feedback and returns for Day 2', async ({ page }) => {
  await setUpFamily(page);
  await expect(page.getByText(/Chiku · Day 1 of 20/i)).toBeVisible();

  const childId = await openTodaysGame(page);
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible();
  await expect(page.getByText('⚠ Safety')).toBeVisible();

  await saveTheGame(page);
  await page.getByRole('button', { name: 'Loved it' }).click();
  await page.getByRole('button', { name: 'Too hard' }).click();
  await page.getByRole('button', { name: 'Mummy' }).click();
  await page.getByLabel(/Moment Note/).fill('She laughed the whole time');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'See you tomorrow' }).click();

  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByText('Played today. Shabash!')).toBeVisible();
  await expect(page.getByText(/Day 2 opens tomorrow/)).toBeVisible();

  // One new game a day: tomorrow's game can't be opened early.
  await page.goto(`/play/${childId}/2`);
  await expect(page).toHaveURL(/\/journey$/);

  // The note is kept in Moments.
  await page.goto('/moments');
  await expect(page.getByText('She laughed the whole time')).toBeVisible();

  // Next morning: Day 2 is open, with an easier suggestion from yesterday's rating.
  await freezeDate(page, DAY_TWO);
  await page.goto('/today');
  await expect(page.getByText(/Chiku · Day 2 of 20/i)).toBeVisible();
  await expect(page.getByText('Last game felt too hard.')).toBeVisible();
  await openTodaysGame(page);
  await expect(page.getByText('Try this easier way:')).toBeVisible();
});

test('feedback skipped after a game can be given later', async ({ page }) => {
  await setUpFamily(page);
  await openTodaysGame(page);
  await saveTheGame(page);
  await page.getByRole('button', { name: 'Skip for now' }).click();

  await expect(page.getByRole('button', { name: 'Tell us' })).toBeVisible();
  await page.getByRole('button', { name: 'Tell us' }).click();
  await page.getByRole('button', { name: 'Just right' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Thanks for telling us')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tell us' })).toBeHidden();
});

test('saying "not today" keeps the same game for tomorrow', async ({ page }) => {
  await setUpFamily(page);
  await page.getByRole('button', { name: 'Not today' }).click();
  await page.getByRole('button', { name: 'No time today' }).click();
  await expect(page.getByText('Day 1 will be right here tomorrow.')).toBeVisible();
  await page.getByRole('button', { name: 'Okay' }).click();

  await freezeDate(page, DAY_TWO);
  await page.goto('/today');
  await expect(page.getByText(/Chiku · Day 1 of 20/i)).toBeVisible();
});

test('the step-by-step player and Phone-Down Mode open and close', async ({ page }) => {
  await setUpFamily(page);
  await openTodaysGame(page);

  await page
    .getByRole('button', { name: /Step-by-step/ })
    .first()
    .click();
  const player = page.getByRole('dialog', { name: /step by step/ });
  await expect(player.getByText(/Step 1$/i)).toBeVisible();
  await player.getByRole('button', { name: 'Next' }).click();
  await expect(player.getByText(/Step 2$/i)).toBeVisible();
  await player.getByRole('button', { name: 'Close step-by-step' }).click();
  await expect(player).toBeHidden();

  await page
    .getByRole('button', { name: /Phone[- ]down/i })
    .first()
    .click();
  const phoneDown = page.getByRole('dialog', { name: 'Phone-Down Mode' });
  await expect(phoneDown).toBeVisible();
  await phoneDown.getByRole('button', { name: 'Press and hold to come back' }).focus();
  await page.keyboard.press('Enter');
  await expect(phoneDown).toBeHidden();
});

test('siblings keep separate progress and can be switched', async ({ page }) => {
  await createAccount(page);
  await giveConsent(page);
  await addChild(page, 'Chiku');
  await page.getByRole('button', { name: 'Add a brother or sister' }).click();
  await page.getByLabel('nickname').fill('Munni');
  await page.getByLabel('Birth month').selectOption({ label: 'Jun' });
  await page.getByLabel('Birth year').selectOption({ label: '2021' });
  await page.getByRole('button', { name: 'Add child' }).click();
  await expect(page.getByText('Munni')).toBeVisible();
  await page.getByRole('button', { name: 'Start Day 1' }).click();

  await openTodaysGame(page);
  await saveTheGame(page);
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page.getByText('Played today. Shabash!')).toBeVisible();

  // Playing with Chiku doesn't use up Munni's day. Phones and tablets switch
  // from the header; desktop lists the children in the sidebar.
  const switcher = page.getByRole('button', { name: /Playing with/ });
  if (await switcher.isVisible()) {
    await switcher.click();
    await page.getByRole('dialog').getByRole('button', { name: /Munni/ }).click();
  } else {
    await page.getByRole('button', { name: /Munni/ }).first().click();
  }
  await expect(page.getByText(/Munni · Day 1 of 20/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Let’s play' })).toBeVisible();
});

test.describe('pilot surveys', () => {
  test('are never shown to parents who did not opt in', async ({ page }) => {
    await setUpFamily(page);
    await expect(page.getByRole('link', { name: 'Answer' })).toBeHidden();
    await page.goto('/survey/baseline');
    await expect(page).toHaveURL(/\/today$/);
  });

  test('a parent who opted in can finish the baseline survey', async ({ page }) => {
    await setUpFamily(page, { research: true });
    await page.getByRole('link', { name: 'Answer' }).click();
    await page.getByRole('button', { name: 'Start' }).click();

    const send = page.getByRole('button', { name: 'Send' });
    for (let question = 0; question < 30 && !(await send.isVisible()); question++) {
      const options = page.locator('main [aria-pressed]:not([disabled])');
      if (await options.count()) await options.first().click();
      else await page.locator('main textarea, main input').first().fill('5');
      await page.getByRole('button', { name: 'Next' }).click();
    }
    const options = page.locator('main [aria-pressed]:not([disabled])');
    if (await options.count()) await options.first().click();
    else await page.locator('main textarea, main input').first().fill('5');
    await send.click();

    await expect(page).toHaveURL(/\/today$/);
    await expect(page.getByText('Thank you. That really helps.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Answer' })).toBeHidden();
  });
});

test.describe('family settings', () => {
  test('a child can be renamed and research can be turned off', async ({ page }) => {
    await setUpFamily(page, { research: true });
    await page.goto('/family/children');

    await page.getByRole('button', { name: /Edit Chiku/ }).click();
    await page.getByLabel('Nickname', { exact: true }).fill('Chikoo');
    await page.getByRole('button', { name: 'Save nickname' }).click();
    await expect(page.getByText('Nickname updated')).toBeVisible();

    await page.goto('/family/privacy');
    const research = page.getByRole('switch', { name: /Pilot research/ });
    await expect(research).toBeChecked();
    await research.click();
    await expect(research).not.toBeChecked();
  });

  test('parents can reach support and report a safety concern', async ({ page }) => {
    await setUpFamily(page);
    await page.goto('/family/help');
    await expect(page.getByRole('link', { name: /Message us on WhatsApp/ })).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\/910000000000\?text=/,
    );
    await expect(page.getByRole('link', { name: /Email us/ })).toHaveAttribute(
      'href',
      /^mailto:support@example\.test\?subject=/,
    );
    await expect(page.getByRole('link', { name: /Report a safety concern/ })).toHaveAttribute(
      'href',
      /safety%20concern/,
    );
    await page.goto('/privacy');
    await expect(page.getByRole('link', { name: 'support@example.test' })).toBeVisible();
  });

  test('deleting the account removes the family from this device', async ({ page }) => {
    await setUpFamily(page);
    await page.goto('/family/account');
    await page.getByRole('button', { name: 'Delete my account' }).click();

    const confirm = page.getByRole('button', { name: 'Delete everything' });
    await expect(confirm).toBeDisabled();
    await page.getByLabel('Type DELETE to confirm').fill('delete');
    await confirm.click();

    await expect(page).toHaveURL(/\/$/);
    await page.goto('/today');
    await expect(page).not.toHaveURL(/\/today$/);
    const leftovers = await page.evaluate(() => localStorage.getItem('playgrow-demo-v1') ?? '');
    expect(leftovers).not.toContain('Chiku');
    expect(leftovers).not.toContain('parent@example.test');
  });
});

test.describe('founder WhatsApp messages', () => {
  test('a game copies with its safety line', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await setUpFamily(page);
    await beFounder(page);
    await page.goto('/admin/tools');
    await expect(page.getByRole('heading', { name: 'WhatsApp messages' })).toBeVisible();

    await page.getByLabel('Age group').selectOption({ index: 2 });
    await page.getByLabel('Day', { exact: true }).selectOption({ label: 'Day 5' });
    await expect(page.getByText('P-C-05-hi.mp3')).toBeVisible();

    await page.getByRole('button', { name: 'Copy message' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    // Windows clipboards turn line feeds into carriage return + line feed.
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    const copied = clipboard.replaceAll('\r\n', '\n');
    expect(copied).toContain('Today’s PlayGrow game');
    expect(copied).toContain('⚠ Safety');
    expect(copied).not.toContain('[Name]');
    expect(copied).not.toContain('**');

    const link = await page.getByRole('link', { name: 'Open in WhatsApp' }).getAttribute('href');
    expect(decodeURIComponent(link?.replace('https://wa.me/?text=', '') ?? '')).toBe(copied);
  });

  test('the keep-aside list covers every age group', async ({ page }) => {
    await setUpFamily(page);
    await beFounder(page);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Keep-aside list' }).click();
    await page.getByLabel('Week').selectOption({ label: 'Week 2 (send on Day 7)' });
    const message = page.locator('pre');
    await expect(message).toContainText('keep-aside list (week 2)');
    await expect(message).toContainText('For everyone:');
    await expect(message).toContainText('Under 3: nothing small enough');
  });
});
