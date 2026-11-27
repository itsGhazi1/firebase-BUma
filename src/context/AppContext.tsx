import React, { createContext, useContext, useState, useEffect } from 'react';
import { Page, User, NotificationItem } from '../types';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

interface AppContextType {
  currentPage: Page;
  setCurrentPage: (page: Page) => void;
  selectedLessonId: string | null;
  setSelectedLessonId: (id: string | null) => void;
  selectedQuizId: string | null;
  setSelectedQuizId: (id: string | null) => void;
  currentUser: User;
  setCurrentUser: (user: User) => void;
  refreshUser: () => void;
  notifications: NotificationItem[];
  unreadCount: number;
  markNotificationsAsRead: () => void;
  isNotificationsModalOpen: boolean;
  setIsNotificationsModalOpen: (open: boolean) => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const VALID_PAGES: Page[] = [
  'dashboard', 'lessons', 'lesson-detail', 'upload', 'ai-chat',
  'quiz', 'quiz-results', 'flashcards', 'plan', 'progress',
  'leaderboard', 'achievements', 'profile', 'settings'
];

const getStoredPage = (): Page => {
  try {
    const hash = window.location.hash.replace('#', '') as Page;
    if (VALID_PAGES.includes(hash)) return hash;
    const saved = sessionStorage.getItem('eduai_currentPage') as Page;
    if (VALID_PAGES.includes(saved)) return saved;
  } catch {}
  return 'dashboard';
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [currentPage, setCurrentPageState] = useState<Page>(getStoredPage);
  const [selectedLessonId, setSelectedLessonIdState] = useState<string | null>(() => {
    try { return sessionStorage.getItem('eduai_selectedLessonId'); } catch { return null; }
  });
  const [selectedQuizId, setSelectedQuizIdState] = useState<string | null>(() => {
    try { return sessionStorage.getItem('eduai_selectedQuizId'); } catch { return null; }
  });
  const [currentUser, setCurrentUser] = useState<User>(user || api.getUser());
  const [notifications, setNotifications] = useState<NotificationItem[]>(api.getNotifications());
  const [isNotificationsModalOpen, setIsNotificationsModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const setCurrentPage = (page: Page) => {
    setCurrentPageState(page);
    try {
      sessionStorage.setItem('eduai_currentPage', page);
      if (window.location.hash.replace('#', '') !== page) {
        window.history.replaceState(null, '', `#${page}`);
      }
    } catch {}
  };

  const setSelectedLessonId = (id: string | null) => {
    setSelectedLessonIdState(id);
    try {
      if (id) sessionStorage.setItem('eduai_selectedLessonId', id);
      else sessionStorage.removeItem('eduai_selectedLessonId');
    } catch {}
  };

  const setSelectedQuizId = (id: string | null) => {
    setSelectedQuizIdState(id);
    try {
      if (id) sessionStorage.setItem('eduai_selectedQuizId', id);
      else sessionStorage.removeItem('eduai_selectedQuizId');
    } catch {}
  };

  // Sync with browser back/forward buttons and hash navigation
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '') as Page;
      if (VALID_PAGES.includes(hash) && hash !== currentPage) {
        setCurrentPageState(hash);
        try { sessionStorage.setItem('eduai_currentPage', hash); } catch {}
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [currentPage]);

  /**
   * Re-reads the saved profile. The copy from sign-in (`user`) goes stale after
   * edits, so the locally saved profile wins when it belongs to the same account.
   */
  const refreshUser = () => {
    const saved = api.getUser();
    setCurrentUser(user && saved.id !== user.id ? user : saved);
  };

  const markNotificationsAsRead = () => {
    api.markNotificationsRead();
    setNotifications(api.getNotifications());
  };

  useEffect(() => {
    setCurrentUser(user || api.getUser());
    if (user) {
      void import('../services/learning').then(({ getStudentLessons }) => getStudentLessons(user.id)).then((lessons) => {
        setSelectedLessonIdState((prev) => {
          if (prev) return prev;
          const fallback = lessons[0]?.id || null;
          if (fallback) try { sessionStorage.setItem('eduai_selectedLessonId', fallback); } catch {}
          return fallback;
        });
      }).catch(() => undefined);
    }
  }, [user]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <AppContext.Provider
      value={{
        currentPage,
        setCurrentPage,
        selectedLessonId,
        setSelectedLessonId,
        selectedQuizId,
        setSelectedQuizId,
        currentUser,
        setCurrentUser,
        refreshUser,
        notifications,
        unreadCount,
        markNotificationsAsRead,
        isNotificationsModalOpen,
        setIsNotificationsModalOpen,
        isMobileMenuOpen,
        setIsMobileMenuOpen,
        toastMessage,
        showToast
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};
