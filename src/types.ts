export type Page =
  | 'dashboard'
  | 'lessons'
  | 'lesson-detail'
  | 'upload'
  | 'ai-chat'
  | 'quiz'
  | 'quiz-results'
  | 'flashcards'
  | 'plan'
  | 'progress'
  | 'leaderboard'
  | 'achievements'
  | 'profile'
  | 'settings'
  | 'login'
  | 'register'
  | 'forgot-password';

export interface User {
  id: string;
  /** Chosen at sign-up (student or teacher). Only teachers can create classes. Missing on older accounts = student.
   *  'admin' is the developer's account; it can only be set from the Firebase console. */
  role?: 'student' | 'teacher' | 'admin';
  name: string;
  email: string;
  avatar: string;
  grade: string;
  school: string;
  streak: number;
  xp: number;
  level: number;
  quizzesCompleted: number;
  coursesEnrolled: number;
  studyHours: number;
  bio: string;
  targetWeeklyHours: number;
  joinedDate: string;
  /** Seconds studied per local day ("YYYY-MM-DD"). streak and studyHours (this week) are derived from it. */
  studyLog?: Record<string, number>;
  /** Cairo days ("YYYY-MM-DD") the app was opened; the streak is counted from these. */
  visitDays?: string[];
  /** How many achievements are earned; decides the achievement frame (10, 20, 30). */
  achievementCount?: number;
  /** Ids of every achievement ever earned; an achievement stays earned once it is. */
  achievementsEarned?: string[];
}

export interface Lesson {
  id: string;
  title: string;
  subject: 'Mathematics' | 'Computer Science' | 'Physics' | 'Biology' | 'Chemistry' | 'AI & Data';
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  duration: string;
  progress: number; // 0 - 100
  thumbnail: string;
  summary: string;
  content: string;
  keyPoints: string[];
  aiNotes: string;
  hasQuiz: boolean;
  quizId?: string;
  uploadedBy?: string;
  sourceMaterialId?: string;
  dateAdded: string;
  /** Where Firebase AI Logic wrote the lesson: "on_device" (Gemini Nano) or "in_cloud". */
  madeWith?: string;
}

export interface UploadedMaterial {
  id: string;
  fileName: string;
  fileSize: string;
  fileType: 'pdf' | 'image' | 'doc';
  uploadDate: string;
  status: 'processing' | 'ready' | 'failed';
  extractedTextPreview?: string;
  aiAction: 'summary' | 'quiz' | 'flashcards' | 'lesson';
  associatedLessonId?: string;
  storagePath?: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  /** Spaced-repetition box: 0 = new or forgotten, higher = known for longer. */
  box: number;
  /** Local day ("YYYY-MM-DD") the card is next due. */
  due: string;
  reps: number;
}

/** One deck per lesson; its id is the lesson id. */
export interface FlashcardDeck {
  id: string;
  lessonId: string;
  title: string;
  subject: Lesson['subject'];
  cards: Flashcard[];
  createdAt: string;
}

/** A class a teacher creates; students join it with its code. */
export interface Classroom {
  id: string;
  /** 6 characters, no look-alike letters (no 0/O, 1/I). */
  code: string;
  name: string;
  teacherId: string;
  teacherName: string;
  memberIds: string[];
  createdAt: string;
}

/** A student's stats as their class sees them; each student keeps their own entry up to date. */
export interface ClassMember {
  uid: string;
  name: string;
  avatar: string;
  xp: number;
  streak: number;
  quizzesCompleted: number;
  studyHours: number;
  /** Earned achievements, for the achievement frame. */
  achievements?: number;
  updatedAt: string;
}

/** One thing to do on one day of a study plan. */
export interface PlanTask {
  id: string;
  /** Local day it is planned for ("YYYY-MM-DD"). */
  date: string;
  kind: 'read' | 'cards' | 'quiz';
  /** Missing on a "review all due cards" task. */
  lessonId?: string;
  lessonTitle?: string;
  quizId?: string;
  /** A quiz taken again in the review phase or the day before the exam. */
  again?: boolean;
  done: boolean;
}

export interface StudyPlan {
  id: string;
  examTitle: string;
  /** Local day of the exam ("YYYY-MM-DD"). */
  examDate: string;
  lessonIds: string[];
  tasks: PlanTask[];
  createdAt: string;
  /** More than 4 tasks a day were needed to fit before the exam. */
  tight: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  type: 'multiple-choice' | 'true-false';
  options: string[];
  correctAnswer: number; // index
  explanation: string;
  /** Question bank only: the bank had no answer, so the AI chose this one. */
  aiAnswer?: boolean;
}

export interface Quiz {
  id: string;
  lessonId: string;
  title: string;
  subject: string;
  timeLimitMinutes: number;
  xpReward: number;
  questions: QuizQuestion[];
  /** Set on a "practice my mistakes" quiz: the id of the quiz it was made from. */
  reviewOf?: string;
  /** 'bank' = the professor's question bank, practised as it is written. */
  kind?: 'lesson' | 'bank' | 'review';
  /** ISO time it was made (question banks). */
  createdAt?: string;
}

export interface QuizAttemptResult {
  quizId: string;
  quizTitle: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  xpEarned: number;
  timeTakenSeconds: number;
  answers: {
    questionId: string;
    selectedOption: number;
    isCorrect: boolean;
    explanation: string;
    /** Saved so the results page can show what was asked and answered. */
    question?: string;
    selectedText?: string;
    correctText?: string;
    /** Question bank: the right answer was suggested by the AI, not given by the bank. */
    aiAnswer?: boolean;
  }[];
  aiFeedback: string;
  date: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  attachedContext?: string;
  isStreaming?: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'reminder' | 'achievement' | 'quiz' | 'system';
  read: boolean;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  progress: number;
  maxProgress: number;
  unlocked: boolean;
  unlockedDate?: string;
  xpBonus: number;
}

export interface LeaderboardUser {
  rank: number;
  id: string;
  name: string;
  avatar: string;
  xp: number;
  streak: number;
  badge: string;
  isCurrentUser?: boolean;
}
