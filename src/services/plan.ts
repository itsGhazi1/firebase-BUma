/**
 * Study plan up to an exam, built on the device (no AI needed).
 *
 * Days from today to the day before the exam are split into three parts:
 *   1. Learn (about 60% of the days): for each lesson read it, review its
 *      cards, then take its quiz, spread evenly.
 *   2. Review (the days after): all due cards, plus one quiz taken again,
 *      cycling through the lessons.
 *   3. The day before the exam: every quiz once more.
 * The exam day itself gets one light card review.
 */
import type { Lesson, PlanTask, StudyPlan } from '../types';
import { dayKey } from './studyStats';

const MAX_TASKS_PER_DAY = 4;

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
/** "YYYY-MM-DD" read as a local date (not UTC). */
export const parseDay = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export const daysBetween = (from: Date, to: Date) => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86400000);

type Draft = Omit<PlanTask, 'id' | 'date' | 'done'>;

export function buildPlan(examTitle: string, examDate: string, lessons: Lesson[], today = new Date()): StudyPlan {
  const daysLeft = daysBetween(today, parseDay(examDate));
  if (daysLeft < 1) throw new Error('The exam date must be after today.');
  if (!lessons.length) throw new Error('Choose at least one lesson.');

  const studyDays = Array.from({ length: daysLeft }, (_, i) => dayKey(addDays(startOfDay(today), i)));
  const hasMockDay = studyDays.length >= 3;
  const learnDayCount = Math.max(1, Math.min(studyDays.length - (hasMockDay ? 1 : 0), Math.ceil(studyDays.length * 0.6)));

  const ref = (l: Lesson) => ({ lessonId: l.id, lessonTitle: l.title });
  const withQuiz = lessons.filter((l) => l.hasQuiz && l.quizId);

  // 1. Learn: read → cards → quiz for each lesson, in order
  const learn: Draft[] = lessons.flatMap((l) => [
    { kind: 'read' as const, ...ref(l) },
    { kind: 'cards' as const, ...ref(l) },
    ...(l.hasQuiz && l.quizId ? [{ kind: 'quiz' as const, ...ref(l), quizId: l.quizId }] : []),
  ]);
  const perDay = Math.ceil(learn.length / learnDayCount);
  const byDay = new Map<string, Draft[]>();
  learn.forEach((task, i) => {
    const day = studyDays[Math.min(learnDayCount - 1, Math.floor(i / perDay))];
    byDay.set(day, [...(byDay.get(day) ?? []), task]);
  });

  // 2. Review days
  const reviewDays = studyDays.slice(learnDayCount, hasMockDay ? -1 : undefined);
  reviewDays.forEach((day, i) => {
    const tasks: Draft[] = [{ kind: 'cards' }];
    const l = withQuiz[i % Math.max(1, withQuiz.length)];
    if (l) tasks.push({ kind: 'quiz', ...ref(l), quizId: l.quizId, again: true });
    byDay.set(day, tasks);
  });

  // 3. Day before the exam: every quiz once more
  if (hasMockDay) {
    const day = studyDays[studyDays.length - 1];
    byDay.set(day, withQuiz.length ? withQuiz.map((l) => ({ kind: 'quiz' as const, ...ref(l), quizId: l.quizId, again: true })) : [{ kind: 'cards' }]);
  }

  // Exam day: a light review only
  byDay.set(examDate, [{ kind: 'cards' }]);

  const tasks: PlanTask[] = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([date, list]) => list.map((t, i) => ({ ...t, id: `${date}_${i}`, date, done: false })));

  return {
    id: `plan_${Date.now()}`,
    examTitle: examTitle.trim(),
    examDate,
    lessonIds: lessons.map((l) => l.id),
    tasks,
    createdAt: new Date().toISOString(),
    tight: perDay > MAX_TASKS_PER_DAY,
  };
}

/** Undone tasks planned for today or earlier: today's list, with anything missed carried over. */
export const tasksForToday = (plan: StudyPlan, today = new Date()) => plan.tasks.filter((t) => !t.done && t.date <= dayKey(today));

/**
 * Marks the first matching open task (today or overdue) as done. A finished
 * quiz or lesson counts for its lesson; a card review counts for its lesson's
 * card task or for a "review all cards" task.
 */
export function completeMatching(plan: StudyPlan, kind: PlanTask['kind'], lessonId?: string, today = new Date()): StudyPlan | null {
  const open = tasksForToday(plan, today).filter((t) => t.kind === kind);
  const hit = open.find((t) => t.lessonId && t.lessonId === lessonId) ?? (kind === 'cards' ? open.find((t) => !t.lessonId) : undefined);
  if (!hit) return null;
  return { ...plan, tasks: plan.tasks.map((t) => (t.id === hit.id ? { ...t, done: true } : t)) };
}
