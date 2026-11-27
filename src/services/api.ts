import { Lesson, Quiz, QuizAttemptResult, User, UploadedMaterial, NotificationItem, Achievement, LeaderboardUser } from '../types';

const STORAGE_KEYS = {
  USER: 'eduai_user',
  LESSONS: 'eduai_lessons',
  QUIZZES: 'eduai_quizzes',
  UPLOADS: 'eduai_uploads',
  NOTIFICATIONS: 'eduai_notifications',
  ACHIEVEMENTS: 'eduai_achievements',
  LEADERBOARD: 'eduai_leaderboard',
  QUIZ_RESULTS: 'eduai_quiz_results',
  AUTH_TOKEN: 'eduai_auth_token'
};

export const api = {
  // User Management
  getUser: (): User => {
    const saved = localStorage.getItem(STORAGE_KEYS.USER);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return { id: '', name: 'Student', email: '', avatar: '', grade: '', school: '', streak: 0, xp: 0, level: 1, quizzesCompleted: 0, coursesEnrolled: 0, studyHours: 0, bio: '', targetWeeklyHours: 5, joinedDate: '' };
  },

  updateUser: (updates: Partial<User>): User => {
    const current = api.getUser();
    const updated = { ...current, ...updates };
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updated));
    return updated;
  },

  addXP: (amount: number): User => {
    const user = api.getUser();
    const newXP = user.xp + amount;
    const newLevel = Math.floor(newXP / 500) + 1;
    return api.updateUser({ xp: newXP, level: newLevel });
  },

  // Lessons
  getLessons: (): Lesson[] => {
    const saved = localStorage.getItem(STORAGE_KEYS.LESSONS);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return [];
  },

  getLessonById: (id: string): Lesson | undefined => {
    const lessons = api.getLessons();
    return lessons.find(l => l.id === id);
  },

  updateLessonProgress: (id: string, progress: number): void => {
    const lessons = api.getLessons();
    const idx = lessons.findIndex(l => l.id === id);
    if (idx !== -1) {
      lessons[idx].progress = Math.min(100, Math.max(0, progress));
      localStorage.setItem(STORAGE_KEYS.LESSONS, JSON.stringify(lessons));
    }
  },

  addLesson: (lesson: Lesson): void => {
    const lessons = api.getLessons();
    lessons.unshift(lesson);
    localStorage.setItem(STORAGE_KEYS.LESSONS, JSON.stringify(lessons));
  },

  // Quizzes
  getQuizById: (id: string): Quiz | undefined => {
    const saved = localStorage.getItem(STORAGE_KEYS.QUIZZES);
    if (saved) {
      try { return JSON.parse(saved)[id]; } catch { return undefined; }
    }
    return undefined;
  },

  saveQuizResult: (result: QuizAttemptResult): void => {
    const saved = localStorage.getItem(STORAGE_KEYS.QUIZ_RESULTS);
    const results: QuizAttemptResult[] = saved ? JSON.parse(saved) : [];
    results.unshift(result);
    localStorage.setItem(STORAGE_KEYS.QUIZ_RESULTS, JSON.stringify(results));
    // XP and quiz count are added by the study tracker (StudyTracker.tsx), not here.
  },

  /** Every saved attempt on this device, newest first. */
  getQuizResults: (): QuizAttemptResult[] => {
    const saved = localStorage.getItem(STORAGE_KEYS.QUIZ_RESULTS);
    if (!saved) return [];
    try { return JSON.parse(saved); } catch { return []; }
  },

  getLatestQuizResult: (): QuizAttemptResult | null => {
    const saved = localStorage.getItem(STORAGE_KEYS.QUIZ_RESULTS);
    if (saved) {
      const results: QuizAttemptResult[] = JSON.parse(saved);
      return results[0] || null;
    }
    return null;
  },

  // Uploads
  getUploads: (): UploadedMaterial[] => {
    const saved = localStorage.getItem(STORAGE_KEYS.UPLOADS);
    return saved ? JSON.parse(saved) : [];
  },

  addUpload: (material: UploadedMaterial): void => {
    const uploads = api.getUploads();
    uploads.unshift(material);
    localStorage.setItem(STORAGE_KEYS.UPLOADS, JSON.stringify(uploads));
  },

  // Leaderboard
  getLeaderboard: (): LeaderboardUser[] => {
    const saved = localStorage.getItem(STORAGE_KEYS.LEADERBOARD);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return [];
  },

  // Achievements
  getAchievements: (): Achievement[] => {
    const saved = localStorage.getItem(STORAGE_KEYS.ACHIEVEMENTS);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return [];
  },

  // Notifications
  getNotifications: (): NotificationItem[] => {
    const saved = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return [];
  },

  markNotificationsRead: (): void => {
    const notes = api.getNotifications().map(n => ({ ...n, read: true }));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notes));
  },

  // AI Tutor simulation
};
