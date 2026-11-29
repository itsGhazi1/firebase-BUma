import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { ArrowLeft, Clock, Check, HelpCircle, Bot, Upload, Layers, Volume2, Pause, Play, Square, Cpu, Cloud, Trash2 } from 'lucide-react';
import { Markdown, markdownToSpeech } from '../components/ui/Markdown';
import { SelectionAsk, TUTOR_ASK_KEY } from '../components/ui/SelectionAsk';
import { useSpeech } from '../components/ui/useSpeech';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT } from '../context/PreferencesContext';
import { useDomain } from '../i18n/domain';
import { api } from '../services/api';
import { completePlanTask, deleteStudentLesson, getStudentLessons, saveStudentLesson } from '../services/learning';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { isFirebaseConfigured } from '../services/firebase';
import { Lesson } from '../types';
import { Owl } from '../components/brand/Owl';
import { Pressable } from '../components/motion/Pressable';
import { markStudiedToday } from '../components/StudyTracker';
import { spring } from '../components/layout/navItems';
import { BackLink, Button, EmptyState, Loading, Notice, Page, Panel, rise } from '../components/ui/kit';

const dict = {
  en: {
    back: 'Lessons',
    loading: 'Opening the lesson…',
    noneTitle: 'No lesson open',
    noneBody: 'Upload a class PDF to make your first lesson.',
    upload: 'Upload a PDF',
    markDone: 'Mark as finished',
    finished: 'Finished',
    takeQuiz: 'Take the quiz',
    askTutor: 'Ask Master Shifu',
    cards: 'Review cards',
    madeWith: 'Written {source}',
    listen: 'Listen',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop reading',
    askThis: 'Ask Master Shifu about this',
    askPrompt: 'Explain this part of the lesson in simple words: "{text}"',
    selectTip: 'Tip: select any sentence to ask Master Shifu about it.',
    noVoice: 'This device has no Arabic voice, so the reading may sound wrong. Add one in your system settings: on Windows, Settings › Time & language › Speech; on Android, Text-to-speech.',
    keyPoints: 'Key points',
    owlNote: 'From the owl',
    readyTitle: 'Ready to check yourself?',
    readyBody: 'The quiz is made from this lesson. Pass it to earn XP.',
    doneToast: 'Lesson finished. +100 XP',
    readingProgress: 'Reading progress',
    delete: 'Delete lesson',
    deleteTitle: 'Delete this lesson?',
    deleteBody: '"{title}" will be removed with its quiz, review cards and plan tasks. This cannot be undone.',
    deleteYes: 'Delete',
    cancel: 'Cancel',
    deleted: 'Lesson deleted',
    deleteFailed: 'Could not delete the lesson. Try again.',
  },
  ar: {
    back: 'الدروس',
    loading: 'جارٍ فتح الدرس…',
    noneTitle: 'لا يوجد درس مفتوح',
    noneBody: 'ارفع ملف PDF لدرسك لتصنع أول درس.',
    upload: 'ارفع ملف PDF',
    markDone: 'علّم كمكتمل',
    finished: 'مكتمل',
    takeQuiz: 'ابدأ الاختبار',
    askTutor: 'اسأل المعلّم شيفو',
    cards: 'بطاقات المراجعة',
    madeWith: 'كُتب {source}',
    listen: 'استمع',
    pause: 'إيقاف مؤقت',
    resume: 'استئناف',
    stop: 'إيقاف القراءة',
    askThis: 'اسأل المعلّم شيفو عن هذا',
    askPrompt: 'اشرح لي هذا الجزء من الدرس بكلام بسيط: «{text}»',
    selectTip: 'تلميح: حدّد أي جملة لتسأل المعلّم شيفو عنها.',
    noVoice: 'لا يوجد صوت عربي على هذا الجهاز، لذلك قد تبدو القراءة غير صحيحة. أضِف صوتاً من إعدادات النظام: في ويندوز من الإعدادات › الوقت واللغة › الكلام، وفي أندرويد من تحويل النص إلى كلام.',
    keyPoints: 'أهم النقاط',
    owlNote: 'ملاحظة البومة',
    readyTitle: 'مستعد لتختبر نفسك؟',
    readyBody: 'الاختبار مصنوع من هذا الدرس. انجح فيه لتكسب XP.',
    doneToast: 'أنهيت الدرس. +100 XP',
    readingProgress: 'تقدّم القراءة',
    delete: 'حذف الدرس',
    deleteTitle: 'حذف هذا الدرس؟',
    deleteBody: 'سيُحذف "{title}" مع اختباره وبطاقات المراجعة ومهامه في الخطة. لا يمكن التراجع عن هذا.',
    deleteYes: 'احذف',
    cancel: 'إلغاء',
    deleted: 'تم حذف الدرس',
    deleteFailed: 'تعذّر حذف الدرس. حاول مرة أخرى.',
  },
};

/** Thin bar under the navbar that fills as you read. */
const ReadingProgress: React.FC<{ label: string }> = ({ label }) => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30, mass: 0.4 });
  return (
    <motion.div
      aria-label={label}
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-50 h-1 origin-left rtl:origin-right bg-beak"
    />
  );
};

export const LessonDetailPage: React.FC = () => {
  const { selectedLessonId, setCurrentPage, setSelectedQuizId, showToast } = useApp();
  const { user } = useAuth();
  const t = useLocalT(dict);
  const { subject, level, duration, source } = useDomain();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDone, setIsDone] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  const speech = useSpeech();

  useEffect(() => {
    if (!user || !isFirebaseConfigured) { setLoading(false); return; }
    getStudentLessons(user.id).then(setLessons).catch(() => setLessons([])).finally(() => setLoading(false));
  }, [user]);

  const lesson = lessons.find((l) => l.id === selectedLessonId) || lessons[0];
  useEffect(() => { if (lesson) setIsDone(lesson.progress === 100); }, [lesson]);

  if (loading) return <Page><Loading label={t('loading')} /></Page>;
  if (!lesson) {
    return (
      <Page>
        <EmptyState title={t('noneTitle')} body={t('noneBody')} action={<Button onClick={() => setCurrentPage('upload')} icon={<Upload size={17} />}>{t('upload')}</Button>} />
      </Page>
    );
  }

  const toggleDone = () => {
    const next = !isDone;
    setIsDone(next);
    api.updateLessonProgress(lesson.id, next ? 100 : 50);
    if (user) void saveStudentLesson(user.id, { ...lesson, progress: next ? 100 : 50 }).catch(() => undefined);
    if (next) { showToast(t('doneToast')); markStudiedToday({ xp: 100 }); if (user) void completePlanTask(user.id, 'read', lesson.id); }
  };
  const startQuiz = () => { if (lesson.quizId) { setSelectedQuizId(lesson.quizId); setCurrentPage('quiz'); } };
  const hasQuiz = lesson.hasQuiz && lesson.quizId;

  const askAbout = (text: string) => {
    sessionStorage.setItem(TUTOR_ASK_KEY, t('askPrompt', { text: text.slice(0, 500) }));
    setCurrentPage('ai-chat');
  };
  const removeLesson = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      speech.stop();
      await deleteStudentLesson(user.id, lesson);
      showToast(t('deleted'));
      setConfirmDelete(false);
      setCurrentPage('lessons');
    } catch { showToast(t('deleteFailed')); setDeleting(false); }
  };
  const listen = () => speech.speak(`${lesson.title}. ${lesson.summary} ${markdownToSpeech(lesson.content)}`);

  return (
    <>
      <ReadingProgress label={t('readingProgress')} />
      <Page className="max-w-3xl mx-auto">
        <motion.header variants={rise}>
          <div className="flex items-center justify-between gap-3">
            <BackLink onClick={() => setCurrentPage('lessons')} icon={<ArrowLeft size={16} />}>{t('back')}</BackLink>
            <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)} icon={<Trash2 size={15} />}>{t('delete')}</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-mint px-3 py-1 font-medium text-feather">{subject(lesson.subject)}</span>
            <span className="text-muted">{level(lesson.level)}</span>
            <span className="flex items-center gap-1 text-muted"><Clock size={14} /> {duration(lesson.duration)}</span>
            {lesson.madeWith && (
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${lesson.madeWith.includes('device') ? 'bg-mint text-feather' : 'bg-mint-soft text-muted border border-line'}`}>
                {lesson.madeWith.includes('device') ? <Cpu size={12} /> : <Cloud size={12} />}
                {t('madeWith', { source: source(lesson.madeWith) })}
              </span>
            )}
          </div>
          <h1 className="mt-3 font-display text-[28px] sm:text-[44px] leading-[1.15] font-extrabold text-ink" dir="auto">{lesson.title}</h1>
          {lesson.summary && <p className="mt-3 text-lg text-muted leading-relaxed" dir="auto">{lesson.summary}</p>}

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Pressable
              onClick={toggleDone}
              aria-pressed={isDone}
              highlight={isDone ? 'bg-feather' : 'bg-mint'}
              className={`flex gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors duration-300 ${isDone ? 'bg-whisker text-on-accent' : 'bg-paper border border-line text-ink'}`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={String(isDone)} initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={spring}
                  className={`grid place-items-center size-5 rounded-full ${isDone ? 'bg-on-accent text-whisker' : 'border-2 border-line'}`}>
                  {isDone && <Check size={13} strokeWidth={3.5} />}
                </motion.span>
              </AnimatePresence>
              {isDone ? t('finished') : t('markDone')}
            </Pressable>
            {hasQuiz && <Button variant="accent" onClick={startQuiz} icon={<HelpCircle size={17} />}>{t('takeQuiz')}</Button>}
            <Button variant="secondary" onClick={() => setCurrentPage('ai-chat')} icon={<Bot size={17} className="text-feather" />}>{t('askTutor')}</Button>
            <Button variant="secondary" onClick={() => setCurrentPage('flashcards')} icon={<Layers size={17} className="text-feather" />}>{t('cards')}</Button>
            {speech.supported && (
              <div className="flex items-center gap-1">
                <Button
                  variant="secondary"
                  onClick={speech.state === 'idle' ? listen : speech.state === 'playing' ? speech.pause : speech.resume}
                  icon={speech.state === 'playing' ? <Pause size={17} className="text-feather" /> : speech.state === 'paused' ? <Play size={17} className="text-feather" /> : <Volume2 size={17} className="text-feather" />}
                >
                  {speech.state === 'playing' ? t('pause') : speech.state === 'paused' ? t('resume') : t('listen')}
                  {speech.state === 'playing' && (
                    <span className="flex h-4 items-end gap-0.5" aria-hidden>
                      {[0, 1, 2].map((i) => (
                        <motion.span key={i} className="w-[3px] rounded-full bg-feather" animate={{ height: ['30%', '100%', '45%', '80%', '30%'] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />
                      ))}
                    </span>
                  )}
                </Button>
                <AnimatePresence>
                  {speech.state !== 'idle' && (
                    <motion.span initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }}>
                      <Pressable onClick={speech.stop} aria-label={t('stop')} title={t('stop')} className="grid size-11 place-items-center rounded-full border border-line text-ink"><Square size={14} className="fill-current" /></Pressable>
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </motion.header>

        {speech.missingVoice && speech.state !== 'idle' && <Notice tone="info">{t('noVoice')}</Notice>}

        {lesson.keyPoints.length > 0 && (
          <Panel tone="mint">
            <h2 className="text-xl font-bold">{t('keyPoints')}</h2>
            <ul className="mt-3 space-y-2.5">
              {lesson.keyPoints.map((p, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.06 }} className="flex gap-3 leading-relaxed" dir="auto">
                  <span className="mt-2.5 size-2 shrink-0 rounded-full bg-beak" />
                  <Markdown inline>{p}</Markdown>
                </motion.li>
              ))}
            </ul>
            {lesson.aiNotes && (
              <div className="mt-5 flex gap-3 rounded-2xl bg-paper p-4">
                <Owl size={40} />
                <div>
                  <p className="text-sm font-semibold">{t('owlNote')}</p>
                  <p className="text-sm text-muted leading-relaxed" dir="auto">{lesson.aiNotes}</p>
                </div>
              </div>
            )}
          </Panel>
        )}

        <motion.article ref={articleRef} variants={rise} className="rounded-[28px] border border-line bg-paper px-5 py-7 sm:px-10 sm:py-10">
          <p className="mb-5 text-sm text-muted">{t('selectTip')}</p>
          <Markdown className="text-base sm:text-[17px] leading-[1.9] text-ink">{lesson.content}</Markdown>
        </motion.article>
        <SelectionAsk containerRef={articleRef} label={t('askThis')} onAsk={askAbout} />

        {hasQuiz && (
          <Panel tone="feather" className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between overflow-hidden relative">
            <div className="relative z-10">
              <h2 className="text-2xl font-bold">{t('readyTitle')}</h2>
              <p className="mt-1 text-paper/85">{t('readyBody')}</p>
            </div>
            <Button variant="accent" onClick={startQuiz} icon={<HelpCircle size={17} />} className="relative z-10 self-start sm:self-auto">{t('takeQuiz')}</Button>
          </Panel>
        )}
      </Page>
      <ConfirmDialog
        open={confirmDelete}
        title={t('deleteTitle')}
        body={t('deleteBody', { title: lesson.title })}
        confirmLabel={t('deleteYes')}
        cancelLabel={t('cancel')}
        danger
        busy={deleting}
        onConfirm={removeLesson}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
};
