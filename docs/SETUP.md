# Setup and deployment

## 1. Supabase (database + login)

1. Create a **new** Supabase project in the **Mumbai (ap-south-1)** region. Do not reuse the old project: its schema, policies and data belong to the retired app.
2. Apply the schema: SQL Editor → run each file in `supabase/migrations/` in order (`…04000000_init.sql`, `…04010000_audio_bucket.sql`, `…06000000_pilot_measurement.sql`, `…07000000_google_first_name.sql`, `…07010000_parent_phone.sql`, then `…07020000_founder_portal.sql`). (Or `supabase link` + `supabase db push` with the Supabase CLI.)
3. Authentication → Providers → Email:
   - Confirm email: **on**
   - Minimum password length: **8** (must match `MIN_PASSWORD` in `src/data/types.ts`)
   - Password requirements: leave empty (length matters more than symbols)
   - Secure email change: on · Secure password change: on · Require current password: off
   - Leaked password protection: on if your plan has it (Pro plan and above)
4. Authentication → URL configuration: set Site URL to your domain and add `https://<your-domain>/welcome` and `https://<your-domain>/family` and `https://<your-domain>/reset-password` as redirect URLs.
5. Authentication → Emails → SMTP Settings: connect a real email sender (e.g. Resend, Amazon SES or Zoho). **Required before any parent can sign up.** Supabase's built-in sender only delivers to the project's own team, at 2 messages an hour, and templates can't be edited without custom SMTP. Afterwards, check Authentication → Rate Limits: Supabase starts custom SMTP at 30 messages an hour.
   Then Authentication → Emails: paste each file from `supabase/email-templates/` into its template, and set these subjects.
   | Template | File | Subject |
   |---|---|---|
   | Confirm signup | `confirm-signup.html` | Confirm your email to join the PlayGrow pilot |
   | Reset password | `reset-password.html` | Choose a new PlayGrow password |
   | Change email address | `change-email.html` | Confirm your new PlayGrow email |

   Send yourself a real sign-up and reset email afterwards, and tap the links.
6. Make yourself a founder (for `/admin`): sign up in the app, then run
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'you@yourdomain.com';
   ```
7. Copy **Project URL** and **publishable key** (Project Settings → API). These are public values.

### Connecting email

Two ways to meet step 5. Both go in Authentication → Emails → SMTP Settings.

| | Gmail (no domain) | Resend (needs a domain) |
|---|---|---|
| Cost | Free | Free plan, plus the cost of a domain |
| Limit | 500 emails a day | 100 a day, 3,000 a month |
| Parents see | your Gmail address | your own domain, more professional |
| Host | `smtp.gmail.com` | shown in Resend's SMTP settings |
| Port | `587` | shown in Resend's SMTP settings |
| Username | the full Gmail address | shown in Resend's SMTP settings |
| Password | a Google app password | a Resend API key |

For Gmail: use a dedicated address rather than a personal one, turn on 2-Step Verification, then create an app password. Only ever paste the password into Supabase. Never put it in chat, in code or in a `.env` file in this repo.

### Connecting Google sign-in

The button stays hidden until `VITE_GOOGLE_SIGNIN=true` is set at build time, so do this first. A button with no provider behind it would lead parents to an error page.

1. [Google Cloud console](https://console.cloud.google.com) → new project → **Google Auth Platform**.
2. **Branding:** app name PlayGrow, support email, developer email. Add `supabase.co` and `app-devs.workers.dev` as authorised domains if asked.
3. **Audience:** External, then **Publish app**. While it says "Testing", only listed test users can sign in.
4. **Data access:** add `openid`. Email and profile are there by default. Add nothing else, because other scopes need Google's review.
5. **Clients → Create client → Web application.**
   - Authorised JavaScript origin: `https://<your-site>`
   - Authorised redirect URI: `https://<project>.supabase.co/auth/v1/callback`, also shown on Supabase's Google provider page
6. Supabase → Authentication → Sign In / Providers → Google: turn on, paste the Client ID and Client Secret. Keep the secret out of chat, code and this repo.
7. Run the `…07000000_google_first_name.sql` migration, or Google parents are greeted as "Parent".
8. Add `VITE_GOOGLE_SIGNIN=true` to `.env.production.local` and deploy.

`/welcome` must be on Supabase's redirect list (step 4 above). Parents with the same email keep one account, because Supabase links them automatically.

## 2. Cloudflare (hosting + media)

A free Cloudflare account is enough; hosting needs no card. (R2 storage does need a card on file, which is why voice notes use Supabase Storage for now.)

```bash
npx wrangler login
```

Create `.env.production.local` (never committed):

```
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_SUPPORT_WHATSAPP=91XXXXXXXXXX
```

Deploy:

```bash
npm run deploy
```

Then in the Cloudflare dashboard → Workers → playgrow → Settings → Domains, add your custom domain.

### Deploying from GitHub instead

Cloudflare dashboard → Workers → playgrow → Settings → Build → connect `jayswaljemsk/PlayGrow`, build command `npm run build`, and add the two `VITE_…` values as **build** variables.

## 3. After the first deploy

**If the address changes:** update the `og:url` and `og:image` tags in `index.html`, because link previews need the full address. Add the new address to Supabase's redirect URLs and to the Google client too.

- Check the headers: `curl -sI https://<your-domain>/` should show `content-security-policy`, `strict-transport-security`, `x-frame-options: DENY`.
- Sign up with a real email, add a child, play Day 1, delete the account, and confirm the rows are gone in Supabase.
- Retire the old Vercel project and the old Supabase project once nothing points at them. The old app's keys were committed in its source: rotate or delete that project.

## Before public launch (from research Doc 09)

- [ ] Indian technology/privacy lawyer reviews the consent flow, privacy notice and data inventory.
- [ ] Choose the DPDP Rule 10 verifiable parental consent method with counsel (the current tick boxes record a declaration, not verification).
- [ ] All 80 scripts pass the review workflow and their status moves from DRAFT.
- [ ] Hindi and English voice notes recorded and uploaded.
- [ ] Daily reminder delivery (push or WhatsApp) built: max one a day, never after 8:30 pm.
