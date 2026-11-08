import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, Flag, TriangleAlert } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { useFamily } from '../../app/family';
import {
  AreaChip,
  Button,
  Card,
  cx,
  EvidenceStars,
  evidenceText,
  inputClass,
  Md,
  Notice,
} from '../../components/ui';
import { getBand, getMicroLesson } from '../../content';
import type { Game, MicroLesson } from '../../content/types';
import { NotSetUpError, type ResultScope, UserFacingError } from '../../data';
import { type AudioCheckResult, type AudioLanguage, MAX_AUDIO_BYTES } from '../../domain/audio';
import { MIN_SAMPLE } from '../../domain/pilot';
import {
  audioFileFor,
  clock,
  type GameFeedback,
  type LanguageView,
  languagesIn,
  NOTE_TOPICS,
  type NoteTopic,
  type ReviewItem,
  scriptFor,
} from '../../domain/review';
import { NoteRow } from './ReviewNotesCard';
import type { ReviewNotes } from './reviewNotes';
import { ScopeSwitch } from './shared';
import { audioUrl } from './voiceInventory';

export const LANG_LABEL: Record<AudioLanguage, string> = { hi: 'Hindi', en: 'English' };
export const GAME_FEEDBACK_SQL = 'supabase/migrations/20261108010000_game_feedback.sql';

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

export function ContentDetail({
  item,
  language,
  check,
  notes,
  position,
  onMove,
  onOpen,
  onBack,
}: {
  item: ReviewItem;
  language: LanguageView;
  check: (file: string) => AudioCheckResult | undefined;
  notes: ReviewNotes;
  position: { index: number; total: number } | null;
  onMove: (step: 1 | -1) => void;
  onOpen: (id: string) => void;
  onBack: () => void;
}) {
  const players = useRef<Partial<Record<AudioLanguage, HTMLAudioElement | null>>>({});
  const [noteFor, setNoteFor] = useState<{ lang: AudioLanguage | null; at: number | null } | null>(null);
  const itemNotes = notes.notes.filter((n) => n.itemId === item.id);

  const startNote = (lang: AudioLanguage | null) => {
    const time = lang ? (players.current[lang]?.currentTime ?? 0) : 0;
    setNoteFor({ lang, at: time > 0 ? time : null });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="tap inline-flex items-center gap-1.5 text-sm font-semibold text-neel lg:hidden"
        >
          <ArrowLeft className="size-4" /> All content
        </button>
        {position ? (
          <div className="ml-auto flex items-center gap-2">
            <span className="text-sm text-ink-3 tabular-nums">
              {position.index + 1} of {position.total}
            </span>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Previous"
              disabled={position.index === 0}
              onClick={() => onMove(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Next"
              disabled={position.index >= position.total - 1}
              onClick={() => onMove(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        ) : null}
      </div>

      {item.kind === 'game' ? <GameHeader game={item.game} /> : <LessonHeader lesson={item.lesson} />}

      <section aria-label="Voice notes" className="space-y-3">
        <h3 className="text-lg font-semibold">Voice notes</h3>
        {languagesIn(language).map((lang) => (
          <VoicePlayer
            key={`${item.id}-${lang}`}
            item={item}
            lang={lang}
            result={check(audioFileFor(item, lang))}
            audioRef={(el) => {
              players.current[lang] = el;
            }}
            onPlay={() => {
              for (const [other, el] of Object.entries(players.current)) if (other !== lang) el?.pause();
            }}
            onNote={() => startNote(lang)}
          />
        ))}
      </section>

      {item.kind === 'game' ? (
        <GameCard game={item.game} onOpen={onOpen} />
      ) : (
        <LessonCard lesson={item.lesson} onOpen={onOpen} />
      )}

      {item.kind === 'game' ? <FamilyFeedback gameId={item.id} /> : null}

      <Card className="p-5" as="section">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">Review notes for {item.id}</h3>
          {noteFor ? null : (
            <Button variant="secondary" size="sm" onClick={() => startNote(null)}>
              <Flag className="size-4" /> Note a problem
            </Button>
          )}
        </div>
        {noteFor ? (
          <NoteForm
            key={`${item.id}-${noteFor.lang}-${noteFor.at}`}
            item={item}
            start={noteFor}
            notes={notes}
            onDone={() => setNoteFor(null)}
          />
        ) : null}
        {itemNotes.length ? (
          <ul className="mt-3 divide-y divide-line/70">
            {itemNotes.map((n) => (
              <NoteRow key={n.id} note={n} notes={notes} />
            ))}
          </ul>
        ) : noteFor ? null : (
          <p className="mt-2 text-sm text-ink-3">Nothing noted yet.</p>
        )}
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------------- Headers */

function GameHeader({ game }: { game: Game }) {
  const band = getBand(game.band).band;
  return (
    <header className="space-y-2">
      <p className="text-sm font-semibold text-ink-3">
        <span className="font-mono">{game.id}</span> · {band.name} ({band.months[0]}–{band.months[1]} months)
        · Day {game.day}
        {game.dayKind ? ` · ${game.dayKind}` : ''}
        {game.libraryId ? ` · ${game.libraryId}` : ''}
      </p>
      <h2 className="text-3xl font-semibold">
        {game.emoji ? <span aria-hidden>{game.emoji} </span> : null}
        {game.title}
      </h2>
      {game.titleLocal ? <p className="text-ink-2">{game.titleLocal}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <AreaChip area={game.area} />
        {game.secondaryAreas.map((a) => (
          <AreaChip key={a} area={a} />
        ))}
        <span className="rounded-full bg-paper-2 px-2.5 py-1 text-xs font-semibold text-ink-2">
          {game.duration}
        </span>
      </div>
    </header>
  );
}

function LessonHeader({ lesson }: { lesson: MicroLesson }) {
  return (
    <header className="space-y-2">
      <p className="text-sm font-semibold text-ink-3">
        <span className="font-mono">{lesson.id}</span> · Parent tip · shown on Day {lesson.day}
      </p>
      <h2 className="text-3xl font-semibold">{lesson.title}</h2>
    </header>
  );
}

/* ------------------------------------------------------------ Voice player */

function VoicePlayer({
  item,
  lang,
  result,
  audioRef,
  onPlay,
  onNote,
}: {
  item: ReviewItem;
  lang: AudioLanguage;
  result: AudioCheckResult | undefined;
  audioRef: (el: HTMLAudioElement | null) => void;
  onPlay: () => void;
  onNote: () => void;
}) {
  const file = audioFileFor(item, lang);
  const script = scriptFor(item, lang);
  const [playFailed, setPlayFailed] = useState(false);
  const missing = result?.found === false;
  const tooBig = result?.found && result.bytes !== null && result.bytes > MAX_AUDIO_BYTES;

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{LANG_LABEL[lang]}</p>
          <p className="truncate font-mono text-xs text-ink-3">{file}</p>
        </div>
        <FileBadge result={result} />
      </div>

      {missing ? (
        <div className="mt-3">
          <Notice>
            Not uploaded yet. Parents see this written script instead until <code>{file}</code> is in the
            audio bucket.
          </Notice>
        </div>
      ) : (
        // biome-ignore lint/a11y/useMediaCaption: the full script is printed right below the player
        <audio
          ref={audioRef}
          src={audioUrl(file)}
          controls
          preload="metadata"
          onPlay={() => {
            setPlayFailed(false);
            onPlay();
          }}
          onError={() => setPlayFailed(true)}
          className="mt-3 w-full"
          aria-label={`${LANG_LABEL[lang]} voice note for ${item.id}`}
        />
      )}
      {playFailed && !missing ? (
        <p className="mt-2 text-sm text-terra">This file wouldn’t play. It may be missing or damaged.</p>
      ) : null}
      {tooBig ? (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-terra">
          <TriangleAlert className="size-4" aria-hidden /> Over the 2 MB limit: slow on a weak connection.
        </p>
      ) : null}

      <div className="mt-3 rounded-2xl bg-paper-2/70 p-3">
        <p className="mb-1 text-xs font-semibold tracking-wide text-ink-3 uppercase">Spoken script</p>
        {script ? (
          <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-2 select-text" lang={lang}>
            {script}
          </p>
        ) : (
          <p className="text-sm text-ink-3">No spoken script written yet.</p>
        )}
      </div>
      <button type="button" onClick={onNote} className="tap mt-2 text-sm font-semibold text-neel">
        Note a problem in the {LANG_LABEL[lang]} voice note
      </button>
    </Card>
  );
}

export function FileBadge({ result }: { result: AudioCheckResult | undefined }) {
  const [label, cls] =
    result === undefined
      ? ['Checking…', 'bg-paper-2 text-ink-3']
      : result.found === null
        ? ['Couldn’t check', 'bg-paper-2 text-ink-2']
        : result.found
          ? [`Uploaded${result.bytes ? ` · ${megabytes(result.bytes)}` : ''}`, 'bg-leaf-soft text-leaf']
          : ['Not uploaded yet', 'bg-terra-soft text-terra'];
  return (
    <span className={cx('rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap', cls)}>
      {label}
    </span>
  );
}

/* ------------------------------------------------------------- Card text */

function Block({ title, children, tone }: { title: string; children: ReactNode; tone?: 'warn' }) {
  return (
    <div className={cx('rounded-2xl p-4', tone === 'warn' ? 'bg-terra-soft' : 'bg-paper-2/70')}>
      <p className="mb-1.5 text-xs font-semibold tracking-wide text-ink-3 uppercase">{title}</p>
      <div className="text-[15px] leading-relaxed text-ink-2 select-text">{children}</div>
    </div>
  );
}

const Text = ({ text }: { text: string }) => <Md text={text} />;

function GameCard({ game, onOpen }: { game: Game; onOpen: (id: string) => void }) {
  const lesson = getMicroLesson(game.microLesson);
  return (
    <section aria-label="What parents read" className="space-y-3">
      <h3 className="text-lg font-semibold">What parents read</h3>
      <Block title="You’ll need">
        <Text text={game.materials} />
      </Block>
      {game.setup ? (
        <Block title="Setup">
          <Text text={game.setup} />
        </Block>
      ) : null}
      <Block title="Steps">
        <ol className="list-decimal space-y-1.5 pl-5">
          {game.steps.map((s) => (
            <li key={s}>
              <Text text={s} />
            </li>
          ))}
        </ol>
      </Block>
      {game.sayThis.length ? (
        <Block title="Say this">
          <ul className="list-disc space-y-1.5 pl-5">
            {game.sayThis.map((s) => (
              <li key={s}>
                <Text text={s} />
              </li>
            ))}
          </ul>
        </Block>
      ) : null}
      {game.easier || game.harder ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {game.easier ? (
            <Block title="Make it easier">
              <Text text={game.easier} />
            </Block>
          ) : null}
          {game.harder ? (
            <Block title="Make it harder">
              <Text text={game.harder} />
            </Block>
          ) : null}
        </div>
      ) : null}
      {game.extras.map((x) => (
        <Block key={x.label} title={x.label}>
          {x.text ? <Text text={x.text} /> : null}
          {x.items.length ? (
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {x.items.map((i) => (
                <li key={i}>
                  <Text text={i} />
                </li>
              ))}
            </ul>
          ) : null}
        </Block>
      ))}
      {game.notice ? (
        <Block title="Notice">
          <Text text={game.notice} />
        </Block>
      ) : null}
      <Block title="Safety" tone="warn">
        <Text text={game.safety} />
      </Block>
      {game.inclusion ? (
        <Block title="Every child can play">
          <Text text={game.inclusion} />
        </Block>
      ) : null}
      {game.bonus ? (
        <Block title="Bonus moment">
          <Text text={game.bonus} />
        </Block>
      ) : null}
      <Block title="Why it works">
        <Text text={game.why} />
      </Block>
      <Block title="Evidence">
        <span className="flex flex-wrap items-center gap-2">
          <span aria-hidden>
            <EvidenceStars level={game.evidence} note={game.evidenceNote} />
          </span>
          <span>{evidenceText(game.evidence)}</span>
        </span>
        {game.evidenceNote ? <p className="mt-1 text-sm">Note: {game.evidenceNote}</p> : null}
        {game.skills.length ? <p className="mt-1 text-sm">Skills: {game.skills.join(', ')}</p> : null}
      </Block>
      <Block title="Parent tip after playing">
        {lesson ? (
          <button
            type="button"
            onClick={() => onOpen(lesson.id)}
            className="font-semibold text-neel underline"
          >
            {lesson.id}: {lesson.title}
          </button>
        ) : (
          'None on this day.'
        )}
      </Block>
    </section>
  );
}

function LessonCard({ lesson, onOpen }: { lesson: MicroLesson; onOpen: (id: string) => void }) {
  const games = (['A', 'B', 'C', 'D'] as const)
    .flatMap((b) => getBand(b).games)
    .filter((g) => g.microLesson === lesson.id);
  return (
    <section aria-label="What parents read" className="space-y-3">
      <h3 className="text-lg font-semibold">What parents read</h3>
      <Block title="Headline (Hindi)">
        <span lang="hi">{lesson.lineHi}</span>
      </Block>
      <Block title="Tip">
        <Text text={lesson.body} />
      </Block>
      <Block title="Shown after">
        {games.length ? (
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            {games.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onOpen(g.id)}
                className="font-mono text-sm font-semibold text-neel underline"
              >
                {g.id}
              </button>
            ))}
          </span>
        ) : (
          `Day ${lesson.day}, in every age group.`
        )}
      </Block>
    </section>
  );
}

/* --------------------------------------------------------- Family feedback */

function FamilyFeedback({ gameId }: { gameId: string }) {
  const { store } = useFamily();
  const [scope, setScope] = useState<ResultScope>('all');
  const q = useQuery({
    queryKey: ['game-feedback', scope],
    queryFn: () => store.pilotGameFeedback(scope),
    retry: false,
    staleTime: 60_000,
  });
  const f: GameFeedback | undefined = q.data?.[gameId];

  return (
    <Card className="p-5" as="section">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">What families said</h3>
          <p className="text-sm text-ink-3">Combined answers from the 15-second check after play.</p>
        </div>
        <ScopeSwitch value={scope} onChange={setScope} />
      </div>
      <div className="mt-4">
        {q.error ? (
          <Notice tone="warn">
            {q.error instanceof NotSetUpError ? (
              <>
                This needs a one-time database update. Run the SQL in <code>{GAME_FEEDBACK_SQL}</code> in the
                Supabase SQL editor.
              </>
            ) : q.error instanceof UserFacingError ? (
              q.error.message
            ) : (
              'Could not load the feedback.'
            )}
          </Notice>
        ) : q.isPending ? (
          <p className="text-sm text-ink-3">Loading…</p>
        ) : !f ? (
          <p className="text-sm text-ink-3">No family has played this game yet.</p>
        ) : f.happy === undefined ? (
          <p className="text-sm text-ink-3">
            Played {f.plays} {f.plays === 1 ? 'time' : 'times'}. Answers appear once {MIN_SAMPLE} children
            have played it, so no single family’s answers can be picked out.
          </p>
        ) : (
          <FeedbackNumbers f={f} />
        )}
      </div>
    </Card>
  );
}

function FeedbackNumbers({ f }: { f: GameFeedback }) {
  const groups: { title: string; rows: [string, number][] }[] = [
    {
      title: 'Child enjoyed?',
      rows: [
        ['😀 Loved it', f.happy ?? 0],
        ['😐 It was okay', f.neutral ?? 0],
        ['☹️ Not really', f.sad ?? 0],
      ],
    },
    {
      title: 'Level',
      rows: [
        ['😴 Too easy', f.easy ?? 0],
        ['😊 Just right', f.right ?? 0],
        ['😣 Too hard', f.hard ?? 0],
      ],
    },
  ];
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        Played {f.plays} times{f.short ? `, ${f.short} as the 5-minute version` : ''}.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {groups.map((g) => {
          const answered = g.rows.reduce((a, [, n]) => a + n, 0);
          return (
            <div key={g.title}>
              <p className="mb-2 text-sm font-semibold">
                {g.title} <span className="font-normal text-ink-3">({answered} answered)</span>
              </p>
              <ul className="space-y-1.5">
                {g.rows.map(([label, n]) => (
                  <li key={label} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-2 text-sm">
                    <span className="truncate">{label}</span>
                    <span className="h-2 rounded-full bg-line">
                      <span
                        className="block h-2 rounded-full bg-neel"
                        style={{ width: answered ? `${(n / answered) * 100}%` : 0 }}
                      />
                    </span>
                    <span className="text-right tabular-nums">{n}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Note form */

function NoteForm({
  item,
  start,
  notes,
  onDone,
}: {
  item: ReviewItem;
  start: { lang: AudioLanguage | null; at: number | null };
  notes: ReviewNotes;
  onDone: () => void;
}) {
  const [part, setPart] = useState<AudioLanguage | 'card'>(start.lang ?? 'card');
  const [topic, setTopic] = useState<NoteTopic>(start.lang ? 'Pronunciation' : 'Card text');
  const [at, setAt] = useState(start.at !== null ? clock(start.at) : '');
  const [text, setText] = useState('');
  const atSeconds = /^\d{1,2}:\d{2}$/.test(at.trim())
    ? at
        .trim()
        .split(':')
        .reduce((total, piece) => total * 60 + Number(piece), 0)
    : null;

  return (
    <form
      className="mt-4 space-y-3 rounded-2xl bg-paper-2/70 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        const lang = part === 'card' ? null : part;
        notes.add({
          itemId: item.id,
          itemTitle: item.title,
          lang,
          file: lang ? audioFileFor(item, lang) : null,
          at: lang ? atSeconds : null,
          topic,
          text: text.trim(),
        });
        onDone();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-semibold text-ink-2">
          Where
          <select
            className={cx(inputClass, 'mt-1')}
            value={part}
            onChange={(e) => setPart(e.target.value as AudioLanguage | 'card')}
          >
            <option value="hi">Hindi voice note</option>
            <option value="en">English voice note</option>
            <option value="card">Written card</option>
          </select>
        </label>
        <label className="block text-sm font-semibold text-ink-2">
          What kind
          <select
            className={cx(inputClass, 'mt-1')}
            value={topic}
            onChange={(e) => setTopic(e.target.value as NoteTopic)}
          >
            {NOTE_TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {part !== 'card' ? (
          <label className="block text-sm font-semibold text-ink-2">
            At (min:sec)
            <input
              className={cx(inputClass, 'mt-1')}
              value={at}
              inputMode="numeric"
              placeholder="0:23"
              onChange={(e) => setAt(e.target.value)}
            />
          </label>
        ) : null}
      </div>
      <label className="block text-sm font-semibold text-ink-2">
        What’s wrong
        <textarea
          className={cx(inputClass, 'mt-1 h-24 resize-y py-3 leading-relaxed')}
          value={text}
          maxLength={500}
          required
          placeholder="“katori” sounds like “kotari”"
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!text.trim()}>
          Save note
        </Button>
      </div>
    </form>
  );
}
