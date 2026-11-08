import { Check, Copy, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, cx, Notice } from '../../components/ui';
import { formatNote, formatNotes, type ReviewNote } from '../../domain/review';
import { copyText, type ReviewNotes } from './reviewNotes';

function useCopy() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return {
    state,
    copy: async (text: string) => {
      const ok = await copyText(text);
      setState(ok ? 'copied' : 'failed');
      setTimeout(() => setState('idle'), 2000);
    },
  };
}

export function NoteRow({
  note,
  notes,
  onOpen,
}: {
  note: ReviewNote;
  notes: ReviewNotes;
  onOpen?: (id: string) => void;
}) {
  const { state, copy } = useCopy();
  return (
    <li className="py-3">
      <p
        className={cx(
          'text-sm leading-relaxed break-words select-text',
          note.done && 'text-ink-3 line-through',
        )}
      >
        {formatNote(note)}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
        {onOpen ? (
          <button type="button" className="tap text-neel" onClick={() => onOpen(note.itemId)}>
            Open {note.itemId}
          </button>
        ) : null}
        <button
          type="button"
          className="tap inline-flex items-center gap-1 text-ink-2"
          onClick={() => copy(formatNote(note))}
        >
          {state === 'copied' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {state === 'copied' ? 'Copied' : state === 'failed' ? 'Couldn’t copy' : 'Copy'}
        </button>
        <button
          type="button"
          className="tap inline-flex items-center gap-1 text-ink-2"
          onClick={() => notes.toggleDone(note.id)}
        >
          {note.done ? <RotateCcw className="size-3.5" /> : <Check className="size-3.5" />}
          {note.done ? 'Reopen' : 'Mark fixed'}
        </button>
        <button
          type="button"
          className="tap inline-flex items-center gap-1 text-ink-3"
          onClick={() => notes.remove(note.id)}
          aria-label={`Delete note on ${note.itemId}`}
        >
          <Trash2 className="size-3.5" /> Delete
        </button>
      </div>
    </li>
  );
}

/** Every note, ready to paste into WhatsApp or a request to fix the scripts. */
export function ReviewNotesCard({ notes, onOpen }: { notes: ReviewNotes; onOpen: (id: string) => void }) {
  const { state, copy } = useCopy();
  const open = notes.notes.filter((n) => !n.done);
  const fixed = notes.notes.length - open.length;

  return (
    <Card className="p-5" as="section">
      <h2 className="text-xl font-semibold">Review notes</h2>
      <p className="mt-1 text-sm text-ink-3">
        Problems you’ve heard or read, kept in this browser only. Copy them into WhatsApp or a fix request:
        nothing is sent anywhere.
      </p>
      {notes.kept ? null : (
        <div className="mt-3">
          <Notice tone="warn">
            This browser won’t keep notes (a private window?). Copy them before you leave.
          </Notice>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={!open.length}
          onClick={() => copy(formatNotes(notes.notes))}
        >
          {state === 'copied' ? <Check className="size-4" /> : <Copy className="size-4" />}
          {state === 'copied'
            ? 'Copied'
            : state === 'failed'
              ? 'Couldn’t copy'
              : `Copy ${open.length} open ${open.length === 1 ? 'note' : 'notes'}`}
        </Button>
        {fixed ? (
          <Button variant="ghost" size="sm" onClick={notes.clearDone}>
            <Trash2 className="size-4" /> Clear {fixed} fixed
          </Button>
        ) : null}
      </div>
      {notes.notes.length ? (
        <ul className="mt-2 max-h-[28rem] divide-y divide-line/70 overflow-y-auto">
          {notes.notes.map((n) => (
            <NoteRow key={n.id} note={n} notes={notes} onOpen={onOpen} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-ink-3">
          No notes yet. Open a game or tip and use “Note a problem” while you listen.
        </p>
      )}
    </Card>
  );
}
