// Writes public/_headers (applied by Cloudflare to static files) from the
// same source the Worker uses, so API and static responses match.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SECURITY_HEADERS } from '../worker/headers';

const lines = ['/*', ...Object.entries(SECURITY_HEADERS).map(([k, v]) => `  ${k}: ${v}`)];
lines.push('', '/assets/*', '  Cache-Control: public, max-age=31536000, immutable');
lines.push('', '/sw.js', '  Cache-Control: no-cache');
lines.push('', '/manifest.webmanifest', '  Cache-Control: no-cache', '');
writeFileSync(join(import.meta.dirname, '..', 'public', '_headers'), lines.join('\n'));
console.log('public/_headers written');
