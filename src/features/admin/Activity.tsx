import { useQuery } from '@tanstack/react-query';
import { FullPageSpinner } from '../../app/chrome';
import { useFamily } from '../../app/family';
import { Card, Notice } from '../../components/ui';
import { type AdminLogEntry, UserFacingError } from '../../data';
import { PortalHeader } from './AdminApp';

function logLine({ action, familyName, detail }: AdminLogEntry): string {
  const who = familyName ?? 'a family who has since left';
  switch (action) {
    case 'viewed_families':
      return 'Opened the family list';
    case 'whatsapp_opened':
      return `Opened WhatsApp for ${who}${detail ? ` (${detail})` : ''}`;
    case 'confirmation_email_sent':
      return `Sent ${who} a new confirmation email`;
    case 'password_email_sent':
      return `Sent ${who} a password link`;
    case 'cohort_changed':
      return `Tagged ${who} as ${detail === 'unsorted' ? 'not sorted' : detail}`;
    default:
      return action;
  }
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

/** The research asks for access to family details to be logged, so founders can answer for it. */
export function Activity() {
  const { store } = useFamily();
  const q = useQuery({ queryKey: ['admin-activity'], queryFn: () => store.adminActivity() });

  return (
    <div>
      <PortalHeader title="Activity">
        What founders have done with family details, newest first. It can’t be edited.
      </PortalHeader>
      {q.error ? (
        <Notice tone="warn">
          {q.error instanceof UserFacingError ? q.error.message : 'Could not load the activity.'}
        </Notice>
      ) : null}
      {q.isPending ? <FullPageSpinner /> : null}
      {q.data ? (
        q.data.length === 0 ? (
          <Card className="p-6 text-center text-ink-3">Nothing yet.</Card>
        ) : (
          <Card className="divide-y divide-line/70">
            {q.data.map((entry) => (
              <div key={`${entry.at}-${entry.action}-${entry.familyName}`} className="px-4 py-3">
                <p className="text-sm font-semibold">{logLine(entry)}</p>
                <p className="truncate text-xs text-ink-3">
                  {when(entry.at)} · {entry.adminEmail ?? 'a former founder'}
                </p>
              </div>
            ))}
          </Card>
        )
      ) : null}
    </div>
  );
}
