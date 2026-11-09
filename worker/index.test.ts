import { describe, expect, it } from 'vitest';
import { AUDIO_NAME, app, type Env } from './index';

const emptyBucket = { head: async () => null, get: async () => null } as unknown as R2Bucket;
const env = { MEDIA: emptyBucket } as Env;

describe('worker', () => {
  it('only accepts our voice-note file names', () => {
    expect(AUDIO_NAME.test('P-B-09-hi.mp3')).toBe(true);
    expect(AUDIO_NAME.test('ML12-en.mp3')).toBe(true);
    expect(AUDIO_NAME.test('P-E-09-hi.mp3')).toBe(false);
    expect(AUDIO_NAME.test('P-B-21-hi.mp3')).toBe(false);
    expect(AUDIO_NAME.test('../secrets.mp3')).toBe(false);
    expect(AUDIO_NAME.test('P-B-09-hi.mp3.exe')).toBe(false);
  });

  it('answers health checks with security headers', async () => {
    const res = await app.request('/api/health', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('x-frame-options')).toBe('DENY');
  });

  it('returns 404 for missing audio and unknown routes', async () => {
    expect((await app.request('/api/audio/P-A-01-hi.mp3', {}, env)).status).toBe(404);
    expect((await app.request('/api/audio/evil.mp3', {}, env)).status).toBe(404);
    expect((await app.request('/api/admin', {}, env)).status).toBe(404);
  });
});
