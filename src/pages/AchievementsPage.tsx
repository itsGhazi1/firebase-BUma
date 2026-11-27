import React, { useState } from 'react';
import { useAchievements } from '../components/AchievementSync';
import { isEarned, nextAchievementFrame, type Badge as BadgeData } from '../services/achievements';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, Check } from 'lucide-react';
import { useLocalT } from '../context/PreferencesContext';
import { softEase, spring } from '../components/layout/navItems';
import { Chip, ChipRow, Page, PageHeader, rise } from '../components/ui/kit';

const dict = {
  en: {
    title: 'Achievements',
    subtitle: 'Badges you earn by studying. They update from your own progress.',
    earnedOf: '{a} of {b} earned',
    filter: 'Show',
    all: 'All',
    earned: 'Earned',
    next: 'Not yet',
    progress: '{a} of {b}',
    done: 'Earned',
    quiz1: 'First quiz', quiz1d: 'Finish your first quiz.',
    quiz5: 'Quiz habit', quiz5d: 'Finish 5 quizzes.',
    quiz20: 'Quiz regular', quiz20d: 'Finish 20 quizzes.',
    perfect: 'Full marks', perfectd: 'Score 100% on a quiz.',
    streak3: 'Warming up', streak3d: 'Open EduAI 3 days in a row.',
    streak7: 'One full week', streak7d: 'Open EduAI 7 days in a row.',
    streak14: 'Two weeks strong', streak14d: 'Open EduAI 14 days in a row.',
    level5: 'Level 5', level5d: 'Reach level 5.',
    xp2000: '2,000 XP', xp2000d: 'Collect 2,000 XP in total.',
    lesson1: 'First lesson', lesson1d: 'Turn your first file into a lesson.',
    lesson5: 'Growing library', lesson5d: 'Have 5 lessons in your library.',
    bank1: "The professor's questions", bank1d: 'Add your first question bank.',
    cards: 'Card reviewer', cardsd: 'Review 25 cards.',
    mistakes: 'Mistakes fixed', mistakesd: 'Score 100% on a mistakes practice.',
    nano: 'Made on your device', nanod: 'Get a lesson written by Gemini Nano on your device.',
    classmate: 'Classmate', classmated: 'Join a class with its code.',
    hours10: '10 hours in', hours10d: 'Study for 10 hours in total.',
    streak30: 'A whole month', streak30d: 'Open EduAI 30 days in a row.',
    level10: 'Level 10', level10d: 'Reach level 10 and earn the gold frame.',
    level30: 'Graduate owl', level30d: 'Reach level 30 and earn the cap frame.',
    perfect3: 'Sharp mind', perfect3d: 'Score 100% on 3 quizzes.',
    quiz50: 'Quiz master', quiz50d: 'Finish 50 quizzes.',
    lesson10: 'Full shelf', lesson10d: 'Have 10 lessons in your library.',
    bank5: 'Bank collector', bank5d: 'Add 5 question banks.',
    cards100: 'Memory keeper', cards100d: 'Review 100 cards.',
    hours50: '50 hours in', hours50d: 'Study for 50 hours in total.',
    level20: 'Level 20', level20d: 'Reach level 20.',
    xp10000: '10,000 XP', xp10000d: 'Collect 10,000 XP in total.',
    streak60: 'Two months strong', streak60d: 'Open EduAI 60 days in a row.',
    level50: 'Legendary owl', level50d: 'Reach level 50 and earn the top frame.',
    frameNext: 'Your next achievement frame comes at {n} achievements.',
    frameTop: 'You have every achievement frame.',
  },
  ar: {
    title: 'الإنجازات',
    subtitle: 'أوسمة تكسبها بالمذاكرة، وتتحدّث من تقدّمك أنت.',
    earnedOf: 'حصلت على {a} من {b}',
    filter: 'عرض',
    all: 'الكل',
    earned: 'مكتسبة',
    next: 'لم تُكتسب بعد',
    progress: '{a} من {b}',
    done: 'مكتسب',
    quiz1: 'أول اختبار', quiz1d: 'أنهِ أول اختبار لك.',
    quiz5: 'عادة الاختبار', quiz5d: 'أنهِ 5 اختبارات.',
    quiz20: 'مواظب', quiz20d: 'أنهِ 20 اختباراً.',
    perfect: 'الدرجة الكاملة', perfectd: 'احصل على 100% في اختبار.',
    streak3: 'بداية حماس', streak3d: 'افتح EduAI 3 أيام متتالية.',
    streak7: 'أسبوع كامل', streak7d: 'افتح EduAI 7 أيام متتالية.',
    streak14: 'أسبوعان بقوة', streak14d: 'افتح EduAI 14 يوماً متتالياً.',
    level5: 'المستوى 5', level5d: 'اوصل إلى المستوى 5.',
    xp2000: '2,000 XP', xp2000d: 'اجمع 2,000 XP إجمالاً.',
    lesson1: 'أول درس', lesson1d: 'حوّل أول ملف لك إلى درس.',
    lesson5: 'مكتبة تكبر', lesson5d: 'اجمع 5 دروس في مكتبتك.',
    bank1: 'أسئلة الدكتور', bank1d: 'أضف أول بنك أسئلة.',
    cards: 'مراجع نشيط', cardsd: 'راجع 25 بطاقة.',
    mistakes: 'صحّحت أخطائي', mistakesd: 'احصل على 100% في تدريب الأخطاء.',
    nano: 'صُنع على جهازك', nanod: 'احصل على درس كتبه Gemini Nano على جهازك.',
    classmate: 'زميل فصل', classmated: 'انضم إلى فصل بالكود.',
    hours10: '10 ساعات مذاكرة', hours10d: 'ذاكر 10 ساعات إجمالاً.',
    streak30: 'شهر كامل', streak30d: 'افتح EduAI 30 يوماً متتالياً.',
    level10: 'المستوى 10', level10d: 'اوصل إلى المستوى 10 واكسب الإطار الذهبي.',
    level30: 'بومة متخرّجة', level30d: 'اوصل إلى المستوى 30 واكسب إطار القبعة.',
    perfect3: 'عقل حاضر', perfect3d: 'احصل على 100% في 3 اختبارات.',
    quiz50: 'سيد الاختبارات', quiz50d: 'أنهِ 50 اختباراً.',
    lesson10: 'رف ممتلئ', lesson10d: 'اجمع 10 دروس في مكتبتك.',
    bank5: 'جامع البنوك', bank5d: 'أضف 5 بنوك أسئلة.',
    cards100: 'ذاكرة حديدية', cards100d: 'راجع 100 بطاقة.',
    hours50: '50 ساعة مذاكرة', hours50d: 'ذاكر 50 ساعة إجمالاً.',
    level20: 'المستوى 20', level20d: 'اوصل إلى المستوى 20.',
    xp10000: '10,000 XP', xp10000d: 'اجمع 10,000 XP إجمالاً.',
    streak60: 'شهران بقوة', streak60d: 'افتح EduAI 60 يوماً متتالياً.',
    level50: 'البومة الأسطورية', level50d: 'اوصل إلى المستوى 50 واكسب أعلى إطار.',
    frameNext: 'إطار الإنجازات التالي عند {n} إنجاز.',
    frameTop: 'معك كل إطارات الإنجازات.',
  },
};

type Key = keyof typeof dict.en;
type Badge = BadgeData;

const Medal: React.FC<{ pct: number; earned: boolean; icon: Badge['icon']; delay: number }> = ({ pct, earned, icon: Icon, delay }) => {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-20 shrink-0">
      <svg viewBox="0 0 70 70" className="absolute inset-0 size-full -rotate-90">
        <circle cx="35" cy="35" r={r} fill="none" strokeWidth="4" className="stroke-mint" />
        <motion.circle cx="35" cy="35" r={r} fill="none" strokeWidth="4" strokeLinecap="round" className={earned ? 'stroke-beak' : 'stroke-whisker'}
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct / 100) }} transition={{ duration: 1.1, ease: softEase, delay }} />
      </svg>
      <motion.span
        initial={earned ? { scale: 0, rotate: -40 } : false}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ ...spring, delay: delay + 0.6 }}
        className={`absolute inset-[9px] grid place-items-center rounded-full ${earned ? 'bg-beak text-on-accent' : 'bg-mint-soft text-muted'}`}
      >
        {earned ? <Icon size={24} /> : <Lock size={18} />}
      </motion.span>
    </div>
  );
};

export const AchievementsPage: React.FC = () => {
  const t = useLocalT(dict);
  const [filter, setFilter] = useState<'all' | 'earned' | 'next'>('all');
  const { badges } = useAchievements();
  const earnedCount = badges.filter(isEarned).length;
  const nextFrame = nextAchievementFrame(earnedCount);
  const shown = badges.filter((b) => filter === 'all' || (filter === 'earned' ? isEarned(b) : !isEarned(b)));

  return (
    <Page>
      <PageHeader title={t('title')} subtitle={`${t('subtitle')} ${nextFrame ? t('frameNext', { n: nextFrame }) : t('frameTop')}`} action={<span className="rounded-full bg-beak-soft px-4 py-2 text-sm font-semibold">{t('earnedOf', { a: earnedCount, b: badges.length })}</span>} />

      <motion.div variants={rise}>
        <ChipRow label={t('filter')}>
          {(['all', 'earned', 'next'] as const).map((f) => <Chip key={f} group="badges" selected={filter === f} onSelect={() => setFilter(f)}>{t(f)}</Chip>)}
        </ChipRow>
      </motion.div>

      <motion.ul variants={rise} layout className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {shown.map((b, i) => {
            const earned = isEarned(b);
            const pct = earned ? 100 : Math.min(100, (b.value / b.goal) * 100);
            return (
              <motion.li
                key={b.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.4, ease: softEase, delay: Math.min(i, 8) * 0.04 }}
                className={`flex items-center gap-4 rounded-[24px] border p-4 ${earned ? 'border-beak/50 bg-paper' : 'border-line bg-paper/60'}`}
              >
                <Medal pct={pct} earned={earned} icon={b.icon} delay={0.2 + i * 0.05} />
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold leading-tight">{t(b.id as Key)}</p>
                  <p className="text-sm text-muted">{t(`${b.id}d` as Key)}</p>
                  <p className={`mt-1 flex items-center gap-1 text-xs font-semibold ${earned ? 'text-[#b07a00] dark:text-beak' : 'text-muted'}`}>
                    {earned ? <><Check size={13} strokeWidth={3} /> {t('done')}</> : t('progress', { a: Math.min(b.value, b.goal).toLocaleString(), b: b.goal.toLocaleString() })}
                  </p>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </motion.ul>
    </Page>
  );
};
