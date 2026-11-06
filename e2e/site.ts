import { readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';

export const CLIENT_DIR = join(import.meta.dirname, '..', 'dist-e2e', 'client');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
};

/** Reads the same _headers file Cloudflare uses, so a CSP mistake fails the tests. */
function headerRules(): { path: string; headers: [string, string][] }[] {
  const rules: { path: string; headers: [string, string][] }[] = [];
  for (const line of readFileSync(join(CLIENT_DIR, '_headers'), 'utf8').split('\n')) {
    if (line.startsWith('/')) rules.push({ path: line.trim(), headers: [] });
    else if (line.trim()) {
      const i = line.indexOf(':');
      rules.at(-1)?.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
  return rules;
}

const matches = (rule: string, path: string) =>
  rule.endsWith('*') ? path.startsWith(rule.slice(0, -1)) : rule === path;

/** About a second of silent, valid MP3 frames. */
export const SILENT_MP3 = Buffer.concat(
  Array.from({ length: 40 }, () => Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x00]), Buffer.alloc(413)])),
);

export type Site = {
  url: string;
  /** Really shuts the server down, so even the service worker gets no answer. */
  stop: () => Promise<void>;
  /** What page loads do: answer normally, return a server error, or never answer. */
  pages: 'ok' | 'error' | 'hang';
};

/** Serves the built app the way Cloudflare does: static files, single-page fallback, _headers. */
export async function startSite(options: { audio?: boolean } = {}): Promise<Site> {
  const rules = headerRules();
  const control = { pages: 'ok' as Site['pages'] };

  const server: Server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;

    if (path.startsWith('/api/audio/')) {
      if (!options.audio) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': SILENT_MP3.length });
      res.end(req.method === 'HEAD' ? undefined : SILENT_MP3);
      return;
    }

    const isPage = !extname(path);
    if (isPage && control.pages === 'hang') return;
    if (isPage && control.pages === 'error') {
      res.writeHead(500, { 'Content-Type': 'text/plain' }).end('Server error');
      return;
    }

    const file = isPage ? 'index.html' : normalize(path).replace(/^[/\\]+/, '');
    const full = join(CLIENT_DIR, file);
    if (!full.startsWith(CLIENT_DIR) || !statSync(full, { throwIfNoEntry: false })?.isFile()) {
      res.writeHead(404).end();
      return;
    }
    const headers = rules.filter((r) => matches(r.path, path)).flatMap((r) => r.headers);
    res.writeHead(
      200,
      Object.fromEntries([['Content-Type', TYPES[extname(file)] ?? 'application/octet-stream'], ...headers]),
    );
    res.end(readFileSync(full));
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://localhost:${port}`,
    get pages() {
      return control.pages;
    },
    set pages(value) {
      control.pages = value;
    },
    stop: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
