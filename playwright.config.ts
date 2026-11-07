import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Locally the tests run in Brave, in a throwaway profile that never touches your
// real browser data. CI has no Brave, so it uses Playwright's Chromium.
const BRAVE = 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe';
const executablePath = !process.env.CI && existsSync(BRAVE) ? BRAVE : undefined;

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  outputDir: './test-results',
  fullyParallel: true,
  // Each worker runs its own browser. Keep laptops usable. GitHub gives private
  // repositories 2 cores, where Playwright's default is a single worker.
  workers: process.env.CI ? 2 : 3,
  forbidOnly: Boolean(process.env.CI),
  // CI machines are slow and shared, so one retry separates a hiccup from a real
  // failure. A test that needed it is still listed as flaky in the run's report.
  retries: process.env.CI ? 1 : 0,
  expect: { timeout: process.env.CI ? 10_000 : 5_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    // Recording every test is slow on CI, so it records only the retry of a failure.
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    launchOptions: { executablePath },
  },
  projects: [
    {
      name: 'phone',
      use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    },
    {
      name: 'tablet',
      testIgnore: 'offline.spec.ts',
      use: { viewport: { width: 768, height: 1024 }, hasTouch: true },
    },
    {
      name: 'desktop',
      testIgnore: 'offline.spec.ts',
      use: { viewport: { width: 1280, height: 800 } },
    },
  ],
});
