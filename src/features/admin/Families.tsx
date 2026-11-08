import { Mail, MessageCircle, Search, Send } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { FullPageSpinner } from '../../app/chrome';
import { useFamily } from '../../app/family';
import { Button, Card, cx, inputClass, Notice, Sheet } from '../../components/ui';
import { type AdminFamily, type Cohort, UserFacingError } from '../../data';
import { familyStage, needsAHand, whatsappLink } from '../../domain/families';
import { PortalHeader } from './AdminApp';
import {
  ChildRow,
  COHORT_LABELS,
  CohortBadge,
  clockTime,
  StageBadge,
  shortDate,
  useAdminFamilies,
  useAdminRefresh,
} from './shared';

type Filter = 'all' | 'help' | 'playing' | 'quiet' | 'recruited' | 'test';
const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['help', 'Need a hand'],
  ['playing', 'Playing'],
  ['quiet', 'Quiet'],
  ['recruited', 'Recruited'],
  ['test', 'Test'],
];

export function Families() {
  const { today } = useFamily();
  const families = useAdminFamilies();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const all = families.data ?? [];
  const help = new Set(needsAHand(all, today).map((h) => h.family.id));

  const matches = (f: AdminFamily) => {
    const stage = familyStage(f, today);
    if (filter === 'help' && !help.has(f.id)) return false;
    if (filter === 'playing' && stage !== 'playing' && stage !== 'played_today') return false;
    if (filter === 'quiet' && stage !== 'quiet') return false;
    if ((filter === 'recruited' || filter === 'test') && f.cohort !== filter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [f.name, f.email, f.phone ?? '', ...f.children.map((c) => c.nickname)].some((v) =>
      v.toLowerCase().includes(q),
    );
  };
  const shown = all.filter(matches);
  const openId = params.get('family');
  const open = all.find((f) => f.id === openId) ?? null;

  return (
    <div>
      <PortalHeader title="Families">
        Everyone who has joined. For support only: Moment Notes, survey answers and feedback stay private.
      </PortalHeader>
      {families.error ? (
        <Notice tone="warn">
          {families.error instanceof UserFacingError
            ? families.error.message
            : 'Could not load the families.'}
        </Notice>
      ) : null}
      {families.isPending ? <FullPageSpinner /> : null}

      {families.data ? (
        <>
          <div className="relative mb-3">
            <Search className="absolute top-3.5 left-4 size-5 text-ink-3" aria-hidden />
            <input
              type="search"
              aria-label="Search families"
              placeholder="Name, email, number, child"
              className={cx(inputClass, 'pl-12')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={cx(
                  'h-9 shrink-0 rounded-full border px-3.5 text-sm font-semibold transition',
                  filter === value
                    ? 'border-neel bg-neel-soft text-neel'
                    : 'border-line bg-card text-ink-2 hover:bg-paper-2',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <p className="mb-2 text-sm text-ink-3" aria-live="polite">
            {shown.length} of {all.length} {all.length === 1 ? 'family' : 'families'}
          </p>
          {shown.length === 0 ? (
            <Card className="p-6 text-center text-ink-3">No families match.</Card>
          ) : (
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {shown.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    onClick={() => setParams({ family: f.id })}
                    aria-label={`Open ${f.name}`}
                    className="block h-full w-full rounded-3xl border border-line/70 bg-card p-4 text-left shadow-card transition hover:border-neel"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-semibold">{f.name}</span>
                          <CohortBadge cohort={f.cohort} />
                        </span>
                        <span className="block truncate text-sm text-ink-3">{f.email}</span>
                      </span>
                      <StageBadge family={f} today={today} />
                    </span>
                    {f.children.length ? (
                      <span className="mt-3 block space-y-2.5">
                        {f.children.map((c) => (
                          <ChildRow key={c.id} child={c} today={today} />
                        ))}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}

      {open ? <FamilySheet family={open} onClose={() => setParams({})} /> : null}
    </div>
  );
}

const CONTACT_WORDS: Record<string, string> = {
  welcome: 'welcome message',
  reminder: 'reminder',
  checkin: 'check-in',
  game: 'game',
  support: 'support chat',
};

function FamilySheet({ family: f, onClose }: { family: AdminFamily; onClose: () => void }) {
  const { store, today } = useFamily();
  const refresh = useAdminRefresh();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);

  async function act(run: () => Promise<void>, success: string) {
    setBusy(true);
    setNotice(null);
    try {
      await run();
      await refresh();
      setNotice({ tone: 'ok', text: success });
    } catch (err) {
      setNotice({
        tone: 'warn',
        text: err instanceof UserFacingError ? err.message : 'That didn’t work. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  }

  const sendConfirmation = () =>
    act(async () => {
      await store.resendConfirmation(f.email);
      await store.adminRecord(f.id, 'confirmation_email_sent');
    }, `A new confirmation email is on its way to ${f.email}.`);

  const sendPasswordLink = () =>
    act(async () => {
      await store.sendPasswordReset(f.email);
      await store.adminRecord(f.id, 'password_email_sent');
    }, `A password link is on its way to ${f.email}.`);

  const setCohort = (cohort: Cohort) =>
    act(() => store.adminSetCohort(f.id, cohort), `Tagged as ${COHORT_LABELS[cohort]}.`);

  const facts: [string, string][] = [
    ['Joined', shortDate(f.joinedAt)],
    ['Signs in with', f.signInMethods.map((m) => (m === 'google' ? 'Google' : 'Email')).join(' and ') || '–'],
    ['Email confirmed', f.emailConfirmed ? 'Yes' : 'Not yet'],
    ['Consent', f.consented ? 'Given' : 'Not yet'],
    ['Pilot research', f.research ? 'Joined' : 'Not joined'],
    ['Best time', clockTime(f.reminderTime)],
    ['WhatsApp', f.phone ?? 'Not shared'],
  ];

  return (
    <Sheet open onClose={onClose} title={f.name}>
      <div className="space-y-5">
        <div>
          <p className="select-text break-all text-sm text-ink-3">{f.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StageBadge family={f} today={today} />
            {f.isAdmin ? (
              <span className="rounded-full bg-neel-soft px-2 py-0.5 text-[11px] font-semibold text-neel">
                Founder
              </span>
            ) : null}
          </div>
        </div>

        {f.children.length ? (
          <div className="space-y-3 rounded-2xl bg-paper-2/70 p-4">
            {f.children.map((c) => (
              <div key={c.id}>
                <ChildRow child={c} today={today} />
                <p className="mt-1 text-xs text-ink-3">
                  {c.lastPlayedOn ? `Last played ${shortDate(c.lastPlayedOn)}` : 'No games played yet'}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        <dl className="grid select-text grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
          {facts.map(([term, value]) => (
            <div key={term} className="min-w-0">
              <dt className="text-xs text-ink-3">{term}</dt>
              <dd className="font-semibold break-words">{value}</dd>
            </div>
          ))}
        </dl>
        {f.lastContactAt ? (
          <p className="text-sm text-ink-3">
            Last WhatsApp: {CONTACT_WORDS[f.lastContactKind ?? ''] ?? 'message'} opened on{' '}
            {shortDate(f.lastContactAt)}
          </p>
        ) : null}

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink-2">Counts in the results as</legend>
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-paper-2 p-1">
            {(Object.keys(COHORT_LABELS) as Cohort[]).map((cohort) => (
              <button
                key={cohort}
                type="button"
                disabled={busy}
                aria-pressed={f.cohort === cohort}
                onClick={() => setCohort(cohort)}
                className={cx(
                  'h-10 rounded-xl text-sm font-semibold transition',
                  f.cohort === cohort ? 'bg-card text-ink shadow-card' : 'text-ink-3 hover:text-ink',
                )}
              >
                {COHORT_LABELS[cohort]}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-3">Test accounts are left out of all numbers and exports.</p>
        </fieldset>

        {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}

        <div className="grid gap-2 sm:grid-cols-2">
          {f.phone ? (
            <a
              href={whatsappLink(f.phone, `Namaste ${f.name}! `)}
              target="_blank"
              rel="noreferrer"
              onClick={() => {
                void store.adminRecord(f.id, 'whatsapp_opened', 'support').then(refresh);
              }}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-semibold shadow-card transition hover:bg-paper-2"
            >
              <MessageCircle className="size-4" /> Message on WhatsApp
            </a>
          ) : null}
          <a
            href={`mailto:${f.email}`}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-semibold shadow-card transition hover:bg-paper-2"
          >
            <Mail className="size-4" /> Write an email
          </a>
          {f.emailConfirmed ? (
            <Button variant="secondary" busy={busy} onClick={sendPasswordLink} className="text-sm">
              <Send className="size-4" /> Send a password link
            </Button>
          ) : (
            <Button variant="secondary" busy={busy} onClick={sendConfirmation} className="text-sm">
              <Send className="size-4" /> Send a new confirmation email
            </Button>
          )}
        </div>
        <p className="text-xs text-ink-3">
          Emails count towards the limit of 30 an hour. Everything here is recorded in Activity.
        </p>
      </div>
    </Sheet>
  );
}
