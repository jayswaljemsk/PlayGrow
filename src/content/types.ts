// Content model. Mirrors research Doc 05 §1 (activity fields) and the pilot
// script pack. Generated JSON in ./generated is built from content/scripts/*.md
// by scripts/build-content.ts. Never edit the generated files by hand.

export const BANDS = ['A', 'B', 'C', 'D'] as const;
export type BandId = (typeof BANDS)[number];

/** The 6 Growth Areas + The Bond (Doc 01 / Doc 02 §5). */
export const AREAS = ['talk', 'think', 'move', 'feel', 'create', 'habits', 'bond'] as const;
export type AreaId = (typeof AREAS)[number];

export type ReviewStatus = 'DRAFT' | 'REVIEW' | 'APPROVED' | 'PUBLISHED';

export interface ExtraSection {
  label: string;
  text: string | null;
  items: string[];
}

export interface Game {
  /** Script ID, e.g. P-B-09 */
  id: string;
  band: BandId;
  day: number;
  title: string;
  titleLocal: string | null;
  emoji: string | null;
  /** "Family Day", "Celebration" etc. when the day is special. */
  dayKind: string | null;
  /** Game-library ID, e.g. TH4-L2. Null for special days. */
  libraryId: string | null;
  areaLabel: string;
  area: AreaId;
  secondaryAreas: AreaId[];
  duration: string;
  /** Evidence strength tag from Doc 02: 1 = ★, 2 = ★★, 3 = ★★★ */
  evidence: 1 | 2 | 3;
  /** Caveat on the evidence tag, e.g. when research was done with older children. */
  evidenceNote: string | null;
  skills: string[];
  materials: string;
  setup: string | null;
  steps: string[];
  sayThis: string[];
  easier: string | null;
  harder: string | null;
  notice: string | null;
  safety: string;
  inclusion: string | null;
  why: string;
  bonus: string | null;
  /** Micro-lesson shown after play, e.g. "ML1" */
  microLesson: string | null;
  audioScript: { hi: string; en: string };
  extras: ExtraSection[];
}

export interface BandInfo {
  id: BandId;
  name: string;
  months: [number, number];
  level: number;
  about: string;
  standingSafety: string;
}

export interface BandContent {
  band: BandInfo;
  status: ReviewStatus;
  games: Game[];
}

export interface MicroLesson {
  id: string;
  day: number;
  title: string;
  lineHi: string;
  body: string;
  /** What the voice note says, when a spoken script has been written. */
  audioScript?: { hi: string; en: string };
}

export interface KeepAsideWeek {
  week: number;
  allBands: string;
  byBand: Record<BandId, string>;
}

export interface SharedContent {
  microLessons: MicroLesson[];
  keepAside: KeepAsideWeek[];
  /** True once the script pack marks the micro-lesson voice scripts APPROVED. */
  lessonAudioApproved: boolean;
}
