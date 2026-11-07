import { execSync } from 'node:child_process';

/**
 * Builds the real production bundle in demo mode, so tests can never reach the
 * live database. `--mode e2e` keeps .env.production.local out of the build, and
 * the separate folder means this build can't be deployed by accident.
 */
export default function globalSetup() {
  execSync('npx vite build --mode e2e --outDir dist-e2e', {
    stdio: 'pipe',
    env: {
      ...process.env,
      VITE_DEMO_MODE: 'true',
      VITE_GOOGLE_SIGNIN: 'true',
      VITE_SUPPORT_WHATSAPP: '910000000000',
      VITE_SUPPORT_EMAIL: 'support@example.test',
    },
  });
}
