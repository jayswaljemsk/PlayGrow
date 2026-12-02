// The one-page tracker PDF: every pilot day by band and language, marked live, waiting
// for upload, or still to make. voice-status.ts rewrites it on every run.
import { existsSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { type Language, STATE_LABELS, type VoiceState, type VoiceStatus } from './voice-status-plan';

const BANDS = ['A', 'B', 'C', 'D'] as const;
const LANGUAGE_NAMES: Record<Language, string> = { hi: 'Hindi', en: 'English' };

/** What each state looks like in a cell. */
const MARKS: Record<VoiceState, { text: string; className: string }> = {
  live: { text: '✓', className: 'live' },
  changed: { text: 'Re-upload', className: 'warn' },
  upload: { text: 'Upload', className: 'upload' },
  convert: { text: 'MP3', className: 'upload' },
  make: { text: '', className: 'make' },
  'no-direction': { text: '', className: 'blocked' },
  'no-script': { text: '', className: 'blocked' },
};

const LEGEND: { state: VoiceState; meaning: string }[] = [
  { state: 'live', meaning: 'Live in the app' },
  { state: 'upload', meaning: 'MP3 ready, waiting for review and upload' },
  { state: 'make', meaning: 'Ready to make' },
  { state: 'no-direction', meaning: 'Needs a voice direction or script first' },
];

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function cell(status: VoiceStatus | undefined) {
  if (!status) return '<td class="blocked"></td>';
  const mark = MARKS[status.state];
  return `<td class="${mark.className}" title="${escapeHtml(STATE_LABELS[status.state])}">${mark.text}</td>`;
}

export function trackerHtml(statuses: VoiceStatus[], updated: Date): string {
  const byName = new Map(statuses.map((s) => [s.name, s]));
  const days = Array.from({ length: 20 }, (_, i) => i + 1);
  const languages: Language[] = ['hi', 'en'];
  const count = (language: Language, state: VoiceState) =>
    statuses.filter((s) => s.language === language && s.state === state).length;
  const total = (language: Language) => statuses.filter((s) => s.language === language).length;

  const gameRows = days
    .map((day) => {
      const dd = String(day).padStart(2, '0');
      const cells = languages
        .flatMap((language) => BANDS.map((band) => cell(byName.get(`P-${band}-${dd}-${language}`))))
        .join('');
      const complete = languages.every((language) =>
        BANDS.every((band) => byName.get(`P-${band}-${dd}-${language}`)?.state === 'live'),
      );
      return `<tr${complete ? ' class="complete"' : ''}><th>Day ${day}</th>${cells}</tr>`;
    })
    .join('');

  const lessons = [...new Set(statuses.filter((s) => s.kind === 'lesson').map((s) => s.name.slice(0, 4)))];
  const lessonRows = lessons
    .map((id) => {
      const day = byName.get(`${id}-hi`)?.day ?? '';
      return `<tr><th>${id} <span class="day">day ${day}</span></th>${languages
        .map((language) => cell(byName.get(`${id}-${language}`)))
        .join('')}</tr>`;
    })
    .join('');

  const summary = languages
    .map(
      (language) => `
      <div class="stat">
        <div class="lang">${LANGUAGE_NAMES[language]}</div>
        <div class="big">${count(language, 'live')}<span> / ${total(language)} live</span></div>
        <div class="small">${count(language, 'upload') + count(language, 'convert')} waiting for upload ·
          ${count(language, 'make')} ready to make</div>
      </div>`,
    )
    .join('');

  const legend = LEGEND.map(
    ({ state, meaning }) =>
      `<span class="key"><span class="swatch ${MARKS[state].className}">${MARKS[state].text}</span>${meaning}</span>`,
  ).join('');

  const stamp = updated.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>PlayGrow voice tracker</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #1d2433; margin: 0; font-size: 10px; }
  header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 8px; }
  h1 { font-size: 18px; margin: 0; }
  .updated { color: #5b6475; font-size: 10px; }
  .stats { display: flex; gap: 10px; margin-bottom: 8px; }
  .stat { border: 1px solid #d9dee8; border-radius: 6px; padding: 6px 10px; min-width: 190px; }
  .lang { font-weight: 600; color: #5b6475; text-transform: uppercase; font-size: 9px; letter-spacing: .04em; }
  .big { font-size: 20px; font-weight: 700; }
  .big span { font-size: 11px; font-weight: 400; color: #5b6475; }
  .small { color: #5b6475; }
  .legend { display: flex; gap: 14px; margin: 0 0 8px; flex-wrap: wrap; }
  .key { display: inline-flex; align-items: center; gap: 5px; }
  .swatch { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 14px;
    border-radius: 3px; font-size: 8px; }
  .layout { display: flex; gap: 14px; align-items: flex-start; }
  table { border-collapse: separate; border-spacing: 2px; }
  th { text-align: left; font-weight: 600; padding: 0 6px 0 0; white-space: nowrap; }
  thead th { text-align: center; padding: 2px; color: #5b6475; }
  thead tr:first-child th { color: #1d2433; font-size: 11px; border-bottom: 2px solid #1d2433; }
  td { width: 44px; height: 17px; text-align: center; border-radius: 3px; font-weight: 600; font-size: 9px; }
  .gap { width: 8px; }
  .live { background: #1f8f4e; color: #fff; font-size: 11px; }
  .upload { background: #f4c44e; color: #4a3500; }
  .warn { background: #d64545; color: #fff; }
  .make { background: #fff; border: 1px solid #b8c0cf; }
  .blocked { background: repeating-linear-gradient(45deg, #eceff4, #eceff4 3px, #f7f8fa 3px, #f7f8fa 6px); }
  tr.complete th { color: #1f8f4e; }
  .day { color: #5b6475; font-weight: 400; }
  h2 { font-size: 11px; margin: 0 0 4px; }
  footer { margin-top: 8px; color: #5b6475; }
</style></head>
<body>
  <header>
    <h1>PlayGrow voice notes tracker</h1>
    <div class="updated">Updated ${escapeHtml(stamp)} IST · from scripts/voice-status.ts</div>
  </header>
  <div class="stats">${summary}</div>
  <div class="legend">${legend}</div>
  <div class="layout">
    <div>
      <h2>Game voice notes</h2>
      <table>
        <thead>
          <tr><th></th>${languages.map((l) => `<th colspan="4">${LANGUAGE_NAMES[l]}</th>`).join('')}</tr>
          <tr><th></th>${languages.map(() => BANDS.map((b) => `<th>Band ${b}</th>`).join('')).join('')}</tr>
        </thead>
        <tbody>${gameRows}</tbody>
      </table>
    </div>
    <div>
      <h2>Parent micro-lessons</h2>
      <table>
        <thead><tr><th></th>${languages.map((l) => `<th>${LANGUAGE_NAMES[l]}</th>`).join('')}</tr></thead>
        <tbody>${lessonRows}</tbody>
      </table>
    </div>
  </div>
  <footer>Band A 24–35 months · B 36–47 · C 48–59 · D 60–71. A day name in green has every note live in both languages.
  Run <b>npx tsx scripts/voice-status.ts</b> in the app folder after each generation or upload to refresh this page.</footer>
</body></html>`;
}

// Like the e2e tests: Brave in a throwaway profile when it's installed, else Playwright's Chromium.
const BRAVE = 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe';

export async function writeTrackerPdf(html: string, path: string) {
  const browser = await chromium.launch(existsSync(BRAVE) ? { executablePath: BRAVE } : {});
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({ path, format: 'A4', landscape: true, printBackground: true, preferCSSPageSize: true });
  } finally {
    await browser.close();
  }
}
