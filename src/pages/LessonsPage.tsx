import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, Clock, BookOpen, HelpCircle, Upload, X, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT } from '../context/PreferencesContext';
import { useDomain } from '../i18n/domain';
import { Lesson } from '../types';
import { deleteStudentLesson, getStudentLessons } from '../services/learning';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { isFirebaseConfigured } from '../services/firebase';
import { Pressable } from '../components/motion/Pressable';
import { softEase } from '../components/layout/navItems';
import { Bar, Button, Chip, ChipRow, EmptyState, IconButton, Loading, Notice, Page, PageHeader, inputClass, rise } from '../components/ui/kit';

const dict = {
  en: {
    title: 'Lessons',
    subtitle: 'Every lesson here was made from a PDF you uploaded.',
    upload: 'Upload a PDF',
    search: 'Search your lessons',
    clear: 'Clear search',
    subjects: 'Subjects',
    status: 'Progress',
    all: 'All',
    notStarted: 'Not started',
    inProgress: 'In progress',
    done: 'Finished',
    loading: 'Loading your lessons…',
    loadError: 'Could not load your lessons.',
    read: 'Read',
    quiz: 'Quiz',
    emptyTitle: 'No lessons yet',
    emptyBody: 'Upload a class PDF and EduAI will write your first lesson from it.',
    noMatchTitle: 'Nothing matches',
    noMatchBody: 'Try another word, or clear the filters.',
    reset: 'Clear filters',
    count: '{n} lessons',
    delete: 'Delete lesson',
    deleteTitle: 'Delete this lesson?',
    deleteBody: '"{title}" will be removed with its quiz, review cards and plan tasks. This cannot be undone.',
    deleteYes: 'Delete',
    cancel: 'Cancel',
    deleted: 'Lesson deleted',
    deleteFailed: 'Could not delete the lesson. Try again.',
  },
  ar: {
    title: 'الدروس',
    subtitle: 'كل درس هنا صُنع من ملف PDF رفعته.',
    upload: 'ارفع ملف PDF',
    search: 'ابحث في دروسك',
    clear: 'مسح البحث',
    subjects: 'المواد',
    status: 'التقدّم',
    all: 'الكل',
    notStarted: 'لم يبدأ',
    inProgress: 'قيد الدراسة',
    done: 'مكتمل',
    loading: 'جارٍ تحميل دروسك…',
    loadError: 'تعذّر تحميل دروسك.',
    read: 'اقرأ',
    quiz: 'اختبار',
    emptyTitle: 'لا توجد دروس بعد',
    emptyBody: 'ارفع ملف PDF لدرسك وسيكتب EduAI أول درس منه.',
    noMatchTitle: 'لا توجد نتائج',
    noMatchBody: 'جرّب كلمة أخرى أو امسح عوامل التصفية.',
    reset: 'مسح التصفية',
    count: '{n} درس',
    delete: 'حذف الدرس',
    deleteTitle: 'حذف هذا الدرس؟',
    deleteBody: 'سيُحذف "{title}" مع اختباره وبطاقات المراجعة ومهامه في الخطة. لا يمكن التراجع عن هذا.',
    deleteYes: 'احذف',
    cancel: 'إلغاء',
    deleted: 'تم حذف الدرس',
    deleteFailed: 'تعذّر حذف الدرس. حاول مرة أخرى.',
  },
};

type Status = 'all' | 'new' | 'progress' | 'done';

export const LessonsPage: React.FC = () => {
  const { setCurrentPage, setSelectedLessonId, setSelectedQuizId, showToast } = useApp();
  const { user } = useAuth();
  const t = useLocalT(dict);
  const { subject, level, duration, subjectKeys } = useDomain();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [status, setStatus] = useState<Status>('all');
  const [toDelete, setToDelete] = useState<Lesson | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user || !isFirebaseConfigured) { setLoading(false); return; }
    getStudentLessons(user.id)
      .then(setLessons)
      .catch((e) => setLoadError(e instanceof Error ? e.message : t('loadError')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lessons.filter((l) => {
      const matchQ = !q || [l.title, l.summary, l.subject, subject(l.subject)].some((s) => s.toLowerCase().includes(q));
      const matchS = subjectFilter === 'all' || l.subject === subjectFilter;
      const matchP = status === 'all' || (status === 'done' ? l.progress === 100 : status === 'progress' ? l.progress > 0 && l.progress < 100 : l.progress === 0);
      return matchQ && matchS && matchP;
    });
  }, [lessons, query, subjectFilter, status, subject]);

  const open = (id: string) => { setSelectedLessonId(id); setCurrentPage('lesson-detail'); };
  const quiz = (id: string) => { setSelectedQuizId(id); setCurrentPage('quiz'); };
  const confirmDelete = async () => {
    if (!user || !toDelete) return;
    setDeleting(true);
    try {
      await deleteStudentLesson(user.id, toDelete);
      setLessons((all) => all.filter((l) => l.id !== toDelete.id));
      showToast(t('deleted'));
      setToDelete(null);
    } catch { showToast(t('deleteFailed')); }
    finally { setDeleting(false); }
  };
  const resetFilters = () => { setQuery(''); setSubjectFilter('all'); setStatus('all'); };

  // Only offer subjects that actually have lessons
  const usedSubjects = subjectKeys.filter((s) => lessons.some((l) => l.subject === s));

  return (
    <Page>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        action={<Button onClick={() => setCurrentPage('upload')} icon={<Upload size={17} />}>{t('upload')}</Button>}
      />

      {loading ? (
        <Loading label={t('loading')} />
      ) : loadError ? (
        <Notice tone="error">{loadError}</Notice>
      ) : lessons.length === 0 ? (
        <EmptyState title={t('emptyTitle')} body={t('emptyBody')} action={<Button onClick={() => setCurrentPage('upload')} icon={<Upload size={17} />}>{t('upload')}</Button>} />
      ) : (
        <>
          <motion.div variants={rise} className="space-y-3">
            <label className="relative block">
              <span className="sr-only">{t('search')}</span>
              <Search size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('search')} className={`${inputClass} ps-11 pe-11`} />
              <AnimatePresence>
                {query && (
                  <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} className="absolute end-1.5 top-1/2 -translate-y-1/2">
                    <Pressable onClick={() => setQuery('')} aria-label={t('clear')} className="grid place-items-center size-9 rounded-full text-muted"><X size={16} /></Pressable>
                  </motion.span>
                )}
              </AnimatePresence>
            </label>
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              {usedSubjects.length > 1 && (
                <ChipRow label={t('subjects')}>
                  <Chip group="subject" selected={subjectFilter === 'all'} onSelect={() => setSubjectFilter('all')}>{t('all')}</Chip>
                  {usedSubjects.map((s) => (
                    <Chip key={s} group="subject" selected={subjectFilter === s} onSelect={() => setSubjectFilter(s)}>{subject(s)}</Chip>
                  ))}
                </ChipRow>
              )}
              <ChipRow label={t('status')}>
                {([['all', t('all')], ['new', t('notStarted')], ['progress', t('inProgress')], ['done', t('done')]] as const).map(([id, label]) => (
                  <Chip key={id} group="status" selected={status === id} onSelect={() => setStatus(id)}>{label}</Chip>
                ))}
              </ChipRow>
            </div>
          </motion.div>

          {filtered.length === 0 ? (
            <EmptyState title={t('noMatchTitle')} body={t('noMatchBody')} action={<Button variant="secondary" onClick={resetFilters}>{t('reset')}</Button>} />
          ) : (
            <motion.ul variants={rise} layout className="grid gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {filtered.map((l, i) => (
                  <motion.li
                    key={l.id}
                    layout
                    initial={{ opacity: 0, y: 14, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: softEase, delay: Math.min(i, 8) * 0.04 } }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    whileHover={{ y: -4 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="flex flex-col rounded-[24px] border border-line bg-paper p-5 transition-[border-color,box-shadow] duration-300 hover:border-whisker/60 hover:shadow-[0_18px_36px_-22px_rgba(5,25,19,0.45)]"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-mint px-2.5 py-1 font-medium text-feather">{subject(l.subject)}</span>
                      <span className="text-muted">{level(l.level)}</span>
                      <span className="ms-auto flex items-center gap-1 text-muted"><Clock size={13} /> {duration(l.duration)}</span>
                    </div>
                    <h2 className="mt-3 text-lg font-bold leading-snug text-ink line-clamp-2" dir="auto">{l.title}</h2>
                    <p className="mt-1 text-sm text-muted line-clamp-2 leading-relaxed" dir="auto">{l.summary}</p>
                    <div className="mt-auto pt-5">
                      <div className="mb-1.5 flex justify-between text-xs text-muted"><span>{t('status')}</span><span className="font-semibold text-ink">{l.progress}%</span></div>
                      <Bar value={l.progress} tone={l.progress === 100 ? 'feather' : 'whisker'} className="h-1.5" />
                      <div className="mt-4 flex gap-2">
                        <Button size="sm" onClick={() => open(l.id)} icon={<BookOpen size={15} />} className="flex-1">{t('read')}</Button>
                        {l.hasQuiz && l.quizId && (
                          <Button size="sm" variant="secondary" onClick={() => quiz(l.quizId!)} icon={<HelpCircle size={15} />}>{t('quiz')}</Button>
                        )}
                        <IconButton label={t('delete')} onClick={() => setToDelete(l)} highlight="bg-rose-950" className="size-9 text-muted hover:text-rose-400"><Trash2 size={16} /></IconButton>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          )}
        </>
      )}
      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t('deleteTitle')}
        body={t('deleteBody', { title: toDelete?.title ?? '' })}
        confirmLabel={t('deleteYes')}
        cancelLabel={t('cancel')}
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </Page>
  );
};
