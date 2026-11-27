import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Owl } from './components/brand/Owl';
import { softEase } from './components/layout/navItems';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import { Navbar } from './components/layout/Navbar';
import { MobileNav } from './components/layout/MobileNav';
import { NotificationsModal } from './components/layout/NotificationsModal';
import { AchievementSync } from './components/AchievementSync';
import { StudyTracker } from './components/StudyTracker';
import { ClassSync } from './components/ClassSync';
import { DeviceModelBootstrap } from './components/DeviceModel';

// Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { LessonsPage } from './pages/LessonsPage';
import { LessonDetailPage } from './pages/LessonDetailPage';
import { UploadMaterialsPage } from './pages/UploadMaterialsPage';
import { AIChatPage } from './pages/AIChatPage';
import { QuizPage } from './pages/QuizPage';
import { QuizResultsPage } from './pages/QuizResultsPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { StudyPlanPage } from './pages/StudyPlanPage';
import { LearningProgressPage } from './pages/LearningProgressPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';

const AppContent: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { currentPage, toastMessage } = useApp();
  const { t } = usePreferences();

  const app = useApp();
  useEffect(() => { if (user) app.setCurrentUser(user); }, [user]);

  if (isLoading) {
    return (
      <div className="min-h-screen grid place-items-center bg-mint-soft">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease: softEase }} className="flex flex-col items-center gap-3">
          <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}>
            <Owl size={72} />
          </motion.div>
          <span className="text-sm text-muted">{t('app.loading')}</span>
        </motion.div>
      </div>
    );
  }

  // Auth pages view
  if (!isAuthenticated) {
    const authPage = currentPage === 'register' ? <RegisterPage /> : currentPage === 'forgot-password' ? <ForgotPasswordPage /> : <LoginPage />;
    return <AnimatePresence mode="wait"><PageFade key={currentPage === 'register' || currentPage === 'forgot-password' ? currentPage : 'login'}>{authPage}</PageFade></AnimatePresence>;
  }

  // Authenticated App View
  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'lessons':
        return <LessonsPage />;
      case 'lesson-detail':
        return <LessonDetailPage />;
      case 'upload':
        return <UploadMaterialsPage />;
      case 'ai-chat':
        return <AIChatPage />;
      case 'quiz':
        return <QuizPage />;
      case 'quiz-results':
        return <QuizResultsPage />;
      case 'flashcards':
        return <FlashcardsPage />;
      case 'plan':
        return <StudyPlanPage />;
      case 'progress':
        return <LearningProgressPage />;
      case 'leaderboard':
        return <LeaderboardPage />;
      case 'achievements':
        return <AchievementsPage />;
      case 'profile':
        return <ProfilePage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen bg-mint-soft text-ink flex flex-col">
      <Navbar />

      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-8 pb-8 lg:pb-12">
        <AnimatePresence mode="wait" initial={false}>
          <PageFade key={currentPage}>{renderCurrentPage()}</PageFade>
        </AnimatePresence>
      </main>

      <MobileNav />
      <NotificationsModal />
      <StudyTracker />
      <ClassSync />
      <AchievementSync />
      <DeviceModelBootstrap />

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:end-6 z-50 flex items-center gap-2.5 rounded-full bg-ink text-paper text-sm px-4 py-2.5 shadow-[0_16px_36px_-14px_rgba(18,53,43,0.6)]"
          >
            <span className="size-2 rounded-full bg-beak" />
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/** Soft page change: the old page drifts up and fades, the new one settles in. */
const PageFade: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); }, []);
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none', transform: 'none' } }}
      exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
      transition={{ duration: 0.42, ease: softEase }}
    >
      {children}
    </motion.div>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Unhandled app error caught by ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen grid place-items-center bg-mint-soft p-6 text-center text-ink">
          <div className="max-w-md space-y-4 rounded-3xl bg-paper p-6 border border-line shadow-lg">
            <h2 className="text-xl font-bold">حدث خطأ غير متوقع</h2>
            <p className="text-sm text-muted">
              {this.state.error?.message || 'واجهت الصفحة خطأ أثناء المعالجة، يمكنك إعادة المحاولة.'}
            </p>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="rounded-full bg-ink text-paper px-5 py-2.5 text-sm font-semibold hover:bg-feather transition-colors"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <AuthProvider>
          <AppProvider>
            <AppContent />
          </AppProvider>
        </AuthProvider>
      </PreferencesProvider>
    </ErrorBoundary>
  );
};

export default App;
