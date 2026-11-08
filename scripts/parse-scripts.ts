import type {
  AreaId,
  BandContent,
  BandId,
  BandInfo,
  ExtraSection,
  Game,
  KeepAsideWeek,
  MicroLesson,
  ReviewStatus,
  SharedContent,
} from '../src/content/types';

const AREA_PREFIX: [string, AreaId][] = [
  ['talk & stories', 'talk'],
  ['think & solve', 'think'],
  ['move & play', 'move'],
  ['move', 'move'],
  ['feel & connect', 'feel'],
  ['create & imagine', 'create'],
  ['create', 'create'],
  ['grow habits', 'habits'],
];

export function areaFromLabel(label: string): AreaId[] {
  const parts = label
    .split('+')
    .map((p) =>
      p
        .replace(/\(.*?\)/g, '')
        .trim()
        .toLowerCase(),
    )
    .filter(Boolean);
  const out: AreaId[] = [];
  for (const part of parts) {
    const hit = AREA_PREFIX.find(([prefix]) => part.startsWith(prefix));
    if (hit && !out.includes(hit[1])) out.push(hit[1]);
  }
  return out;
}

const KNOWN_FIELDS = new Set([
  'skills',
  'you need',
  'setup',
  'how to play',
  'say this',
  'easier',
  'harder',
  'notice',
  '⚠ safety',
  'inclusion',
  'why it works',
  'bonus moment',
  '📘 micro-lesson today',
  '🎧 audio — hinglish',
  '🎧 audio — english',
]);

interface Section {
  label: string;
  text: string | null;
  items: string[];
}

/** Split a game block into labelled sections: **Label:** text, followed by optional list items. */
function sections(lines: string[]): Section[] {
  const out: Section[] = [];
  let current: Section | null = null;
  for (const raw of lines) {
    const line = raw.trimEnd();
    const label = line.match(/^\*\*(.+?):\*\*\s*(.*)$/);
    if (label?.[1] !== undefined) {
      current = { label: label[1].trim(), text: label[2]?.trim() || null, items: [] };
      out.push(current);
      continue;
    }
    const item = line.match(/^\s*(?:\d+\.|-)\s+(.*)$/);
    if (item?.[1] !== undefined && current) {
      current.items.push(item[1].trim());
      continue;
    }
    if (line.trim() && current) {
      current.text = current.text ? `${current.text} ${line.trim()}` : line.trim();
    }
  }
  return out;
}

/** Scripts often start fields in lowercase ("a spoon mic"); capitalise for display. */
const cap = <T extends string | null>(s: T): T => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s) as T;

const unquote = (s: string) => s.replace(/^["“]|["”]$/g, '').trim();

function parseStars(s: string): 1 | 2 | 3 {
  const n = (s.match(/^★+/)?.[0] ?? '').length;
  if (n < 1 || n > 3) throw new Error(`Bad evidence tag: ${s}`);
  return n as 1 | 2 | 3;
}

export function parseGame(block: string, band: BandId): Game {
  const lines = block.split('\n');
  const header = lines[0] ?? '';
  const h = header.match(/^## Day (\d+) · (.+?)(?: · \*(.+?)\*\s*(.*))?$/);
  if (!h?.[1] || !h[2]) throw new Error(`Bad header: ${header}`);
  const day = Number(h[1]);
  const tail = (h[4] ?? '').trim();
  // Tail is "<emoji>" or "<emoji> Family Day"
  const tailMatch = tail.match(/^(\S+)\s*(.*)$/);
  const emoji = tailMatch?.[1] ?? null;
  const dayKind = tailMatch?.[2]?.trim() || null;

  const metaLine = lines.find((l) => l.startsWith('`P-'));
  if (!metaLine) throw new Error(`Missing meta line for ${band} day ${day}`);
  const meta = metaLine.split(' · ').map((s) => s.trim());
  const id = (meta[0] ?? '').replace(/`/g, '');
  let libraryId: string | null = null;
  let areaLabel: string;
  let duration: string;
  let stars: string;
  if (meta.length === 5) {
    libraryId = meta[1] ?? null;
    areaLabel = meta[2] ?? '';
    duration = meta[3] ?? '';
    stars = meta[4] ?? '';
  } else if (meta.length === 4) {
    areaLabel = meta[1] ?? '';
    duration = meta[2] ?? '';
    stars = meta[3] ?? '';
  } else {
    throw new Error(`Bad meta line: ${metaLine}`);
  }
  const areas = areaFromLabel(areaLabel);
  const area: AreaId = areas[0] ?? 'bond';

  const secs = sections(lines.slice(1));
  const get = (label: string) => secs.find((s) => s.label.toLowerCase() === label);
  const text = (label: string) => get(label)?.text ?? null;
  const required = (label: string) => {
    const v = text(label);
    if (!v) throw new Error(`${id}: missing "${label}"`);
    return v;
  };

  const howTo = secs.find((s) => s.label.toLowerCase().startsWith('how to play'));
  const say = secs.find((s) => s.label.toLowerCase().startsWith('say this'));
  const setup = secs.find((s) => s.label.toLowerCase().startsWith('setup'));
  const ml = text('📘 micro-lesson today')?.match(/ML(\d+)/);

  const extras: ExtraSection[] = secs
    .filter((s) => !KNOWN_FIELDS.has(s.label.toLowerCase()) && s !== howTo && s !== say && s !== setup)
    .map((s) => ({ label: s.label, text: s.text, items: s.items }));

  const game: Game = {
    id,
    band,
    day,
    title: h[2].trim(),
    titleLocal: h[3]?.trim() ?? null,
    emoji,
    dayKind,
    libraryId,
    areaLabel,
    area,
    secondaryAreas: areas.slice(1),
    duration: duration.replace(/^⏱\s*/, ''),
    evidence: parseStars(stars),
    evidenceNote: stars.match(/\*\((.+)\)\*/)?.[1]?.trim() ?? null,
    skills: required('skills')
      .split(' · ')
      .map((s) => s.trim())
      .filter(Boolean),
    materials: cap(required('you need')),
    setup: setup ? cap([setup.text, ...setup.items].filter(Boolean).join(' ')) : null,
    steps: howTo?.items ?? [],
    sayThis: say?.items ?? [],
    easier: cap(text('easier')),
    harder: cap(text('harder')),
    notice: cap(text('notice')),
    safety: cap(required('⚠ safety')),
    inclusion: cap(text('inclusion')),
    why: cap(required('why it works')),
    bonus: cap(text('bonus moment')),
    microLesson: ml ? `ML${ml[1]}` : null,
    audioScript: {
      hi: unquote(required('🎧 audio — hinglish')),
      en: unquote(required('🎧 audio — english')),
    },
    extras,
  };
  if (game.steps.length === 0) throw new Error(`${id}: no steps`);
  if (!/^P-[A-D]-\d{2}$/.test(id) || id !== `P-${band}-${String(day).padStart(2, '0')}`) {
    throw new Error(`${id}: id does not match band ${band} day ${day}`);
  }
  return game;
}

export function parseBandFile(md: string): BandContent {
  const title = md.match(/^# Band ([A-D]) — \*(.+?)\* · (\d+)–(\d+) months · Level (\d+)/m);
  if (!title?.[1] || !title[2]) throw new Error('Bad band title');
  const band = title[1] as BandId;
  const quote = (label: string) =>
    md.match(new RegExp(`^> \\*\\*${label}[^*]*:\\*\\*\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
  const statusText = quote('Status');
  const status: ReviewStatus = /APPROVED/.test(statusText)
    ? 'APPROVED'
    : /PUBLISHED/.test(statusText)
      ? 'PUBLISHED'
      : /REVIEW/.test(statusText) && !/not yet reviewed/i.test(statusText)
        ? 'REVIEW'
        : 'DRAFT';
  const info: BandInfo = {
    id: band,
    name: title[2],
    months: [Number(title[3]), Number(title[4])],
    level: Number(title[5]),
    about: quote('About this age'),
    standingSafety: cap(quote('⚠ Standing safety rule')),
  };
  const blocks = md.split(/^(?=## Day \d+)/m).filter((b) => b.startsWith('## Day'));
  const games = blocks.map((b) => parseGame(b.replace(/\n---\s*$/m, '').trim(), band));
  if (games.length !== 20) throw new Error(`Band ${band}: expected 20 games, got ${games.length}`);
  games.forEach((g, i) => {
    if (g.day !== i + 1) throw new Error(`Band ${band}: day ${g.day} out of order`);
  });
  return { band: info, status, games };
}

export function parseIndexFile(md: string): SharedContent {
  const microLessons: MicroLesson[] = [];
  const re =
    /^\*\*ML(\d+) · Day (\d+) — (.+?)\*\*\n\*"(.+?)"\*\n(.+)(?:\n\*\*🎧 Audio — Hinglish:\*\* "(.+)"\n\*\*🎧 Audio — English:\*\* "(.+)")?$/gm;
  for (const m of md.matchAll(re)) {
    const hi = m[6]?.trim();
    const en = m[7]?.trim();
    microLessons.push({
      id: `ML${m[1]}`,
      day: Number(m[2]),
      title: (m[3] ?? '').trim(),
      lineHi: (m[4] ?? '').trim(),
      body: (m[5] ?? '').trim(),
      ...(hi && en ? { audioScript: { hi, en } } : {}),
    });
  }
  if (microLessons.length !== 12) throw new Error(`Expected 12 micro-lessons, got ${microLessons.length}`);
  // Spoken scripts are only voiced once the section says they are approved.
  const lessonAudioApproved = /^> \*\*Audio status: APPROVED\.\*\*/m.test(md);

  const keepAside: KeepAsideWeek[] = [];
  const weekRe = /^\*\*Week (\d+) \(Days[^)]*\)\*\*\n\|.*\n\|[-| ]+\n\|(.+)\|$/gm;
  for (const m of md.matchAll(weekRe)) {
    const cells = (m[2] ?? '').split('|').map((c) => c.trim());
    const [all, a, b, c, d] = cells;
    keepAside.push({
      week: Number(m[1]),
      allBands: all ?? '',
      byBand: { A: a ?? '', B: b ?? '', C: c ?? '', D: d ?? '' },
    });
  }
  if (keepAside.length !== 3) throw new Error(`Expected 3 keep-aside weeks, got ${keepAside.length}`);
  return { microLessons, keepAside, lessonAudioApproved };
}
