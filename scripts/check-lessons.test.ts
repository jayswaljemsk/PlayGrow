import { describe, expect, it } from 'vitest';
import { lessonScheduleProblems } from './check-lessons';

const lessons = [{ id: 'ML1', day: 1 }];

describe('lessonScheduleProblems', () => {
  it('accepts a band with the lesson on its day', () => {
    const games = [
      { day: 1, microLesson: 'ML1' },
      { day: 2, microLesson: null },
    ];
    expect(lessonScheduleProblems([{ id: 'A', games }], lessons)).toEqual([]);
  });

  it('catches a lesson missing from a band', () => {
    const games = [{ day: 1, microLesson: null }];
    expect(lessonScheduleProblems([{ id: 'A', games }], lessons)).toEqual(['Band A Day 1 should show ML1']);
  });

  it('catches a lesson on the wrong day', () => {
    const games = [
      { day: 1, microLesson: 'ML1' },
      { day: 2, microLesson: 'ML1' },
    ];
    expect(lessonScheduleProblems([{ id: 'A', games }], lessons)).toEqual([
      'Band A Day 2 shows ML1 on the wrong day',
    ]);
  });
});
