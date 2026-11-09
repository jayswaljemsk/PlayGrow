import { describe, expect, it, vi } from 'vitest';
import { type DueMessage, noticeFor, type PushEnv, runPush } from './push';

const phone = { endpoint: 'https://push.example.test/abc', p256dh: 'x', auth: 'y' };

describe('notification words', () => {
  it('reminds a parent kindly, with no guilt or urgency', () => {
    const n = noticeFor({ ...phone, kind: 'reminder', name: 'Kavya' });
    expect(n.title).toBe('Today’s small game is ready');
    expect(n.body).toContain('Namaste Kavya!');
    expect(n.body).toContain('If today is busy, that’s fine');
    expect(n.url).toBe('/today?from=reminder');
    // Doc 09 §3: no streaks, no "your child is waiting", no pressure.
    for (const word of [/streak/i, /waiting for you/i, /don.t miss/i, /hurry/i, /disappoint/i, /!{2}/]) {
      expect(`${n.title} ${n.body}`).not.toMatch(word);
    }
  });

  it.each([
    [['Lata'], 'A new family joined', 'Lata joined the pilot.'],
    [['Lata', 'Ravi'], 'New families joined', 'Lata and Ravi joined the pilot.'],
    [['Lata', 'Ravi', 'Meera', 'Sita'], 'New families joined', 'Lata, Ravi and 2 more joined the pilot.'],
  ])('names new families for founders: %j', (names, title, body) => {
    expect(noticeFor({ ...phone, kind: 'new_families', names })).toMatchObject({
      title,
      body,
      url: '/admin/families',
    });
  });

  it('sums up the day for founders, mentioning quiet families only when there are some', () => {
    expect(noticeFor({ ...phone, kind: 'summary', played: 1, joined: 0, quiet: 0 }).body).toBe(
      '1 family played today · 0 new sign-ups.',
    );
    expect(noticeFor({ ...phone, kind: 'summary', played: 8, joined: 2, quiet: 3 }).body).toBe(
      '8 families played today · 2 new sign-ups · 3 quiet for 3+ days.',
    );
  });

  it('suggests a kind check-in for quiet families', () => {
    expect(noticeFor({ ...phone, kind: 'quiet', quiet: 1 }).body).toBe(
      '1 family hasn’t played for 3 days or more. A friendly hello might help.',
    );
    expect(noticeFor({ ...phone, kind: 'quiet', quiet: 4 }).body).toContain('4 families haven’t played');
  });
});

describe('sending', () => {
  it('does nothing until every setting is in place', async () => {
    const fetcher = vi.fn();
    expect(await runPush({ SUPABASE_URL: 'https://db.example.test' }, fetcher)).toEqual({
      sent: 0,
      failed: 0,
      gone: 0,
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('sends what is due and forgets phones the push service says are gone', async () => {
    // A real key pair, so the message is genuinely encrypted and signed.
    const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveBits',
    ])) as CryptoKeyPair;
    const raw = async (key: CryptoKey) =>
      new Uint8Array((await crypto.subtle.exportKey('raw', key)) as ArrayBuffer);
    const client = await raw(pair.publicKey);
    const b64url = (b: Uint8Array) =>
      btoa(String.fromCharCode(...b))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    const vapid = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
      'sign',
    ])) as CryptoKeyPair;
    const vapidPublic = b64url(await raw(vapid.publicKey));
    const vapidPrivate = ((await crypto.subtle.exportKey('jwk', vapid.privateKey)) as JsonWebKey).d ?? '';
    const keys = { p256dh: b64url(client), auth: b64url(crypto.getRandomValues(new Uint8Array(16))) };

    const due: DueMessage[] = [
      { endpoint: 'https://push.example.test/ok', ...keys, kind: 'reminder', name: 'Kavya' },
      { endpoint: 'https://push.example.test/gone', ...keys, kind: 'quiet', quiet: 2 },
    ];
    const calls: { url: string; body?: unknown }[] = [];
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, body: init?.body });
      if (url.endsWith('/rpc/push_work')) return Response.json(due);
      if (url.endsWith('/rpc/push_forget')) return new Response(null, { status: 204 });
      return new Response(null, { status: url.endsWith('/gone') ? 410 : 201 });
    }) as unknown as typeof fetch;
    const env: PushEnv = {
      SUPABASE_URL: 'https://db.example.test',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      PUSH_WORKER_TOKEN: 'worker-token',
      VAPID_PUBLIC_KEY: vapidPublic,
      VAPID_PRIVATE_KEY: vapidPrivate,
      VAPID_SUBJECT: 'mailto:team@example.test',
    };

    expect(await runPush(env, fetcher)).toEqual({ sent: 1, failed: 0, gone: 1 });
    expect(calls[0]).toEqual({
      url: 'https://db.example.test/rest/v1/rpc/push_work',
      body: JSON.stringify({ token: 'worker-token' }),
    });
    const forget = calls.find((c) => c.url.endsWith('/rpc/push_forget'));
    expect(JSON.parse(String(forget?.body))).toEqual({
      token: 'worker-token',
      endpoints: ['https://push.example.test/gone'],
    });
  });
});
