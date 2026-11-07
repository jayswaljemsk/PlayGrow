import { ChevronDown, Lightbulb } from 'lucide-react';
import { useState } from 'react';
import { useFamily } from '../app/family';
import { getMicroLessons } from '../content';
import type { MicroLesson } from '../content/types';
import type { Language } from '../data';
import { LessonVoice } from './Helpers';
import { Card, Md } from './ui';

/** Lessons shared across siblings, so a tip opens once any child has played its day. */
function Tip({ lesson, language }: { lesson: MicroLesson; language: Language }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <Card className="overflow-hidden">
        <details onToggle={(e) => setOpen(e.currentTarget.open)} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-ink-3">Day {lesson.day}</span>
              <span className="block font-semibold">{lesson.title}</span>
            </span>
            <ChevronDown
              className="size-4 shrink-0 text-ink-3 transition group-open:rotate-180"
              aria-hidden
            />
          </summary>
          {open ? (
            <div className="px-4 pb-4">
              <p className="text-ink-3 italic">“{lesson.lineHi}”</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
                <Md text={lesson.body} />
              </p>
              {/* Only asks the server about a recording once the parent opens the tip. */}
              <LessonVoice lessonId={lesson.id} language={language} />
            </div>
          ) : null}
        </details>
      </Card>
    </li>
  );
}

/** Every parent tip reached so far. Later tips stay hidden, so nothing feels like falling behind. */
export function TipsLibrary() {
  const { plays, profile } = useFamily();
  const reached = new Set(plays.map((p) => p.day));
  const tips = getMicroLessons().filter((lesson) => reached.has(lesson.day));
  return (
    <section className="mb-8" aria-label="Tips for you">
      <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
        <Lightbulb className="size-5 text-terra" aria-hidden /> Tips for you
      </h2>
      {tips.length === 0 ? (
        <Card className="p-5 text-[15px] leading-relaxed text-ink-2">
          Your first one-minute tip arrives after Day 1’s game. Each one stays here to read again.
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {tips.map((lesson) => (
            <Tip key={lesson.id} lesson={lesson} language={profile?.language ?? 'hi'} />
          ))}
        </ul>
      )}
    </section>
  );
}
