// The parent's theme choice, kept on this device only. public/theme.js applies
// it before first paint; this file changes it while the app is open.
export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'playgrow-theme';
const LIGHT_BAR = '#faf5ec';
const DARK_BAR = '#14171c';

export function getThemeChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
}

export function setThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    /* storage blocked: the choice still applies until the page closes */
  }

  if (choice === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = choice;

  // The browser bar on phones. Each tag keeps its own colour under System default.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = meta.media.includes('dark') ? DARK_BAR : LIGHT_BAR;
    meta.content = choice === 'system' ? own : choice === 'dark' ? DARK_BAR : LIGHT_BAR;
  }
}
