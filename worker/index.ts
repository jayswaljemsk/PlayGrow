// Cloudflare Worker: serves the API under /api/*. Everything else is the static
// app (see wrangler.jsonc "assets"). The Worker holds no database secrets: all
// family data goes browser → Supabase, protected by row-level security.
import { Hono } from 'hono';
import { SECURITY_HEADERS } from './headers';
import { type PushEnv, runPush } from './push';

export interface Env extends PushEnv {
  /** Optional R2 bucket for voice notes; unset while audio lives in Supabase Storage. */
  MEDIA?: R2Bucket;
  ASSETS: Fetcher;
}

/** Only our own voice-note naming scheme is served: P-B-09-hi.mp3, ML01-en.mp3 */
export const AUDIO_NAME = /^(P-[A-D]-(0[1-9]|1\d|20)|ML(0[1-9]|1[0-2]))-(hi|en)\.mp3$/;

const app = new Hono<{ Bindings: Env }>();

app.use('*', async (c, next) => {
  await next();
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) c.res.headers.set(k, v);
});

app.get('/api/health', (c) => c.json({ ok: true }, 200, { 'Cache-Control': 'no-store' }));

/** The public half of the notification key, so the app can subscribe. Empty until it's set up. */
app.get('/api/push/key', (c) =>
  c.json({ key: c.env.VAPID_PUBLIC_KEY ?? null }, 200, { 'Cache-Control': 'no-store' }),
);

async function audio(c: { req: { param: (k: string) => string; raw: Request }; env: Env }, head: boolean) {
  const name = c.req.param('name');
  if (!AUDIO_NAME.test(name) || !c.env.MEDIA) return new Response('Not found', { status: 404 });
  const key = `audio/${name}`;
  if (head) {
    const meta = await c.env.MEDIA.head(key);
    if (!meta) return new Response(null, { status: 404 });
    return new Response(null, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(meta.size),
        'Accept-Ranges': 'bytes',
        ETag: meta.httpEtag,
      },
    });
  }
  const obj = await c.env.MEDIA.get(key, { range: c.req.raw.headers, onlyIf: c.req.raw.headers });
  if (!obj) return new Response('Not found', { status: 404 });
  const headers = new Headers({
    'Content-Type': 'audio/mpeg',
    'Cache-Control': 'public, max-age=86400',
    'Accept-Ranges': 'bytes',
    ETag: obj.httpEtag,
  });
  if (!('body' in obj)) return new Response(null, { status: 304, headers });
  const range = obj.range as { offset?: number; length?: number } | undefined;
  if (range && c.req.raw.headers.has('range')) {
    const start = range.offset ?? 0;
    const end = start + (range.length ?? obj.size - start) - 1;
    headers.set('Content-Range', `bytes ${start}-${end}/${obj.size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set('Content-Length', String(obj.size));
  return new Response(obj.body, { headers });
}

app.on('HEAD', '/api/audio/:name', (c) => audio(c, true));
app.get('/api/audio/:name', (c) => audio(c, false));

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

export default {
  fetch: app.fetch,
  // Every 5 minutes (wrangler.jsonc "triggers"): send any notifications that are due.
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      runPush(env).then(
        (r) => {
          if (r.sent || r.failed || r.gone)
            console.log(`[push] sent ${r.sent}, failed ${r.failed}, gone ${r.gone}`);
        },
        (err: Error) => console.error(`[push] run failed: ${err.message}`),
      ),
    );
  },
} satisfies ExportedHandler<Env>;

/** For tests: the HTTP routes on their own. */
export { app };
