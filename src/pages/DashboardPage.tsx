import React, { useEffect, useState } from 'react';
import { isFirebaseConfigured } from '../services/firebase';
import { motion, type Variants } from 'motion/react';
import { Upload, Bot, Flame, Check, FileText, BookOpen, HelpCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { PLAN_EVENT, getStudentDecks, getStudentLessons, getStudentPlan } from '../services/learning';
import { daysBetween, parseDay, tasksForToday } from '../services/plan';
import type { StudyPlan } from '../types';
import { CalendarDays } from 'lucide-react';
import { dueCount } from '../services/srs';
import { useDomain } from '../i18n/domain';
import { Bar } from '../components/ui/kit';
import type { Lesson } from '../types';
import { usePreferences } from '../context/PreferencesContext';
import type { StringKey } from '../i18n/strings';
import { Owl } from '../components/brand/Owl';
import { CountUp } from '../components/motion/CountUp';
import { Pressable } from '../components/motion/Pressable';
import { softEase } from '../components/layout/navItems';

const XP_PER_LEVEL = 500;

const stagger: Variants = { show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } } };
const rise: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: softEase } },
};

const greetingKey = (): StringKey => {
  const h = new Date().getHours();
  if (h < 12) return 'dash.morning';
  if (h < 18) return 'dash.afternoon';
  return 'dash.evening';
};

/** Weekly study goal drawn as a ring that fills on load. */
const GoalRing: React.FC<{ value: number; goal: number }> = ({ value, goal }) => {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[112px] shrink-0">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" className="stroke-mint" strokeWidth="9" />
        <motion.circle
          cx="50" cy="50" r={r} fill="none" className="stroke-whisker" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1.6, ease: softEase, delay: 0.35 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <CountUp to={Math.round(pct * 100)} delay={0.35} className="font-display text-[28px] font-bold leading-none text-ink" />
          <span className="font-display text-lg font-bold text-ink">%</span>
        </div>
      </div>
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const { currentUser, setCurrentPage, setSelectedLessonId } = useApp();
  const { user } = useAuth();
  const { t } = usePreferences();
  const { subject } = useDomain();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [cardsDue, setCardsDue] = useState(0);
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  useEffect(() => {
    if (!user || !isFirebaseConfigured) return;
    void getStudentLessons(user.id).then(setLessons).catch(() => setLessons([]));
    void getStudentDecks(user.id).then((d) => setCardsDue(dueCount(d))).catch(() => setCardsDue(0));
    const loadPlan = () => void getStudentPlan(user.id).then(setPlan).catch(() => setPlan(null));
    loadPlan();
    window.addEventListener(PLAN_EVENT, loadPlan);
    return () => window.removeEventListener(PLAN_EVENT, loadPlan);
  }, [user]);
  const planDays = plan ? daysBetween(new Date(), parseDay(plan.examDate)) : 0;
  const planToday = plan ? tasksForToday(plan).length : 0;
  // Unfinished lessons first, most progress first
  const recent = [...lessons].sort((a, b) => (a.progress === 100 ? 1 : 0) - (b.progress === 100 ? 1 : 0) || b.progress - a.progress).slice(0, 3);
  const openLesson = (id: string) => { setSelectedLessonId(id); setCurrentPage('lesson-detail'); };
  const firstName = currentUser.name.split(' ')[0] || t('dash.there');
  const xpIntoLevel = currentUser.xp % XP_PER_LEVEL;
  const levelPct = (xpIntoLevel / XP_PER_LEVEL) * 100;

  const steps = [
    { icon: FileText, title: t('dash.step1'), body: t('dash.step1Body'), action: () => setCurrentPage('upload') },
    { icon: BookOpen, title: t('dash.step2'), body: t('dash.step2Body'), action: () => setCurrentPage('lessons') },
    { icon: HelpCircle, title: t('dash.step3'), body: t('dash.step3Body'), action: () => setCurrentPage('quiz') },
  ];

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4 sm:space-y-6 lg:space-y-8">
      {/* Greeting */}
      <motion.section variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-5">
        <div>
          <p className="text-xs sm:text-sm text-muted">{t(greetingKey())}</p>
          <h1 className="font-display text-2xl sm:text-[40px] lg:text-[52px] leading-tight font-extrabold text-ink">{firstName}</h1>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-2.5 w-full sm:w-auto">
          <Pressable
            onClick={() => setCurrentPage('upload')}
            highlight="bg-feather"
            className="flex items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-ink px-3.5 py-2.5 sm:px-5 sm:py-3 text-xs sm:text-sm font-semibold text-paper shadow-[0_8px_20px_-8px_rgba(5,25,19,0.5)]"
          >
            <Upload size={16} /> {t('dash.upload')}
          </Pressable>
          <Pressable
            onClick={() => setCurrentPage('ai-chat')}
            className="flex items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-paper border border-line px-3.5 py-2.5 sm:px-5 sm:py-3 text-xs sm:text-sm font-semibold text-ink"
          >
            <Bot size={16} className="text-feather" /> {t('dash.ask')}
          </Pressable>
        </div>
      </motion.section>

      {/* Study plan: the exam countdown and today's load, or an invitation to make one */}
      {lessons.length > 0 && (
        <motion.section variants={rise}>
          <Pressable
            onClick={() => setCurrentPage('plan')}
            highlight="bg-mint"
            contentClassName="justify-start"
            className="w-full flex gap-3 sm:gap-4 rounded-2xl sm:rounded-[24px] border border-line bg-paper p-3.5 sm:p-4 text-start"
          >
            <span className="grid size-11 sm:size-12 shrink-0 place-items-center rounded-2xl bg-beak-soft text-[#b07a00] dark:text-beak"><CalendarDays size={20} /></span>
            <span className="min-w-0 flex-1">
              {plan && planDays >= 0 ? (
                <>
                  <span className="block truncate font-semibold text-ink text-sm sm:text-base" dir="auto">{t('dash.planDays', { n: planDays, exam: plan.examTitle })}</span>
                  <span className="block text-xs sm:text-sm text-muted">{planToday === 1 ? t('dash.planToday1') : planToday ? t('dash.planToday', { n: planToday }) : t('dash.planDone')}</span>
                </>
              ) : (
                <span className="block font-semibold text-ink text-sm sm:text-base">{t('dash.makePlan')}</span>
              )}
            </span>
            <span className="shrink-0 text-sm font-semibold text-feather">{plan && planDays >= 0 ? t('dash.openPlan') : ''}</span>
          </Pressable>
        </motion.section>
      )}

      {/* This week: one panel, four readings */}
      <motion.section variants={rise} aria-label={t('dash.thisWeek')} className="rounded-2xl sm:rounded-[28px] bg-paper border border-line p-4 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-[auto_1fr_1fr_1.4fr] gap-x-4 sm:gap-x-6 gap-y-4 sm:gap-y-6 items-center">
          <div className="col-span-2 lg:col-span-1 flex items-center gap-3 sm:gap-4 lg:pe-6 lg:border-e border-line">
            <GoalRing value={currentUser.studyHours} goal={currentUser.targetWeeklyHours} />
            <div>
              <p className="font-medium text-ink text-sm sm:text-base">{t('dash.weeklyGoal')}</p>
              <p className="text-xs sm:text-sm text-muted">
                {t('dash.hoursOf', { a: (currentUser.studyHours % 1 ? currentUser.studyHours.toFixed(1) : currentUser.studyHours), b: currentUser.targetWeeklyHours })}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs sm:text-sm text-muted flex items-center gap-1.5"><Flame size={14} className="text-[#d9901a] fill-beak" /> {t('dash.streak')}</p>
            <p className="font-display text-2xl sm:text-[34px] font-bold leading-tight text-ink"><CountUp to={currentUser.streak} /> <span className="text-sm sm:text-base font-semibold text-muted">{t('dash.days')}</span></p>
          </div>

          <div>
            <p className="text-xs sm:text-sm text-muted flex items-center gap-1.5"><Check size={14} className="text-feather" /> {t('dash.quizzes')}</p>
            <p className="font-display text-2xl sm:text-[34px] font-bold leading-tight text-ink"><CountUp to={currentUser.quizzesCompleted} delay={0.1} /></p>
          </div>

          {currentUser.role !== 'teacher' && <div className="col-span-2 lg:col-span-1">
            <div className="flex items-baseline justify-between text-xs sm:text-sm">
              <p className="text-muted">{t('dash.level', { n: currentUser.level })}</p>
              <p className="text-ink"><span className="font-semibold"><CountUp to={currentUser.xp} delay={0.15} /></span> XP</p>
            </div>
            <div className="mt-2 h-2.5 sm:h-3 rounded-full bg-mint overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-beak"
                initial={{ width: 0 }}
                animate={{ width: `${levelPct}%` }}
                transition={{ duration: 1.4, ease: softEase, delay: 0.45 }}
              />
            </div>
            <p className="mt-1.5 text-[11px] sm:text-xs text-muted">{t('dash.toNext', { xp: XP_PER_LEVEL - xpIntoLevel, n: currentUser.level + 1 })}</p>
          </div>}
        </div>
      </motion.section>

      <div className="grid min-w-0 lg:grid-cols-[1.6fr_1fr] gap-6">
        {/* Getting started: a real sequence, so it is numbered */}
        <motion.section variants={rise} className="min-w-0 rounded-[28px] bg-paper border border-line p-4 sm:p-7">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-2xl font-bold text-ink">{t('dash.lessons')}</h2>
            {recent.length > 0 && (
              <Pressable onClick={() => setCurrentPage('lessons')} className="rounded-full px-2 py-1 text-sm font-medium text-feather">{t('dash.seeAll')}</Pressable>
            )}
          </div>
          {recent.length > 0 ? (
            <ul className="mt-4 space-y-1">
              {recent.map((l) => (
                <li key={l.id}>
                  <Pressable onClick={() => openLesson(l.id)} highlight="bg-mint-soft" contentClassName="justify-start" className="w-full flex gap-4 rounded-2xl p-3 text-start">
                    <span className="grid place-items-center size-12 shrink-0 rounded-2xl bg-mint text-feather"><BookOpen size={20} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink" dir="auto">{l.title}</span>
                      <span className="mt-1 flex items-center gap-3 text-xs text-muted">
                        <span className="shrink-0">{subject(l.subject)}</span>
                        <Bar value={l.progress} className="h-1.5 flex-1" tone={l.progress === 100 ? 'feather' : 'whisker'} />
                        <span className="w-9 shrink-0 text-end font-semibold text-ink">{l.progress}%</span>
                      </span>
                    </span>
                  </Pressable>
                </li>
              ))}
            </ul>
          ) : (<>
          <p className="mt-1 text-muted max-w-[52ch]">{t('dash.lessonsEmpty')}</p>
          <ol className="mt-6 space-y-2">
            {steps.map(({ icon: Icon, title, body, action }, i) => (
              <li key={title}>
                <Pressable
                  onClick={action}
                  highlight="bg-mint-soft"
                  contentClassName="justify-start"
                  className="w-full flex gap-4 rounded-2xl p-3 text-start"
                >
                  <span className="relative grid place-items-center size-12 shrink-0 rounded-2xl bg-mint text-feather">
                    <Icon size={20} />
                    <span className="absolute -top-1.5 -end-1.5 grid place-items-center size-5 rounded-full bg-beak text-[11px] font-bold text-on-accent">{i + 1}</span>
                  </span>
                  <span>
                    <span className="block font-medium text-ink">{title}</span>
                    <span className="block text-sm text-muted">{body}</span>
                  </span>
                </Pressable>
              </li>
            ))}
          </ol>
          </>)}
        </motion.section>

        {/* Practice */}
        <motion.section variants={rise} className="min-w-0 relative overflow-hidden rounded-2xl sm:rounded-[28px] bg-feather p-5 sm:p-7 text-paper">
          <h2 className="text-2xl font-bold">{t('dash.practice')}</h2>
          {/* Cards due today come first: they are the quickest win */}
          <p className="mt-1 text-paper/85 max-w-[30ch]">{cardsDue > 0 ? t('dash.dueCards', { n: cardsDue }) : t('dash.practiceBody')}</p>
          <Pressable
            onClick={() => setCurrentPage(cardsDue > 0 ? 'flashcards' : 'lessons')}
            highlight="bg-[#ffd56e]"
            className="z-10 mt-6 rounded-full bg-beak px-5 py-3 text-sm font-semibold text-on-accent shadow-[0_12px_24px_-12px_rgba(0,0,0,0.5)]"
          >
            {cardsDue > 0 ? t('dash.reviewNow') : t('dash.choose')}
          </Pressable>
          <motion.div
            className="absolute -end-6 -bottom-8 pointer-events-none"
            initial={{ y: 40, rotate: 8, opacity: 0 }}
            animate={{ y: 0, rotate: -6, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.6 }}
          >
            <Owl size={150} ring={false} />
          </motion.div>
        </motion.section>
      </div>
    </motion.div>
  );
};
