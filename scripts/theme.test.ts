import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

/** The declarations inside the first `{ ... }` after a selector, one per line. */
function block(css: string, selector: string): string[] {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`Missing ${selector}`);
  const open = css.indexOf('{', start);
  return css
    .slice(open + 1, css.indexOf('}', open))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

describe('theme', () => {
  it('Dark means the same colours whether chosen or inherited from the device', () => {
    const css = read('src/styles.css');
    const fromDevice = block(css, ':root:not([data-theme="light"])');
    expect(fromDevice.length).toBeGreaterThan(20);
    expect(block(css, ':root[data-theme="dark"]')).toEqual(fromDevice);
  });

  it('the early script and the app agree on the storage key and bar colours', () => {
    const app = read('src/lib/theme.ts');
    const early = read('public/theme.js');
    for (const value of [
      /KEY = '([^']+)'/.exec(app)?.[1],
      /LIGHT_BAR = '([^']+)'/.exec(app)?.[1],
      /DARK_BAR = '([^']+)'/.exec(app)?.[1],
    ]) {
      expect(value).toBeTruthy();
      expect(early).toContain(`'${value}'`);
    }
  });

  it('the early script runs before the styles load', () => {
    const html = read('index.html');
    expect(html).toMatch(/<script src="\/theme\.js"><\/script>/);
    expect(html.indexOf('/theme.js')).toBeGreaterThan(html.lastIndexOf('theme-color'));
    expect(html.indexOf('/theme.js')).toBeLessThan(html.indexOf('/src/main.tsx'));
  });
});
