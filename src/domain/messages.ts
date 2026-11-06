// Plain-text game messages for WhatsApp: the parent's Share button and the
// founders' fallback for families struggling with the app (Doc 08 §4). A game
// must never travel without its safety line, so all of them are built here.
import type { BandId, BandInfo, Game, KeepAsideWeek } from '../content/types';

/** Scripts use markdown emphasis; WhatsApp would show the asterisks literally. */
const plain = (s: string) => s.replace(/\*\*?(.+?)\*\*?/g, '$1');

export const UNDER_THREE_WARNING = 'Under 3: nothing small enough to fit through a toilet-paper roll.';

/** For messages going to many families: the parent says their own child's name here. */
export const NAME_BLANK = '[child’s name]';

/**
 * False only when a script says there is nothing beyond the age group's standing
 * rule. Exact wordings on purpose: "None. Keep stories gentle…" is a real safety
 * line and must always be shown.
 */
export const hasOwnSafetyLine = (safety: string) =>
  !/^none( beyond the standing rule)?\.?$/i.test(safety.trim());

export function gameMessage(game: Game, band: Pick<BandInfo, 'standingSafety'>): string {
  const title = `${game.title}${game.titleLocal ? ` (${game.titleLocal})` : ''}`;
  const safety = hasOwnSafetyLine(game.safety) ? [plain(game.safety)] : [];
  return [
    `*Today’s PlayGrow game: ${title}*`,
    `About ${game.duration}`,
    '',
    `*You need:* ${plain(game.materials)}`,
    '',
    ...game.steps.map((step, i) => `${i + 1}. ${plain(step)}`),
    ...(game.sayThis.length ? ['', '*Try saying:*', ...game.sayThis.map((s) => `• ${plain(s)}`)] : []),
    '',
    '*⚠ Safety*',
    ...safety,
    plain(band.standingSafety),
  ].join('\n');
}

/** The weekly list for the announcement community, so it covers every age group. */
export function keepAsideMessage(week: KeepAsideWeek, bandNames: Record<BandId, string>): string {
  const ids = Object.keys(week.byBand).sort() as BandId[];
  return [
    `*This week’s keep-aside list (week ${week.week})*`,
    'Keep these somewhere handy, so playing is easy when the moment comes.',
    '',
    `*For everyone:* ${plain(week.allBands)}`,
    ...ids.map((id) => `*${bandNames[id]}:* ${plain(week.byBand[id])}`),
    '',
    `⚠ ${UNDER_THREE_WARNING}`,
  ].join('\n');
}
