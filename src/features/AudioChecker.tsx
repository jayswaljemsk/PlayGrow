import { CheckCircle2, ListChecks } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button, Card, Notice } from '../components/ui';
import { getBand, getMicroLessons } from '../content';
import { type AudioCheckResult, expectedAudioFiles, summariseAudioCheck } from '../domain/audio';
import { config } from '../lib/env';

const BANDS = ['A', 'B', 'C', 'D'] as const;
// Gentle on a phone connection and on the free storage plan.
const AT_A_TIME = 6;

async function checkFile(file: string): Promise<AudioCheckResult> {
  try {
    const res = await fetch(`${config.audioBaseUrl}/${file}`, { method: 'HEAD', cache: 'no-store' });
    const isAudio = (res.headers.get('content-type') ?? '').startsWith('audio/');
    const length = Number(res.headers.get('content-length'));
    return { file, found: res.ok && isAudio, bytes: length > 0 ? length : null };
  } catch {
    return { file, found: null, bytes: null };
  }
}

function FileList({ title, files }: { title: string; files: string[] }) {
  if (!files.length) return null;
  return (
    <details className="mt-3 rounded-2xl bg-paper-2 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-ink-2">
        {title} ({files.length})
      </summary>
      <p className="mt-2 text-sm leading-relaxed break-words text-ink-2">{files.join(', ')}</p>
    </details>
  );
}

/** Checks every voice note the pilot expects, so a gap is found before a family finds it. */
export function AudioChecker() {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [results, setResults] = useState<AudioCheckResult[] | null>(null);
  const running = useRef(false);

  async function run() {
    if (running.current) return;
    running.current = true;
    setResults(null);
    const gameIds = BANDS.flatMap((b) => getBand(b).games.map((g) => g.id));
    const files = expectedAudioFiles(
      gameIds,
      getMicroLessons().map((m) => m.id),
    );
    const out: AudioCheckResult[] = [];
    setProgress({ done: 0, total: files.length });
    for (let i = 0; i < files.length; i += AT_A_TIME) {
      out.push(...(await Promise.all(files.slice(i, i + AT_A_TIME).map(checkFile))));
      setProgress({ done: out.length, total: files.length });
    }
    setProgress(null);
    setResults(out);
    running.current = false;
  }

  const summary = results ? summariseAudioCheck(results) : null;
  return (
    <Card className="p-5">
      <h2 className="text-xl font-semibold">Voice note check</h2>
      <p className="mt-1 text-sm text-ink-3">
        Looks for all 80 games and 12 parent tips in Hinglish and English. A missing file shows the written
        script to parents instead.
      </p>

      {summary ? (
        <div className="mt-4">
          <p className="flex items-center gap-2 font-semibold text-ink">
            {summary.found === summary.total ? (
              <CheckCircle2 className="size-5 text-leaf" aria-hidden />
            ) : null}
            {summary.found} of {summary.total} recordings found
          </p>
          <FileList title="Missing" files={summary.missing} />
          <FileList title="Over the 2 MB limit" files={summary.tooLarge} />
          {summary.unreachable.length ? (
            <div className="mt-3">
              <Notice tone="warn">
                {summary.unreachable.length} files couldn’t be checked. Please check your connection and run
                this again.
              </Notice>
            </div>
          ) : null}
        </div>
      ) : null}

      <Button variant="secondary" className="mt-4" busy={Boolean(progress)} onClick={run}>
        <ListChecks className="size-4" />
        {progress ? `Checking ${progress.done} of ${progress.total}` : 'Check recordings'}
      </Button>
    </Card>
  );
}
