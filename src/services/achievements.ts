import type React from 'react';
import { Flame, Trophy, Star, Target, Zap, Award, BookOpen, Library, ListChecks, Layers, Cpu, Users, RotateCcw, Clock, Crown, Sparkles, Feather, Gem, Medal, Brain } from 'lucide-react';
import type { QuizAttemptResult, User } from '../types';
import { getStudentBanks, getStudentDecks, getStudentLessons } from './learning';
import { getMyClasses } from './classes';

/** Counts read from the student's own library. */
export type LibraryCounts = { lessons: number; banks: number; reps: number; nano: number; classes: number };
export const emptyLibrary: LibraryCounts = { lessons: 0, banks: 0, reps: 0, nano: 0, classes: 0 };

export async function fetchLibrary(uid: string): Promise<LibraryCounts> {
  const [lessons, banks, decks, classes] = await Promise.all([
    getStudentLessons(uid).catch(() => []),
    getStudentBanks(uid).catch(() => []),
    getStudentDecks(uid).catch(() => []),
    getMyClasses(uid).catch(() => []),
  ]);
  return {
    lessons: lessons.length,
    banks: banks.length,
    reps: decks.reduce((n, d) => n + d.cards.reduce((m, c) => m + (c.reps || 0), 0), 0),
    nano: lessons.filter((l) => String(l.madeWith || '').includes('device')).length,
    classes: classes.filter((c) => c.memberIds.includes(uid)).length,
  };
}

export type Badge = { id: string; icon: React.ComponentType<{ size?: number; className?: string }>; value: number; goal: number; earned?: boolean };

/** Every achievement, in the order shown. Each one's title is `id` and its description `${id}d` in the page's strings. */
export function buildBadges(u: User, lib: LibraryCounts, results: QuizAttemptResult[]): Badge[] {
  const best = Math.max(0, ...results.map((r) => r.percentage));
  const perfects = results.filter((r) => r.percentage === 100).length;
  const bestReview = Math.max(0, ...results.filter((r) => r.quizId.includes('_review_')).map((r) => r.percentage));
  const hours = Math.floor(Object.values(u.studyLog ?? {}).reduce((n, sec) => n + sec, 0) / 3600);
  const q = u.quizzesCompleted;
  const s = u.streak;
  return [
    { id: 'quiz1', icon: Trophy, value: q, goal: 1 },
    { id: 'streak3', icon: Flame, value: s, goal: 3 },
    { id: 'quiz5', icon: Target, value: q, goal: 5 },
    { id: 'perfect', icon: Star, value: best, goal: 100 },
    { id: 'streak7', icon: Flame, value: s, goal: 7 },
    { id: 'level5', icon: Award, value: u.level, goal: 5 },
    { id: 'streak14', icon: Flame, value: s, goal: 14 },
    { id: 'xp2000', icon: Zap, value: u.xp, goal: 2000 },
    { id: 'quiz20', icon: Trophy, value: q, goal: 20 },
    { id: 'lesson1', icon: BookOpen, value: lib.lessons, goal: 1 },
    { id: 'bank1', icon: ListChecks, value: lib.banks, goal: 1 },
    { id: 'classmate', icon: Users, value: lib.classes, goal: 1 },
    { id: 'nano', icon: Cpu, value: lib.nano, goal: 1 },
    { id: 'lesson5', icon: Library, value: lib.lessons, goal: 5 },
    { id: 'mistakes', icon: RotateCcw, value: bestReview, goal: 100 },
    { id: 'cards', icon: Layers, value: lib.reps, goal: 25 },
    { id: 'hours10', icon: Clock, value: hours, goal: 10 },
    { id: 'level10', icon: Award, value: u.level, goal: 10 },
    { id: 'streak30', icon: Flame, value: s, goal: 30 },
    { id: 'level30', icon: Crown, value: u.level, goal: 30 },
    { id: 'perfect3', icon: Sparkles, value: perfects, goal: 3 },
    { id: 'quiz50', icon: Trophy, value: q, goal: 50 },
    { id: 'lesson10', icon: Library, value: lib.lessons, goal: 10 },
    { id: 'bank5', icon: ListChecks, value: lib.banks, goal: 5 },
    { id: 'cards100', icon: Brain, value: lib.reps, goal: 100 },
    { id: 'hours50', icon: Clock, value: hours, goal: 50 },
    { id: 'level20', icon: Medal, value: u.level, goal: 20 },
    { id: 'xp10000', icon: Gem, value: u.xp, goal: 10000 },
    { id: 'streak60', icon: Feather, value: s, goal: 60 },
    { id: 'level50', icon: Crown, value: u.level, goal: 50 },
  ];
}

export const isEarned = (b: Badge) => Boolean(b.earned) || b.value >= b.goal;
export const earnedCount = (badges: Badge[]) => badges.filter(isEarned).length;

/** Achievement frames start at these numbers of earned achievements. */
export const ACHIEVEMENT_FRAMES = [10, 20, 30] as const;
export const nextAchievementFrame = (earned: number) => ACHIEVEMENT_FRAMES.find((n) => n > earned) ?? null;
