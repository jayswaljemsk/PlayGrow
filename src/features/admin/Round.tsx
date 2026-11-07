import { useMutation } from '@tanstack/react-query';
import { CircleCheck, MessageCircle, Moon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { FullPageSpinner } from '../../app/chrome';
import { useFamily } from '../../app/family';
import { Button, Card, cx, inputClass, Notice } from '../../components/ui';
import { getBand, personalizeGame } from '../../content';
import { type AdminFamily, UserFacingError } from '../../data';
import {
  isQuietHours,
  type MessageKind,
  stillPlaying,
  suggestedMessage,
  todaysRound,
  whatsappLink,
} from '../../domain/families';
import { gameMessage } from '../../domain/messages';
import { PortalHeader } from './AdminApp';
import { clockTime, StageBadge, useAdminFamilies, useAdminRefresh } from './shared';

const KIND_LABEL: Record<MessageKind, string> = {
  welcome: 'Welcome note',
  reminder: 'Short reminder',
  checkin: 'Friendly check-in',
  game: 'Whole game',
};

/** The next game for the family's first child with days left, with its safety line. */
function gameFor(f: AdminFamily): string | null {
  const child = stillPlaying(f)[0];
  if (!child) return null;
  const content = getBand(child.band);
  const game = content.games[child.daysDone];
  return game ? gameMessage(personalizeGame(game, child.nickname), content.band) : null;
}

export function Round() {
  const { today } = useFamily();
  const families = useAdminFamilies();
  const round = todaysRound(families.data ?? [], today);
  const quiet = isQuietHours();

  return (
    <div>
      <PortalHeader title="Today’s round">
        One kind message per family, at most once a day. Tapping opens WhatsApp with the message filled in,
        and you press send there.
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
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3">
            <Count label="To message" value={round.due.length} />
            <Count label="Done today" value={round.done.length} />
            <Count label="No number" value={round.noNumber.length} />
          </div>

          {quiet ? (
            <Notice>
              <span className="flex items-start gap-2">
                <Moon className="mt-0.5 size-4 shrink-0" aria-hidden />
                It’s outside message hours, 6 am to 8:30 pm India time. The list will be ready in the morning.
              </span>
            </Notice>
          ) : null}

          {round.due.length === 0 ? (
            <Card className="p-6 text-center text-ink-3">
              Nobody is waiting for a message right now. Families who played today are left out.
            </Card>
          ) : (
            <ul className="space-y-3">
              {round.due.map((f) => (
                <RoundRow key={f.id} family={f} today={today} blocked={quiet} />
              ))}
            </ul>
          )}

          {round.done.length ? (
            <section>
              <h2 className="mb-2 text-lg font-semibold">Done today</h2>
              <ul className="space-y-1.5">
                {round.done.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 text-sm text-ink-2">
                    <CircleCheck className="size-4 shrink-0 text-leaf" aria-hidden />
                    <span className="truncate">{f.name}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-ink-3">
                This means WhatsApp was opened. Only you can see whether the message was sent.
              </p>
            </section>
          ) : null}

          {round.noNumber.length ? (
            <section>
              <h2 className="mb-2 text-lg font-semibold">Haven’t shared a number</h2>
              <ul className="space-y-1.5">
                {round.noNumber.map((f) => (
                  <li key={f.id} className="text-sm">
                    <Link to={`/admin/families?family=${f.id}`} className="font-semibold text-neel underline">
                      {f.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <p className="font-display text-3xl font-semibold text-neel tabular-nums">{value}</p>
      <p className="text-sm text-ink-2">{label}</p>
    </Card>
  );
}

function RoundRow({ family: f, today, blocked }: { family: AdminFamily; today: string; blocked: boolean }) {
  const { store } = useFamily();
  const refresh = useAdminRefresh();
  const suggestion = suggestedMessage(f, today, window.location.origin);
  const game = gameFor(f);
  const options = (suggestion ? [suggestion.kind] : []) as MessageKind[];
  if (game) options.push('game');
  const [kind, setKind] = useState<MessageKind>(options[0] ?? 'game');
  const [edits, setEdits] = useState<Partial<Record<MessageKind, string>>>({});
  const original = kind === 'game' ? (game ?? '') : (suggestion?.text ?? '');
  const text = edits[kind] ?? original;

  const record = useMutation({
    mutationFn: () => store.adminRecord(f.id, 'whatsapp_opened', kind),
    onSuccess: refresh,
  });

  return (
    <li>
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold">{f.name}</p>
            <p className="text-sm text-ink-3">
              {f.children.map((c) => c.nickname).join(', ')} · best at {clockTime(f.reminderTime)}
            </p>
          </div>
          <StageBadge family={f} today={today} />
        </div>

        {options.length > 1 ? (
          <div className="mt-3 inline-grid grid-cols-2 gap-1 rounded-2xl bg-paper-2 p-1">
            {options.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={kind === o}
                onClick={() => setKind(o)}
                className={cx(
                  'h-9 rounded-xl px-3 text-sm font-semibold whitespace-nowrap transition',
                  kind === o ? 'bg-card text-ink shadow-card' : 'text-ink-3 hover:text-ink',
                )}
              >
                {KIND_LABEL[o]}
              </button>
            ))}
          </div>
        ) : null}

        <label className="mt-3 block">
          <span className="sr-only">Message to {f.name}</span>
          <textarea
            className={cx(inputClass, 'h-28 resize-y py-3 leading-relaxed')}
            value={text}
            onChange={(e) => setEdits((all) => ({ ...all, [kind]: e.target.value }))}
          />
        </label>

        <div className="mt-3 flex justify-end">
          {blocked || !f.phone ? (
            <Button variant="secondary" size="sm" disabled>
              <MessageCircle className="size-4" /> Open WhatsApp
            </Button>
          ) : (
            <a
              href={whatsappLink(f.phone, text)}
              target="_blank"
              rel="noreferrer"
              onClick={() => record.mutate()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-neel px-4 text-sm font-semibold text-on-neel shadow-lift transition hover:brightness-110"
            >
              <MessageCircle className="size-4" /> Open WhatsApp
            </a>
          )}
        </div>
      </Card>
    </li>
  );
}
