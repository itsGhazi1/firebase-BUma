import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, LogOut, Sun, Moon, Languages, ChevronRight, ChevronLeft, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { primaryNav, accountNav, tabFor, softEase } from './navItems';
import { Pressable } from '../motion/Pressable';
import { Avatar, LevelFrame, AchievementFrame } from '../brand/Avatar';

export const MobileNav: React.FC = () => {
  const { currentPage, setCurrentPage, setSelectedQuizId, isMobileMenuOpen, setIsMobileMenuOpen, currentUser } = useApp();
  const { logout } = useAuth();
  const { t, theme, toggleTheme, toggleLang, dir } = usePreferences();
  const activeTab = tabFor(currentPage);
  const isRtl = dir === 'rtl';

  // Close on Escape key
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen, setIsMobileMenuOpen]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  const go = (page: typeof currentPage) => {
    if (page === 'quiz') setSelectedQuizId(null);
    setCurrentPage(page);
    setIsMobileMenuOpen(false);
  };

  const allNavItems = [
    { section: t('nav.home'), items: primaryNav },
    { section: t('nav.profile'), items: accountNav },
  ];

  return (
    <AnimatePresence>
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 overflow-hidden" dir={dir}>
          {/* Backdrop overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-ink/60 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Drawer: slides from right in RTL, from left in LTR */}
          <motion.aside
            initial={{ x: isRtl ? '100%' : '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? '100%' : '-100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className={`fixed top-0 bottom-0 ${isRtl ? 'right-0' : 'left-0'} z-50 w-[84vw] max-w-[330px] h-full bg-paper border-${isRtl ? 's' : 'e'} border-line flex flex-col justify-between shadow-[0_20px_50px_rgba(5,25,19,0.5)]`}
          >
            {/* Header: User Profile Card & Close Button */}
            <div className="p-4 sm:p-5 border-b border-line bg-mint/40">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <AchievementFrame earned={currentUser.achievementCount} role={currentUser.role}>
                    <LevelFrame level={currentUser.level} role={currentUser.role}>
                      <Avatar src={currentUser.avatar} name={currentUser.name} className="size-11 rounded-full shadow-sm" />
                    </LevelFrame>
                  </AchievementFrame>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-ink truncate text-[15px]">{currentUser.name}</p>
                    <p className="text-xs text-muted truncate">{currentUser.email}</p>
                    {currentUser.role !== 'teacher' && (
                      <div className="mt-1 flex items-center gap-2 text-xs">
                        <span className="rounded-full bg-whisker/15 px-2 py-0.5 font-semibold text-whisker-dark dark:text-whisker">
                          {t('nav.level', { n: currentUser.level })}
                        </span>
                        <span className="font-semibold text-muted" dir="ltr">
                          {currentUser.xp.toLocaleString()} XP
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <Pressable
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label={t('nav.back' as any) || 'إغلاق'}
                  className="grid place-items-center size-9 shrink-0 rounded-full bg-paper text-muted hover:text-ink shadow-sm border border-line"
                >
                  <X size={18} />
                </Pressable>
              </div>
            </div>

            {/* Scrollable Nav Items */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
              {allNavItems.map(({ section, items }, sIdx) => (
                <div key={sIdx} className="space-y-1">
                  <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted/70">
                    {section}
                  </p>
                  <ul className="space-y-1">
                    {items.map(({ id, icon: Icon }) => {
                      const active = activeTab === id;
                      return (
                        <li key={id}>
                          <Pressable
                            onClick={() => go(id)}
                            highlight={active ? 'bg-mint' : 'bg-mint-soft'}
                            contentClassName="justify-between"
                            className={`w-full flex items-center rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-200 ${
                              active
                                ? 'bg-ink text-paper shadow-md'
                                : 'text-ink hover:bg-mint/60'
                            }`}
                          >
                            <span className="flex items-center gap-3 min-w-0">
                              <span
                                className={`grid place-items-center size-8 rounded-xl transition-colors ${
                                  active
                                    ? 'bg-paper/20 text-beak'
                                    : 'bg-mint text-feather'
                                }`}
                              >
                                <Icon size={17} strokeWidth={2.2} />
                              </span>
                              <span className="truncate">{t(`nav.${id}` as const)}</span>
                            </span>

                            {isRtl ? (
                              <ChevronLeft size={16} className={`shrink-0 ${active ? 'text-paper/60' : 'text-muted/50'}`} />
                            ) : (
                              <ChevronRight size={16} className={`shrink-0 ${active ? 'text-paper/60' : 'text-muted/50'}`} />
                            )}
                          </Pressable>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            {/* Footer Actions: Theme, Language, Logout */}
            <div className="p-3 sm:p-4 border-t border-line bg-mint/20 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {/* Theme Toggle */}
                <Pressable
                  onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl border border-line bg-paper py-2.5 px-3 text-xs font-semibold text-ink shadow-sm"
                >
                  {theme === 'dark' ? <Sun size={16} className="text-beak" /> : <Moon size={16} className="text-feather" />}
                  <span>{theme === 'dark' ? t('pref.light') : t('pref.dark')}</span>
                </Pressable>

                {/* Language Toggle */}
                <Pressable
                  onClick={() => toggleLang()}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl border border-line bg-paper py-2.5 px-3 text-xs font-semibold text-ink shadow-sm"
                >
                  <Languages size={16} className="text-feather" />
                  <span>{t('pref.language')}</span>
                </Pressable>
              </div>

              {/* Logout Button */}
              <Pressable
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  logout();
                }}
                className="w-full flex items-center justify-center gap-2 rounded-2xl py-2.5 px-3 text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <LogOut size={16} className="rtl:-scale-x-100" />
                <span>{t('nav.signOut')}</span>
              </Pressable>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
