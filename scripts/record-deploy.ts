// Records a finished deploy on GitHub, so the repository page lists it under
// Deployments → production with a link to the live app. Runs after `npm run deploy`
// on a computer (needs the GitHub CLI, `gh`, signed in) and after the deploy job in
// GitHub Actions (where `gh` uses the run's own token). If it can't record, the
// deploy itself has still succeeded.
import { execFileSync } from 'node:child_process';

export const LIVE_URL = 'https://playgrow.app-devs.workers.dev';

const ci = process.env.GITHUB_ACTIONS === 'true';
const repo = process.env.GITHUB_REPOSITORY || 'jayswaljemsk/PlayGrow';
// In Actions, the log link opens the run that did the deploy.
const runUrl = ci
  ? `${process.env.GITHUB_SERVER_URL}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : LIVE_URL;

const run = (cmd: string, args: string[], input?: string) =>
  execFileSync(cmd, args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] }).trim();

const description = () => {
  if (ci) return 'Deployed by GitHub Actions after CI passed';
  const dirty = run('git', ['status', '--porcelain', '--untracked-files=no']) !== '';
  return dirty ? 'Deployed with uncommitted changes' : 'Deployed with npm run deploy';
};

try {
  const sha = process.env.GITHUB_SHA || run('git', ['rev-parse', 'HEAD']);
  const deployment = JSON.parse(
    run(
      'gh',
      ['api', `repos/${repo}/deployments`, '--method', 'POST', '--input', '-'],
      JSON.stringify({
        ref: sha,
        environment: 'production',
        description: description(),
        auto_merge: false,
        required_contexts: [],
        production_environment: true,
      }),
    ),
  ) as { id: number };
  run(
    'gh',
    ['api', `repos/${repo}/deployments/${deployment.id}/statuses`, '--method', 'POST', '--input', '-'],
    JSON.stringify({ state: 'success', environment_url: LIVE_URL, log_url: runUrl, auto_inactive: true }),
  );
  console.log(`GitHub: recorded production deployment ${deployment.id} of ${sha.slice(0, 7)}`);
} catch (err) {
  const reason = (err as Error).message.split('\n')[0];
  // In Actions this shows as a yellow warning on the run, without failing it.
  console.warn(`${ci ? '::warning::' : ''}GitHub: deployment not recorded (${reason})`);
}
