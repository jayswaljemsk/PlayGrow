// Phone notifications. Every 5 minutes the Worker asks the database which messages
// are due (push_work decides who gets what, inside the research rules), writes the
// words here, and sends each one with Web Push. It holds no database key: only its
// own token, which can read due messages and forget phones that are gone.
import { buildPushPayload, type VapidKeys } from '@block65/webcrypto-web-push';

export interface PushEnv {
  SUPABASE_URL?: string;
  /** The public key the app ships with; Supabase needs it on every request. */
  SUPABASE_PUBLISHABLE_KEY?: string;
  PUSH_WORKER_TOKEN?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  /** Who push services can contact about these messages, e.g. mailto:team@example.com */
  VAPID_SUBJECT?: string;
}

/** What push_work returns for each phone. */
export type DueMessage = { endpoint: string; p256dh: string; auth: string } & (
  | { kind: 'reminder'; name: string }
  | { kind: 'new_families'; names: string[] }
  | { kind: 'summary'; played: number; joined: number; quiet: number }
  | { kind: 'quiet'; quiet: number }
);

export interface Notice {
  title: string;
  body: string;
  /** Where tapping the notification opens. */
  url: string;
  /** A newer notification with the same tag replaces the older one. */
  tag: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function listNames(names: string[]) {
  const [first = 'A new family', second, ...rest] = names;
  if (!second) return first;
  if (rest.length === 0) return `${first} and ${second}`;
  return `${first}, ${second} and ${plural(rest.length, 'more', 'more')}`;
}

/**
 * The words for each message. Every line must pass the research's test: would a
 * kind, wise grandmother say this to a tired parent? No guilt, no urgency, no streaks.
 */
export function noticeFor(m: DueMessage): Notice {
  switch (m.kind) {
    case 'reminder':
      return {
        title: 'Today’s small game is ready',
        body: `Namaste ${m.name}! Ten minutes together, whenever it suits you. If today is busy, that’s fine: it will wait.`,
        url: '/today?from=reminder',
        tag: 'playgrow-reminder',
      };
    case 'new_families':
      return {
        title: m.names.length === 1 ? 'A new family joined' : 'New families joined',
        body: `${listNames(m.names)} joined the pilot.`,
        url: '/admin/families',
        tag: 'playgrow-new-families',
      };
    case 'summary': {
      const parts = [
        `${plural(m.played, 'family', 'families')} played today`,
        plural(m.joined, 'new sign-up', 'new sign-ups'),
      ];
      if (m.quiet > 0) parts.push(`${m.quiet} quiet for 3+ days`);
      return {
        title: 'Today in the pilot',
        body: `${parts.join(' · ')}.`,
        url: '/admin',
        tag: 'playgrow-summary',
      };
    }
    case 'quiet':
      return {
        title: 'Time for a kind check-in',
        body: `${m.quiet === 1 ? '1 family hasn’t' : `${m.quiet} families haven’t`} played for 3 days or more. A friendly hello might help.`,
        url: '/admin/families',
        tag: 'playgrow-quiet',
      };
  }
}

/** A reminder is useless by tomorrow; founder alerts can wait half a day for a phone to come online. */
const ttlFor = (m: DueMessage) => (m.kind === 'reminder' ? 2 * 60 * 60 : 12 * 60 * 60);

export const pushConfigured = (env: PushEnv) =>
  Boolean(
    env.SUPABASE_URL &&
      env.SUPABASE_PUBLISHABLE_KEY &&
      env.PUSH_WORKER_TOKEN &&
      env.VAPID_PUBLIC_KEY &&
      env.VAPID_PRIVATE_KEY &&
      env.VAPID_SUBJECT,
  );

async function rpc(env: PushEnv, name: string, body: unknown, fetcher: typeof fetch) {
  const res = await fetcher(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY ?? '',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res;
}

export interface PushResult {
  sent: number;
  failed: number;
  gone: number;
}

/** One run: fetch what's due, send it, and forget phones that have unsubscribed. */
export async function runPush(env: PushEnv, fetcher: typeof fetch = fetch): Promise<PushResult> {
  const result: PushResult = { sent: 0, failed: 0, gone: 0 };
  if (!pushConfigured(env)) return result;
  const due = (await (
    await rpc(env, 'push_work', { token: env.PUSH_WORKER_TOKEN }, fetcher)
  ).json()) as DueMessage[];
  const vapid: VapidKeys = {
    subject: env.VAPID_SUBJECT,
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
  };
  const gone: string[] = [];
  await Promise.all(
    due.map(async (m) => {
      try {
        const payload = await buildPushPayload(
          { data: { ...noticeFor(m) }, options: { ttl: ttlFor(m), urgency: 'normal' } },
          { endpoint: m.endpoint, expirationTime: null, keys: { p256dh: m.p256dh, auth: m.auth } },
          vapid,
        );
        const res = await fetcher(m.endpoint, payload);
        // 404 and 410 mean the phone unsubscribed or the app was removed: stop trying it.
        if (res.status === 404 || res.status === 410) gone.push(m.endpoint);
        else if (res.ok) result.sent += 1;
        else {
          result.failed += 1;
          console.warn(`[push] ${m.kind} refused with ${res.status}`);
        }
      } catch (err) {
        result.failed += 1;
        console.warn(`[push] ${m.kind} could not be sent: ${(err as Error).message}`);
      }
    }),
  );
  if (gone.length > 0) {
    await rpc(env, 'push_forget', { token: env.PUSH_WORKER_TOKEN, endpoints: gone }, fetcher);
    result.gone = gone.length;
  }
  return result;
}
