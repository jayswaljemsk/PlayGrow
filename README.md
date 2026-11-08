# PlayGrow

**Live app: [playgrow.app-devs.workers.dev](https://playgrow.app-devs.workers.dev)** · 20-day community pilot

One small game a day, with things already in your home. PlayGrow is a mobile-first web app (installable PWA) for parents of children aged 2–5. The parent reads or listens to today's game in about a minute, puts the phone down, and plays.

This repository is the **20-day community pilot** build: free, no payments, 80 games (20 days × 4 age bands), and the pilot features from research Doc 08: voice notes, Phone-Down Mode, 3-tap feedback, Busy Parent SOS, Calm Corner and Moment Notes.

## Stack

| Layer | Choice | Why |
|---|---|---|
| App | React 19 + TypeScript + Vite, React Router, TanStack Query, Tailwind CSS 4 | Fast on low-end Android, works offline, no lock-in |
| Hosting + API | Cloudflare Workers (static assets + a small Hono API) | Free tier, edge near India, zero-egress media |
| Media | Supabase Storage, public `audio` bucket (R2 later, optional) | Voice notes; no extra account needed for the pilot |
| Database + login | Supabase Postgres + Auth (Mumbai region) | Row-level security: one family can never read another's data |
| Quality | Biome (lint/format), Vitest, Playwright + axe, GitHub Actions | Every push is type-checked, linted, unit-tested and run through the real app in a browser |

There are no production keys in the code. The browser talks to Supabase with the public key only; every rule is enforced by the database itself (`supabase/migrations`). The Worker holds no database secrets.

## Quick start (demo mode, no backend)

```bash
npm install
echo VITE_DEMO_MODE=true > .env.development.local
npm run dev
```

Open http://localhost:5173. In demo mode everything is stored in your browser only, which makes it ideal for design work and testing.

## Project layout

```
content/scripts/      Pilot scripts (markdown) — the source of truth for game content
scripts/              Content parser/builder, icon renderer, header writer
src/content/          Content types + generated JSON (built from content/scripts, do not edit)
src/domain/           Pure rules: age bands, 20-day journey, unlocks (unit-tested)
src/data/             Store interface + Supabase and demo implementations
src/features/         Screens: Landing, Auth, Onboarding, Today, Play, Journey, Moments, Family, Privacy, Admin
src/components/       Design system (ui.tsx) + SOS, Calm Corner, voice note, Phone-Down Mode
worker/               Cloudflare Worker API + security headers
e2e/                  Browser tests: parent journeys, accessibility, layout, offline
supabase/migrations/  Database schema, row-level security and pilot rules (tested in supabase/schema.test.ts)
public/               Icons, manifest, service worker, generated _headers
```

## Editing game content

1. Edit the markdown in `content/scripts/` (same format as the research pilot script pack).
2. Run `npm run content`. The parser validates every game (all 20 days per band, safety line, steps, both audio scripts, evidence tag) and fails loudly if anything is missing.
3. Commit both the markdown and the regenerated `src/content/generated/*.json`.

The status line at the top of each band file (`DRAFT` → `REVIEW` → `APPROVED`) should be updated only after the Doc 05 review workflow (ECD expert → safety → language → parent tests).

## Voice notes

Voice notes live in the public `audio` bucket in Supabase Storage (created by `supabase/migrations/20261104010000_audio_bucket.sql`). Upload MP3s in the Supabase dashboard (Storage → audio → Upload), named as in the script pack: `P-B-09-hi.mp3`, `P-B-09-en.mp3`, `ML01-hi.mp3`. Max 2 MB each; the recording guide targets ~300 KB.

The app shows "recording coming soon" (with the readable script) until a file exists. A voice note played once is saved on the phone and replays with no signal.

Later, to cut bandwidth costs, voice notes can move to Cloudflare R2 (see the comment in `wrangler.jsonc`).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server (app + Worker) |
| `npm run check` | Content build, type-check, lint, unit and database tests |
| `npm run e2e` | Browser tests against a demo-mode production build (Brave locally, Chromium in CI). First run in CI style: `npx playwright install chromium` |
| `npm run build` | Production build into `dist/` |
| `npm run deploy` | Build, deploy to Cloudflare by hand, and record it on GitHub as a production deployment. Pushes to `main` deploy on their own once CI passes ([docs/SETUP.md](docs/SETUP.md)) |

Deployment and Supabase setup: see [docs/SETUP.md](docs/SETUP.md). Launch plan and readiness checklist: see [docs/PILOT_ROLLOUT.md](docs/PILOT_ROLLOUT.md).

## Offline behaviour

`public/sw.js` is stamped at build time with the exact list of app files and a version (`scripts/sw-precache.ts`), so one online visit saves every screen. Nothing needs bumping by hand on a deploy.

To test it, stop a real server as `e2e/offline.spec.ts` does. Browser "offline" emulation blocks the page but not the service worker, so it passes even when nothing was saved.
