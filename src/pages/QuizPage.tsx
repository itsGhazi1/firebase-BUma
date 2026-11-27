import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Clock, X, Upload, BookOpen, HelpCircle, ListChecks, Trash2, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT, usePreferences } from '../context/PreferencesContext';
import { Lesson, Quiz, QuizAttemptResult } from '../types';
import { api } from '../services/api';
import { completePlanTask, deleteStudentQuiz, getStudentBanks, getStudentLessons, getStudentQuiz, saveStudentQuizResult } from '../services/learning';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useDomain } from '../i18n/domain';
import { isFirebaseConfigured } from '../services/firebase';
import { Pressable } from '../components/motion/Pressable';
import { Markdown } from '../components/ui/Markdown';
import { markStudiedToday } from '../components/StudyTracker';
import { softEase, spring } from '../components/layout/navItems';
import { Button, EmptyState, IconButton, Loading, Page, PageHeader, Panel } from '../components/ui/kit';

const dict = {
  en: {
    loading: 'Getting your quiz ready…',
    chooseTitle: 'Quizzes',
    chooseBody: 'Pick a lesson quiz or one of your question banks.',
    noneTitle: 'No quiz yet',
    noneBody: 'Open a lesson and take its quiz, or upload a PDF to make one.',
    lessons: 'Go to lessons',
    upload: 'Upload a PDF',
    exit: 'Leave the quiz',
    timeLeft: 'Time left',
    question: 'Question {n} of {total}',
    answered: '{n} of {total} answered',
    goTo: 'Go to question {n}',
    prev: 'Previous',
    next: 'Next',
    finish: 'Finish quiz',
    confirmTitle: 'Finish the quiz?',
    confirmBody: 'You answered {n} of {total} questions. Unanswered questions count as wrong.',
    keepGoing: 'Keep going',
    submit: 'Finish and see my score',
    saveFailed: 'Could not save your result.',
    done: 'Quiz finished: {p}% (+{xp} XP)',
    keys: 'Tip: press 1–4 to choose, arrow keys to move.',
    review: 'Mistakes practice',
    resumeTitle: 'Quiz in progress',
    resumeBody: '{title}: {n} answered, {m} min left.',
    resume: 'Continue',
    fromLessons: 'From your lessons',
    banks: 'Question banks',
    bankBadge: 'Question bank',
    questions: '{n} questions',
    addBank: 'Add a question bank',
    aiAnswer: 'The bank gives no answer for this one, so it is marked by the answer Master Shifu suggests.',
    deleteBank: 'Delete question bank',
    deleteTitle: 'Delete this question bank?',
    deleteBody: '"{title}" and its mistakes practice will be removed. This cannot be undone.',
    deleteYes: 'Delete',
    cancel: 'Cancel',
    deleted: 'Question bank deleted',
    deleteFailed: 'Could not delete it. Try again.',
  },
  ar: {
    loading: 'جارٍ تجهيز الاختبار…',
    chooseTitle: 'الاختبارات',
    chooseBody: 'اختر اختبار درس أو أحد بنوك أسئلتك.',
    noneTitle: 'لا يوجد اختبار بعد',
    noneBody: 'افتح درساً وابدأ اختباره، أو ارفع ملف PDF لتصنع واحداً.',
    lessons: 'اذهب إلى الدروس',
    upload: 'ارفع ملف PDF',
    exit: 'الخروج من الاختبار',
    timeLeft: 'الوقت المتبقي',
    question: 'السؤال {n} من {total}',
    answered: 'أجبت عن {n} من {total}',
    goTo: 'اذهب إلى السؤال {n}',
    prev: 'السابق',
    next: 'التالي',
    finish: 'إنهاء الاختبار',
    confirmTitle: 'إنهاء الاختبار؟',
    confirmBody: 'أجبت عن {n} من {total} سؤال. الأسئلة بدون إجابة تُحسب خطأ.',
    keepGoing: 'أكمل الحل',
    submit: 'أنهِ واعرض النتيجة',
    saveFailed: 'تعذّر حفظ نتيجتك.',
    done: 'انتهى الاختبار: {p}% (+{xp} XP)',
    keys: 'تلميح: اضغط 1–4 للاختيار، والأسهم للتنقل.',
    review: 'تدريب على الأخطاء',
    resumeTitle: 'اختبار لم ينتهِ',
    resumeBody: '{title}: أجبت عن {n}، ومتبقٍ {m} دقيقة.',
    resume: 'أكمل الاختبار',
    fromLessons: 'من دروسك',
    banks: 'بنوك الأسئلة',
    bankBadge: 'بنك أسئلة',
    questions: '{n} سؤال',
    addBank: 'أضف بنك أسئلة',
    aiAnswer: 'البنك لا يذكر إجابة هذا السؤال، فيُصحَّح حسب الإجابة التي يقترحها المعلّم شيفو.',
    deleteBank: 'حذف بنك الأسئلة',
    deleteTitle: 'حذف بنك الأسئلة هذا؟',
    deleteBody: 'سيُحذف "{title}" مع تدريب الأخطاء الخاص به. لا يمكن التراجع عن هذا.',
    deleteYes: 'احذف',
    cancel: 'إلغاء',
    deleted: 'تم حذف بنك الأسئلة',
    deleteFailed: 'تعذّر الحذف. حاول مرة أخرى.',
  },
};

/**
 * A quiz in progress is kept for this browser tab (it survives leaving the page
 * and even a reload), so coming back continues at the same question with the
 * same answers. The timer keeps running meanwhile, like a real exam; when it
 * runs out the quiz is handed in on return. Finishing it clears the save.
 */
const PROGRESS_KEY = 'eduai_quizProgress';
type Progress = { uid: string; quizId: string; title: string; answers: Record<number, number>; idx: number; startedAt: number; limitSec: number };
const loadProgress = (): Progress | null => { try { return JSON.parse(sessionStorage.getItem(PROGRESS_KEY) || 'null'); } catch { return null; } };
const saveProgress = (p: Progress) => sessionStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
const clearProgress = () => sessionStorage.removeItem(PROGRESS_KEY);

const letters = { en: ['A', 'B', 'C', 'D', 'E', 'F'], ar: ['أ', 'ب', 'ج', 'د', 'هـ', 'و'] };

export const QuizPage: React.FC = () => {
  const { selectedQuizId, setSelectedQuizId, setCurrentPage, showToast } = useApp();
  const { subject } = useDomain();
  const { user } = useAuth();
  const { lang, dir } = usePreferences();
  const t = useLocalT(dict);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  /** Lessons that have a quiz, offered when no quiz was picked (e.g. opening Quizzes from the menu). */
  const [choices, setChoices] = useState<Lesson[]>([]);
  const [banks, setBanks] = useState<Quiz[]>([]);
  const [bankToDelete, setBankToDelete] = useState<Quiz | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [idx, setIdx] = useState(0);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [timeLeft, setTimeLeft] = useState(600);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submitted = useRef(false);

  useEffect(() => {
    if (!user || !isFirebaseConfigured) { setLoading(false); return; }
    setLoading(true);
    const quizP = selectedQuizId ? getStudentQuiz(user.id, selectedQuizId).catch(() => undefined) : Promise.resolve(undefined);
    Promise.all([quizP, getStudentLessons(user.id).catch(() => [] as Lesson[]), getStudentBanks(user.id).catch(() => [] as Quiz[])])
      .then(([q, lessons, b]) => { setQuiz(q || null); setChoices(lessons.filter((l) => l.hasQuiz && l.quizId)); setBanks(b); })
      .finally(() => setLoading(false));
  }, [user, selectedQuizId]);

  // The countdown runs from a fixed start time, so it stays right even when the browser slows timers down
  const startedAt = useRef(Date.now());
  const restored = useRef(false);
  useEffect(() => {
    if (!quiz) return;
    const saved = loadProgress();
    if (saved && saved.quizId === quiz.id && saved.uid === (user?.id ?? '')) {
      // Continue where the student left off; the clock kept running
      startedAt.current = saved.startedAt;
      setAnswers(saved.answers);
      setIdx(Math.min(saved.idx, quiz.questions.length - 1));
    } else {
      startedAt.current = Date.now();
      setAnswers({});
      setIdx(0);
    }
    restored.current = true;
    setTimeLeft(quiz.timeLimitMinutes * 60 - Math.floor((Date.now() - startedAt.current) / 1000));
  }, [quiz, user]);
  // Save after every answer or move
  useEffect(() => {
    if (!quiz || !restored.current || submitted.current) return;
    saveProgress({ uid: user?.id ?? '', quizId: quiz.id, title: quiz.title, answers, idx, startedAt: startedAt.current, limitSec: quiz.timeLimitMinutes * 60 });
  }, [quiz, answers, idx, user]);

  const total = quiz?.questions.length ?? 0;
  const answeredCount = Object.keys(answers).length;

  const submit = useCallback(() => {
    if (!quiz || submitted.current) return;
    submitted.current = true;
    clearProgress();
    let correct = 0;
    const breakdown = quiz.questions.map((q, i) => {
      const selected = answers[i] ?? -1;
      const isCorrect = selected === q.correctAnswer;
      if (isCorrect) correct++;
      return {
        questionId: q.id, selectedOption: selected, isCorrect, explanation: q.explanation,
        question: q.question, selectedText: q.options[selected], correctText: q.options[q.correctAnswer],
        ...(q.aiAnswer ? { aiAnswer: true } : {}),
      };
    });
    const percentage = Math.round((correct / quiz.questions.length) * 100);
    const xpEarned = Math.round((percentage / 100) * quiz.xpReward);
    const result: QuizAttemptResult = {
      quizId: quiz.id, quizTitle: quiz.title, score: correct, totalQuestions: quiz.questions.length, percentage, xpEarned,
      timeTakenSeconds: Math.min(quiz.timeLimitMinutes * 60, Math.round((Date.now() - startedAt.current) / 1000)), answers: breakdown, aiFeedback: '', date: new Date().toISOString(),
    };
    api.saveQuizResult(result); // the results page reads the latest attempt from here
    // XP, quiz count and today's streak are saved together by the study tracker
    markStudiedToday({ xp: xpEarned, quizzes: 1 });
    if (user && isFirebaseConfigured && quiz.lessonId) void completePlanTask(user.id, 'quiz', quiz.lessonId);
    if (user && isFirebaseConfigured) void saveStudentQuizResult(user.id, result).catch(() => showToast(t('saveFailed')));
    showToast(t('done', { p: percentage, xp: xpEarned }));
    setCurrentPage('quiz-results');
  }, [quiz, answers, user, showToast, setCurrentPage, t]);

  // Countdown: recompute from the start time twice a second; submit when it runs out
  useEffect(() => {
    if (!quiz || loading) return;
    const id = window.setInterval(() => setTimeLeft(quiz.timeLimitMinutes * 60 - Math.floor((Date.now() - startedAt.current) / 1000)), 500);
    return () => window.clearInterval(id);
  }, [quiz, loading]);
  useEffect(() => { if (quiz && !loading && timeLeft <= 0) submit(); }, [timeLeft, quiz, loading, submit]);

  const go = useCallback((to: number) => {
    if (to < 0 || to >= total) return;
    setDirection(to > idx ? 1 : -1);
    setIdx(to);
  }, [idx, total]);

  const choose = useCallback((opt: number) => setAnswers((a) => ({ ...a, [idx]: opt })), [idx]);

  // Keyboard: 1–4 picks an option, arrows move (mirrored in Arabic)
  useEffect(() => {
    if (!quiz || confirmOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const n = Number(e.key);
      if (n >= 1 && n <= quiz.questions[idx].options.length) choose(n - 1);
      const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      const back = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === forward) go(idx + 1);
      if (e.key === back) go(idx - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quiz, idx, dir, confirmOpen, choose, go]);

  const removeBank = async () => {
    if (!user || !bankToDelete) return;
    setDeleting(true);
    try {
      await deleteStudentQuiz(user.id, bankToDelete.id);
      setBanks((all) => all.filter((b) => b.id !== bankToDelete.id));
      showToast(t('deleted'));
      setBankToDelete(null);
    } catch { showToast(t('deleteFailed')); }
    finally { setDeleting(false); }
  };

  if (loading) return <Page><Loading label={t('loading')} /></Page>;
  // A quiz left unfinished in this tab, offered first in the list (only while it has time left)
  const saved = loadProgress();
  const pending = saved && saved.uid === (user?.id ?? '') && saved.limitSec - (Date.now() - saved.startedAt) / 1000 > 0 ? saved : null;
  if ((!quiz || total === 0) && (choices.length > 0 || banks.length > 0)) {
    return (
      <Page className="max-w-2xl mx-auto">
        <PageHeader
          title={t('chooseTitle')}
          subtitle={t('chooseBody')}
          action={<Button variant="secondary" onClick={() => setCurrentPage('upload')} icon={<ListChecks size={16} className="text-feather" />}>{t('addBank')}</Button>}
        />
        {pending && (
          <Panel tone="mint" className="flex flex-wrap items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-beak text-on-accent"><Clock size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t('resumeTitle')}</p>
              <p className="truncate text-sm text-muted" dir="auto">{t('resumeBody', { title: pending.title, n: Object.keys(pending.answers).length, m: Math.max(1, Math.ceil((pending.limitSec - (Date.now() - pending.startedAt) / 1000) / 60)) })}</p>
            </div>
            <Button variant="accent" onClick={() => setSelectedQuizId(pending.quizId)}>{t('resume')}</Button>
          </Panel>
        )}
        {banks.length > 0 && (
          <Panel className="p-2 sm:p-3">
            <h2 className="px-3 pt-2 pb-1 text-sm font-semibold text-muted">{t('banks')}</h2>
            <ul className="divide-y divide-line">
              <AnimatePresence initial={false}>
                {banks.map((b) => (
                  <motion.li key={b.id} layout exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease: softEase }} className="flex items-center gap-1 overflow-hidden">
                    <Pressable onClick={() => setSelectedQuizId(b.id)} contentClassName="justify-start" className="min-w-0 flex-1 flex gap-3 rounded-2xl px-3 py-3.5 text-start">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-beak-soft text-ink"><ListChecks size={18} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium" dir="auto">{b.title}</span>
                        <span className="block text-xs text-muted">{subject(b.subject)} · {t('questions', { n: b.questions.length })}</span>
                      </span>
                      <ArrowRight size={17} className="shrink-0 text-muted rtl:-scale-x-100" />
                    </Pressable>
                    <IconButton label={t('deleteBank')} onClick={() => setBankToDelete(b)} highlight="bg-rose-950" className="shrink-0 text-muted hover:text-rose-400"><Trash2 size={16} /></IconButton>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </Panel>
        )}
        {choices.length > 0 && (
        <Panel className="p-2 sm:p-3">
          {banks.length > 0 && <h2 className="px-3 pt-2 pb-1 text-sm font-semibold text-muted">{t('fromLessons')}</h2>}
          <ul className="divide-y divide-line">
            {choices.map((l) => (
              <li key={l.id}>
                <Pressable onClick={() => setSelectedQuizId(l.quizId!)} contentClassName="justify-start" className="w-full flex gap-3 rounded-2xl px-3 py-3.5 text-start">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-feather"><HelpCircle size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium" dir="auto">{l.title}</span>
                    <span className="block text-xs text-muted">{subject(l.subject)}</span>
                  </span>
                  <ArrowRight size={17} className="shrink-0 text-muted rtl:-scale-x-100" />
                </Pressable>
              </li>
            ))}
          </ul>
        </Panel>
        )}
        <ConfirmDialog
          open={Boolean(bankToDelete)}
          title={t('deleteTitle')}
          body={t('deleteBody', { title: bankToDelete?.title ?? '' })}
          confirmLabel={t('deleteYes')}
          cancelLabel={t('cancel')}
          danger
          busy={deleting}
          onConfirm={removeBank}
          onCancel={() => setBankToDelete(null)}
        />
      </Page>
    );
  }
  if (!quiz || total === 0) {
    return (
      <Page>
        <EmptyState
          title={t('noneTitle')}
          body={t('noneBody')}
          action={<div className="flex flex-wrap justify-center gap-2.5"><Button onClick={() => setCurrentPage('lessons')} icon={<BookOpen size={17} />}>{t('lessons')}</Button><Button variant="secondary" onClick={() => setCurrentPage('upload')} icon={<Upload size={16} />}>{t('upload')}</Button></div>}
        />
      </Page>
    );
  }

  const q = quiz.questions[idx];
  const mm = String(Math.floor(Math.max(0, timeLeft) / 60)).padStart(2, '0');
  const ss = String(Math.max(0, timeLeft) % 60).padStart(2, '0');
  const lowTime = timeLeft <= 60;
  const isLast = idx === total - 1;
  // Slide direction follows reading direction
  const slide = (d: number) => (dir === 'rtl' ? -d : d) * 40;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Top bar */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: softEase }} className="flex items-center gap-3">
        <IconButton label={t('exit')} onClick={() => setSelectedQuizId(null)}><X size={20} /></IconButton>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <span className="truncate" dir="auto">{quiz.title}</span>
            {quiz.reviewOf && <span className="shrink-0 rounded-full bg-beak-soft px-2 py-0.5 font-sans text-[11px] font-semibold">{t('review')}</span>}
            {quiz.kind === 'bank' && <span className="shrink-0 rounded-full bg-beak-soft px-2 py-0.5 font-sans text-[11px] font-semibold">{t('bankBadge')}</span>}
          </p>
          <p className="text-xs text-muted">{t('answered', { n: answeredCount, total })}</p>
        </div>
        <motion.div
          aria-label={t('timeLeft')}
          animate={lowTime ? { scale: [1, 1.06, 1] } : { scale: 1 }}
          transition={lowTime ? { duration: 1, repeat: Infinity } : undefined}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums transition-colors duration-500 ${lowTime ? 'bg-beak text-on-accent' : 'bg-mint text-ink'}`}
          dir="ltr"
        >
          <Clock size={15} /> {mm}:{ss}
        </motion.div>
      </motion.div>

      {/* Question navigator: one segment per question */}
      <ol className="flex gap-1.5" aria-label={t('question', { n: idx + 1, total })}>
        {quiz.questions.map((_, i) => (
          <li key={i} className="relative flex-1">
            <Pressable onClick={() => go(i)} aria-label={t('goTo', { n: i + 1 })} aria-current={i === idx ? 'step' : undefined} className="w-full rounded-full py-2" highlight="bg-transparent">
              <span className={`block h-2 w-full rounded-full transition-colors duration-300 ${answers[i] !== undefined ? 'bg-whisker' : 'bg-mint'}`} />
            </Pressable>
            {i === idx && <motion.span layoutId="quiz-current" transition={spring} className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-3 rounded-full ring-2 ring-ink" />}
          </li>
        ))}
      </ol>

      {/* Question */}
      <div className="relative overflow-hidden rounded-[28px] border border-line bg-paper">
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          <motion.div
            key={idx}
            custom={direction}
            initial={{ opacity: 0, x: slide(direction) }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: slide(-direction) }}
            transition={{ duration: 0.35, ease: softEase }}
            className="p-5 sm:p-8"
          >
            <p className="text-sm font-medium text-feather">{t('question', { n: idx + 1, total })}</p>
            <h1 className="mt-2 text-xl sm:text-2xl font-bold leading-relaxed text-ink" ><Markdown inline>{q.question}</Markdown></h1>
            {q.aiAnswer && (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-beak-soft px-3 py-2 text-xs leading-relaxed text-ink">
                <Sparkles size={14} className="mt-0.5 shrink-0 text-beak" /> {t('aiAnswer')}
              </p>
            )}

            <div role="radiogroup" className="mt-6 space-y-2.5">
              {q.options.map((opt, i) => {
                const on = answers[idx] === i;
                return (
                  <Pressable
                    key={i}
                    role="radio"
                    aria-checked={on}
                    onClick={() => choose(i)}
                    contentClassName="justify-start"
                    className={`relative w-full rounded-2xl border p-3.5 text-start transition-colors duration-300 ${on ? 'border-whisker' : 'border-line'}`}
                  
                    under={on && <motion.span layoutId={`opt-${idx}`} transition={spring} className="absolute inset-0 -z-10 rounded-[inherit] bg-mint" />}
                  >
                    <span className="flex w-full items-center gap-3">
                      <span className={`grid place-items-center size-9 shrink-0 rounded-xl font-bold transition-colors duration-300 ${on ? 'bg-whisker text-on-accent' : 'bg-mint-soft text-muted'}`}>{letters[lang][i] ?? i + 1}</span>
                      <span className="flex-1 text-[15px] leading-relaxed text-ink"><Markdown inline>{opt}</Markdown></span>
                    </span>
                  </Pressable>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => go(idx - 1)} disabled={idx === 0} icon={<ArrowLeft size={17} className="rtl:-scale-x-100" />}>{t('prev')}</Button>
        {isLast ? (
          <Button variant="accent" onClick={() => setConfirmOpen(true)}>{t('finish')}</Button>
        ) : (
          <Button onClick={() => go(idx + 1)}>
            {t('next')} <ArrowRight size={17} className="rtl:-scale-x-100" />
          </Button>
        )}
      </div>
      <p className="hidden lg:block text-center text-xs text-muted">{t('keys')}</p>

      {/* Confirm (rendered on <body> so it covers the whole screen) */}
      {createPortal(<AnimatePresence>
        {confirmOpen && (
          <div className="fixed inset-0 z-50 grid place-items-center p-4">
            <motion.div className="absolute inset-0 bg-[#05140f]/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setConfirmOpen(false)} />
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
              initial={{ opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={spring}
              className="relative w-full max-w-sm rounded-[28px] bg-paper p-6 shadow-[0_30px_60px_-24px_rgba(5,25,19,0.5)]"
            >
              <h2 id="confirm-title" className="text-2xl font-bold text-ink">{t('confirmTitle')}</h2>
              <p className="mt-2 text-muted">{t('confirmBody', { n: answeredCount, total })}</p>
              <div className="mt-6 flex flex-col gap-2">
                <Button variant="accent" onClick={submit} autoFocus>{t('submit')}</Button>
                <Button variant="ghost" onClick={() => setConfirmOpen(false)}>{t('keepGoing')}</Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>, document.body)}
    </div>
  );
};
