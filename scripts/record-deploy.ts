// Records a finished `npm run deploy` on GitHub, so the repository page lists it
// under Deployments → production with a link to the live app. Needs the GitHub CLI
// (`gh`), signed in. If it can't record, the deploy itself has still succeeded.
import { execFileSync } from 'node:child_process';

export const LIVE_URL = 'https://playgrow.app-devs.workers.dev';
const REPO = 'jayswaljemsk/PlayGrow';

const run = (cmd: string, args: string[], input?: string) =>
  execFileSync(cmd, args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] }).trim();

try {
  const sha = run('git', ['rev-parse', 'HEAD']);
  const dirty = run('git', ['status', '--porcelain', '--untracked-files=no']) !== '';
  const deployment = JSON.parse(
    run(
      'gh',
      ['api', `repos/${REPO}/deployments`, '--method', 'POST', '--input', '-'],
      JSON.stringify({
        ref: sha,
        environment: 'production',
        description: dirty ? 'Deployed with uncommitted changes' : 'Deployed with npm run deploy',
        auto_merge: false,
        required_contexts: [],
        production_environment: true,
      }),
    ),
  ) as { id: number };
  run(
    'gh',
    ['api', `repos/${REPO}/deployments/${deployment.id}/statuses`, '--method', 'POST', '--input', '-'],
    JSON.stringify({ state: 'success', environment_url: LIVE_URL, log_url: LIVE_URL, auto_inactive: true }),
  );
  console.log(`GitHub: recorded production deployment ${deployment.id} of ${sha.slice(0, 7)}`);
} catch (err) {
  console.warn(`GitHub: deployment not recorded (${(err as Error).message.split('\n')[0]})`);
}
