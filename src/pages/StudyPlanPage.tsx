import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { isFirebaseConfigured } from '../services/firebase';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Layers, HelpCircle, Check, Upload, CalendarDays, Trash2, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT, usePreferences } from '../context/PreferencesContext';
import { Lesson, PlanTask, StudyPlan } from '../types';
import { PLAN_EVENT, getStudentLessons, getStudentPlan, saveStudentPlan } from '../services/learning';
import { buildPlan, daysBetween, parseDay, tasksForToday } from '../services/plan';
import { dayKey } from '../services/studyStats';
import { Owl } from '../components/brand/Owl';
import { Pressable } from '../components/motion/Pressable';
import { CountUp } from '../components/motion/CountUp';
import { softEase, spring } from '../components/layout/navItems';
import { Bar, Button, EmptyState, Loading, Notice, Page, PageHeader, Panel, inputClass, rise } from '../components/ui/kit';

const dict = {
  en: {
    title: 'Study plan',
    subtitle: 'Tell EduAI when your exam is. It spreads reading, cards and quizzes over the days you have.',
    loading: 'Loading your plan…',
    noLessonsTitle: 'Upload a lesson first',
    noLessonsBody: 'A plan is built from your lessons. Upload a class PDF to get started.',
    upload: 'Upload a PDF',
    examName: 'Exam name',
    examPlaceholder: 'e.g. Physics final',
    examDate: 'Exam date',
    lessons: 'Lessons to cover',
    all: 'Select all',
    none: 'Clear',
    preview: '{d} days until the exam, about {n} tasks a day.',
    tightWarn: 'That is a lot for so few days. Pick fewer lessons, or a later date if you can.',
    make: 'Make my plan',
    needName: 'Give the exam a name.',
    needDate: 'Choose a date after today.',
    needLessons: 'Choose at least one lesson.',
    daysLeft: 'days until {exam}',
    dayLeft: 'day until {exam}',
    examToday: '{exam} is today. Good luck!',
    examPassed: '{exam} has passed. Make a new plan for your next exam.',
    done: '{a} of {b} tasks done',
    today: 'Today',
    fromEarlier: 'From earlier',
    allDone: 'Nothing left for today',
    allDoneBody: 'Well done. Rest, or get ahead with your review cards.',
    upcoming: 'Coming up',
    examDay: 'Exam',
    read: 'Read: {t}',
    cardsFor: 'Review cards: {t}',
    cardsAll: 'Review your due cards',
    quiz: 'Take the quiz: {t}',
    quizAgain: 'Take the quiz again: {t}',
    start: 'Start',
    markDone: 'Mark as done',
    markUndone: 'Mark as not done',
    newPlan: 'Delete plan',
    confirmDelete: 'Delete this plan? Your lessons and scores stay.',
    yes: 'Delete',
    cancel: 'Cancel',
    tasks: '{n} tasks',
    task1: '1 task',
  },
  ar: {
    title: 'خطة المذاكرة',
    subtitle: 'أخبر EduAI بموعد امتحانك، وسيوزّع القراءة والبطاقات والاختبارات على الأيام المتبقية.',
    loading: 'جارٍ تحميل خطتك…',
    noLessonsTitle: 'ارفع درساً أولاً',
    noLessonsBody: 'الخطة تُبنى من دروسك. ارفع ملف PDF لتبدأ.',
    upload: 'ارفع ملف PDF',
    examName: 'اسم الامتحان',
    examPlaceholder: 'مثلاً: امتحان الفيزياء النهائي',
    examDate: 'تاريخ الامتحان',
    lessons: 'الدروس المطلوبة',
    all: 'تحديد الكل',
    none: 'إلغاء التحديد',
    preview: '{d} يوم حتى الامتحان، حوالي {n} مهام في اليوم.',
    tightWarn: 'هذا كثير على أيام قليلة. اختر دروساً أقل، أو تاريخاً أبعد إن أمكن.',
    make: 'اصنع خطتي',
    needName: 'اكتب اسم الامتحان.',
    needDate: 'اختر تاريخاً بعد اليوم.',
    needLessons: 'اختر درساً واحداً على الأقل.',
    daysLeft: 'يوم حتى {exam}',
    dayLeft: 'يوم واحد حتى {exam}',
    examToday: '{exam} اليوم. بالتوفيق!',
    examPassed: 'انتهى {exam}. اصنع خطة جديدة لامتحانك القادم.',
    done: 'أنجزت {a} من {b} مهمة',
    today: 'اليوم',
    fromEarlier: 'متأخرة من قبل',
    allDone: 'لا شيء متبقٍ اليوم',
    allDoneBody: 'أحسنت. استرح، أو تقدّم بمراجعة بطاقاتك.',
    upcoming: 'الأيام القادمة',
    examDay: 'الامتحان',
    read: 'اقرأ: {t}',
    cardsFor: 'راجع بطاقات: {t}',
    cardsAll: 'راجع بطاقاتك المستحقة',
    quiz: 'حلّ اختبار: {t}',
    quizAgain: 'أعد اختبار: {t}',
    start: 'ابدأ',
    markDone: 'علّم كمنجزة',
    markUndone: 'علّم كغير منجزة',
    newPlan: 'حذف الخطة',
    confirmDelete: 'حذف هذه الخطة؟ دروسك ونتائجك تبقى كما هي.',
    yes: 'احذف',
    cancel: 'إلغاء',
    tasks: '{n} مهام',
    task1: 'مهمة واحدة',
  },
};

const icons = { read: BookOpen, cards: Layers, quiz: HelpCircle };

export const StudyPlanPage: React.FC = () => {
  const { setCurrentPage, setSelectedLessonId, setSelectedQuizId } = useApp();
  const { user } = useAuth();
  const { lang } = usePreferences();
  const t = useLocalT(dict);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  // setup form
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!user || !isFirebaseConfigured) { setLoading(false); return; }
    Promise.all([getStudentLessons(user.id), getStudentPlan(user.id)])
      .then(([l, p]) => { setLessons(l); setPlan(p); setPicked((cur) => (cur.length ? cur : l.map((x) => x.id))); })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    load();
    window.addEventListener(PLAN_EVENT, load);
    return () => window.removeEventListener(PLAN_EVENT, load);
  }, [load]);

  const fmt = useMemo(() => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en', { weekday: 'short', day: 'numeric', month: 'short' }), [lang]);
  const tomorrow = dayKey(new Date(Date.now() + 86400000));
  const draftDays = examDate ? daysBetween(new Date(), parseDay(examDate)) : 0;
  const draftPerDay = draftDays > 0 && picked.length ? Math.ceil((picked.length * 3) / Math.max(1, Math.ceil(draftDays * 0.6))) : 0;

  const taskLabel = (task: PlanTask) => {
    const title = task.lessonTitle ?? '';
    if (task.kind === 'read') return t('read', { t: title });
    if (task.kind === 'cards') return task.lessonId ? t('cardsFor', { t: title }) : t('cardsAll');
    return task.again ? t('quizAgain', { t: title }) : t('quiz', { t: title });
  };

  const openTask = (task: PlanTask) => {
    if (task.kind === 'read' && task.lessonId) { setSelectedLessonId(task.lessonId); setCurrentPage('lesson-detail'); }
    else if (task.kind === 'quiz' && task.quizId) { setSelectedQuizId(task.quizId); setCurrentPage('quiz'); }
    else setCurrentPage('flashcards');
  };

  const toggleTask = (task: PlanTask) => {
    if (!plan || !user) return;
    const next = { ...plan, tasks: plan.tasks.map((x) => (x.id === task.id ? { ...x, done: !x.done } : x)) };
    setPlan(next);
    void saveStudentPlan(user.id, next).catch(() => undefined);
  };

  const create = () => {
    if (!user) return;
    if (!examTitle.trim()) { setFormError(t('needName')); return; }
    if (!examDate || draftDays < 1) { setFormError(t('needDate')); return; }
    const chosen = lessons.filter((l) => picked.includes(l.id));
    if (!chosen.length) { setFormError(t('needLessons')); return; }
    const p = buildPlan(examTitle, examDate, chosen);
    setPlan(p);
    setFormError(null);
    void saveStudentPlan(user.id, p).catch(() => undefined);
  };

  const remove = () => {
    if (!user) return;
    setPlan(null); setConfirming(false);
    void saveStudentPlan(user.id, null).catch(() => undefined);
  };

  if (loading) return <Page><Loading label={t('loading')} /></Page>;
  if (!lessons.length) {
    return (
      <Page>
        <PageHeader title={t('title')} subtitle={t('subtitle')} />
        <EmptyState title={t('noLessonsTitle')} body={t('noLessonsBody')} action={<Button onClick={() => setCurrentPage('upload')} icon={<Upload size={17} />}>{t('upload')}</Button>} />
      </Page>
    );
  }

  /* ---------------- setup ---------------- */
  if (!plan) {
    return (
      <Page className="max-w-2xl mx-auto">
        <PageHeader title={t('title')} subtitle={t('subtitle')} />
        <Panel className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">{t('examName')}</span>
              <input value={examTitle} onChange={(e) => setExamTitle(e.target.value)} placeholder={t('examPlaceholder')} className={inputClass} dir="auto" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">{t('examDate')}</span>
              <input type="date" min={tomorrow} value={examDate} onChange={(e) => setExamDate(e.target.value)} className={inputClass} />
            </label>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium">{t('lessons')}</span>
              <Pressable onClick={() => setPicked(picked.length === lessons.length ? [] : lessons.map((l) => l.id))} className="rounded-full px-2 py-1 text-sm font-medium text-feather">
                {picked.length === lessons.length ? t('none') : t('all')}
              </Pressable>
            </div>
            <ul className="space-y-1.5">
              {lessons.map((l) => {
                const on = picked.includes(l.id);
                return (
                  <li key={l.id}>
                    <Pressable
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => setPicked(on ? picked.filter((x) => x !== l.id) : [...picked, l.id])}
                      contentClassName="justify-start"
                      className={`w-full flex gap-3 rounded-2xl border px-3 py-2.5 text-start transition-colors duration-300 ${on ? 'border-whisker bg-mint' : 'border-line'}`}
                    >
                      <span className={`grid size-6 shrink-0 place-items-center rounded-lg transition-colors duration-300 ${on ? 'bg-whisker text-on-accent' : 'border-2 border-line'}`}>
                        <AnimatePresence>{on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring}><Check size={14} strokeWidth={3.5} /></motion.span>}</AnimatePresence>
                      </span>
                      <span className="truncate" dir="auto">{l.title}</span>
                    </Pressable>
                  </li>
                );
              })}
            </ul>
          </div>

          <AnimatePresence>
            {draftDays > 0 && picked.length > 0 && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <p className="text-sm text-muted">{t('preview', { d: draftDays, n: draftPerDay })}</p>
                {draftPerDay > 4 && <Notice tone="info" className="mt-2">{t('tightWarn')}</Notice>}
              </motion.div>
            )}
          </AnimatePresence>
          {formError && <Notice tone="error">{formError}</Notice>}
          <Button onClick={create} icon={<CalendarDays size={17} />} className="w-full">{t('make')}</Button>
        </Panel>
      </Page>
    );
  }

  /* ---------------- plan ---------------- */
  const todayKey = dayKey();
  const daysLeft = daysBetween(new Date(), parseDay(plan.examDate));
  const doneCount = plan.tasks.filter((x) => x.done).length;
  const todays = tasksForToday(plan);
  const finishedToday = plan.tasks.filter((x) => x.date === todayKey && x.done);
  const upcomingDays = [...new Set(plan.tasks.map((x) => x.date))].filter((d) => d > todayKey);

  return (
    <Page className="max-w-3xl mx-auto">
      <PageHeader title={t('title')} />

      {/* Countdown: the page's one big number */}
      <Panel tone="feather" className="relative overflow-hidden">
        <div className="relative z-10">
          {daysLeft > 0 ? (
            <p className="flex items-baseline gap-3">
              <span className="font-display text-[64px] sm:text-[80px] font-extrabold leading-none"><CountUp to={daysLeft} /></span>
              <span className="text-lg sm:text-xl font-semibold" dir="auto">{t(daysLeft === 1 ? 'dayLeft' : 'daysLeft', { exam: plan.examTitle })}</span>
            </p>
          ) : (
            <p className="font-display text-2xl sm:text-3xl font-bold" dir="auto">{t(daysLeft === 0 ? 'examToday' : 'examPassed', { exam: plan.examTitle })}</p>
          )}
          <p className="mt-1 text-paper/85">{fmt.format(parseDay(plan.examDate))}</p>
          <div className="mt-5 max-w-md">
            <Bar value={(doneCount / plan.tasks.length) * 100} tone="beak" className="h-2.5 bg-paper/25" />
            <p className="mt-1.5 text-sm text-paper/85">{t('done', { a: doneCount, b: plan.tasks.length })}</p>
          </div>
        </div>
        <motion.div className="pointer-events-none absolute -bottom-6 -end-4 hidden sm:block" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.4 }}>
          <Owl size={130} ring={false} />
        </motion.div>
      </Panel>

      {/* Today */}
      <Panel>
        <h2 className="text-2xl font-bold">{t('today')}</h2>
        {todays.length === 0 ? (
          <div className="mt-3 flex items-center gap-4 rounded-2xl bg-mint p-4">
            <Owl size={48} />
            <div>
              <p className="font-semibold">{t('allDone')}</p>
              <p className="text-sm text-muted">{t('allDoneBody')}</p>
            </div>
          </div>
        ) : (
          <ul className="mt-3 space-y-1">
            <AnimatePresence initial={false}>
              {[...todays, ...finishedToday].map((task) => {
                const Icon = icons[task.kind];
                const late = !task.done && task.date < todayKey;
                return (
                  <motion.li key={task.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease: softEase }}
                    className="flex items-center gap-3 rounded-2xl px-2 py-2.5">
                    <Pressable
                      role="checkbox"
                      aria-checked={task.done}
                      aria-label={task.done ? t('markUndone') : t('markDone')}
                      onClick={() => toggleTask(task)}
                      className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-300 ${task.done ? 'bg-whisker text-on-accent' : 'border-2 border-line'}`}
                    >
                      <AnimatePresence>{task.done && <motion.span initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={spring}><Check size={16} strokeWidth={3.5} /></motion.span>}</AnimatePresence>
                    </Pressable>
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint text-feather"><Icon size={17} /></span>
                    <div className="min-w-0 flex-1">
                      <p className={`line-clamp-2 font-medium leading-snug transition-colors duration-300 ${task.done ? 'text-muted line-through decoration-2' : ''}`} dir="auto">{taskLabel(task)}</p>
                      {late && <p className="text-xs font-semibold text-[#b07a00] dark:text-beak">{t('fromEarlier')}</p>}
                    </div>
                    {!task.done && (
                      <Button size="sm" variant="secondary" onClick={() => openTask(task)}>
                        {t('start')} <ArrowRight size={14} className="rtl:-scale-x-100" />
                      </Button>
                    )}
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </Panel>

      {/* Coming up */}
      {upcomingDays.length > 0 && (
        <Panel>
          <h2 className="mb-3 text-xl font-bold">{t('upcoming')}</h2>
          <ol className="relative space-y-1 ps-6 before:absolute before:inset-y-2 before:start-[11px] before:w-0.5 before:rounded-full before:bg-line">
            {upcomingDays.map((d, i) => {
              const dayTasks = plan.tasks.filter((x) => x.date === d);
              const isExam = d === plan.examDate;
              return (
                <motion.li key={d} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + Math.min(i, 10) * 0.04 }} className="relative py-2">
                  <span className={`absolute -start-6 top-3 size-4 rounded-full ring-4 ring-paper ${isExam ? 'bg-beak' : dayTasks.every((x) => x.done) ? 'bg-whisker' : 'bg-line'}`} />
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <span className={`font-semibold ${isExam ? 'text-[#b07a00] dark:text-beak' : ''}`}>{fmt.format(parseDay(d))}</span>
                    {isExam && <span className="rounded-full bg-beak px-2.5 py-0.5 text-xs font-semibold text-on-accent">{t('examDay')}</span>}
                    {!isExam && <span className="text-xs text-muted">{dayTasks.length === 1 ? t('task1') : t('tasks', { n: dayTasks.length })}</span>}
                  </div>
                  {!isExam && (
                    <ul className="mt-1 flex flex-wrap gap-1.5">
                      {dayTasks.map((x) => {
                        const Icon = icons[x.kind];
                        return <li key={x.id} className="flex max-w-full items-center gap-1.5 rounded-full bg-mint-soft px-2.5 py-1 text-xs"><Icon size={12} className="shrink-0 text-feather" /><span className="truncate" dir="auto">{taskLabel(x)}</span></li>;
                      })}
                    </ul>
                  )}
                </motion.li>
              );
            })}
          </ol>
        </Panel>
      )}

      <motion.div variants={rise} className="flex flex-wrap items-center gap-2">
        <AnimatePresence mode="wait" initial={false}>
          {confirming ? (
            <motion.div key="c" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">{t('confirmDelete')}</span>
              <Button size="sm" variant="danger" onClick={remove}>{t('yes')}</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>{t('cancel')}</Button>
            </motion.div>
          ) : (
            <motion.div key="d" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Button size="sm" variant="danger" onClick={() => setConfirming(true)} icon={<Trash2 size={15} />} className="-ms-3">{t('newPlan')}</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </Page>
  );
};
