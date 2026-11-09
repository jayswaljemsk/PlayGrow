import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bell,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  MessageCircle,
  Monitor,
  Moon,
  MoreVertical,
  Pencil,
  Phone,
  Play,
  Plus,
  Share,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  UserRound,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useFamily } from '../app/family';
import { useAppUi } from '../app/ui';
import { ChildAvatar } from '../components/ChildSwitcher';
import { BAD_PHONE, PhoneField } from '../components/PhoneField';
import { PushToggle } from '../components/PushToggle';
import { TOUR_START } from '../components/QuickTour';
import { useShareApp } from '../components/ShareApp';
import {
  Button,
  Card,
  cx,
  Field,
  inputClass,
  Notice,
  PageHeader,
  PasswordInput,
  Sheet,
} from '../components/ui';
import { getBand } from '../content';
import { type Child, type Language, MIN_PASSWORD, UserFacingError } from '../data';
import { SAME_PASSWORD } from '../data/friendlyError';
import { journeyState, PILOT_DAYS } from '../domain/journey';
import { formatName } from '../domain/names';
import { normalizePhone, phoneToDraft } from '../domain/phone';
import { config } from '../lib/env';
import { useInstallPrompt } from '../lib/install';
import { downloadReminder } from '../lib/reminder';
import { getThemeChoice, setThemeChoice, type ThemeChoice } from '../lib/theme';
import { ChildForm } from './Onboarding';

/** The Family tab: a short home page, with one page per topic. */
export function Family() {
  const { section } = useParams();
  if (!section) return <FamilyHome />;
  const page = SECTIONS.find((p) => p.id === section);
  if (!page) return <Navigate to="/family" replace />;
  return <page.Page />;
}

const SECTIONS = [
  { id: 'children', Page: ChildrenPage },
  { id: 'details', Page: DetailsPage },
  { id: 'privacy', Page: PrivacyPage },
  { id: 'help', Page: HelpPage },
  { id: 'account', Page: AccountPage },
] as const;

function FamilyHome() {
  const { profile, account, children: kids, researchOptIn: researchOn } = useFamily();
  const { share, sheet } = useShareApp();
  const language = profile?.language === 'en' ? 'English' : 'Hinglish';
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Family" title="Your family">
        Everything about your family, your settings and help, in one place.
      </PageHeader>

      {/* Who's playing: the parent and the children, one tap from managing them. */}
      <Link
        to="/family/children"
        className="block rounded-3xl border border-line/60 bg-card p-4 shadow-card transition hover:border-neel/40"
      >
        <span className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-neel font-display text-xl font-semibold text-on-neel">
            {(profile?.displayName ?? 'P').slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold">{profile?.displayName}</span>
            <span className="block text-sm break-words text-ink-3">{account?.email}</span>
          </span>
        </span>
        <span className="mt-4 flex items-end gap-4 overflow-hidden">
          {kids.map((c) => (
            <span key={c.id} className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center">
              <ChildAvatar child={c} />
              <span className="w-full truncate text-xs font-semibold text-ink-2">{c.nickname}</span>
            </span>
          ))}
          <span className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center">
            <span className="grid size-10 place-items-center rounded-full border-2 border-dashed border-line text-ink-3">
              <Plus className="size-4" />
            </span>
            <span className="text-xs font-semibold text-ink-3">Add</span>
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1 self-center text-sm font-semibold text-neel">
            Manage <ChevronRight className="size-4" />
          </span>
        </span>
      </Link>

      <Card className="mt-5 divide-y divide-line/70 overflow-hidden">
        <HubRow
          to="/family/details"
          icon={<Bell className="size-4" />}
          title="Reminders & voice"
          description={`${language} voice notes · reminder at ${formatTime(profile?.reminderTime ?? '18:30')}`}
        />
        <HubRow
          to="/family/privacy"
          tone="leaf"
          icon={<ShieldCheck className="size-4" />}
          title="Privacy & your data"
          description={
            researchOn ? 'Pilot research on · download your data' : 'Pilot research off · download your data'
          }
        />
        <HubRow
          to="/family/help"
          icon={<LifeBuoy className="size-4" />}
          title="Help & safety"
          description="WhatsApp, email, or report a safety concern"
        />
        <InstallRow />
        <button type="button" onClick={share} className={rowClass}>
          <RowIcon tone="leaf">
            <Share2 className="size-4" />
          </RowIcon>
          <RowText title="Share PlayGrow" description="Send the link to another parent" />
          <ChevronRight className="size-4 shrink-0 text-ink-3" />
        </button>
        <HubRow
          to="/family/account"
          tone="ink"
          icon={<UserRound className="size-4" />}
          title="Account"
          description="Password, sign out, delete account"
        />
      </Card>
      {sheet}

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold text-ink-2">Appearance</h2>
        <ThemePicker />
      </section>

      <p className="mt-6 text-center text-sm text-ink-3">
        Feeling overwhelmed?{' '}
        <a href="tel:14416" className="tap font-semibold text-neel underline">
          Call Tele-MANAS 14416
        </a>
        , free and 24 hours.
      </p>
    </div>
  );
}

/** Install PlayGrow, or show that it already is, whatever this browser allows. */
function InstallRow() {
  const { installed, installedBefore, iosManual, install } = useInstallPrompt();
  const { toast } = useAppUi();
  const [steps, setSteps] = useState(false);

  if (installed || installedBefore) {
    return (
      <div className={cx(rowClass, 'hover:bg-transparent')}>
        <RowIcon tone="leaf">
          <CheckCircle2 className="size-4" />
        </RowIcon>
        <RowText
          title="App installed"
          description={
            installed
              ? 'You’re using PlayGrow as an app on this phone.'
              : 'Open PlayGrow from your home screen for the full app.'
          }
        />
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        className={rowClass}
        onClick={async () => {
          // Asks the browser at the moment of the tap, so a late install offer still counts.
          const result = await install();
          if (result === null) setSteps(true);
          else if (result) toast('PlayGrow is being added to your home screen');
        }}
      >
        <RowIcon>
          <Smartphone className="size-4" />
        </RowIcon>
        <RowText title="Install the app" description="Opens like an app and works offline. No app store." />
        <ChevronRight className="size-4 shrink-0 text-ink-3" />
      </button>
      <Sheet open={steps} onClose={() => setSteps(false)} title="Install PlayGrow">
        {iosManual ? (
          <ol className="space-y-3 text-[15px] text-ink-2">
            <li className="flex items-center gap-2">
              <span className="font-semibold text-ink">1.</span> Tap <Share className="size-4 text-neel" />{' '}
              Share at the bottom of Safari
            </li>
            <li>
              <span className="font-semibold text-ink">2.</span> Choose{' '}
              <span className="font-semibold text-ink">Add to Home Screen</span>
            </li>
            <li>
              <span className="font-semibold text-ink">3.</span> Tap{' '}
              <span className="font-semibold text-ink">Add</span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-[15px] text-ink-2">
            <li className="flex items-center gap-2">
              <span className="font-semibold text-ink">1.</span> Open your browser’s menu{' '}
              <MoreVertical className="size-4 text-neel" />
            </li>
            <li>
              <span className="font-semibold text-ink">2.</span> Choose{' '}
              <span className="font-semibold text-ink">Install app</span> or{' '}
              <span className="font-semibold text-ink">Add to Home screen</span>
            </li>
            <li>
              <span className="font-semibold text-ink">3.</span> Confirm, and PlayGrow appears with your other
              apps
            </li>
          </ol>
        )}
        <p className="mt-4 text-sm text-ink-3">
          Already on your home screen? Open PlayGrow from there and this will say it’s installed.
        </p>
      </Sheet>
    </>
  );
}

function HubRow({
  to,
  icon,
  title,
  description,
  tone = 'neel',
}: {
  to: string;
  icon: ReactNode;
  title: string;
  description: string;
  tone?: 'neel' | 'leaf' | 'ink';
}) {
  return (
    <Link to={to} className={rowClass}>
      <RowIcon tone={tone}>{icon}</RowIcon>
      <RowText title={title} description={description} />
      <ChevronRight className="size-4 shrink-0 text-ink-3" />
    </Link>
  );
}

const formatTime = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

/** A topic page: a way back to Family, a title, and its content. */
function SubPage({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  // Back to the page they came from when that was Family; otherwise straight to Family.
  const back = () => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (index > 0) navigate(-1);
    else navigate('/family', { replace: true });
  };
  return (
    <div className="mx-auto max-w-2xl">
      <button
        type="button"
        onClick={back}
        className="-ml-2 mb-3 inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-semibold text-ink-2 hover:bg-paper-2"
      >
        <ArrowLeft className="size-4" /> Family
      </button>
      <h1 className="text-[30px] leading-tight font-semibold md:text-4xl">{title}</h1>
      {description ? <p className="mt-1 text-ink-2">{description}</p> : null}
      <div className="mt-6 space-y-8">{children}</div>
    </div>
  );
}

function ChildrenPage() {
  const { children: kids } = useFamily();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Child | null>(null);
  const [removing, setRemoving] = useState<Child | null>(null);
  return (
    <SubPage
      title="Parent & children"
      description="Who plays. Each child gets games made for their age group."
    >
      <ParentCard />
      <section>
        <h2 className="mb-2 font-sans text-sm font-semibold tracking-normal text-ink-2">Children</h2>
        <Card className="divide-y divide-line/70">
          {kids.map((c) => (
            <ChildRow key={c.id} child={c} onEdit={() => setEditing(c)} onRemove={() => setRemoving(c)} />
          ))}
        </Card>
      </section>
      <Button variant="secondary" onClick={() => setAdding(true)}>
        <Plus className="size-4" /> Add a brother or sister
      </Button>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a child">
        <ChildForm onDone={() => setAdding(false)} />
      </Sheet>
      {editing ? <RenameSheet child={editing} onClose={() => setEditing(null)} /> : null}
      <RemoveSheet child={removing} onClose={() => setRemoving(null)} />
    </SubPage>
  );
}

function DetailsPage() {
  return (
    <SubPage title="Reminders & voice" description="Your voice note language, game time and WhatsApp number.">
      <DetailsForm />
    </SubPage>
  );
}

function PrivacyPage() {
  return (
    <SubPage title="Privacy & your data" description="Your data is yours. Take a copy any time.">
      <PrivacyRows />
    </SubPage>
  );
}

function HelpPage() {
  return (
    <SubPage title="Help & safety" description="Real people read every message.">
      <HelpRows />
    </SubPage>
  );
}

function AccountPage() {
  const [deleting, setDeleting] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  return (
    <SubPage title="Account">
      <AccountRows onChangePassword={() => setChangingPassword(true)} />
      <SettingsSection title="Delete account" tone="danger">
        <Card className="border-terra/40 p-5">
          <p className="text-[15px] leading-relaxed text-ink-2">
            Permanently deletes your login, your children’s profiles, every played day and all Moment Notes.
            This can’t be undone.
          </p>
          <Button variant="danger" size="sm" className="mt-4" onClick={() => setDeleting(true)}>
            <Trash2 className="size-4" /> Delete my account
          </Button>
        </Card>
      </SettingsSection>
      <DeleteSheet open={deleting} onClose={() => setDeleting(false)} />
      {changingPassword ? <PasswordSheet onClose={() => setChangingPassword(false)} /> : null}
    </SubPage>
  );
}

/* ------------------------------------------------------------ layout */

function SettingsSection({
  title,
  description,
  action,
  tone,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  tone?: 'danger';
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className={cx('text-xl font-semibold', tone === 'danger' && 'text-terra')}>{title}</h2>
          {description ? <p className="mt-0.5 text-sm text-ink-3">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

const rowClass = 'flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-paper-2/60';

function RowText({ title, description }: { title: string; description?: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-semibold">{title}</span>
      {description ? <span className="block text-sm text-ink-3">{description}</span> : null}
    </span>
  );
}

function RowIcon({ children, tone = 'neel' }: { children: ReactNode; tone?: 'neel' | 'leaf' | 'ink' }) {
  const tones = {
    neel: 'bg-neel-soft text-neel',
    leaf: 'bg-leaf-soft text-leaf',
    ink: 'bg-paper-2 text-ink-2',
  };
  return (
    <span className={cx('grid size-9 shrink-0 place-items-center rounded-xl', tones[tone])}>{children}</span>
  );
}

/* ------------------------------------------------------------ children */

function ChildRow({ child, onEdit, onRemove }: { child: Child; onEdit: () => void; onRemove: () => void }) {
  const { plays, today } = useFamily();
  const band = getBand(child.band).band;
  const s = journeyState(
    plays.filter((p) => p.childId === child.id),
    today,
  );
  return (
    <div className="flex items-center gap-3 px-4 py-4">
      <ChildAvatar child={child} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{child.nickname}</p>
        <p className="text-sm text-ink-3">
          Age {Math.floor(band.months[0] / 12)} · {band.name}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
            <span
              className="block h-full rounded-full bg-leaf"
              style={{ width: `${(s.done / PILOT_DAYS) * 100}%` }}
            />
          </span>
          <span className="shrink-0 text-xs font-semibold text-ink-3 tabular-nums">
            {s.done}/{PILOT_DAYS} days
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={onEdit}
          className="grid size-10 place-items-center rounded-full text-ink-3 transition hover:bg-paper-2 hover:text-ink"
          aria-label={`Edit ${child.nickname}’s nickname`}
          title="Edit nickname"
        >
          <Pencil className="size-4" />
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="grid size-10 place-items-center rounded-full text-ink-3 transition hover:bg-terra-soft hover:text-terra"
          aria-label={`Remove ${child.nickname}`}
          title="Remove child"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ details */

/** The parent's name, with the account email, at the top of Parent & children. */
function ParentCard() {
  const { profile, account, store, refresh } = useFamily();
  const { toast } = useAppUi();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = formatName(name) !== (profile?.displayName ?? '');

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await store.updateProfile({ displayName: formatName(name) });
      await refresh();
      // Show the name as it was saved, or the form would look unsaved.
      setName(formatName(name));
      toast('Your name is saved');
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (dirty && name.trim()) void save();
        }}
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-neel font-display text-lg font-semibold text-on-neel">
            {(profile?.displayName ?? 'P').slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block text-xs text-ink-3">Parent · signed in as</span>
            <span className="block text-sm font-semibold break-words">{account?.email}</span>
          </span>
        </div>
        <Field label="Your name" hint="Used in your greeting and our messages to you.">
          {(id) => (
            <input
              id={id}
              className={inputClass}
              maxLength={60}
              autoComplete="given-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        {error ? <Notice tone="warn">{error}</Notice> : null}
        {dirty ? (
          <div className="flex items-center justify-end gap-3">
            <span className="mr-auto text-xs text-ink-3">Unsaved changes</span>
            <Button variant="ghost" size="sm" onClick={() => setName(profile?.displayName ?? '')}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              busy={busy}
              disabled={!name.trim()}
              className="whitespace-nowrap px-6"
            >
              Save name
            </Button>
          </div>
        ) : null}
      </form>
    </Card>
  );
}

function DetailsForm() {
  const { profile, store, refresh } = useFamily();
  const { toast } = useAppUi();
  const [language, setLanguage] = useState<Language>(profile?.language ?? 'hi');
  const [reminder, setReminder] = useState(profile?.reminderTime ?? '18:30');
  const [phone, setPhone] = useState(() => phoneToDraft(profile?.phone));
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const number = normalizePhone(phone);
  const savedNumber = profile?.phone ?? null;
  const dirty =
    language !== profile?.language || reminder !== profile?.reminderTime || number !== savedNumber;

  async function save() {
    setPhoneError(number === undefined ? BAD_PHONE : null);
    if (number === undefined) return;
    setBusy(true);
    setError(null);
    try {
      await store.updateProfile({
        language,
        reminderTime: reminder,
        ...(number === savedNumber ? {} : { phone: number }),
      });
      await refresh();
      toast('Your settings are saved');
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (dirty) void save();
        }}
      >
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink-2">Voice notes</legend>
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-paper-2 p-1">
            {(
              [
                ['hi', 'Hinglish'],
                ['en', 'English'],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={language === v}
                onClick={() => setLanguage(v)}
                className={cx(
                  'h-10 rounded-xl text-sm font-semibold transition',
                  language === v ? 'bg-card text-ink shadow-card' : 'text-ink-3 hover:text-ink',
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-3">
            Game steps and talk lines stay the same whichever you choose: simple English with easy Hinglish
            lines to say.
          </p>
        </fieldset>

        <Field label="Best time for a game" hint="We use this for your reminder. Please pick before 8:30 pm.">
          {(id) => (
            <input
              id={id}
              type="time"
              min="06:00"
              max="20:30"
              className={cx(inputClass, 'max-w-48')}
              value={reminder}
              onChange={(e) => setReminder(e.target.value)}
            />
          )}
        </Field>

        <PushToggle purpose="parent" />

        <div className="rounded-2xl bg-paper-2/70 p-3">
          <p className="text-sm font-semibold">Or add it to your calendar</p>
          <p className="mt-0.5 text-sm text-ink-3">
            Adds a 20-day reminder to your phone’s calendar at this time. You can delete it any time.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => {
              downloadReminder(reminder);
              store.track('reminder_opened', { source: 'calendar' });
              toast('Open the file to add it to your calendar');
            }}
          >
            <CalendarPlus className="size-4" /> Add to my calendar
          </Button>
        </div>

        <PhoneField value={phone} onChange={setPhone} error={phoneError} />

        {error ? <Notice tone="warn">{error}</Notice> : null}

        <div className="flex items-center justify-end gap-3 border-t border-line/70 pt-4">
          {dirty ? <span className="mr-auto text-xs text-ink-3">Unsaved changes</span> : null}
          {dirty ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setLanguage(profile?.language ?? 'hi');
                setReminder(profile?.reminderTime ?? '18:30');
                setPhone(phoneToDraft(profile?.phone));
                setPhoneError(null);
              }}
            >
              Cancel
            </Button>
          ) : null}
          <Button type="submit" size="sm" busy={busy} disabled={!dirty} className="whitespace-nowrap px-6">
            Save changes
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------ appearance */

const THEMES: [ThemeChoice, string, typeof Sun][] = [
  ['system', 'System default', Monitor],
  ['light', 'Light', Sun],
  ['dark', 'Dark', Moon],
];

function ThemePicker() {
  const [choice, setChoice] = useState<ThemeChoice>(getThemeChoice);
  return (
    <Card className="p-2">
      <fieldset className="grid grid-cols-3 gap-1">
        <legend className="sr-only">Theme</legend>
        {THEMES.map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            aria-pressed={choice === value}
            onClick={() => {
              setChoice(value);
              setThemeChoice(value);
            }}
            className={cx(
              'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 py-2 text-center text-sm font-semibold transition',
              choice === value
                ? 'border-neel bg-neel-soft text-neel'
                : 'border-transparent text-ink-2 hover:bg-paper-2',
            )}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </button>
        ))}
      </fieldset>
    </Card>
  );
}

/* ------------------------------------------------------------ privacy + account */

function PrivacyRows() {
  const { store, researchOptIn, refresh } = useFamily();
  const { toast } = useAppUi();
  const [busy, setBusy] = useState(false);

  async function toggleResearch() {
    setBusy(true);
    try {
      await store.setResearchOptIn(!researchOptIn);
      await refresh();
      toast(researchOptIn ? 'You’re out of the pilot research' : 'Thank you for joining the pilot research');
    } catch (err) {
      toast(err instanceof UserFacingError ? err.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    try {
      const data = await store.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `playgrow-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Your data file is downloading');
    } catch (err) {
      toast(err instanceof UserFacingError ? err.message : 'Could not download. Please try again.');
    }
  }

  return (
    <Card className="divide-y divide-line/70 overflow-hidden">
      <button type="button" onClick={download} className={rowClass}>
        <RowIcon>
          <Download className="size-4" />
        </RowIcon>
        <RowText title="Download my data" description="Everything we store about your family, as one file." />
        <ChevronRight className="size-4 shrink-0 text-ink-3" />
      </button>
      <button
        type="button"
        onClick={toggleResearch}
        disabled={busy}
        role="switch"
        aria-checked={researchOptIn}
        className={rowClass}
      >
        <RowIcon tone="ink">
          <ClipboardList className="size-4" />
        </RowIcon>
        <RowText
          title="Pilot research"
          description={
            researchOptIn
              ? 'On: short surveys, and your anonymous answers count in our report.'
              : 'Off: no surveys, and your answers stay out of our report.'
          }
        />
        <span
          aria-hidden
          className={cx(
            'relative h-6 w-11 shrink-0 rounded-full transition-colors',
            researchOptIn ? 'bg-neel' : 'bg-line',
          )}
        >
          <span
            className={cx(
              'absolute top-0.5 left-0.5 size-5 rounded-full bg-card shadow-card transition-transform',
              researchOptIn && 'translate-x-5',
            )}
          />
        </span>
      </button>
      <Link to="/privacy" className={rowClass}>
        <RowIcon tone="leaf">
          <ShieldCheck className="size-4" />
        </RowIcon>
        <RowText title="Privacy notice" description="What we keep, why, and for how long." />
        <ChevronRight className="size-4 shrink-0 text-ink-3" />
      </Link>
    </Card>
  );
}

/** Support and the incident path required by the pilot plan (Doc 08 §11). */
function HelpRows() {
  const number = config.supportWhatsApp;
  const email = config.supportEmail;
  const wa = (text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
  const mail = (subject: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}`;
  const safetyHref = number
    ? wa('Hi PlayGrow, I want to report a safety concern with a game: ')
    : email
      ? mail('Safety concern with a game')
      : null;
  return (
    <div>
      <Card className="divide-y divide-line/70 overflow-hidden">
        <Link to={TOUR_START} className={rowClass}>
          <RowIcon>
            <Play aria-hidden="true" className="size-4" />
          </RowIcon>
          <RowText title="PlayGrow quick tour" description="See how to open, play and save a game." />
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
        </Link>
        {number ? (
          <a
            href={wa('Hi PlayGrow, I need some help: ')}
            target="_blank"
            rel="noreferrer"
            className={rowClass}
          >
            <RowIcon>
              <MessageCircle className="size-4" />
            </RowIcon>
            <RowText
              title="Message us on WhatsApp"
              description="A real person replies, usually within a day."
            />
            <ChevronRight className="size-4 shrink-0 text-ink-3" />
          </a>
        ) : null}
        {email ? (
          <a href={mail('PlayGrow help')} className={rowClass}>
            <RowIcon>
              <Mail className="size-4" />
            </RowIcon>
            <RowText title="Email us" description={email} />
            <ChevronRight className="size-4 shrink-0 text-ink-3" />
          </a>
        ) : null}
        {safetyHref ? (
          <a
            href={safetyHref}
            target={number ? '_blank' : undefined}
            rel={number ? 'noreferrer' : undefined}
            className={rowClass}
          >
            <RowIcon tone="ink">
              <ShieldAlert className="size-4" />
            </RowIcon>
            <RowText
              title="Report a safety concern"
              description="If anything in a game felt unsafe, tell us right away."
            />
            <ChevronRight className="size-4 shrink-0 text-ink-3" />
          </a>
        ) : null}
        <a href="tel:14416" className={rowClass}>
          <RowIcon tone="leaf">
            <Phone className="size-4" />
          </RowIcon>
          <RowText
            title="Feeling overwhelmed? Call Tele-MANAS"
            description="14416. Free mental health support, 24 hours."
          />
          <ChevronRight className="size-4 shrink-0 text-ink-3" />
        </a>
      </Card>
      <p className="mt-2 text-xs text-ink-3">
        PlayGrow doesn’t give medical advice. If you’re worried about your child’s health or development,
        please talk to your paediatrician.
      </p>
    </div>
  );
}

function AccountRows({ onChangePassword }: { onChangePassword: () => void }) {
  const { store, leaveAccount, account } = useFamily();
  const founder = useQuery({
    queryKey: ['is-admin', account?.id],
    queryFn: () => store.isAdmin(),
    enabled: Boolean(account),
    staleTime: Number.POSITIVE_INFINITY,
  });
  return (
    <Card className="divide-y divide-line/70 overflow-hidden">
      {founder.data ? (
        <Link to="/admin" className={rowClass}>
          <RowIcon>
            <LayoutDashboard className="size-4" />
          </RowIcon>
          <RowText title="Founder portal" description="Pilot numbers, families and messages." />
          <ChevronRight className="size-4 shrink-0 text-ink-3" />
        </Link>
      ) : null}
      <button type="button" onClick={onChangePassword} className={rowClass}>
        <RowIcon tone="ink">
          <KeyRound className="size-4" />
        </RowIcon>
        {account?.googleOnly ? (
          <RowText
            title="Add a password"
            description="You sign in with Google. A password lets you sign in with email too."
          />
        ) : (
          <RowText title="Change password" description="Choose a new password for this account." />
        )}
        <ChevronRight className="size-4 shrink-0 text-ink-3" />
      </button>
      <button type="button" onClick={() => leaveAccount(() => store.signOut())} className={rowClass}>
        <RowIcon tone="ink">
          <LogOut className="size-4" />
        </RowIcon>
        <RowText title="Sign out" description="Your progress stays saved for next time." />
        <ChevronRight className="size-4 shrink-0 text-ink-3" />
      </button>
    </Card>
  );
}

/* ------------------------------------------------------------ sheets */

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const { account } = useFamily();
  return account?.googleOnly ? (
    <AddPasswordSheet onClose={onClose} />
  ) : (
    <ChangePasswordSheet onClose={onClose} />
  );
}

/** A Google account has no current password to confirm, so the email link proves who it is. */
function AddPasswordSheet({ onClose }: { onClose: () => void }) {
  const { store, account } = useFamily();
  const email = account?.email ?? '';
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await store.sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not send the email. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title="Add a password">
      <div className="space-y-4">
        <p className="text-[15px] leading-relaxed text-ink-2">
          You sign in with Google, so you don’t need a password. If you’d like one as well, we’ll email a link
          to <span className="font-semibold break-all">{email}</span> to set it.
        </p>
        {error ? <Notice tone="warn">{error}</Notice> : null}
        {sent ? (
          <Notice tone="ok">The link is on its way. Please check spam too.</Notice>
        ) : (
          <Button size="lg" busy={busy} onClick={send}>
            Email me a link
          </Button>
        )}
      </div>
    </Sheet>
  );
}

function ChangePasswordSheet({ onClose }: { onClose: () => void }) {
  const { store, account } = useFamily();
  const { toast } = useAppUi();
  const email = account?.email ?? '';
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!current) {
      setError('Please type your current password.');
      return;
    }
    if (next.length < MIN_PASSWORD) {
      setError(`Please use at least ${MIN_PASSWORD} characters for your new password.`);
      return;
    }
    if (next === current) {
      setError(SAME_PASSWORD);
      return;
    }
    setBusy(true);
    try {
      await store.changePassword({ currentPassword: current, newPassword: next });
      toast('Your password is changed');
      onClose();
    } catch (err) {
      setError(
        err instanceof UserFacingError ? err.message : 'Could not change your password. Please try again.',
      );
      setBusy(false);
    }
  }

  async function forgot() {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await store.sendPasswordReset(email);
      setInfo(`We sent a reset link to ${email}. Please check spam too.`);
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not send the email. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title="Change your password">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {/* Tells password managers which account this password belongs to. */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <Field label="Current password">
          {(id) => (
            <PasswordInput
              id={id}
              what="current password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          )}
        </Field>
        <Field
          label="New password"
          hint={`At least ${MIN_PASSWORD} characters. A short sentence works well.`}
        >
          {(id) => (
            <PasswordInput
              id={id}
              what="new password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          )}
        </Field>
        <p className="text-sm text-ink-3">
          Any other phone signed in to this account will need the new password.
        </p>
        {error ? <Notice tone="warn">{error}</Notice> : null}
        {info ? <Notice tone="ok">{info}</Notice> : null}
        <Button type="submit" size="lg" busy={busy}>
          Save new password
        </Button>
      </form>
      <button
        type="button"
        onClick={forgot}
        disabled={busy}
        className="tap mt-3 w-full text-center text-sm font-semibold text-ink-3 hover:text-ink"
      >
        Forgot your current password?
      </button>
    </Sheet>
  );
}

function RenameSheet({ child, onClose }: { child: Child; onClose: () => void }) {
  const { store, refresh } = useFamily();
  const { toast } = useAppUi();
  const [name, setName] = useState(child.nickname);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unchanged = formatName(name) === child.nickname;
  return (
    <Sheet open onClose={onClose} title="Edit nickname">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (unchanged || !name.trim()) return;
          setBusy(true);
          setError(null);
          try {
            await store.renameChild(child.id, name);
            await refresh();
            toast('Nickname updated');
            onClose();
          } catch (err) {
            setError(err instanceof UserFacingError ? err.message : 'Could not save. Please try again.');
            setBusy(false);
          }
        }}
      >
        <Field label="Nickname" hint="A pet name is perfect. We don’t need a full name.">
          {(id) => (
            <input
              id={id}
              className={inputClass}
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
        {error ? <Notice tone="warn">{error}</Notice> : null}
        <Button type="submit" size="lg" busy={busy} disabled={unchanged || !name.trim()}>
          Save nickname
        </Button>
      </form>
    </Sheet>
  );
}

function RemoveSheet({ child, onClose }: { child: Child | null; onClose: () => void }) {
  const { store, refresh, children: kids } = useFamily();
  const { toast } = useAppUi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const last = kids.length === 1;
  const close = () => {
    setError(null);
    onClose();
  };
  return (
    <Sheet open={Boolean(child)} onClose={close} title={`Remove ${child?.nickname ?? ''}?`}>
      <div className="space-y-4">
        <p className="text-[15px] leading-relaxed text-ink-2">
          This deletes {child?.nickname}’s profile, played days and Moment Notes. It can’t be undone.
          {last ? ' You’ll be asked to add a child again to keep playing.' : ''}
        </p>
        {error ? <Notice tone="warn">{error}</Notice> : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={close}>
            Keep {child?.nickname}
          </Button>
          <Button
            variant="danger"
            busy={busy}
            onClick={async () => {
              if (!child) return;
              setBusy(true);
              setError(null);
              try {
                await store.removeChild(child.id);
                await refresh();
                toast(`${child.nickname} was removed`);
                onClose();
              } catch (err) {
                setError(
                  err instanceof UserFacingError ? err.message : 'Could not remove. Please try again.',
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            Remove
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

function DeleteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { store, leaveAccount } = useFamily();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Sheet open={open} onClose={onClose} title="Delete your account?">
      <div className="space-y-4">
        <p className="text-[15px] leading-relaxed text-ink-2">
          This permanently deletes your login, your children’s profiles, every played day and all Moment
          Notes. You may want to download your data first.
        </p>
        <Field label="Type DELETE to confirm">
          {(id) => (
            <input
              id={id}
              className={cx(inputClass, 'uppercase')}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
        {error ? <Notice tone="warn">{error}</Notice> : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            busy={busy}
            disabled={typed.trim().toUpperCase() !== 'DELETE'}
            onClick={async () => {
              setBusy(true);
              try {
                await leaveAccount(() => store.deleteAccount());
              } catch (err) {
                setError(
                  err instanceof UserFacingError ? err.message : 'Could not delete. Please try again.',
                );
                setBusy(false);
              }
            }}
          >
            Delete everything
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
