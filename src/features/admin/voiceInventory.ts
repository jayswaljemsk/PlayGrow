import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getBand, getMicroLessons } from '../../content';
import { BANDS } from '../../content/types';
import { type AudioCheckResult, expectedAudioFiles } from '../../domain/audio';
import { config } from '../../lib/env';

// Gentle on a phone connection and on the free storage plan.
const AT_A_TIME = 6;

export const audioUrl = (file: string) => `${config.audioBaseUrl}/${file}`;

export const ALL_AUDIO_FILES = expectedAudioFiles(
  BANDS.flatMap((b) => getBand(b).games.map((g) => g.id)),
  getMicroLessons().map((m) => m.id),
);

async function checkFile(file: string): Promise<AudioCheckResult> {
  try {
    const res = await fetch(audioUrl(file), { method: 'HEAD', cache: 'no-store' });
    const isAudio = (res.headers.get('content-type') ?? '').startsWith('audio/');
    const length = Number(res.headers.get('content-length'));
    return { file, found: res.ok && isAudio, bytes: length > 0 ? length : null };
  } catch {
    return { file, found: null, bytes: null };
  }
}

/**
 * Asks the server about every voice note the pilot expects, once per visit.
 * Pull to refresh, or "Check again", asks again after new uploads.
 */
export function useVoiceInventory() {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const query = useQuery({
    queryKey: ['voice-inventory'],
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: async () => {
      const files = ALL_AUDIO_FILES;
      const out: AudioCheckResult[] = [];
      setProgress({ done: 0, total: files.length });
      try {
        for (let i = 0; i < files.length; i += AT_A_TIME) {
          out.push(...(await Promise.all(files.slice(i, i + AT_A_TIME).map(checkFile))));
          setProgress({ done: out.length, total: files.length });
        }
      } finally {
        setProgress(null);
      }
      return out;
    },
  });
  const byFile = new Map((query.data ?? []).map((r) => [r.file, r]));
  return {
    results: query.data ?? null,
    byFile,
    /** True or false once the server has answered; undefined before, or if it couldn't be asked. */
    found: (file: string) => byFile.get(file)?.found ?? undefined,
    /** Once a file has been checked: true, false, or null if the server couldn't be asked. */
    status: (file: string): boolean | null | undefined => byFile.get(file)?.found,
    checking: query.isFetching,
    progress,
    checkAgain: () => void query.refetch(),
  };
}
