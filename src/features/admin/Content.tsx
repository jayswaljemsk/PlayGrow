import { ListChecks, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, Card, cx, inputClass, Notice } from '../../components/ui';
import { getBand, getMicroLessons, lessonAudioApproved } from '../../content';
import { BANDS, type BandId, type ReviewStatus } from '../../content/types';
import { AUDIO_LANGUAGES, type AudioCheckResult, summariseAudioCheck } from '../../domain/audio';
import {
  audioFileFor,
  filterReview,
  gameItem,
  type LanguageView,
  languagesIn,
  lessonItem,
  type ReviewItem,
  type Shelf,
  type VoiceFilter,
} from '../../domain/review';
import { PortalHeader } from './AdminApp';
import { ContentDetail, LANG_LABEL } from './ContentDetail';
import { ReviewNotesCard } from './ReviewNotesCard';
import { useReviewNotes } from './reviewNotes';
import { useVoiceInventory } from './voiceInventory';

const ITEMS: ReviewItem[] = [
  ...BANDS.flatMap((b) => getBand(b).games.map(gameItem)),
  ...getMicroLessons().map(lessonItem),
];

const STATUS_LABEL: Record<ReviewStatus, string> = {
  DRAFT: 'Draft',
  REVIEW: 'In review',
  APPROVED: 'Approved',
  PUBLISHED: 'Published',
};

const DAYS = Array.from({ length: 20 }, (_, i) => i + 1);

const SHELVES: [Shelf, string][] = [
  ['all', 'All'],
  ...BANDS.map((b): [Shelf, string] => [b, `${b} · ${getBand(b).band.name}`]),
  ['lessons', 'Parent tips'],
];

/** Founders listen to every voice note, read along, and note what needs fixing. */
export function Content() {
  const voice = useVoiceInventory();
  const notes = useReviewNotes();
  const [params, setParams] = useSearchParams();
  const [shelf, setShelf] = useState<Shelf>('all');
  const [day, setDay] = useState<number | null>(null);
  const [language, setLanguage] = useState<LanguageView>('both');
  const [voiceFilter, setVoiceFilter] = useState<VoiceFilter>('all');
  const [search, setSearch] = useState('');
  const detail = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const shown = filterReview(ITEMS, { shelf, day, language, voice: voiceFilter, search }, voice.found);
  const selectedId = params.get('item');
  const selected = ITEMS.find((i) => i.id === selectedId) ?? null;
  const index = selected ? shown.findIndex((i) => i.id === selected.id) : -1;

  const open = (id: string) => setParams({ item: id });
  // Phones show one thing at a time, so an opened item starts at the top. Wider
  // screens keep both columns: bring the card into view and keep its row visible.
  useEffect(() => {
    if (!selectedId) return;
    const frame = requestAnimationFrame(() => {
      if (!window.matchMedia('(min-width: 64rem)').matches) {
        window.scrollTo({ top: 0 });
        return;
      }
      const top = detail.current?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > window.innerHeight / 2) detail.current?.scrollIntoView({ block: 'start' });
      const row = list.current?.querySelector<HTMLElement>('[aria-current="true"]');
      const box = list.current;
      if (
        row &&
        box &&
        (row.offsetTop < box.scrollTop || row.offsetTop > box.scrollTop + box.clientHeight - row.offsetHeight)
      ) {
        box.scrollTop = row.offsetTop - box.clientHeight / 2;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId]);

  return (
    <div>
      <PortalHeader title="Content">
        Every game and parent tip, with its voice notes. Listen, read along, and note anything that needs
        fixing.
      </PortalHeader>

      <div className={cx(selected && 'hidden lg:block')}>
        <Readiness results={voice.results} openNotes={notes.notes.filter((n) => !n.done).length} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className={cx('min-w-0', selected && 'hidden lg:block')}>
          <div className="space-y-3 lg:sticky lg:top-4">
            <Filters
              shelf={shelf}
              setShelf={setShelf}
              day={day}
              setDay={setDay}
              language={language}
              setLanguage={setLanguage}
              voiceFilter={voiceFilter}
              setVoiceFilter={setVoiceFilter}
              search={search}
              setSearch={setSearch}
            />
            <p className="text-sm text-ink-3" aria-live="polite">
              {shown.length} of {ITEMS.length} shown
            </p>
            {shown.length === 0 ? (
              <Card className="p-6 text-center text-ink-3">Nothing matches.</Card>
            ) : (
              <ul
                ref={list}
                aria-label="Games and parent tips"
                className="relative divide-y divide-line/70 overflow-y-auto rounded-card border border-line/60 bg-card shadow-card lg:max-h-[calc(100dvh-24rem)]"
              >
                {shown.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    language={language}
                    status={voice.status}
                    notes={notes.notes.filter((n) => n.itemId === item.id && !n.done).length}
                    active={item.id === selectedId}
                    onOpen={() => open(item.id)}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>

        <div ref={detail} className={cx('min-w-0 scroll-mt-20', !selected && 'hidden lg:block')}>
          {selected ? (
            <ContentDetail
              item={selected}
              language={language}
              check={(file) => voice.byFile.get(file)}
              notes={notes}
              position={index >= 0 ? { index, total: shown.length } : null}
              onMove={(step) => {
                const next = shown[index + step];
                if (next) open(next.id);
              }}
              onOpen={open}
              onBack={() => setParams({})}
            />
          ) : (
            <Card className="grid min-h-60 place-items-center p-6 text-center text-ink-3">
              Pick a game or tip to read its card and hear its voice notes.
            </Card>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <VoiceCoverage voice={voice} onOpen={open} />
        <ReviewNotesCard notes={notes} onOpen={open} />
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- Readiness */

function Readiness({ results, openNotes }: { results: AudioCheckResult[] | null; openNotes: number }) {
  const statuses = [...new Set(BANDS.map((b) => getBand(b).status))];
  const written = getMicroLessons().filter((m) => m.audioScript?.hi && m.audioScript.en).length;
  const foundIn = (lang: string) =>
    results?.filter((r) => r.found && r.file.endsWith(`-${lang}.mp3`)).length ?? 0;
  const perLanguage = ITEMS.length;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Tile
        label="Voice notes uploaded"
        value={results ? `${results.filter((r) => r.found).length} / ${results.length}` : '…'}
        sub={
          results
            ? AUDIO_LANGUAGES.map((l) => `${LANG_LABEL[l]} ${foundIn(l)}/${perLanguage}`).join(' · ')
            : 'Checking the audio bucket'
        }
      />
      <Tile
        label="Game scripts"
        value={statuses.length === 1 ? STATUS_LABEL[statuses[0] as ReviewStatus] : 'Mixed'}
        sub={
          statuses.length === 1
            ? 'All four age groups'
            : BANDS.map((b) => `${b} ${STATUS_LABEL[getBand(b).status]}`).join(' · ')
        }
      />
      <Tile
        label="Parent tip voice scripts"
        value={lessonAudioApproved() ? 'Approved' : 'Not approved'}
        sub={`${written} of ${getMicroLessons().length} written in both languages`}
      />
      <Tile label="Open review notes" value={String(openNotes)} sub="Kept in this browser" />
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card className="p-4">
      <p className="font-display text-2xl font-semibold text-neel tabular-nums">{value}</p>
      <p className="text-sm font-semibold text-ink-2">{label}</p>
      <p className="mt-0.5 text-xs text-ink-3">{sub}</p>
    </Card>
  );
}

/* ----------------------------------------------------------------- Filters */

function Filters(props: {
  shelf: Shelf;
  setShelf: (s: Shelf) => void;
  day: number | null;
  setDay: (d: number | null) => void;
  language: LanguageView;
  setLanguage: (l: LanguageView) => void;
  voiceFilter: VoiceFilter;
  setVoiceFilter: (v: VoiceFilter) => void;
  search: string;
  setSearch: (s: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute top-3.5 left-4 size-5 text-ink-3" aria-hidden />
        <input
          type="search"
          aria-label="Search games and tips"
          placeholder="Id or title, e.g. P-B-09"
          className={cx(inputClass, 'pl-12')}
          value={props.search}
          onChange={(e) => props.setSearch(e.target.value)}
        />
      </div>
      <fieldset className="flex flex-wrap gap-1.5" aria-label="Age group">
        {SHELVES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={props.shelf === value}
            onClick={() => props.setShelf(value)}
            className={cx(
              'h-8 rounded-full border px-3 text-xs font-semibold transition',
              props.shelf === value
                ? 'border-neel bg-neel-soft text-neel'
                : 'border-line bg-card text-ink-2 hover:bg-paper-2',
            )}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <div className="grid grid-cols-3 gap-2">
        <label className="block text-xs font-semibold text-ink-3">
          Day
          <select
            className={cx(inputClass, 'mt-1 h-10 px-3 text-sm')}
            value={props.day ?? ''}
            onChange={(e) => props.setDay(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Any</option>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-ink-3">
          Language
          <select
            className={cx(inputClass, 'mt-1 h-10 px-3 text-sm')}
            value={props.language}
            onChange={(e) => props.setLanguage(e.target.value as LanguageView)}
          >
            <option value="both">Both</option>
            <option value="hi">Hindi</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="block text-xs font-semibold text-ink-3">
          Voice note
          <select
            className={cx(inputClass, 'mt-1 h-10 px-3 text-sm')}
            value={props.voiceFilter}
            onChange={(e) => props.setVoiceFilter(e.target.value as VoiceFilter)}
          >
            <option value="all">Any</option>
            <option value="missing">Not uploaded</option>
            <option value="found">Uploaded</option>
          </select>
        </label>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- List */

type Status = (file: string) => boolean | null | undefined;

const statusWords = (s: boolean | null | undefined) =>
  s === true ? 'uploaded' : s === false ? 'not uploaded yet' : s === null ? 'couldn’t check' : 'checking';

/** Filled when the file is there, an empty ring when it isn't: never colour alone. */
function Dot({ state }: { state: boolean | null | undefined }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-block size-2.5 rounded-full',
        state === true && 'bg-leaf',
        state === false && 'border-2 border-terra',
        (state === null || state === undefined) && 'border border-dashed border-ink-3',
      )}
    />
  );
}

function ItemRow({
  item,
  language,
  status,
  notes,
  active,
  onOpen,
}: {
  item: ReviewItem;
  language: LanguageView;
  status: Status;
  notes: number;
  active: boolean;
  onOpen: () => void;
}) {
  const langs = languagesIn(language);
  const voiceText = langs
    .map((l) => `${LANG_LABEL[l]} ${statusWords(status(audioFileFor(item, l)))}`)
    .join(', ');
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-current={active ? 'true' : undefined}
        aria-label={`${item.id} ${item.title}. ${voiceText}${notes ? `. ${notes} open notes` : ''}`}
        className={cx(
          'flex w-full items-center gap-3 px-4 py-2.5 text-left transition',
          active ? 'bg-neel-soft' : 'hover:bg-paper-2',
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{item.title}</span>
          <span className="block truncate text-xs text-ink-3">
            <span className="font-mono">{item.id}</span>
            {item.kind === 'game' ? ` · Day ${item.day}` : ` · Parent tip · Day ${item.day}`}
          </span>
        </span>
        {notes ? (
          <span className="rounded-full bg-haldi-soft px-2 py-0.5 text-[11px] font-semibold text-ink">
            {notes}
          </span>
        ) : null}
        <span className="flex shrink-0 items-center gap-2 text-[11px] font-semibold text-ink-3">
          {langs.map((l) => (
            <span key={l} className="inline-flex items-center gap-1">
              {l.toUpperCase()} <Dot state={status(audioFileFor(item, l))} />
            </span>
          ))}
        </span>
      </button>
    </li>
  );
}

/* ---------------------------------------------------------- Voice coverage */

function VoiceCoverage({
  voice,
  onOpen,
}: {
  voice: ReturnType<typeof useVoiceInventory>;
  onOpen: (id: string) => void;
}) {
  const summary = useMemo(() => (voice.results ? summariseAudioCheck(voice.results) : null), [voice.results]);
  const rows: { label: string; items: ReviewItem[] }[] = [
    ...BANDS.map((b: BandId) => ({ label: b, items: ITEMS.filter((i) => i.band === b) })),
    { label: 'Tips', items: ITEMS.filter((i) => i.kind === 'lesson') },
  ];

  return (
    <Card className="p-5" as="section">
      <h2 className="text-xl font-semibold">Voice note coverage</h2>
      <p className="mt-1 text-sm text-ink-3">
        One square per game (days 1–20) and parent tip: Hindi on top, English below. Tap a square to open it.
        A missing file shows parents the written script instead.
      </p>

      <div className="mt-4 space-y-2">
        {rows.map((row) => (
          <div key={row.label} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2">
            <span className="text-xs font-semibold text-ink-3">{row.label}</span>
            <div className="grid gap-0.5" style={{ gridTemplateColumns: 'repeat(20, minmax(0, 1fr))' }}>
              {row.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpen(item.id)}
                  title={item.id}
                  aria-label={`${item.id}: ${AUDIO_LANGUAGES.map(
                    (l) => `${LANG_LABEL[l]} ${statusWords(voice.status(audioFileFor(item, l)))}`,
                  ).join(', ')}`}
                  className="grid aspect-[3/4] min-w-0 grid-rows-2 gap-px rounded-[3px] p-px hover:ring-2 hover:ring-neel"
                >
                  {AUDIO_LANGUAGES.map((l) => (
                    <Half key={l} state={voice.status(audioFileFor(item, l))} />
                  ))}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
        <span className="inline-flex items-center gap-1.5">
          <Dot state={true} /> Uploaded
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Dot state={false} /> Not uploaded yet
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Dot state={undefined} /> Not checked
        </span>
      </p>

      {summary ? (
        <div className="mt-4">
          <p className="font-semibold">
            {summary.found} of {summary.total} recordings found
          </p>
          <FileList title="Missing" files={summary.missing} />
          <FileList title="Over the 2 MB limit" files={summary.tooLarge} />
          {summary.unreachable.length ? (
            <div className="mt-3">
              <Notice tone="warn">
                {summary.unreachable.length} files couldn’t be checked. Please check your connection and check
                again.
              </Notice>
            </div>
          ) : null}
        </div>
      ) : null}

      <Button variant="secondary" className="mt-4" busy={voice.checking} onClick={voice.checkAgain}>
        <ListChecks className="size-4" />
        {voice.progress ? `Checking ${voice.progress.done} of ${voice.progress.total}` : 'Check recordings'}
      </Button>
    </Card>
  );
}

function Half({ state }: { state: boolean | null | undefined }) {
  return (
    <span
      className={cx(
        'block min-h-0 rounded-[2px]',
        state === true && 'bg-leaf',
        state === false && 'border border-terra bg-terra-soft',
        (state === null || state === undefined) && 'border border-dashed border-ink-3/60',
      )}
    />
  );
}

function FileList({ title, files }: { title: string; files: string[] }) {
  if (!files.length) return null;
  return (
    <details className="mt-3 rounded-2xl bg-paper-2 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-ink-2">
        {title} ({files.length})
      </summary>
      <p className="mt-2 text-sm leading-relaxed break-words text-ink-2 select-text">{files.join(', ')}</p>
    </details>
  );
}
