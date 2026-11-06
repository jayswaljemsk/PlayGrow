// Stamps the service worker at build time with the exact list of files the app
// needs, so a parent's first online visit saves every screen for offline use.
// Without this, files loaded before the worker takes control are never saved.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Which built files to save. Everything in assets/ except fonts for scripts
 * the app does not use (Cyrillic, Greek, Vietnamese), which browsers only fetch
 * when that text appears on a page.
 */
export function precacheList(fileNames: string[]): string[] {
  return fileNames
    .filter((f) => f.startsWith('assets/') && !f.endsWith('.map'))
    .filter((f) => !f.endsWith('.woff2') || /-latin(-ext)?-wght-/.test(f))
    .map((f) => `/${f}`)
    .sort();
}

/** Replaces the worker's placeholders. Throws if they are missing, so a bad build can't ship. */
export function stampServiceWorker(source: string, version: string, files: string[]): string {
  const versionLine = "const VERSION = 'dev';";
  const listLine = 'const PRECACHE = [];';
  if (!source.includes(versionLine) || !source.includes(listLine)) {
    throw new Error('public/sw.js is missing its VERSION or PRECACHE placeholder');
  }
  return source
    .replace(versionLine, `const VERSION = '${version}';`)
    .replace(listLine, `const PRECACHE = ${JSON.stringify(files)};`);
}

export function swPrecache(): Plugin {
  return {
    name: 'playgrow:sw-precache',
    apply: 'build',
    applyToEnvironment: (environment) => environment.name === 'client',
    writeBundle: {
      order: 'post',
      handler(options, bundle) {
        const dir = options.dir;
        if (!dir) throw new Error('sw-precache: build has no output directory');
        const files = precacheList(Object.keys(bundle));
        if (!files.some((f) => f.endsWith('.js'))) throw new Error('sw-precache: no scripts in the build');
        const path = join(dir, 'sw.js');
        const source = readFileSync(path, 'utf8');
        // A new version only when something changed, so parents don't re-download for nothing.
        const version = createHash('sha256')
          .update(source)
          .update(files.join('\n'))
          .update(readFileSync(join(dir, 'index.html')))
          .update(readFileSync(join(dir, 'theme.js')))
          .digest('hex')
          .slice(0, 12);
        writeFileSync(path, stampServiceWorker(source, version, files));
      },
    },
  };
}
