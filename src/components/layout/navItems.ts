import type React from 'react';
import { BookOpen, Layers, CalendarDays, Bot, HelpCircle, Home, TrendingUp, Upload, Users, Award, User, Settings } from 'lucide-react';
import { Page } from '../../types';

export interface NavItem {
  id: Extract<Page, 'dashboard' | 'lessons' | 'flashcards' | 'plan' | 'upload' | 'ai-chat' | 'quiz' | 'progress' | 'leaderboard' | 'achievements' | 'profile' | 'settings'>;
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
}

export const primaryNav: NavItem[] = [
  { id: 'dashboard', icon: Home },
  { id: 'lessons', icon: BookOpen },
  { id: 'flashcards', icon: Layers },
  { id: 'upload', icon: Upload },
  { id: 'ai-chat', icon: Bot },
  { id: 'quiz', icon: HelpCircle },
  { id: 'progress', icon: TrendingUp },
];

export const accountNav: NavItem[] = [
  { id: 'plan', icon: CalendarDays },
  { id: 'leaderboard', icon: Users },
  { id: 'achievements', icon: Award },
  { id: 'profile', icon: User },
  { id: 'settings', icon: Settings },
];

/** Which nav tab a page belongs to, so detail pages keep their parent tab lit. */
export const tabFor = (page: Page): Page => {
  if (page === 'lesson-detail') return 'lessons';
  if (page === 'quiz-results') return 'quiz';
  return page;
};

export const spring = { type: 'spring', stiffness: 420, damping: 36, mass: 0.9 } as const;
export const softEase = [0.22, 1, 0.36, 1] as const;
