/** Every band must show each parent micro-lesson on its listed day, and only there. */
export function lessonScheduleProblems(
  bands: { id: string; games: { day: number; microLesson: string | null }[] }[],
  lessons: { id: string; day: number }[],
): string[] {
  const problems: string[] = [];
  for (const band of bands) {
    for (const lesson of lessons) {
      const game = band.games.find((g) => g.day === lesson.day);
      if (game?.microLesson !== lesson.id) {
        problems.push(`Band ${band.id} Day ${lesson.day} should show ${lesson.id}`);
      }
    }
    for (const game of band.games) {
      if (game.microLesson && lessons.find((l) => l.id === game.microLesson)?.day !== game.day) {
        problems.push(`Band ${band.id} Day ${game.day} shows ${game.microLesson} on the wrong day`);
      }
    }
  }
  return problems;
}
