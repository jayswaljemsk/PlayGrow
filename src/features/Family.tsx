import { Download, LogOut, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useFamily } from '../app/family';
import { ChildAvatar } from '../components/ChildSwitcher';
import { Button, Card, cx, Field, inputClass, Notice, PageHeader, Sheet } from '../components/ui';
import { getBand } from '../content';
import { type Child, type Language, UserFacingError } from '../data';
import { ChildForm } from './Onboarding';

export function Family() {
  const { profile, account, children: kids, store, refresh } = useFamily();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [language, setLanguage] = useState<Language>(profile?.language ?? 'hi');
  const [reminder, setReminder] = useState(profile?.reminderTime ?? '18:30');
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Child | null>(null);
  const [removing, setRemoving] = useState<Child | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function saveProfile() {
    setBusy(true);
    setSaveError(null);
    try {
      await store.updateProfile({ displayName: name, language, reminderTime: reminder });
      await refresh();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setSaveError(err instanceof UserFacingError ? err.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    const data = await store.exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `playgrow-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Family" title="Your family">
        {account?.email}
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="space-y-6">
          <section>
            <h2 className="mb-3 text-xl font-semibold">Children</h2>
            <ul className="space-y-2">
              {kids.map((c) => {
                const band = getBand(c.band).band;
                return (
                  <li key={c.id}>
                    <Card className="flex items-center gap-3 p-4">
                      <ChildAvatar child={c} />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{c.nickname}</p>
                        <p className="text-sm text-ink-3">
                          {band.name} · {band.months[0]}–{band.months[1]} months
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditing(c)}
                        className="rounded-full p-2 text-ink-3 hover:bg-paper-2"
                        aria-label={`Rename ${c.nickname}`}
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoving(c)}
                        className="rounded-full p-2 text-ink-3 hover:bg-paper-2"
                        aria-label={`Remove ${c.nickname}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </Card>
                  </li>
                );
              })}
            </ul>
            <Button variant="secondary" className="mt-3 w-full" onClick={() => setAdding(true)}>
              <Plus className="size-4" /> Add a child
            </Button>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
              <ShieldCheck className="size-5 text-leaf" /> Your data
            </h2>
            <Card className="divide-y divide-line/70">
              <button
                type="button"
                onClick={download}
                className="flex w-full items-center gap-3 p-4 text-left font-semibold hover:bg-paper-2/60"
              >
                <Download className="size-5 text-neel" /> Download my data
              </button>
              <Link to="/privacy" className="flex items-center gap-3 p-4 font-semibold hover:bg-paper-2/60">
                <ShieldCheck className="size-5 text-neel" /> Privacy notice
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await store.signOut();
                  // Full reload: clears every cached family query from memory.
                  window.location.replace('/');
                }}
                className="flex w-full items-center gap-3 p-4 text-left font-semibold hover:bg-paper-2/60"
              >
                <LogOut className="size-5 text-ink-3" /> Sign out
              </button>
              <button
                type="button"
                onClick={() => setDeleting(true)}
                className="flex w-full items-center gap-3 p-4 text-left font-semibold text-terra hover:bg-terra-soft/60"
              >
                <Trash2 className="size-5" /> Delete my account
              </button>
            </Card>
          </section>
        </div>
        <section>
          <h2 className="mb-3 text-xl font-semibold">You</h2>
          <Card className="space-y-4 p-5">
            <Field label="Your name">
              {(id) => (
                <input
                  id={id}
                  className={inputClass}
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              )}
            </Field>
            <Field label="Voice notes and play lines">
              {(id) => (
                <select
                  id={id}
                  className={inputClass}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                >
                  <option value="hi">Hinglish</option>
                  <option value="en">English</option>
                </select>
              )}
            </Field>
            <Field
              label="Best time for a daily reminder"
              hint="One reminder a day at most, never after 8:30 pm."
            >
              {(id) => (
                <input
                  id={id}
                  type="time"
                  min="06:00"
                  max="20:30"
                  className={inputClass}
                  value={reminder}
                  onChange={(e) => setReminder(e.target.value)}
                />
              )}
            </Field>
            {saveError ? <Notice tone="warn">{saveError}</Notice> : null}
            <Button onClick={saveProfile} busy={busy} disabled={!name.trim()}>
              {saved ? 'Saved ✓' : 'Save'}
            </Button>
          </Card>
        </section>
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a child">
        <ChildForm onDone={() => setAdding(false)} />
      </Sheet>
      {editing ? <RenameSheet child={editing} onClose={() => setEditing(null)} /> : null}
      <RemoveSheet child={removing} onClose={() => setRemoving(null)} />
      <DeleteSheet open={deleting} onClose={() => setDeleting(false)} />
    </div>
  );
}

function RenameSheet({ child, onClose }: { child: Child; onClose: () => void }) {
  const { store, refresh } = useFamily();
  const [name, setName] = useState(child.nickname);
  return (
    <Sheet open onClose={onClose} title="Rename">
      <div className="space-y-4">
        <Field label="Nickname">
          {(id) => (
            <input
              id={id}
              className={inputClass}
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Button
          size="lg"
          disabled={!name.trim()}
          onClick={async () => {
            await store.renameChild(child.id, name);
            await refresh();
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </Sheet>
  );
}

function RemoveSheet({ child, onClose }: { child: Child | null; onClose: () => void }) {
  const { store, refresh, children: kids } = useFamily();
  const last = kids.length === 1;
  return (
    <Sheet open={Boolean(child)} onClose={onClose} title={`Remove ${child?.nickname ?? ''}?`}>
      <div className="space-y-4">
        <p className="text-[15px] leading-relaxed text-ink-2">
          This deletes {child?.nickname}’s profile, played days and Moment Notes. It can’t be undone.
          {last ? ' You’ll be asked to add a child again to keep playing.' : ''}
        </p>
        <Button
          variant="danger"
          size="lg"
          onClick={async () => {
            if (child) await store.removeChild(child.id);
            await refresh();
            onClose();
          }}
        >
          Remove
        </Button>
      </div>
    </Sheet>
  );
}

function DeleteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { store } = useFamily();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Sheet open={open} onClose={onClose} title="Delete your account">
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
        <Button
          variant="danger"
          size="lg"
          busy={busy}
          disabled={typed.trim().toUpperCase() !== 'DELETE'}
          onClick={async () => {
            setBusy(true);
            try {
              await store.deleteAccount();
              // Full reload: clears every cached family query from memory.
              window.location.replace('/');
            } catch (err) {
              setError(err instanceof UserFacingError ? err.message : 'Could not delete. Please try again.');
              setBusy(false);
            }
          }}
        >
          Delete everything
        </Button>
      </div>
    </Sheet>
  );
}
