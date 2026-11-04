import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Logo } from '../components/ui';

// Plain-language notice built from research Doc 09 §2.2 (data inventory).
// Must be reviewed by an Indian privacy lawyer before public launch.
const ROWS = [
  [
    'Your name and email',
    'To sign you in and, later, to send one daily reminder',
    'While your account is open, then deleted within 30 days',
  ],
  [
    'Your consent record',
    'Proof of what you agreed to and when',
    'For the life of the account, and as long as the law requires after',
  ],
  ['Child’s nickname and birth month/year', 'To choose games for their age', 'While your account is open'],
  [
    'Language and reminder time',
    'To show the right voice note and remind you at a good time',
    'While your account is open',
  ],
  [
    'Played days and quick feedback',
    'To open the next game, pick the right level, and improve PlayGrow',
    'While your account is open; only totals are kept after',
  ],
  [
    'Moment Notes',
    'Your private journal. We don’t read them for any other purpose',
    'Until you delete them or your account',
  ],
  [
    'App usage events (e.g. “voice note played”)',
    'To see which features help, at family level only',
    'While your account is open',
  ],
];

export function Privacy() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-2xl px-5 py-6">
      <div className="flex items-center justify-between">
        <Link to="/">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1 text-sm font-semibold text-ink-2"
        >
          <ArrowLeft className="size-4" /> Back
        </button>
      </div>
      <article className="mt-8 space-y-6 text-[15px] leading-relaxed text-ink-2">
        <header>
          <h1 className="text-4xl font-semibold text-ink">Privacy notice</h1>
          <p className="mt-2 text-sm text-ink-3">PlayGrow community pilot · Version 2026-11</p>
        </header>
        <p>
          PlayGrow helps parents play with their young children. The app is used by the parent; children do
          not use it. We collect as little as possible, explain why, and let you take it with you or delete it
          at any time.
        </p>
        <section>
          <h2 className="mb-3 text-2xl font-semibold text-ink">What we keep</h2>
          <div className="overflow-hidden rounded-2xl border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper-2 text-ink">
                <tr>
                  <th className="p-3">Data</th>
                  <th className="p-3">Why</th>
                  <th className="hidden p-3 sm:table-cell">How long</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-card">
                {ROWS.map(([d, w, h]) => (
                  <tr key={d}>
                    <td className="p-3 align-top font-semibold text-ink">{d}</td>
                    <td className="p-3 align-top">
                      {w}
                      <span className="mt-1 block text-ink-3 sm:hidden">{h}</span>
                    </td>
                    <td className="hidden p-3 align-top sm:table-cell">{h}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold text-ink">What we never collect or do</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>No child photos, videos, voice recordings, full names or exact birth dates.</li>
            <li>No ads, no advertising IDs, no third-party trackers, and we never sell data.</li>
            <li>
              No profiling of your child’s behaviour. The only per-child logic is which game comes next.
            </li>
          </ul>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold text-ink">Where it’s stored</h2>
          <p>
            Your account and play data are stored with our database provider (Supabase), encrypted in transit
            and at rest. The app is served by Cloudflare. Each family’s data is protected so no other family
            can ever see it.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold text-ink">Your choices</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong className="text-ink">Download</strong> everything from Family → Your data.
            </li>
            <li>
              <strong className="text-ink">Correct</strong> your name, language and children’s nicknames in
              the Family tab.
            </li>
            <li>
              <strong className="text-ink">Delete</strong> a child or your whole account from the Family tab.
              Deletion is immediate.
            </li>
            <li>
              <strong className="text-ink">Pilot research</strong> is optional. If you said yes, only
              anonymous, combined answers appear in our report, and identifiable survey data is deleted within
              12 months of the pilot ending.
            </li>
          </ul>
        </section>
      </article>
    </div>
  );
}
