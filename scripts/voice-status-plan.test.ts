import { describe, expect, it } from 'vitest';
import {
  type Expected,
  fileHashes,
  type LiveFile,
  type LocalFile,
  makingOrder,
  nextBatch,
  sameFile,
  voiceStatus,
} from './voice-status-plan';

const game = (name: string, day = 1, makeable = true): Expected => ({
  name,
  language: name.endsWith('-en') ? 'en' : 'hi',
  kind: 'game',
  day,
  makeable,
  ...(makeable ? {} : { blocker: 'no-direction' as const }),
});

const mp3 = (text: string) => {
  const data = Buffer.from(text);
  return { bytes: data.length, ...fileHashes(data) };
};

describe('sameFile', () => {
  const local = mp3('voice');

  it('matches the ETag Supabase gives a one-part upload', () => {
    expect(sameFile(local, { bytes: local.bytes, etag: `"${local.etag}"` })).toBe(true);
  });

  it('matches a plain MD5 ETag', () => {
    expect(sameFile(local, { bytes: local.bytes, etag: local.md5 })).toBe(true);
  });

  it('spots a different file of the same size', () => {
    const other = mp3('Voice');
    expect(sameFile(local, { bytes: local.bytes, etag: `"${other.etag}"` })).toBe(false);
  });

  it('compares sizes when the ETag is some other kind', () => {
    expect(sameFile(local, { bytes: local.bytes, etag: 'abc' })).toBe(true);
    expect(sameFile(local, { bytes: local.bytes + 1, etag: 'abc' })).toBe(false);
  });
});

describe('voiceStatus', () => {
  const file = mp3('a');
  const liveCopy: LiveFile = { bytes: file.bytes, etag: file.etag, uploaded: '2026-11-07' };

  it('places each note in exactly one state', () => {
    const local = new Map<string, LocalFile>([
      ['P-A-01-hi', { mp3: file, wav: false }],
      ['P-A-02-hi', { mp3: mp3('new'), wav: true }],
      ['P-A-03-hi', { mp3: file, wav: false }],
      ['P-A-04-hi', { wav: true }],
    ]);
    const live = new Map<string, LiveFile>([
      ['P-A-01-hi', liveCopy],
      ['P-A-02-hi', liveCopy],
      ['P-A-03-hi', null],
      ['P-A-07-hi', liveCopy],
    ]);
    const states = voiceStatus(
      [
        game('P-A-01-hi'),
        game('P-A-02-hi'),
        game('P-A-03-hi'),
        game('P-A-04-hi'),
        game('P-A-05-hi'),
        game('P-A-06-hi', 6, false),
        game('P-A-07-hi'),
        { name: 'ML01-hi', language: 'hi', kind: 'lesson', day: 1, makeable: false, blocker: 'no-script' },
      ],
      local,
      live,
    ).map((s) => s.state);
    expect(states).toEqual([
      'live',
      'changed',
      'upload',
      'convert',
      'make',
      'no-direction',
      'live',
      'no-script',
    ]);
  });

  it('flags a live note with no local copy', () => {
    const [only] = voiceStatus([game('P-A-07-hi')], new Map(), new Map([['P-A-07-hi', liveCopy]]));
    expect(only).toMatchObject({ state: 'live', noLocalCopy: true, uploaded: '2026-11-07' });
  });

  it('says when the bucket could not be checked', () => {
    const [only] = voiceStatus(
      [game('P-A-01-hi')],
      new Map([['P-A-01-hi', { mp3: file, wav: false }]]),
      undefined,
    );
    expect(only).toMatchObject({ state: 'upload', localOnly: true });
  });
});

describe('making order', () => {
  it('makes every Hindi note first, then goes by pilot day, then band', () => {
    const notes = [game('P-B-02-hi', 2), game('P-A-01-en', 1), game('P-B-01-hi', 1), game('P-A-01-hi', 1)];
    expect(notes.sort(makingOrder).map((n) => n.name)).toEqual([
      'P-A-01-hi',
      'P-B-01-hi',
      'P-B-02-hi',
      'P-A-01-en',
    ]);
  });

  it("puts a day's micro-lesson before that day's games, and later lessons on their own day", () => {
    const lesson = (name: string, day: number): Expected => ({
      name,
      language: name.endsWith('-en') ? 'en' : 'hi',
      kind: 'lesson',
      day,
      makeable: true,
    });
    const notes = [
      game('P-A-04-hi', 4),
      lesson('ML12-hi', 20),
      lesson('ML03-hi', 4),
      game('P-A-05-hi', 5),
      lesson('ML01-en', 1),
      lesson('ML01-hi', 1),
    ];
    expect(notes.sort(makingOrder).map((n) => n.name)).toEqual([
      'ML01-hi',
      'ML03-hi',
      'P-A-04-hi',
      'P-A-05-hi',
      'ML12-hi',
      'ML01-en',
    ]);
  });

  it('fills a day without going over, but always offers at least one note', () => {
    const queue = [2, 2, 1, 2, 2, 2].map((requests, i) => ({ name: `n${i}`, requests }));
    expect(nextBatch(queue, 5).map((n) => n.name)).toEqual(['n0', 'n1', 'n2']);
    expect(nextBatch([{ name: 'big', requests: 3 }], 2)).toHaveLength(1);
  });
});
