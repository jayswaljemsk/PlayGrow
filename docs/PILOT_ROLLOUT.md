# Pilot rollout plan

Goal: **launch to pilot families between 16 and 20 Nov 2026** (founders' decision, 7 Nov). Based on research Doc 08 (§8 timeline, §11 readiness checklist) and Doc 09 (§9 governance).

**Decided on 7 Nov:**
- Sign-ups are open: anyone with the link can join, with no invite code.
- The app's day starts at 3 am India time for everyone.
- Launch window is 16–20 Nov. Start small if you can, because it's easier to help a few families well in the first days.
- The pilot runs on `playgrow.app-devs.workers.dev` with no bought domain. A domain and larger hosting come after the pilot results and investment.
- Voice notes use an AI woman's voice, Rina, from Gemini 3.8 Flash TTS (founder's decision, 7 Nov), replacing the research plan's recorded female and male native speakers. A native speaker still checks every file before upload. Check in the end-of-pilot interviews whether fathers and grandfathers felt included.
- Google sign-in is included alongside email (founder's decision, 7 Nov) because it makes joining much easier. Without a domain, Google's screen shows the Supabase address, so the sign-in page tells parents to expect it.

- **Launching without an expert review of the scripts** (founders' decision, replacing the research plan's review step). Claude read all 80 for safety and clarity and fixed what it found ([SCRIPT_CHANGES.md](SCRIPT_CHANGES.md)). The status line in each script file stays DRAFT, because that field records whether the expert review happened.

With no expert review, the safety net is the incident process below, so the **support contact and incident owner must be in place before the first family joins**.

## Who does what

| When | Engineering | Founders |
|---|---|---|
| **6–7 Nov** | ✅ Surveys, offline mode, password reset, late feedback, level suggestions, favourites, calendar reminder, help & safety, Hindi privacy notice, go/no-go dashboard | ✅ New SQL migration run. ✅ `/reset-password` redirect URL added. Send the support WhatsApp number. |
| **8–9 Nov** | ✅ Automated end-to-end tests in CI. ✅ Slow-phone and Slow 3G performance pass. ✅ Founder tool on the dashboard: copy any day's game and keep-aside list for WhatsApp | Send all 80 scripts to the ECD and safety reviewers. Book Hindi and English voice artists. |
| **10–11 Nov** | ✅ Micro-lesson voice notes and a tips library. ✅ Audio file checker on the dashboard. ✅ Branded email templates, ready to apply | Connect real email sending (needs a domain). Record audio; upload as it's approved. |
| **12–13 Nov** | Apply reviewer edits to scripts. Full regression on real Android and iPhone | Founders and 2–3 parent testers use the live app for real. Recruit and screen families. |
| **14–15 Nov** | Fix everything testers find. Freeze changes | Onboarding sessions. Send Week 1 keep-aside list. Set up the WhatsApp community. |
| **16 Nov** | Launch-day monitoring | **Day 1 for the first families.** |

## Readiness checklist (Doc 08 §11)

**App**
- [x] 20 games × 4 levels in the app, validated at build time
- [x] Phone-Down Mode, 3-tap feedback, Busy Parent SOS, Calm Corner, Moment Notes
- [x] Baseline, Day 7, Day 14 and endline surveys
- [x] Founder Portal: go/no-go scorecard, sign-up funnel, per-family status, email controls, one-tap WhatsApp round, Recruited and Test tags, activity log
- [x] Anonymous data export
- [x] Works with poor or no internet: one online visit saves every screen, played voice notes replay, finished games sync later
- [x] Password reset, password change while signed in, data download, account deletion
- [x] Security: per-family database rules with tests, no secrets in code, security headers

**Founders (only you can do these)**
- [x] **All 80 scripts read for safety and clarity** by Claude, with fixes applied. No expert review (founders' decision, 7 Nov).
- [ ] 2–3 parents try a few games for real before launch
- [ ] **Audio recorded** for all scripts in Hindi and English. The app shows the written script until then.
- [ ] Consent form, screener and interview guide finalised
- [x] **Incident owner named:** the founder running the pilot (7 Nov, see below)
- [x] Real email sending connected through Gmail, with the branded templates applied (7 Nov). Limits: Gmail allows 500 emails a day, and Supabase is set to 30 an hour. Supabase warns that Gmail isn't built for app email, so some messages could land in spam. Moving to a sender on your own domain fixes that later.
- [x] A real sign-up email sent and received on live (7 Nov). The first attempts failed with Google's `534 5.7.9` ("Please log in with your web browser") because the app password had been created under a different Google account. The fix was a new app password created on the sending account itself. If sending fails again, read Supabase → Logs → Auth first.
- [ ] A real password-reset email tested end to end
- [x] Google sign-in connected and released (7 Nov), reaching Google's screen on live. Google project under `playgrow.support@gmail.com`, published to production.
- [ ] Google sign-in finished for real with a new Google account and with one that already has an email account
- [ ] Google sign-in tried on a real iPhone from the home-screen icon. Reports conflict on whether it returns to the installed app. If it doesn't, the fallback is email and password there.
- [x] Support contacts in the app: WhatsApp and email
- [ ] Privacy notice reviewed by a lawyer; Hindi version checked by a native reviewer
- [ ] Decision memo template ready

## Safety incident process (draft for your approval)

**Owner:** the founder running the pilot, who watches the support WhatsApp and `playgrow.support@gmail.com`.

1. **Report arrives** through Family → Help & safety, or the support number.
2. **Within 24 hours:** the owner replies to the family and records it in the incident log (date, game, band, what happened, outcome). No child's name in the log.
3. **If a game could hurt a child:** pause it the same day. Edit the script, redeploy (about a minute), and log the change.
4. **Weekly:** review the log. Any incident is reported against H10 (target: zero) and triggers the "Red" review in Doc 08 §7.

Medical emergencies are never handled through PlayGrow: tell the family to call a doctor or emergency services first.

## Data handling (Doc 09 §2.2)

| What | Where | When deleted |
|---|---|---|
| Accounts, children, plays, notes | Supabase (Mumbai), per-family access rules | Immediately when a parent deletes; otherwise when the account closes |
| WhatsApp number (optional) | Supabase, on the parent's profile; founders see it in the portal, never in exports | When the parent removes it or deletes the account |
| Family tags and founder activity log | Supabase, closed tables reached only through founder-checked functions | Tags with the account; log entries stay but stop pointing at a family who leaves |
| Consent records | Supabase | Kept while the law requires |
| Survey answers | Supabase, research opt-ins only | Identifiable answers within 12 months of the pilot ending |
| Copy for offline use | The parent's own phone | On sign-out |
| Exports | Founders' computers; anonymous family codes, no names or notes | Delete after analysis |

**Access:** only founders listed in the `admins` table can open the Founder Portal at `/admin`. It shows individual families for support: parent name, email, WhatsApp number and sign-in status, and each child's nickname, age group and days played. It never shows Moment Notes, survey answers, per-child feedback or birth dates, and every founder action is logged under Activity (Doc 09 §2.1). This goes beyond the research's "aggregate or parent-level" default, by founders' decision on 7 Nov, and the privacy notice says so; include it in the lawyer's review. Reports and exports stay anonymous. Protect the Supabase and Cloudflare accounts with strong passwords and two-factor sign-in.

## Measured speed (live site, 6 Nov)

First visit on a phone-sized screen, with the processor slowed 4× to imitate a budget Android phone.

| Connection | First content | Main content |
|---|---|---|
| Slow 4G (5 runs) | 1.7–2.8s | 3.8–5.1s, median 4.2s |
| Slow 3G (1 run, before font preloading) | 5.1s | 9.1s |
| Repeat visit, Slow 4G (1 run) | 0.6s | 1.1s |

These are lab figures. Check them on a real budget phone during the 12–13 Nov regression.

## Known limits for the pilot

- **Backups:** Supabase's Free plan has no automatic backups. Download the pilot export from the dashboard every week and keep a copy somewhere safe. It holds the anonymous plays and surveys for the report; it can't restore accounts.
- **After the pilot:** a Free project pauses after a week of low activity, keeping its data. Moving to a domain later keeps accounts and progress, because they stay in Supabase, but families sign in again at the new address and reinstall the home-screen icon. Move between pilot cohorts, not in the middle of one.
- **Open sign-ups and sharing:** anyone with the link can join, and the Share button makes that easy, so more unscreened families are likely. Tag each family in the Founder Portal. **Recruited** families can be viewed and exported on their own for investors, and **Test** accounts are left out of every number. Anyone can also use up the limit of 30 emails an hour, which would delay sign-up and reset emails for everyone until the hour passes.
- **WhatsApp numbers** are optional and not verified, so a typing mistake won't be caught. They are saved on the profile, not as a login, so Supabase's Users page keeps showing "-" under Phone. To see them, open Supabase → Table Editor → `profiles`. Use them only for reminders, the game and support, as the privacy notice promises.
- **Reminders** are a calendar event on the parent's phone, plus your WhatsApp messages. Push notifications are not built: they need more infrastructure and don't work on iPhone unless the app is installed.
- **Consent** records a parent's declaration. The verifiable method under DPDP Rule 10 needs a lawyer's advice before core obligations apply (around May 2027).
- **App screens are in English.** Game talk lines and voice notes are Hinglish or English. The privacy notice is in both English and Hindi.
- **H5 is partly measured:** the app counts Phone-Down starts per play, but not time-in-app per play.
- **H9** (price range) is analysed from the survey export, not on the dashboard.
