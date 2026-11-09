// One-time setup for phone notifications. Run it yourself, signed in to Cloudflare:
//   npm run push:setup             first time
//   npm run push:setup -- --rotate  new keys (every phone must turn notifications on again)
// It creates the notification keys and the Worker's token, saves them as Cloudflare
// Worker secrets without printing them, and prints the one line of SQL that lets the
// Worker read due messages. Nothing secret is written to disk or shown on screen.
import { execSync } from 'node:child_process';
import { webcrypto as crypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const rotate = process.argv.includes('--rotate');

const b64url = (bytes: Uint8Array) =>
  Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function envValue(name: string) {
  const lines = readFileSync(join(ROOT, '.env.production.local'), 'utf8').split(/\r?\n/);
  const value = lines
    .find((l) => l.startsWith(`${name}=`))
    ?.slice(name.length + 1)
    .trim();
  if (!value) throw new Error(`${name} is missing from .env.production.local`);
  return value;
}

/** Saves a Worker secret by piping it to wrangler, so it never appears in the terminal. */
function putSecret(name: string, value: string) {
  execSync(`npx wrangler secret put ${name}`, {
    cwd: ROOT,
    input: value,
    stdio: ['pipe', 'ignore', 'inherit'],
  });
  console.log(`  saved ${name}`);
}

async function main() {
  const existing = execSync('npx wrangler secret list', { cwd: ROOT, encoding: 'utf8' });
  if (existing.includes('VAPID_PUBLIC_KEY') && !rotate) {
    throw new Error(
      'Notifications are already set up. Running this again would stop every phone that has them on. ' +
        'If you really want new keys, run: npm run push:setup -- --rotate',
    );
  }

  const vapid = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
  ])) as crypto.CryptoKeyPair;
  const publicKey = b64url(
    new Uint8Array((await crypto.subtle.exportKey('raw', vapid.publicKey)) as ArrayBuffer),
  );
  const privateKey = ((await crypto.subtle.exportKey('jwk', vapid.privateKey)) as crypto.JsonWebKey).d ?? '';
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = Buffer.from(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)),
  ).toString('hex');

  console.log('Saving Cloudflare Worker secrets:');
  putSecret('SUPABASE_URL', envValue('VITE_SUPABASE_URL'));
  putSecret('SUPABASE_PUBLISHABLE_KEY', envValue('VITE_SUPABASE_PUBLISHABLE_KEY'));
  putSecret('VAPID_SUBJECT', `mailto:${envValue('VITE_SUPPORT_EMAIL')}`);
  putSecret('VAPID_PUBLIC_KEY', publicKey);
  putSecret('VAPID_PRIVATE_KEY', privateKey);
  putSecret('PUSH_WORKER_TOKEN', token);

  console.log(
    '\nLast step: run this in the Supabase SQL Editor (it holds only a fingerprint of the token):\n',
  );
  console.log(
    `insert into public.push_worker (token_sha256) values ('${tokenHash}')\n` +
      '  on conflict (id) do update set token_sha256 = excluded.token_sha256;\n',
  );
  console.log('Then turn notifications on from Family → Reminders & voice, or Founder portal → Tools.');
}

main().catch((err: Error) => {
  console.error(`Stopped: ${err.message}`);
  process.exit(1);
});
