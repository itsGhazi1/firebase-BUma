import React, { useEffect, useRef, useState } from 'react';
import { Avatar, LevelFrame, AchievementFrame } from '../brand/Avatar';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import { Bell, Flame, LogOut, ChevronDown, Moon, Sun, Languages, Menu } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { Owl } from '../brand/Owl';
import { Pressable } from '../motion/Pressable';
import { accountNav, primaryNav, softEase, spring, tabFor } from './navItems';

/** Sun/moon button; the icon turns as it swaps and the new theme spreads from it. */
export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme, toggleTheme, t } = usePreferences();
  const dark = theme === 'dark';
  return (
    <Pressable
      onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}
      aria-label={dark ? t('pref.light') : t('pref.dark')}
      title={dark ? t('pref.light') : t('pref.dark')}
      className={`place-items-center size-9 rounded-full text-ink ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
          transition={{ duration: 0.3, ease: softEase }}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </motion.span>
      </AnimatePresence>
    </Pressable>
  );
};

/** Shows the other language's name, so it reads as "switch to …". */
export const LangToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { toggleLang, t } = usePreferences();
  return (
    <Pressable
      onClick={toggleLang}
      aria-label={t('pref.languageLabel')}
      title={t('pref.languageLabel')}
      className={`h-9 rounded-full px-3 text-[13px] font-semibold text-ink ${className}`}
    >
      {t('pref.language')}
    </Pressable>
  );
};

export const Navbar: React.FC = () => {
  const { currentUser, currentPage, setCurrentPage, setSelectedQuizId, unreadCount, setIsNotificationsModalOpen, setIsMobileMenuOpen } = useApp();
  const { logout } = useAuth();
  const { t, theme, toggleTheme, toggleLang } = usePreferences();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll();
  const activeTab = tabFor(currentPage);

  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 12));

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [menuOpen]);

  // The Quizzes tab opens the list of quizzes and question banks, not the last quiz
  const go = (page: typeof currentPage) => { if (page === 'quiz') setSelectedQuizId(null); setCurrentPage(page); setMenuOpen(false); };
  const menuItems = [
    ...primaryNav.filter((n) => n.id === 'progress').map((n) => ({ ...n, mobileOnly: true })),
    ...accountNav.map((n) => ({ ...n, mobileOnly: false })),
  ];

  return (
    <header className="sticky top-0 z-40 w-full lg:px-5 lg:pt-3">
      <motion.div
        animate={{
          paddingTop: scrolled ? 8 : 10,
          paddingBottom: scrolled ? 8 : 10,
          boxShadow: scrolled ? '0 10px 30px -12px rgba(5,25,19,0.28)' : '0 0px 0px 0px rgba(5,25,19,0)',
        }}
        transition={{ duration: 0.45, ease: softEase }}
        className="w-full min-h-16 lg:min-h-0 lg:mx-auto lg:max-w-6xl flex items-center justify-between gap-2 sm:gap-3 rounded-none lg:rounded-[22px] bg-paper/90 backdrop-blur-xl border-b lg:border border-line px-3.5 sm:px-4"
      >
        {/* Brand */}
        <motion.button
          onClick={() => go('dashboard')}
          whileHover="hover"
          whileTap="pressed"
          className="flex items-center gap-1.5 sm:gap-2 shrink-0 rounded-2xl pe-1"
          aria-label={t('nav.home')}
        >
          <motion.span variants={{ hover: { rotate: -6, scale: 1.05 }, pressed: { rotate: -8, scale: 0.9 } }} transition={spring} className="block">
            <Owl size={36} />
          </motion.span>
          <span className="font-display text-xl sm:text-[22px] font-extrabold text-ink leading-none pt-0.5">BUma</span>
        </motion.button>

        {/* Desktop tabs with a sliding pill */}
        <nav className="hidden lg:flex flex-1 justify-center min-w-0">
          <ul className="flex items-center gap-0.5 xl:gap-1 rounded-full bg-mint p-1">
            {primaryNav.map(({ id, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <li key={id} className="relative">
                  {active && (
                    <motion.span layoutId="nav-pill" transition={spring} className="absolute inset-0 rounded-full bg-ink shadow-[0_6px_16px_-6px_rgba(5,25,19,0.55)]" />
                  )}
                  <Pressable
                    onClick={() => go(id)}
                    aria-current={active ? 'page' : undefined}
                    aria-label={t(`nav.${id}` as const)}
                    title={t(`nav.${id}` as const)}
                    highlight={active ? 'bg-paper/15' : 'bg-paper'}
                    className={`z-10 flex gap-1.5 rounded-full px-2.5 xl:px-3.5 py-2 text-[13.5px] font-medium whitespace-nowrap transition-colors duration-300 ${active ? 'text-paper' : 'text-muted active:text-ink'}`}
                  >
                    <Icon size={16} strokeWidth={2.2} className={`transition-colors duration-300 ${active ? 'text-beak' : ''}`} />
                    <span className={active ? '' : 'hidden xl:inline'}>{t(`nav.${id}` as const)}</span>
                  </Pressable>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5 ms-auto lg:ms-0">
          <Pressable
            onClick={() => go('progress')}
            highlight="bg-beak/45"
            className="flex gap-1.5 rounded-full bg-beak-soft px-3 py-2 text-sm sm:px-3 sm:py-1.5 sm:text-[13px] font-semibold text-ink"
            title={t('nav.streak')}
          >
            <Flame size={15} className="text-[#d9901a] fill-beak" />
            {currentUser.streak}
            <span className="sr-only">{t('nav.daysStreak')}</span>
          </Pressable>

          <LangToggle className="hidden xl:block" />
          <ThemeToggle className="hidden sm:grid" />

          <Pressable
            onClick={() => setIsNotificationsModalOpen(true)}
            className="grid place-items-center size-10 sm:size-9 rounded-full text-ink"
            aria-label={`${t('nav.notifications')}${unreadCount ? `, ${t('nav.unread', { n: unreadCount })}` : ''}`}
          >
            <Bell size={18} />
            <AnimatePresence>
              {unreadCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring}
                  className="absolute top-1.5 end-1.5 size-2.5 rounded-full bg-beak ring-2 ring-paper"
                />
              )}
            </AnimatePresence>
          </Pressable>

          {/* Mobile hamburger menu button */}
          <Pressable
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="القائمة"
            title="القائمة"
            className="lg:hidden grid place-items-center size-10 rounded-full text-ink hover:bg-mint transition-colors"
          >
            <Menu size={22} />
          </Pressable>

          {/* Desktop Account menu */}
          <div className="hidden lg:block relative" ref={menuRef}>
            <Pressable
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className={`flex gap-1 rounded-full p-0.5 pe-2 transition-colors duration-300 ${menuOpen ? 'bg-mint' : ''}`}
            >
              <AchievementFrame earned={currentUser.achievementCount} role={currentUser.role}><LevelFrame level={currentUser.level} role={currentUser.role}><Avatar src={currentUser.avatar} name={currentUser.name} className="size-8 rounded-full" /></LevelFrame></AchievementFrame>
              <motion.span animate={{ rotate: menuOpen ? 180 : 0 }} transition={spring} className="text-muted">
                <ChevronDown size={15} />
              </motion.span>
              <span className="sr-only">{t('nav.accountMenu')}</span>
            </Pressable>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: -6, scale: 0.96, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -4, scale: 0.98, filter: 'blur(3px)' }}
                  transition={{ duration: 0.28, ease: softEase }}
                  className="absolute end-0 mt-2 w-64 max-w-[calc(100vw-24px)] origin-top-right rtl:origin-top-left rounded-3xl bg-paper border border-line p-2 shadow-[0_24px_48px_-20px_rgba(5,25,19,0.45)]"
                >
                  <div className="px-3 pt-2 pb-3">
                    <p className="font-semibold text-ink truncate">{currentUser.name}</p>
                    <p className="text-xs text-muted truncate">{currentUser.email}</p>
                    {currentUser.role !== 'teacher' && <p className="mt-2 flex gap-3 text-xs text-ink">
                      <span>{t('nav.level', { n: currentUser.level })}</span>
                      <span className="font-semibold" dir="ltr">{currentUser.xp.toLocaleString()} XP</span>
                    </p>}
                  </div>
                  <div className="h-px bg-line mx-2 mb-1" />
                  {menuItems.map(({ id, icon: Icon, mobileOnly }) => (
                    <Pressable
                      key={id}
                      role="menuitem"
                      onClick={() => go(id)}
                      highlight={tabFor(currentPage) === id ? 'bg-line' : 'bg-mint'}
                      contentClassName="justify-start"
                      className={`w-full flex gap-3 rounded-2xl px-3 py-2 text-sm text-ink ${mobileOnly ? 'lg:hidden' : ''} ${tabFor(currentPage) === id ? 'bg-mint font-medium' : ''}`}
                    >
                      <Icon size={16} className="text-feather" />
                      {t(`nav.${id}` as const)}
                    </Pressable>
                  ))}

                  {/* Where the bar is too narrow, the switches live here: theme on phones, language below 1280px */}
                  <div className="xl:hidden">
                    <div className="h-px bg-line mx-2 my-1" />
                    <Pressable
                      role="menuitem"
                      onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}
                      contentClassName="justify-start"
                      className="sm:hidden w-full flex gap-3 rounded-2xl px-3 py-2 text-sm text-ink"
                    >
                      {theme === 'dark' ? <Sun size={16} className="text-feather" /> : <Moon size={16} className="text-feather" />}
                      {theme === 'dark' ? t('pref.light') : t('pref.dark')}
                    </Pressable>
                    <Pressable
                      role="menuitem"
                      onClick={() => { setMenuOpen(false); toggleLang(); }}
                      contentClassName="justify-start"
                      className="w-full flex gap-3 rounded-2xl px-3 py-2 text-sm text-ink"
                    >
                      <Languages size={16} className="text-feather" />
                      {t('pref.language')}
                    </Pressable>
                  </div>

                  <div className="h-px bg-line mx-2 my-1" />
                  <Pressable
                    role="menuitem"
                    onClick={() => { setMenuOpen(false); logout(); }}
                    highlight="bg-rose-950"
                    contentClassName="justify-start"
                    className="w-full flex gap-3 rounded-2xl px-3 py-2 text-sm text-rose-400"
                  >
                    <LogOut size={16} className="rtl:-scale-x-100" />
                    {t('nav.signOut')}
                  </Pressable>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </header>
  );
};
