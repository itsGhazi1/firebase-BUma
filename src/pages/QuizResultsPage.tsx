import React, { useState } from 'react';
import { isFirebaseConfigured } from '../services/firebase';
import { motion } from 'motion/react';
import { Check, X, RotateCcw, Home, BookOpen, ChevronDown, Target, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLocalT } from '../context/PreferencesContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { createMistakesQuiz, getStudentQuiz } from '../services/learning';
import { Owl } from '../components/brand/Owl';
import { Markdown } from '../components/ui/Markdown';
import { CountUp } from '../components/motion/CountUp';
import { softEase, spring } from '../components/layout/navItems';
import { Button, EmptyState, Notice, Page, Panel, rise } from '../components/ui/kit';

const dict = {
  en: {
    noneTitle: 'No results yet',
    noneBody: 'Finish a quiz and your score shows up here.',
    lessons: 'Go to lessons',
    passTitle: 'Well done',
    tryTitle: 'Good try',
    passBody: 'Your answers show you understood the material you uploaded.',
    tryBody: 'Go back over the lesson, then try the quiz again.',
    score: 'Score',
    correct: '{a} of {b} correct',
    time: 'Time',
    xp: 'XP earned',
    review: 'Review your answers',
    question: 'Question {n}',
    yours: 'Your answer',
    right: 'Correct answer',
    noAnswer: 'No answer',
    why: 'Why',
    aiAnswer: 'AI-suggested answer: the bank does not give one for this question.',
    retake: 'Try again',
    home: 'Home',
    min: '{m} min {s} s',
    mistakes: 'Practise my mistakes ({n})',
    making: 'Writing new questions…',
    mistakesBody: 'New questions on the {n} ideas you missed, so they stick.',
    mistakesFailed: 'Could not make the practice quiz. Try again.',
  },
  ar: {
    noneTitle: 'لا توجد نتائج بعد',
    noneBody: 'أنهِ اختباراً وستظهر نتيجتك هنا.',
    lessons: 'اذهب إلى الدروس',
    passTitle: 'أحسنت',
    tryTitle: 'محاولة جيدة',
    passBody: 'إجاباتك تُظهر أنك فهمت المادة التي رفعتها.',
    tryBody: 'راجع الدرس ثم أعد الاختبار.',
    score: 'النتيجة',
    correct: '{a} من {b} صحيحة',
    time: 'الوقت',
    xp: 'XP مكتسبة',
    review: 'راجع إجاباتك',
    question: 'السؤال {n}',
    yours: 'إجابتك',
    right: 'الإجابة الصحيحة',
    noAnswer: 'بدون إجابة',
    why: 'السبب',
    aiAnswer: 'إجابة مقترحة من الذكاء الاصطناعي: البنك لا يذكر إجابة لهذا السؤال.',
    retake: 'أعد المحاولة',
    home: 'الرئيسية',
    min: '{m} د {s} ث',
    mistakes: 'تدرّب على أخطائك ({n})',
    making: 'جارٍ كتابة أسئلة جديدة…',
    mistakesBody: 'أسئلة جديدة على الأفكار الـ{n} التي أخطأت فيها، لتثبت في ذهنك.',
    mistakesFailed: 'تعذّر صنع اختبار التدريب. حاول مرة أخرى.',
  },
};

const ScoreRing: React.FC<{ pct: number; passed: boolean }> = ({ pct, passed }) => {
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-44 sm:size-52">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="8" className="stroke-mint" />
        <motion.circle
          cx="50" cy="50" r={r} fill="none" strokeWidth="8" strokeLinecap="round"
          className={passed ? 'stroke-whisker' : 'stroke-beak'}
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct / 100) }}
          transition={{ duration: 1.6, ease: softEase, delay: 0.3 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-display text-5xl font-extrabold text-ink" dir="ltr"><CountUp to={pct} delay={0.3} />%</span>
      </div>
    </div>
  );
};

export const QuizResultsPage: React.FC = () => {
  const { setCurrentPage, setSelectedQuizId } = useApp();
  const { user } = useAuth();
  const t = useLocalT(dict);
  const result = api.getLatestQuizResult();
  const [making, setMaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!result) {
    return <Page><EmptyState title={t('noneTitle')} body={t('noneBody')} action={<Button onClick={() => setCurrentPage('lessons')} icon={<BookOpen size={17} />}>{t('lessons')}</Button>} /></Page>;
  }

  const passed = result.percentage >= 60;
  const retake = () => { setSelectedQuizId(result.quizId); setCurrentPage('quiz'); };
  const wrongIds = result.answers.filter((a) => !a.isCorrect).map((a) => a.questionId);
  const canPractise = wrongIds.length > 0 && !!user && isFirebaseConfigured;

  const practiseMistakes = async () => {
    if (!user) return;
    setMaking(true); setError(null);
    try {
      const source = await getStudentQuiz(user.id, result.quizId);
      if (!source) throw new Error('missing quiz');
      const quiz = await createMistakesQuiz(user.id, source, wrongIds);
      setSelectedQuizId(quiz.id);
      setCurrentPage('quiz');
    } catch {
      setError(t('mistakesFailed'));
      setMaking(false);
    }
  };

  return (
    <Page className="max-w-3xl mx-auto">
      {/* Score: the page's one big moment */}
      <motion.section variants={rise} className="flex flex-col items-center text-center">
        <div className="relative">
          <ScoreRing pct={result.percentage} passed={passed} />
          <motion.div
            className="absolute -bottom-3 -end-6"
            initial={{ y: 30, opacity: 0, rotate: 10 }}
            animate={passed ? { y: [30, -14, 0], opacity: 1, rotate: [10, -8, 0] } : { y: 0, opacity: 1, rotate: -4 }}
            transition={{ duration: 0.9, delay: 1.2, ease: softEase }}
          >
            <Owl size={76} />
          </motion.div>
        </div>
        <h1 className="mt-6 font-display text-[30px] sm:text-[44px] font-extrabold leading-tight text-ink">{passed ? t('passTitle') : t('tryTitle')}</h1>
        <p className="mt-1 max-w-[46ch] text-muted">{passed ? t('passBody') : t('tryBody')}</p>
        <p className="mt-1 text-sm text-muted" dir="auto">{result.quizTitle}</p>
      </motion.section>

      <motion.dl variants={rise} className="grid grid-cols-3 divide-x divide-line rtl:divide-x-reverse rounded-[24px] border border-line bg-paper py-4 text-center">
        <div><dt className="text-xs text-muted">{t('score')}</dt><dd className="mt-1 font-display text-base sm:text-xl font-bold">{t('correct', { a: result.score, b: result.totalQuestions })}</dd></div>
        <div><dt className="text-xs text-muted">{t('time')}</dt><dd className="mt-1 font-display text-base sm:text-xl font-bold">{t('min', { m: Math.floor(result.timeTakenSeconds / 60), s: result.timeTakenSeconds % 60 })}</dd></div>
        <div><dt className="text-xs text-muted">{t('xp')}</dt><dd className="mt-1 font-display text-base sm:text-xl font-bold text-[#b07a00] dark:text-beak">+<CountUp to={result.xpEarned} delay={0.5} /></dd></div>
      </motion.dl>

      <motion.div variants={rise} className="flex flex-col items-center gap-2">
        <div className="flex flex-wrap justify-center gap-2.5">
          {canPractise && (
            <Button variant="accent" onClick={practiseMistakes} loading={making} icon={<Target size={16} />}>
              {making ? t('making') : t('mistakes', { n: wrongIds.length })}
            </Button>
          )}
          <Button variant={canPractise ? 'secondary' : 'accent'} onClick={retake} icon={<RotateCcw size={16} />}>{t('retake')}</Button>
          <Button variant="ghost" onClick={() => setCurrentPage('dashboard')} icon={<Home size={16} />}>{t('home')}</Button>
        </div>
        {canPractise && <p className="text-sm text-muted">{t('mistakesBody', { n: wrongIds.length })}</p>}
        {error && <Notice tone="error">{error}</Notice>}
      </motion.div>

      <Panel>
        <h2 className="text-2xl font-bold">{t('review')}</h2>
        <ul className="mt-4 space-y-2.5">
          {result.answers.map((a, i) => (
            <motion.li key={a.questionId + i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + i * 0.05, duration: 0.4 }}>
              <details className="group rounded-2xl border border-line open:bg-mint-soft transition-colors duration-300">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-3.5">
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 0.5 + i * 0.05 }}
                    className={`grid place-items-center size-8 shrink-0 rounded-full ${a.isCorrect ? 'bg-whisker text-on-accent' : 'bg-rose-950 text-rose-400'}`}>
                    {a.isCorrect ? <Check size={16} strokeWidth={3} /> : <X size={16} strokeWidth={3} />}
                  </motion.span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted">{t('question', { n: i + 1 })}</span>
                    <span className="block truncate font-medium text-ink" dir="auto">{a.question ?? a.explanation}</span>
                  </span>
                  <ChevronDown size={18} className="shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" />
                </summary>
                <div className="space-y-2 px-3.5 pb-4 ps-[3.4rem] text-sm leading-relaxed">
                  {a.question && <p className="text-ink"><Markdown inline>{a.question}</Markdown></p>}
                  {a.correctText !== undefined && (
                    <>
                      <p><span className="text-muted">{t('yours')}: </span><span className={a.isCorrect ? 'text-feather font-medium' : 'text-rose-400 font-medium'} ><Markdown inline>{a.selectedText ?? t('noAnswer')}</Markdown></span></p>
                      {!a.isCorrect && <p><span className="text-muted">{t('right')}: </span><span className="font-medium text-feather"><Markdown inline>{a.correctText ?? ''}</Markdown></span></p>}
                    </>
                  )}
                  {a.aiAnswer && <p className="flex items-start gap-2 rounded-xl bg-beak-soft px-3 py-2 text-xs text-ink"><Sparkles size={14} className="mt-0.5 shrink-0 text-beak" />{t('aiAnswer')}</p>}
                  {a.explanation && <p className="rounded-xl bg-paper p-3"><span className="font-semibold">{t('why')}: </span><Markdown inline>{a.explanation}</Markdown></p>}
                </div>
              </details>
            </motion.li>
          ))}
        </ul>
      </Panel>
    </Page>
  );
};
