// Voice note file names, from the script pack's recording guide (§7):
// P-B-09-hi.mp3 for games, ML01-hi.mp3 for parent micro-lessons.
export const AUDIO_LANGUAGES = ['hi', 'en'] as const;
export type AudioLanguage = (typeof AUDIO_LANGUAGES)[number];

/** The storage bucket's limit. The guide aims for about 300 KB per 40 seconds. */
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024;

export const gameAudioFile = (gameId: string, lang: AudioLanguage) => `${gameId}-${lang}.mp3`;

/** Lesson ids are ML1…ML12 in the scripts, but ML01…ML12 as files. */
export function lessonAudioFile(lessonId: string, lang: AudioLanguage) {
  const number = lessonId.replace(/^ML/, '').padStart(2, '0');
  return `ML${number}-${lang}.mp3`;
}

export function expectedAudioFiles(gameIds: string[], lessonIds: string[]): string[] {
  return AUDIO_LANGUAGES.flatMap((lang) => [
    ...gameIds.map((id) => gameAudioFile(id, lang)),
    ...lessonIds.map((id) => lessonAudioFile(id, lang)),
  ]);
}

export interface AudioCheckResult {
  file: string;
  /** False if the server has no such audio file. Null if it could not be asked. */
  found: boolean | null;
  bytes: number | null;
}

export function summariseAudioCheck(results: AudioCheckResult[]) {
  return {
    total: results.length,
    found: results.filter((r) => r.found === true).length,
    missing: results.filter((r) => r.found === false).map((r) => r.file),
    unreachable: results.filter((r) => r.found === null).map((r) => r.file),
    tooLarge: results
      .filter((r) => r.found === true && r.bytes !== null && r.bytes > MAX_AUDIO_BYTES)
      .map((r) => r.file),
  };
}
