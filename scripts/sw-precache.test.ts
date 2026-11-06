import { describe, expect, it } from 'vitest';
import { precacheList, stampServiceWorker } from './sw-precache';

describe('precacheList', () => {
  it('keeps app files and the fonts the app uses', () => {
    expect(
      precacheList([
        'assets/index-abc.js',
        'assets/index-abc.css',
        'assets/inter-latin-wght-normal-abc.woff2',
        'assets/inter-latin-ext-wght-normal-abc.woff2',
      ]),
    ).toEqual([
      '/assets/index-abc.css',
      '/assets/index-abc.js',
      '/assets/inter-latin-ext-wght-normal-abc.woff2',
      '/assets/inter-latin-wght-normal-abc.woff2',
    ]);
  });

  it('leaves out unused fonts, source maps and files outside assets', () => {
    expect(
      precacheList([
        'assets/inter-cyrillic-wght-normal-abc.woff2',
        'assets/inter-greek-wght-normal-abc.woff2',
        'assets/index-abc.js.map',
        'index.html',
        'sw.js',
      ]),
    ).toEqual([]);
  });
});

describe('stampServiceWorker', () => {
  const source = "const VERSION = 'dev';\nconst PRECACHE = [];\n";

  it('writes the version and the file list', () => {
    expect(stampServiceWorker(source, 'abc123', ['/assets/a.js'])).toBe(
      'const VERSION = \'abc123\';\nconst PRECACHE = ["/assets/a.js"];\n',
    );
  });

  it('fails the build if the placeholders are gone', () => {
    expect(() => stampServiceWorker('const VERSION = 7;', 'abc123', [])).toThrow(/placeholder/);
  });
});
