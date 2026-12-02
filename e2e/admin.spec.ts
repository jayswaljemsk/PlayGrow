import type { Page } from '@playwright/test';
import { beFounder, expect, freezeDate, giveConsent, setUpFamily, test } from './helpers';

const NOTE = 'private moment note about Chiku';
const JOINED = '2026-11-01T09:00:00Z';

type Seed = {
  name: string;
  phone?: string;
  language?: 'hi' | 'en';
  cohort?: 'recruited' | 'test';
  emailConfirmed?: boolean;
  consented?: boolean;
  child?: { nickname: string; days: number; lastPlayedOn?: string };
};

function family({ name, phone, language = 'en', cohort, emailConfirmed, consented = true, child }: Seed) {
  const email = `${name.toLowerCase()}@example.test`;
  const id = `id-${name}`;
  return [
    email,
    {
      account: { id, email },
      profile: { id, displayName: name, language, reminderTime: '18:30', phone: phone ?? null },
      consents: consented ? [{ policyVersion: '2026-11', pilotResearch: false, acceptedAt: JOINED }] : [],
      children: child
        ? [
            {
              id: `child-${name}`,
              nickname: child.nickname,
              birthYear: 2023,
              birthMonth: 3,
              band: 'A',
              createdAt: JOINED,
            },
          ]
        : [],
      plays: child
        ? Array.from({ length: child.days }, (_, i) => ({
            id: `play-${name}-${i}`,
            childId: `child-${name}`,
            day: i + 1,
            gameId: `P-A-${String(i + 1).padStart(2, '0')}`,
            playedOn: i === child.days - 1 && child.lastPlayedOn ? child.lastPlayedOn : '2026-11-02',
            version: 'full',
            who: 'mummy',
            enjoyment: 'happy',
            levelFit: 'easy',
            note: NOTE,
          }))
        : [],
      skips: [],
      joinedAt: JOINED,
      emailConfirmed,
      cohort,
    },
  ] as const;
}

const SEED = Object.fromEntries(
  [
    { name: 'Founder', cohort: 'test' },
    {
      name: 'Meera',
      phone: '+919876543210',
      child: { nickname: 'Chiku', days: 3, lastPlayedOn: '2026-11-09' },
    },
    { name: 'Ravi', phone: '+919812345678', language: 'hi', child: { nickname: 'Mini', days: 0 } },
    { name: 'Anu', emailConfirmed: false, consented: false },
    {
      name: 'Sita',
      phone: '+9779812345678',
      child: { nickname: 'Bablu', days: 2, lastPlayedOn: '2026-11-03' },
    },
    {
      name: 'Gita',
      phone: '+919800000000',
      child: { nickname: 'Tuktuk', days: 4, lastPlayedOn: '2026-11-10' },
    },
    { name: 'Noor', child: { nickname: 'Pari', days: 1, lastPlayedOn: '2026-11-09' } },
  ].map((s) => family(s as Seed)),
);

/** Six families at different stages, plus the signed-in founder tagged as a test account. */
async function openPortal(page: Page, path = '/admin', { when }: { when?: string } = {}) {
  await freezeDate(page, when);
  await page.addInitScript(
    ([seed]) => {
      localStorage.setItem('playgrow-demo-founder', '1');
      if (!localStorage.getItem('playgrow-demo-v1')) {
        localStorage.setItem(
          'playgrow-demo-v1',
          JSON.stringify({ families: seed, currentEmail: 'founder@example.test' }),
        );
      }
    },
    [SEED],
  );
  await page.goto(path);
}

/** The big number sitting just above its label. */
const tile = (page: Page, label: string) =>
  page.getByText(label, { exact: true }).locator('xpath=preceding-sibling::p');

async function openFamily(page: Page, name: string) {
  await page.getByRole('button', { name: `Open ${name}` }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name })).toBeVisible();
  return page.getByRole('dialog');
}

test.describe('who can get in', () => {
  test('a parent is turned away kindly and sees no family details', async ({ page }) => {
    await freezeDate(page);
    await setUpFamily(page);
    await page.goto('/admin/families');
    await expect(page.getByRole('heading', { name: 'This page is for the PlayGrow team' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Founder portal' })).toHaveCount(0);
    await expect(page.getByText('parent@example.test')).toHaveCount(0);
  });

  test('someone signed out goes to sign in', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/auth$/);
  });

  test('only founders see the way in from settings', async ({ page }) => {
    await freezeDate(page);
    await setUpFamily(page);
    await page.goto('/family/account');
    await expect(page.getByRole('link', { name: /Founder portal/ })).toHaveCount(0);

    await beFounder(page);
    await page.goto('/family/account');
    await page.getByRole('link', { name: /Founder portal/ }).click();
    await expect(page.getByRole('heading', { name: 'Pilot at a glance' })).toBeVisible();
  });

  test('a founder’s own account skips the parent’s setup, but can still choose it', async ({ page }) => {
    await beFounder(page);
    await page.goto('/auth?mode=signup');
    await page.getByRole('button', { name: 'Sign up with email' }).click();
    await page.getByLabel('Your name').fill('Support');
    await page.getByLabel('Email').fill('support@example.test');
    await page.getByLabel('Password', { exact: true }).fill('a short test sentence');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Pilot at a glance' })).toBeVisible();
    await page.goto('/welcome?as=parent');
    await expect(page.getByRole('heading', { name: 'Namaste, Support!' })).toBeVisible();
    await giveConsent(page);
  });
});

test.describe('overview', () => {
  test('shows clear numbers, leaving out test accounts', async ({ page }) => {
    await openPortal(page);
    await expect(page.getByText('1 of 6 families have played today, and 3 may need a hand.')).toBeVisible();
    await expect(tile(page, 'Families')).toHaveText('6');
    await expect(tile(page, 'Played today')).toHaveText('1');
    await expect(tile(page, 'Games played')).toHaveText('10');
    await expect(page.getByText('Leaving out 1 account')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Go / no-go scorecard' })).toBeVisible();
  });

  test('shows how far families have come, also as a table for screen readers', async ({ page }) => {
    await openPortal(page);
    const table = page.locator('table.sr-only', { hasText: 'How far families have come' });
    await expect(table.locator('tr', { hasText: 'Joined' }).locator('td')).toHaveText('6');
    await expect(table.locator('tr', { hasText: 'Confirmed email' }).locator('td')).toHaveText('5');
    await expect(table.locator('tr', { hasText: 'Played Day 1' }).locator('td')).toHaveText('4');
  });

  test('lists who may need a hand, and links to their page', async ({ page }) => {
    await openPortal(page);
    const list = page
      .locator('div')
      .filter({ hasText: /^May need a hand/ })
      .first();
    await expect(list).toContainText('Hasn’t confirmed their email');
    await expect(list).toContainText('Hasn’t played Day 1 yet');
    await expect(list).toContainText('No game for 7 days');
    await page.getByRole('link', { name: /Anu/ }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Anu' })).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText('anu@example.test');
  });

  test('can narrow every number to recruited families', async ({ page }) => {
    await openPortal(page, '/admin/families');
    const sheet = await openFamily(page, 'Meera');
    await sheet.getByRole('button', { name: 'Recruited' }).click();
    await expect(sheet.getByText('Tagged as Recruited.')).toBeVisible();

    await page.goto('/admin');
    await page.getByRole('button', { name: 'Recruited only' }).click();
    await expect(tile(page, 'Families')).toHaveText('1');
    await expect(tile(page, 'Games played')).toHaveText('3');
  });
});

test.describe('families', () => {
  test('shows each child’s progress without their private details', async ({ page }) => {
    await openPortal(page, '/admin/families');
    await expect(page.getByRole('img', { name: 'Chiku: 3 of 20 days played' })).toBeVisible();
    const sheet = await openFamily(page, 'Meera');
    await expect(sheet).toContainText('+919876543210');
    await expect(sheet).toContainText('Last played');

    const shown = await page.content();
    expect(shown).not.toContain(NOTE);
    expect(shown).not.toContain('2023');
    expect(shown).not.toMatch(/happy|levelFit/);
  });

  test('can be searched by name, email, number or child', async ({ page }) => {
    await openPortal(page, '/admin/families');
    const search = page.getByLabel('Search families');
    await expect(page.getByText('7 of 7 families')).toBeVisible();
    for (const [term, name] of [
      ['bablu', 'Sita'],
      ['anu@', 'Anu'],
      ['+9198123', 'Ravi'],
    ] as const) {
      await search.fill(term);
      await expect(page.getByText('1 of 7 families')).toBeVisible();
      await expect(page.getByRole('button', { name: `Open ${name}` })).toBeVisible();
    }
    await search.fill('nobody at all');
    await expect(page.getByText('No families match.')).toBeVisible();
  });

  test('can be filtered', async ({ page }) => {
    await openPortal(page, '/admin/families');
    const main = page.getByRole('main');
    await main.getByRole('button', { name: 'Need a hand' }).click();
    await expect(page.getByText('3 of 7 families')).toBeVisible();
    await main.getByRole('button', { name: 'Quiet' }).click();
    await expect(page.getByRole('button', { name: 'Open Sita' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open Meera' })).toHaveCount(0);
    await main.getByRole('button', { name: 'Test', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Open Founder' })).toBeVisible();
  });

  test('tagging a family as a test takes it out of the numbers', async ({ page }) => {
    await openPortal(page, '/admin/families');
    const sheet = await openFamily(page, 'Noor');
    await sheet.getByRole('button', { name: 'Test' }).click();
    await expect(sheet.getByText('Tagged as Test.')).toBeVisible();
    await page.goto('/admin');
    await expect(tile(page, 'Families')).toHaveText('5');
    await expect(tile(page, 'Games played')).toHaveText('9');
  });

  test('offers the right email for each family, and records sending it', async ({ page }) => {
    await openPortal(page, '/admin/families');
    let sheet = await openFamily(page, 'Anu');
    await expect(sheet.getByRole('button', { name: 'Send a password link' })).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Send a new confirmation email' }).click();
    await expect(
      sheet.getByText('A new confirmation email is on its way to anu@example.test.'),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    sheet = await openFamily(page, 'Meera');
    await expect(sheet.getByRole('button', { name: 'Send a new confirmation email' })).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Send a password link' }).click();
    await expect(sheet.getByText('A password link is on its way to meera@example.test.')).toBeVisible();

    await page.goto('/admin/activity');
    await expect(page.getByText('Sent Anu a new confirmation email')).toBeVisible();
    await expect(page.getByText('Sent Meera a password link')).toBeVisible();
    await expect(page.getByText('Opened the family list').first()).toBeVisible();
  });

  test('a failure explains itself and can be tried again', async ({ page }) => {
    await openPortal(page, '/admin/families');
    const sheet = await openFamily(page, 'Meera');
    await page.evaluate(() => sessionStorage.setItem('playgrow-demo-fail', '1'));
    await sheet.getByRole('button', { name: 'Test' }).click();
    await expect(sheet.getByText('No internet connection. Please try again.')).toBeVisible();
    await page.evaluate(() => sessionStorage.removeItem('playgrow-demo-fail'));
    await sheet.getByRole('button', { name: 'Test' }).click();
    await expect(sheet.getByText('Tagged as Test.')).toBeVisible();
  });

  test('a family without a number has no WhatsApp button', async ({ page }) => {
    await openPortal(page, '/admin/families');
    const sheet = await openFamily(page, 'Noor');
    await expect(sheet).toContainText('Not shared');
    await expect(sheet.getByRole('link', { name: 'Message on WhatsApp' })).toHaveCount(0);
    await expect(sheet.getByRole('link', { name: 'Write an email' })).toBeVisible();
  });
});

test.describe('today’s round', () => {
  const row = (page: Page, name: string) =>
    page
      .getByRole('main')
      .getByRole('listitem')
      .filter({ has: page.getByText(name, { exact: true }) });
  const whatsapp = (page: Page, name: string) => row(page, name).getByRole('link', { name: 'Open WhatsApp' });

  test.beforeEach(async ({ context }) => {
    // The real WhatsApp is never contacted from a test.
    await context.route('https://wa.me/**', (route) => route.fulfill({ status: 200, body: 'WhatsApp' }));
  });

  test('sorts families, leaving out those who played today, tests and anyone without a number', async ({
    page,
  }) => {
    await openPortal(page, '/admin/round');
    await expect(tile(page, 'To message')).toHaveText('3');
    await expect(tile(page, 'No number')).toHaveText('1');
    for (const name of ['Meera', 'Ravi', 'Sita']) await expect(whatsapp(page, name)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Noor' })).toBeVisible();
    await expect(page.getByText('Gita', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Founder', { exact: true })).toHaveCount(0);
  });

  test('suggests a kind message to suit each family, in their language', async ({ page }) => {
    await openPortal(page, '/admin/round');
    await expect(row(page, 'Meera').getByRole('textbox')).toHaveValue(/Chiku’s Day 4 game is ready/);
    await expect(row(page, 'Ravi').getByRole('textbox')).toHaveValue(/Mini ka pehla khel taiyaar hai/);
    await expect(row(page, 'Sita').getByRole('textbox')).toHaveValue(/Hope all is well at home/);
  });

  test('can send the whole game, which always carries its safety line', async ({ page }) => {
    await openPortal(page, '/admin/round');
    await row(page, 'Meera').getByRole('button', { name: 'Whole game' }).click();
    const text = await row(page, 'Meera').getByRole('textbox').inputValue();
    expect(text).toContain('Today’s PlayGrow game');
    expect(text).toContain('⚠ Safety');
    expect(text).not.toContain('[Name]');
  });

  test('opens WhatsApp with the right number and the edited message', async ({ page }) => {
    await openPortal(page, '/admin/round');
    await row(page, 'Meera').getByRole('textbox').fill('Namaste Meera, a small hello from us!');
    const href = await whatsapp(page, 'Meera').getAttribute('href');
    expect(href).toBe(
      `https://wa.me/919876543210?text=${encodeURIComponent('Namaste Meera, a small hello from us!')}`,
    );
  });

  test('moves a family to done, once a day, and records it', async ({ page, context }) => {
    await openPortal(page, '/admin/round');
    const popup = context.waitForEvent('page');
    await whatsapp(page, 'Meera').click();
    await (await popup).close();

    await expect(tile(page, 'Done today')).toHaveText('1');
    await expect(tile(page, 'To message')).toHaveText('2');
    await expect(whatsapp(page, 'Meera')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Done today' })).toBeVisible();

    await page.goto('/admin/activity');
    await expect(page.getByText('Opened WhatsApp for Meera (reminder)')).toBeVisible();
  });

  test('won’t open WhatsApp after 8:30 pm', async ({ page }) => {
    await openPortal(page, '/admin/round', { when: '2026-11-10T21:00:00+05:30' });
    await expect(page.getByText('It’s outside message hours')).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Open WhatsApp' })).toHaveCount(0);
    await expect(row(page, 'Meera').getByRole('button', { name: 'Open WhatsApp' })).toBeDisabled();
  });
});

test.describe('content review', () => {
  test('shows a game’s card and both voice scripts, and keeps a note', async ({ page }) => {
    await openPortal(page, '/admin/content');
    await page.getByRole('searchbox', { name: 'Search games and tips' }).fill('P-B-09');
    await page.getByRole('button', { name: /^P-B-09 / }).click();
    await expect(page.getByRole('heading', { name: '1–10 Number Path', level: 2 })).toBeVisible();
    const voices = page.getByRole('region', { name: 'Voice notes' });
    // The card's own label. Once the recording check finishes, the "Not uploaded yet" notice names the file too.
    await expect(voices.getByText('P-B-09-hi.mp3').first()).toBeVisible();
    await expect(voices.getByText(/Aaj ka khel bahut khaas hai/)).toBeVisible();
    await expect(voices.getByText(/Today's game is extra special/)).toBeVisible();
    // The test site has no recordings.
    await expect(voices.getByText('Not uploaded yet').first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('region', { name: 'What parents read' }).getByText('Safety')).toBeVisible();

    await voices.getByRole('button', { name: 'Note a problem in the Hindi voice note' }).click();
    await page.getByLabel('What’s wrong').fill('“khaas” sounds rushed');
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('button', { name: 'Copy 1 open note' })).toBeVisible();
    await expect(
      page.getByText(/P-B-09 “1–10 Number Path” · Hindi voice \(P-B-09-hi\.mp3\)/).first(),
    ).toBeVisible();
  });

  test('keeps family feedback hidden until five children have played a game', async ({ page }) => {
    await openPortal(page, '/admin/content?item=P-A-01');
    // Four children played Day 1; the founder's test account is left out.
    await expect(page.getByText(/Played 4 times\. Answers appear once 5 children/)).toBeVisible();
    await expect(page.getByText('Loved it')).toHaveCount(0);
    await expect(page.getByText(NOTE)).toHaveCount(0);
  });
});

test.describe('tools and layout', () => {
  test('the export button downloads two anonymous files', async ({ page }) => {
    await openPortal(page, '/admin/tools');
    const downloads: string[] = [];
    page.on('download', (d) => downloads.push(d.suggestedFilename()));
    await page.getByRole('button', { name: 'Export CSV' }).click();
    await expect.poll(() => downloads.length).toBe(2);
    expect(downloads.join()).toContain('playgrow-all-plays');
    expect(downloads.join()).toContain('playgrow-all-surveys');
  });

  test('every section is reachable from the navigation', async ({ page }) => {
    await openPortal(page);
    const nav = page.getByRole('navigation', { name: 'Founder portal' }).locator('visible=true');
    for (const [link, heading] of [
      ['Families', 'Families'],
      [/round/i, 'Today’s round'],
      ['Content', 'Content'],
      ['Tools', 'Tools'],
      ['Activity', 'Activity'],
      ['Overview', 'Pilot at a glance'],
    ] as const) {
      await nav.getByRole('link', { name: link }).click();
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
    }
  });

  test('with real data, no section scrolls sideways', async ({ page }) => {
    await openPortal(page);
    for (const path of [
      '/admin',
      '/admin/families',
      '/admin/round',
      '/admin/content',
      '/admin/tools',
      '/admin/activity',
    ]) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  });
});
