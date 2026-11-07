# PlayGrow — notes for AI assistants

Product context lives in the founders' research set (outside this repo). Rules that the code must keep:

- **Pilot:** 20 days, free, no payments or paywall. Do not add trials, prices or upsells without the founders asking.
- **Taxonomy:** 6 Growth Areas + The Bond (`src/content/areas.ts`). The old "7 domains" are retired.
- **Age bands:** A 24–35, B 36–47, C 48–59, D 60–71 months, fixed at child creation (`src/domain/journey.ts`).
- **Journey rules:** one new day per child per pilot date (the day starts at 3 am IST, see `pilotDate`), days in order, missed days never skip content, replays always allowed. Enforced in both `src/domain/journey.ts` and the `check_play` trigger. Change both together.
- **No dark patterns:** no streaks or streak-loss messages, no comparisons between children, no fake numbers, no guilt copy. Notification test: would a kind grandmother say it?
- **Claims:** no IQ / "smarter child" claims. Show evidence stars honestly; copy must stay within the research claims policy.
- **Data minimisation:** child nickname + birth month/year only. No photos, no full names, no child-level analytics. Events are limited to the list in the migration.
- **Founder portal (`/admin`, founders' decision, 7 Nov 2026):** the one place individual families appear, for support. It may show parent name, email, WhatsApp number, sign-in status, and each child's nickname, age group and days played. It must never show Moment Notes, survey answers, per-child feedback or birth dates. Family data reaches it only through `admin_*` functions that check the caller, and every founder action is logged in `admin_log`. Reports and exports stay anonymous and combined, and leave out founders and families tagged Test.
- **Security:** no secrets in code, no fallback to a production project. Database rules live in `supabase/migrations` with tests in `supabase/schema.test.ts`; add a test for every new policy.
- **Content:** edit `content/scripts/*.md`, run `npm run content`; never hand-edit `src/content/generated`.

Run `npm run check` before committing.
