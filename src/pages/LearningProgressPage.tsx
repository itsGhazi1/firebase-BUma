import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Flame, Clock, Check, HelpCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT, usePreferences } from '../context/PreferencesContext';
import { DAY_GOAL_SECONDS, weekDays } from '../services/studyStats';
import { useDomain } from '../i18n/domain';
import { api } from '../services/api';
import { getStudentLessons } from '../services/learning';
import { isFirebaseConfigured } from '../services/firebase';
import { Lesson } from '../types';
import { CountUp } from '../components/motion/CountUp';
import { softEase } from '../components/layout/navItems';
import { Bar, Button, Page, PageHeader, Panel, rise } from '../components/ui/kit';

const XP_PER_LEVEL = 500;

const dict = {
  en: {
    title: 'Progress',
    subtitle: 'How your studying is going, from your own quizzes and lessons.',
    hours: 'Study time',
    hoursOf: '{a} of {b} hours this week',
    streak: 'Streak',
    days: 'days',
    quizzes: 'Quizzes done',
    level: 'Level {n}',
    toNext: '{xp} XP to level {n}',
    scoresTitle: 'Quiz scores',
    scoresBody: 'Your last {n} attempts, oldest first.',
    scoresEmpty: 'Finish a quiz and your scores start to show here.',
    takeQuiz: 'Take a quiz',
    attempt: 'Attempt {n}: {p}%',
    passLine: 'Pass mark',
    subjectsTitle: 'By subject',
    subjectsBody: 'Average progress across your lessons in each subject.',
    subjectsEmpty: 'Upload a PDF and your subjects show up here.',
    lessons: '{n} lessons',
    weekTitle: 'This week',
    weekBody: 'Minutes studied each day. The dashed line is your daily share of the weekly goal.',
    dayMinutes: '{day}: {m} min',
    today: 'Today',
    howTitle: 'How time is counted',
    howBody: 'Time counts while a lesson, quiz or Master Shifu is open and you are active. Your streak grows by one for every day you open BUma; a new day starts at midnight, Cairo time.',
  },
  ar: {
    title: 'التقدّم',
    subtitle: 'كيف تسير مذاكرتك، من اختباراتك ودروسك أنت.',
    hours: 'وقت المذاكرة',
    hoursOf: '{a} من {b} ساعات هذا الأسبوع',
    streak: 'أيام متتالية',
    days: 'يوم',
    quizzes: 'اختبارات مكتملة',
    level: 'المستوى {n}',
    toNext: 'باقي {xp} XP للمستوى {n}',
    scoresTitle: 'نتائج الاختبارات',
    scoresBody: 'آخر {n} محاولات، من الأقدم للأحدث.',
    scoresEmpty: 'أنهِ اختباراً وستبدأ نتائجك في الظهور هنا.',
    takeQuiz: 'ابدأ اختباراً',
    attempt: 'المحاولة {n}: {p}%',
    passLine: 'درجة النجاح',
    subjectsTitle: 'حسب المادة',
    subjectsBody: 'متوسط تقدّمك في دروس كل مادة.',
    subjectsEmpty: 'ارفع ملف PDF وستظهر موادك هنا.',
    lessons: '{n} درس',
    weekTitle: 'هذا الأسبوع',
    weekBody: 'دقائق المذاكرة في كل يوم. الخط المتقطع هو نصيب اليوم من هدفك الأسبوعي.',
    dayMinutes: '{day}: {m} دقيقة',
    today: 'اليوم',
    howTitle: 'كيف يُحسب الوقت',
    howBody: 'يُحسب الوقت وأنت تستخدم درساً أو اختباراً أو المعلّم شيفو. وتزيد أيامك المتتالية يوماً مع كل يوم تفتح فيه BUma، ويبدأ اليوم الجديد الساعة 12 منتصف الليل بتوقيت القاهرة.',
  },
};

export const LearningProgressPage: React.FC = () => {
  const { currentUser, setCurrentPage } = useApp();
  const { user } = useAuth();
  const t = useLocalT(dict);
  const { lang } = usePreferences();
  const { subject } = useDomain();
  const days = weekDays(currentUser.studyLog ?? {});
  const dailyGoalMin = (currentUser.targetWeeklyHours * 60) / 7;
  const maxMin = Math.max(dailyGoalMin * 1.25, ...days.map((d) => d.seconds / 60));
  const dayName = (d: Date) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en', { weekday: 'short' }).format(d);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const attempts = useMemo(() => api.getQuizResults().slice(0, 10).reverse(), []);

  useEffect(() => {
    if (user && isFirebaseConfigured) void getStudentLessons(user.id).then(setLessons).catch(() => setLessons([]));
  }, [user]);

  const bySubject = useMemo(() => {
    const map = new Map<string, { sum: number; n: number }>();
    lessons.forEach((l) => { const e = map.get(l.subject) ?? { sum: 0, n: 0 }; e.sum += l.progress; e.n += 1; map.set(l.subject, e); });
    return [...map.entries()].map(([s, e]) => ({ subject: s, avg: Math.round(e.sum / e.n), n: e.n })).sort((a, b) => b.avg - a.avg);
  }, [lessons]);

  const hoursPct = currentUser.targetWeeklyHours ? Math.min(100, (currentUser.studyHours / currentUser.targetWeeklyHours) * 100) : 0;
  const xpInto = currentUser.xp % XP_PER_LEVEL;

  return (
    <Page>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      {/* Four readings in one panel */}
      <Panel className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="flex items-center gap-1.5 text-sm text-muted"><Clock size={15} className="text-feather" /> {t('hours')}</p>
          <p className="mt-1 font-display text-[28px] sm:text-[34px] font-bold leading-tight"><CountUp to={currentUser.studyHours} decimals={currentUser.studyHours % 1 ? 1 : 0} /></p>
          <Bar value={hoursPct} className="h-2 mt-1" />
          <p className="mt-1.5 text-xs text-muted">{t('hoursOf', { a: currentUser.studyHours, b: currentUser.targetWeeklyHours })}</p>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-sm text-muted"><Flame size={15} className="text-[#d9901a] fill-beak" /> {t('streak')}</p>
          <p className="mt-1 font-display text-[28px] sm:text-[34px] font-bold leading-tight"><CountUp to={currentUser.streak} /> <span className="text-base text-muted">{t('days')}</span></p>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-sm text-muted"><Check size={15} className="text-feather" /> {t('quizzes')}</p>
          <p className="mt-1 font-display text-[28px] sm:text-[34px] font-bold leading-tight"><CountUp to={currentUser.quizzesCompleted} /></p>
        </div>
        <div>
          <div className="flex items-baseline justify-between text-sm"><span className="text-muted">{t('level', { n: currentUser.level })}</span><span className="font-semibold">{currentUser.xp.toLocaleString()} XP</span></div>
          <Bar value={(xpInto / XP_PER_LEVEL) * 100} tone="beak" className="h-3 mt-3" />
          <p className="mt-1.5 text-xs text-muted">{t('toNext', { xp: XP_PER_LEVEL - xpInto, n: currentUser.level + 1 })}</p>
        </div>
      </Panel>

      {/* This week, day by day */}
      <Panel>
        <h2 className="text-2xl font-bold">{t('weekTitle')}</h2>
        <p className="text-sm text-muted max-w-[60ch]">{t('weekBody')}</p>
        <div className="relative mt-6 h-48">
          <div className="absolute inset-x-0 border-t-2 border-dashed border-beak/70" style={{ bottom: `calc(2.5rem + (100% - 2.5rem) * ${Math.min(1, dailyGoalMin / maxMin)})` }} />
          <ol className="relative flex h-full gap-2 sm:gap-4">
            {days.map((d, i) => {
              const min = Math.round(d.seconds / 60);
              const counted = d.seconds >= DAY_GOAL_SECONDS;
              return (
                <li key={d.key} className={`flex h-full flex-1 flex-col items-center ${d.isFuture ? 'opacity-40' : ''}`} title={t('dayMinutes', { day: dayName(d.date), m: min })}>
                  <div className="flex w-full max-w-12 flex-1 flex-col items-stretch justify-end">
                    {min > 0 && <span className="pb-1 text-center text-[11px] font-semibold tabular-nums">{min}</span>}
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max(min > 0 ? 6 : 0, (min / maxMin) * 100)}%` }}
                      transition={{ duration: 0.9, ease: softEase, delay: 0.25 + i * 0.06 }}
                      className={`w-full rounded-t-xl ${counted ? 'bg-whisker' : 'bg-line'}`}
                    />
                  </div>
                  <span className={`mt-2 flex h-8 flex-col items-center text-xs ${d.isToday ? 'font-bold text-ink' : 'text-muted'}`}>
                    {d.isToday ? t('today') : dayName(d.date)}
                    {counted && <Flame size={12} className="mt-0.5 text-[#d9901a] fill-beak" />}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-muted">{t('howTitle')}</summary>
          <p className="mt-2 max-w-[65ch] leading-relaxed text-muted">{t('howBody')}</p>
        </details>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Quiz score history */}
        <Panel>
          <h2 className="text-2xl font-bold">{t('scoresTitle')}</h2>
          {attempts.length === 0 ? (
            <div className="mt-3">
              <p className="text-muted">{t('scoresEmpty')}</p>
              <Button className="mt-4" size="sm" onClick={() => setCurrentPage('lessons')} icon={<HelpCircle size={15} />}>{t('takeQuiz')}</Button>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted">{t('scoresBody', { n: attempts.length })}</p>
              <div className="relative mt-6 h-52" dir="ltr">
                {/* pass mark at 60% */}
                <div className="absolute inset-x-0 border-t-2 border-dashed border-beak/70" style={{ bottom: '60%' }}>
                  <span className="absolute -top-5 end-0 text-[11px] text-muted">{t('passLine')}</span>
                </div>
                <ol className="flex h-full items-end justify-center gap-2 sm:gap-3">
                  {attempts.map((a, i) => (
                    <li key={i} className="flex h-full max-w-14 flex-1 flex-col justify-end" title={t('attempt', { n: i + 1, p: a.percentage })}>
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(4, a.percentage)}%` }}
                        transition={{ duration: 0.9, ease: softEase, delay: 0.3 + i * 0.06 }}
                        className={`rounded-t-xl ${a.percentage >= 60 ? 'bg-whisker' : 'bg-beak'}`}
                      />
                      <span className="mt-1.5 text-center text-[11px] font-semibold tabular-nums">{a.percentage}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </>
          )}
        </Panel>

        {/* Subjects */}
        <Panel>
          <h2 className="text-2xl font-bold">{t('subjectsTitle')}</h2>
          {bySubject.length === 0 ? (
            <p className="mt-3 text-muted">{t('subjectsEmpty')}</p>
          ) : (
            <>
              <p className="text-sm text-muted">{t('subjectsBody')}</p>
              <ul className="mt-5 space-y-4">
                {bySubject.map((s, i) => (
                  <motion.li key={s.subject} variants={rise}>
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span className="font-medium">{subject(s.subject)} <span className="ms-1 text-xs text-muted">({t('lessons', { n: s.n })})</span></span>
                      <span className="font-semibold">{s.avg}%</span>
                    </div>
                    <Bar value={s.avg} delay={0.3 + i * 0.08} />
                  </motion.li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>
    </Page>
  );
};
