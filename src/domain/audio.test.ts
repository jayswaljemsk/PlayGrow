import { describe, expect, it } from 'vitest';
import {
  expectedAudioFiles,
  gameAudioFile,
  lessonAudioFile,
  MAX_AUDIO_BYTES,
  summariseAudioCheck,
} from './audio';

describe('audio file names', () => {
  it('match the recording guide', () => {
    expect(gameAudioFile('P-B-09', 'hi')).toBe('P-B-09-hi.mp3');
    expect(lessonAudioFile('ML1', 'hi')).toBe('ML01-hi.mp3');
    expect(lessonAudioFile('ML12', 'en')).toBe('ML12-en.mp3');
  });

  it('list every file in both languages', () => {
    expect(expectedAudioFiles(['P-A-01'], ['ML1'])).toEqual([
      'P-A-01-hi.mp3',
      'ML01-hi.mp3',
      'P-A-01-en.mp3',
      'ML01-en.mp3',
    ]);
  });
});

describe('summariseAudioCheck', () => {
  it('separates missing, unreachable and oversized files', () => {
    const summary = summariseAudioCheck([
      { file: 'ok.mp3', found: true, bytes: 300_000 },
      { file: 'big.mp3', found: true, bytes: MAX_AUDIO_BYTES + 1 },
      { file: 'gone.mp3', found: false, bytes: null },
      { file: 'noanswer.mp3', found: null, bytes: null },
    ]);
    expect(summary).toEqual({
      total: 4,
      found: 2,
      missing: ['gone.mp3'],
      unreachable: ['noanswer.mp3'],
      tooLarge: ['big.mp3'],
    });
  });
});
