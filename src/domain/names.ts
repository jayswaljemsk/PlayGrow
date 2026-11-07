// Tidies what people type, just before it is saved, so every name looks the same
// wherever it appears: greetings, WhatsApp messages and the founder portal.

/** Capitals inside a word, such as JoJo, McDonald or DeSouza, are usually on purpose. */
const DELIBERATE_CAPITALS = /^\p{Lu}\p{Ll}+(?:\p{Lu}\p{Ll}+)+$/u;

function formatWord(word: string): string {
  if (DELIBERATE_CAPITALS.test(word)) return word;
  return word.toLowerCase().replace(
    // A word's first letter, and after a hyphen or dot (Mary-Jane, A.K.). After an
    // apostrophe only when more letters follow: D'Souza, but Priya's.
    /(^|[-.])(\p{L})|(['’])(\p{L})(?=\p{L})/gu,
    (_all, before: string | undefined, letter: string | undefined, mark: string, next: string) =>
      letter ? `${before ?? ''}${letter.toUpperCase()}` : `${mark}${next.toUpperCase()}`,
  );
}

/** "pRiYa   sHARMA" becomes "Priya Sharma". Scripts without capitals, such as Hindi, stay as typed. */
export function formatName(name: string): string {
  return name.trim().split(/\s+/).map(formatWord).join(' ');
}

export const formatEmail = (email: string) => email.trim().toLowerCase();

/** A quick shape check so a typing slip gets a clear message before anything is sent. */
export function looksLikeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
