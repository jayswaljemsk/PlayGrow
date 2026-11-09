# Phone notifications

Real phone notifications (Web Push) for parents and founders, within the research rules
(Doc 08 §4, Doc 09 §3).

## What gets sent

| Who | What | When |
|---|---|---|
| Parents who turn it on | “Today’s small game is ready”, one a day | At their game time (Family → Reminders & voice), only on days no child has played yet, never after 8:30 pm, and only while a child has days left |
| Founders who turn it on | New families joined (names) | Within 5 minutes of sign-up |
| | Quiet families (count) | Between 10 am and noon, only if a family hasn’t played for 3+ days |
| | Today in the pilot (played, sign-ups, quiet) | Between 9 and 11 pm |

Founder times use each phone’s own clock. Founders and families tagged Test are left out,
and founder alerts carry names and counts only: never Moment Notes, survey answers or
child details. The words live in `worker/push.ts` and must pass the research’s test: would
a kind, wise grandmother say this to a tired parent?

## How it works

- **The app** (`src/lib/push.ts`, `src/components/PushToggle.tsx`) asks for permission only
  after a tap on “Turn on”, subscribes the phone, and saves it with
  `save_push_subscription()`. On iPhone and iPad this only works once PlayGrow is added to
  the Home Screen (Apple’s rule); the app says so.
- **The database** (`supabase/migrations/20261109010000_push_notifications.sql`) decides
  who is due. `push_work()` returns the due messages and marks them sent, so nothing goes
  out twice.
- **The Worker** (`worker/push.ts`) runs every 5 minutes (`wrangler.jsonc` → `triggers`),
  writes the words, encrypts each message and sends it. It holds no database key, only
  its own token, which can read due messages and forget phones a push service reports
  as gone. Until its secrets are set, it does nothing.
- **The service worker** (`public/sw.js`) shows the notification and opens the right
  page when it’s tapped. A parent’s tap is counted as `reminder_opened` with source `push`.

## One-time setup

1. **Database:** run `supabase/migrations/20261109010000_push_notifications.sql` in the
   Supabase SQL Editor (before pushing the code).
2. **Keys and secrets:** on a computer signed in to Cloudflare (`npx wrangler login`), run
   ```bash
   npm run push:setup
   ```
   It creates the notification keys and the Worker’s token and saves six Worker secrets
   (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY`,
   `VAPID_PRIVATE_KEY`, `PUSH_WORKER_TOKEN`) without printing them.
3. **Let the Worker in:** it prints one line of SQL (a fingerprint of the token, not the
   token). Run that in the Supabase SQL Editor.
4. **Turn it on:** Family → Reminders & voice → Phone notification, or Founder portal →
   Tools → Phone alerts.

Running `npm run push:setup` again refuses, because new keys would stop every phone that
has notifications on. Use `npm run push:setup -- --rotate` only if a key has leaked;
everyone then has to turn notifications on again.

## Checking it

- Cloudflare → Workers → playgrow → Logs shows `[push] sent N, failed N, gone N` after a
  run that sent anything.
- `select purpose, count(*) from push_subscriptions group by purpose;` shows how many
  phones have it on. Opt-outs are a guardrail metric (Doc 01): watch that number.
