import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FileText, X, BookOpen, HelpCircle, Check, ArrowRight, RotateCcw, Upload, Camera, Plus, ListChecks, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT } from '../context/PreferencesContext';
import { useDomain } from '../i18n/domain';
import { UploadedMaterial } from '../types';
import { checkStudyFiles, getStudentBanks, getStudentLessons, isImageFile, LIBRARY_EVENT, processQuestionBank, processStudyMaterial } from '../services/learning';
import { MAX_IMAGES, ReadProgress } from '../services/ocr';
import { isFirebaseConfigured } from '../services/firebase';
import { DAILY_LIMITS, LimitReachedError, USAGE_EVENT, checkAllowance, remaining, spendAllowance } from '../services/limits';
import { Owl } from '../components/brand/Owl';
import { Pressable } from '../components/motion/Pressable';
import { softEase, spring } from '../components/layout/navItems';
import { Bar, Button, Notice, Page, PageHeader, Panel, Reveal, rise } from '../components/ui/kit';

const dict = {
  en: {
    title: 'Upload your material',
    subtitle: 'A PDF, a scanned PDF, or photos of your notes. EduAI reads it and turns it into a lesson and a short quiz.',
    noFirebase: 'Uploading needs Firebase. Add your project settings to .env.local, then sign in.',
    drop: 'Drop a PDF or photos here',
    dropActive: 'Let go to add them',
    or: 'or',
    browse: 'Choose files',
    camera: 'Take a photo',
    limits: 'One PDF up to 20 MB, or up to 10 photos (JPG, PNG). Scanned pages are read automatically.',
    remove: 'Remove',
    addMore: 'Add photos',
    photos: '{n} photos',
    photo1: '1 photo',
    makeTitle: 'What should EduAI make?',
    lessonOpt: 'Lesson and quiz',
    lessonBody: 'A clear explanation in Arabic, then 5 questions to check yourself.',
    quizOpt: 'Quiz only',
    quizBody: 'Jump straight to 5 questions. The text is still saved for Master Shifu.',
    bankOpt: 'Question bank',
    bankBody: "Your professor's questions, kept as written, to solve here.",
    start: 'Make my lesson',
    startBank: 'Turn it into a quiz',
    step2Bank: 'Picking out the questions',
    bankDoneTitle: 'Your question bank is ready',
    bankDoneBody: '{n} questions from {file}, {source}.',
    bankAiNote: '{n} of them had no answer in the bank, so Master Shifu suggested one. They are marked in the quiz.',
    bankAllFromBank: 'Every answer comes from the bank itself.',
    practise: 'Start practising',
    bankToast: 'Your question bank is ready',
    working: 'Working on it…',
    step1: 'Reading the pages',
    step2: 'Writing the lesson',
    step3: 'Saving to your library',
    rendering: 'Preparing page {a} of {b}',
    reading: 'Reading the text on page {a} of {b}',
    doneTitle: 'Your lesson is ready',
    doneBody: 'Made from {file}, {source}.',
    doneOcr: 'The text was read from the page images.',
    preview: 'Text we read',
    open: 'Open the lesson',
    another: 'Upload another',
    earlier: 'Earlier uploads',
    errType: 'Choose a PDF or photos (JPG, PNG, WebP).',
    errMixed: 'Upload one PDF, or photos, not both together.',
    errPdfSize: 'The PDF must be 20 MB or smaller.',
    errImageSize: 'Each photo must be 10 MB or smaller.',
    errTooMany: 'Up to 10 photos at a time.',
    errSignIn: 'Sign in to upload and save your material.',
    errFailed: 'The file could not be processed.',
    toast: 'Your lesson is ready',
    uploadsLeft: '{n} of {max} uploads left today.',
    errLimit: 'You have used your {max} uploads for today. They come back at midnight (Cairo time).',
  },
  ar: {
    title: 'ارفع مادتك',
    subtitle: 'ملف PDF، أو PDF مصوّر، أو صور لملاحظاتك. يقرؤها EduAI ويحوّلها إلى درس واختبار قصير.',
    noFirebase: 'الرفع يحتاج Firebase. أضف إعدادات مشروعك في ‎.env.local ثم سجّل الدخول.',
    drop: 'اسحب ملف PDF أو صوراً إلى هنا',
    dropActive: 'أفلت لإضافتها',
    or: 'أو',
    browse: 'اختر ملفات',
    camera: 'التقط صورة',
    limits: 'ملف PDF واحد حتى 20 ميجابايت، أو حتى 10 صور (JPG، PNG). الصفحات المصوّرة تُقرأ تلقائياً.',
    remove: 'إزالة',
    addMore: 'أضف صوراً',
    photos: 'عدد الصور: {n}',
    photo1: 'صورة واحدة',
    makeTitle: 'ماذا تريد أن يصنع EduAI؟',
    lessonOpt: 'درس واختبار',
    lessonBody: 'شرح واضح بالعربية، ثم 5 أسئلة لتختبر نفسك.',
    quizOpt: 'اختبار فقط',
    quizBody: 'انتقل مباشرة إلى 5 أسئلة. يُحفظ النص أيضاً للمعلّم شيفو.',
    bankOpt: 'بنك أسئلة',
    bankBody: 'أسئلة الدكتور كما هي، لتحلّها هنا.',
    start: 'اصنع الدرس',
    startBank: 'حوّله إلى اختبار',
    step2Bank: 'استخراج الأسئلة',
    bankDoneTitle: 'بنك الأسئلة جاهز',
    bankDoneBody: '{n} سؤال من {file}، {source}.',
    bankAiNote: 'منها {n} بدون إجابة في البنك، فاقترح المعلّم شيفو إجابتها. ستجدها معلَّمة في الاختبار.',
    bankAllFromBank: 'كل الإجابات من البنك نفسه.',
    practise: 'ابدأ الحل',
    bankToast: 'بنك الأسئلة جاهز',
    working: 'جارٍ العمل…',
    step1: 'قراءة الصفحات',
    step2: 'كتابة الدرس',
    step3: 'الحفظ في مكتبتك',
    rendering: 'تجهيز الصفحة {a} من {b}',
    reading: 'قراءة نص الصفحة {a} من {b}',
    doneTitle: 'درسك جاهز',
    doneBody: 'صُنع من {file}، {source}.',
    doneOcr: 'تمت قراءة النص من صور الصفحات.',
    preview: 'النص الذي قرأناه',
    open: 'افتح الدرس',
    another: 'ارفع ملفاً آخر',
    earlier: 'ملفات سابقة',
    errType: 'اختر ملف PDF أو صوراً (JPG، PNG، WebP).',
    errMixed: 'ارفع ملف PDF واحداً، أو صوراً، وليس الاثنين معاً.',
    errPdfSize: 'يجب ألا يزيد حجم الملف عن 20 ميجابايت.',
    errImageSize: 'يجب ألا يزيد حجم كل صورة عن 10 ميجابايت.',
    errTooMany: 'حتى 10 صور في المرة الواحدة.',
    errSignIn: 'سجّل الدخول لرفع مادتك وحفظها.',
    errFailed: 'تعذّرت معالجة الملف.',
    toast: 'درسك جاهز',
    uploadsLeft: 'باقي لك {n} من {max} رفع اليوم.',
    errLimit: 'استخدمت مرات الرفع الـ{max} لليوم، وتعود الساعة 12 منتصف الليل بتوقيت القاهرة.',
  },
};

type Action = 'lesson' | 'quiz' | 'bank';
type BankResult = { quizId: string; fileName: string; count: number; aiCount: number; source?: string; ocr: boolean };
type Stage = ReadProgress['stage'];

const UPLOAD_STORAGE_KEY = 'eduai_upload_state';

interface UploadMemoryState {
  uid: string;
  result: { material: UploadedMaterial; lessonId: string; source?: string; ocr: boolean } | null;
  bankResult: BankResult | null;
  action: Action;
}

let activeUploadMemory: UploadMemoryState = {
  uid: '',
  result: null,
  bankResult: null,
  action: 'lesson',
};

const loadUploadSession = (uid: string): UploadMemoryState | null => {
  if (!uid) return null;
  if (activeUploadMemory.uid === uid && (activeUploadMemory.result || activeUploadMemory.bankResult)) {
    return activeUploadMemory;
  }
  try {
    const raw = sessionStorage.getItem(`${UPLOAD_STORAGE_KEY}_${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.uid === uid) {
        activeUploadMemory = parsed;
        return parsed;
      }
    }
  } catch {}
  return null;
};

const saveUploadSession = (uid: string, state: UploadMemoryState) => {
  if (!uid) return;
  activeUploadMemory = state;
  try {
    sessionStorage.setItem(`${UPLOAD_STORAGE_KEY}_${uid}`, JSON.stringify(state));
  } catch {}
};

const clearUploadSession = (uid: string) => {
  activeUploadMemory = { uid, result: null, bankResult: null, action: 'lesson' };
  if (!uid) return;
  try {
    sessionStorage.removeItem(`${UPLOAD_STORAGE_KEY}_${uid}`);
  } catch {}
};

type EarlierItem = {
  id: string;
  title: string;
  date: string;
  lessonId?: string;
  quizId?: string;
  kind: 'lesson' | 'bank';
};

export const UploadMaterialsPage: React.FC = () => {
  const { setCurrentPage, setSelectedLessonId, setSelectedQuizId, showToast } = useApp();
  const { user } = useAuth();
  const t = useLocalT(dict);
  const { source } = useDomain();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const currentUid = user?.id ?? '';
  const initialSaved = loadUploadSession(currentUid);
  const [action, setActionState] = useState<Action>(initialSaved?.action ?? 'lesson');
  const [isProcessing, setIsProcessing] = useState(false);
  const [stage, setStage] = useState<{ stage: Stage; done: number; total: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResultState] = useState<{ material: UploadedMaterial; lessonId: string; source?: string; ocr: boolean } | null>(initialSaved?.result ?? null);
  const [bankResult, setBankResultState] = useState<BankResult | null>(initialSaved?.bankResult ?? null);
  const [error, setError] = useState<string | null>(null);
  const [uploadsLeft, setUploadsLeft] = useState<number | null>(null);

  const setResult = (res: { material: UploadedMaterial; lessonId: string; source?: string; ocr: boolean } | null) => {
    setResultState(res);
    saveUploadSession(currentUid, { uid: currentUid, result: res, bankResult, action });
  };

  const setBankResult = (res: BankResult | null) => {
    setBankResultState(res);
    saveUploadSession(currentUid, { uid: currentUid, result, bankResult: res, action });
  };

  const setAction = (act: Action) => {
    setActionState(act);
    saveUploadSession(currentUid, { uid: currentUid, result, bankResult, action: act });
  };

  useEffect(() => {
    if (!user || !isFirebaseConfigured) return;
    const load = () => void remaining(user.id, 'uploads').then(setUploadsLeft).catch(() => undefined);
    load();
    window.addEventListener(USAGE_EVENT, load);
    return () => window.removeEventListener(USAGE_EVENT, load);
  }, [user]);
  const [earlier, setEarlier] = useState<EarlierItem[]>([]);

  useEffect(() => {
    if (!user || !isFirebaseConfigured) return;
    let mounted = true;
    const loadEarlier = async () => {
      try {
        const [lessons, banks] = await Promise.all([
          getStudentLessons(user.id).catch(() => []),
          getStudentBanks(user.id).catch(() => []),
        ]);
        if (!mounted) return;
        const lessonItems: EarlierItem[] = lessons
          .filter((l) => l.sourceMaterialId)
          .map((l) => ({
            id: l.sourceMaterialId!,
            title: l.title,
            date: l.dateAdded,
            lessonId: l.id,
            kind: 'lesson',
          }));
        const bankItems: EarlierItem[] = banks.map((b) => ({
          id: b.id,
          title: b.title,
          date: new Date(b.createdAt || Date.now()).toLocaleDateString(),
          quizId: b.id,
          kind: 'bank',
        }));
        setEarlier([...lessonItems, ...bankItems]);
      } catch {}
    };
    loadEarlier();
    window.addEventListener(LIBRARY_EVENT, loadEarlier);
    return () => {
      mounted = false;
      window.removeEventListener(LIBRARY_EVENT, loadEarlier);
    };
  }, [user, result, bankResult]);

  // Thumbnails for chosen photos
  const thumbs = useMemo(() => files.filter(isImageFile).map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => thumbs.forEach((u) => URL.revokeObjectURL(u)), [thumbs]);

  const errorText: Record<NonNullable<ReturnType<typeof checkStudyFiles>>, string> = {
    type: t('errType'), mixed: t('errMixed'), pdfSize: t('errPdfSize'), imageSize: t('errImageSize'), tooMany: t('errTooMany'),
  };

  /** Adds photos to photos already chosen; a PDF replaces everything. */
  const chooseFiles = (list: FileList | File[] | null | undefined) => {
    const picked = Array.from(list ?? []);
    if (!picked.length) return;
    const next = picked.every(isImageFile) && files.every(isImageFile) ? [...files, ...picked] : picked;
    const problem = checkStudyFiles(next);
    if (problem) { setError(errorText[problem]); return; }
    setError(null); setResult(null); setBankResult(null);
    setFiles(next);
  };

  const removeAt = (i: number) => setFiles((fs) => fs.filter((_, j) => j !== i));

  const onDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const onDrop = (e: React.DragEvent) => {
    onDrag(e);
    setDragActive(false);
    chooseFiles(e.dataTransfer.files);
  };

  const start = async () => {
    if (!files.length) return;
    if (!user) { setError(t('errSignIn')); return; }
    setError(null);
    setIsProcessing(true);
    setProgress(4);
    let timer: number | undefined;
    try {
      await checkAllowance(user.id, 'uploads');
      const onProgress = (p: ReadProgress) => {
        setStage(p);
        if (p.stage === 'write' && !timer) {
          // Writing has no page count: ease the bar forward while the AI works
          setProgress((v) => Math.max(v, 40));
          timer = window.setInterval(() => setProgress((v) => Math.min(88, v + 3)), 600);
        } else if (p.stage === 'save') {
          setProgress((v) => Math.max(v, 90));
        } else if (p.total) {
          setProgress(Math.max(4, Math.round(((p.done + (p.stage === 'ocr' ? 0.5 : 0)) / p.total) * 36)));
        }
      };
      if (action === 'bank') {
        const bank = await processQuestionBank(files, user.id, onProgress);
        void spendAllowance(user.id, 'uploads').catch(() => undefined);
        setProgress(100);
        const fileName = files.length === 1 ? files[0].name : `${files[0].name} (+${files.length - 1})`;
        setBankResult({ quizId: bank.quiz.id, fileName, count: bank.quiz.questions.length, aiCount: bank.quiz.questions.filter((q) => q.aiAnswer).length, source: bank.inferenceSource, ocr: bank.ocr });
        setSelectedQuizId(bank.quiz.id);
        showToast(t('bankToast'));
        return;
      }
      const res = await processStudyMaterial(files, action, user.id, onProgress);
      void spendAllowance(user.id, 'uploads').catch(() => undefined);
      setProgress(100);
      setResult({ material: res.material, lessonId: res.lesson.id, source: res.inferenceSource, ocr: res.ocr });
      setSelectedLessonId(res.lesson.id);
      if (res.quiz) setSelectedQuizId(res.quiz.id);
      showToast(t('toast'));
    } catch (err) {
      setError(err instanceof LimitReachedError ? t('errLimit', { max: DAILY_LIMITS.uploads }) : err instanceof Error ? err.message : t('errFailed'));
    } finally {
      window.clearInterval(timer);
      setIsProcessing(false);
      setStage(null);
    }
  };

  const reset = () => {
    clearUploadSession(currentUid);
    setFiles([]);
    setResultState(null);
    setBankResultState(null);
    setProgress(0);
    setError(null);
  };
  const openLesson = (id: string) => { setSelectedLessonId(id); setCurrentPage('lesson-detail'); };

  // The three steps are a real sequence, so they are shown numbered
  const steps = [t('step1'), action === 'bank' ? t('step2Bank') : t('step2'), t('step3')];
  const activeStep = !stage || stage.stage === 'text' || stage.stage === 'render' || stage.stage === 'ocr' ? 0 : stage.stage === 'write' ? 1 : 2;
  const detail = stage?.stage === 'render' ? t('rendering', { a: stage.done + 1, b: stage.total }) : stage?.stage === 'ocr' && stage.done < stage.total ? t('reading', { a: stage.done + 1, b: stage.total }) : null;

  const isPdf = files[0]?.type === 'application/pdf';
  const photoCount = files.length;

  return (
    <Page className="max-w-3xl mx-auto">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      {!isFirebaseConfigured && <motion.div variants={rise}><Notice tone="info">{t('noFirebase')}</Notice></motion.div>}

      <input ref={inputRef} type="file" multiple accept=".pdf,application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { chooseFiles(e.target.files); e.target.value = ''; }} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { chooseFiles(e.target.files); e.target.value = ''; }} />

      <AnimatePresence mode="wait">
        {bankResult ? (
          /* ---------- question bank done ---------- */
          <Reveal key="bank-done">
            <Panel tone="mint" className="space-y-5">
              <div className="flex items-center gap-4">
                <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: 0.15 }} className="grid place-items-center size-12 shrink-0 rounded-full bg-whisker text-on-accent">
                  <ListChecks size={24} strokeWidth={2.5} />
                </motion.span>
                <div>
                  <h2 className="text-2xl font-bold">{t('bankDoneTitle')}</h2>
                  <p className="text-sm text-muted">{t('bankDoneBody', { n: bankResult.count, file: bankResult.fileName, source: source(bankResult.source) })}{bankResult.ocr ? ` ${t('doneOcr')}` : ''}</p>
                </div>
              </div>
              <p className="flex items-start gap-2 rounded-2xl bg-paper p-4 text-sm leading-relaxed">
                <Sparkles size={17} className="mt-0.5 shrink-0 text-beak" />
                {bankResult.aiCount ? t('bankAiNote', { n: bankResult.aiCount }) : t('bankAllFromBank')}
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Button variant="accent" onClick={() => { setSelectedQuizId(bankResult.quizId); setCurrentPage('quiz'); }} icon={<HelpCircle size={17} />}>{t('practise')}</Button>
                <Button variant="secondary" onClick={reset} icon={<RotateCcw size={16} />}>{t('another')}</Button>
              </div>
            </Panel>
          </Reveal>
        ) : result ? (
          /* ---------- done ---------- */
          <Reveal key="done">
            <Panel tone="mint" className="space-y-5">
              <div className="flex items-center gap-4">
                <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: 0.15 }} className="grid place-items-center size-12 shrink-0 rounded-full bg-whisker text-on-accent">
                  <Check size={24} strokeWidth={3} />
                </motion.span>
                <div>
                  <h2 className="text-2xl font-bold">{t('doneTitle')}</h2>
                  <p className="text-sm text-muted">{t('doneBody', { file: result.material.fileName, source: source(result.source) })}{result.ocr ? ` ${t('doneOcr')}` : ''}</p>
                </div>
              </div>
              {result.material.extractedTextPreview && (
                <details className="rounded-2xl bg-paper p-4 text-sm">
                  <summary className="cursor-pointer font-medium">{t('preview')}</summary>
                  <p className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap text-muted leading-relaxed" dir="auto">{result.material.extractedTextPreview}</p>
                </details>
              )}
              <div className="flex flex-wrap gap-2.5">
                <Button onClick={() => openLesson(result.lessonId)} icon={<ArrowRight size={17} className="rtl:-scale-x-100" />}>{t('open')}</Button>
                <Button variant="secondary" onClick={reset} icon={<RotateCcw size={16} />}>{t('another')}</Button>
              </div>
            </Panel>
          </Reveal>
        ) : (
          <motion.div key="form" exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="space-y-6">
            {/* ---------- drop zone ---------- */}
            <motion.div
              variants={rise}
              onDragEnter={onDrag}
              onDragLeave={onDrag}
              onDragOver={onDrag}
              onDrop={onDrop}
              animate={{ scale: dragActive ? 1.015 : 1 }}
              transition={spring}
              className={`relative rounded-[28px] border-2 border-dashed px-5 py-9 sm:py-12 text-center transition-colors duration-300 ${dragActive ? 'border-whisker bg-mint' : 'border-line bg-paper'}`}
            >
              <motion.div className="mx-auto w-fit" animate={{ y: dragActive ? -8 : 0, rotate: dragActive ? -6 : 0 }} transition={spring}>
                <Owl size={84} />
              </motion.div>

              <AnimatePresence mode="wait">
                {files.length === 0 ? (
                  <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                    <p className="mt-4 text-xl font-bold text-ink font-display">{dragActive ? t('dropActive') : t('drop')}</p>
                    <p className="mx-auto mt-1 max-w-[46ch] text-sm text-muted">{t('limits')}</p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 text-sm text-muted">
                      <Button variant="secondary" onClick={() => inputRef.current?.click()} icon={<Upload size={16} />}>{t('browse')}</Button>
                      <span className="hidden sm:inline">{t('or')}</span>
                      <Button variant="ghost" onClick={() => cameraRef.current?.click()} icon={<Camera size={16} className="text-feather" />}>{t('camera')}</Button>
                    </div>
                  </motion.div>
                ) : isPdf ? (
                  <motion.div key="pdf" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3, ease: softEase }}
                    className="mx-auto mt-5 flex max-w-md items-center gap-3 rounded-2xl bg-mint p-3 text-start">
                    <span className="grid place-items-center size-11 shrink-0 rounded-xl bg-paper text-feather"><FileText size={20} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink" dir="auto">{files[0].name}</p>
                      <p className="text-xs text-muted">{(files[0].size / 1048576).toFixed(2)} MB</p>
                    </div>
                    {!isProcessing && (
                      <Pressable onClick={reset} aria-label={t('remove')} className="grid place-items-center size-9 shrink-0 rounded-full text-muted" highlight="bg-paper"><X size={17} /></Pressable>
                    )}
                  </motion.div>
                ) : (
                  <motion.div key="photos" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3, ease: softEase }} className="mt-5">
                    <p className="mb-3 text-sm font-medium text-ink">{photoCount === 1 ? t('photo1') : t('photos', { n: photoCount })}</p>
                    <ul className="mx-auto grid max-w-lg grid-cols-3 sm:grid-cols-5 gap-2">
                      <AnimatePresence>
                        {thumbs.map((src, i) => (
                          <motion.li key={src} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={spring} className="relative aspect-[3/4] overflow-hidden rounded-xl border border-line bg-mint">
                            <img src={src} alt="" className="size-full object-cover" />
                            <span className="absolute bottom-1 start-1 rounded-md bg-ink/80 px-1.5 text-[11px] font-semibold text-paper">{i + 1}</span>
                            {!isProcessing && (
                              <Pressable onClick={() => removeAt(i)} aria-label={t('remove')} highlight="bg-paper" className="absolute top-1 end-1 grid size-7 place-items-center rounded-full bg-paper/90 text-ink"><X size={14} /></Pressable>
                            )}
                          </motion.li>
                        ))}
                      </AnimatePresence>
                      {!isProcessing && photoCount < MAX_IMAGES && (
                        <li>
                          <Pressable onClick={() => inputRef.current?.click()} aria-label={t('addMore')} title={t('addMore')} contentClassName="flex-col gap-1" className="aspect-[3/4] w-full rounded-xl border-2 border-dashed border-line text-xs text-muted">
                            <Plus size={20} /> {t('addMore')}
                          </Pressable>
                        </li>
                      )}
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {error && <Notice tone="error">{error}</Notice>}

            {/* ---------- options and processing ---------- */}
            <AnimatePresence>
              {files.length > 0 && (
                <Reveal>
                  <Panel className="space-y-5">
                    <h2 className="text-xl font-bold">{t('makeTitle')}</h2>
                    <div role="radiogroup" className="grid gap-3 sm:grid-cols-3">
                      {([['lesson', BookOpen, t('lessonOpt'), t('lessonBody')], ['quiz', HelpCircle, t('quizOpt'), t('quizBody')], ['bank', ListChecks, t('bankOpt'), t('bankBody')]] as const).map(([id, Icon, label, body]) => {
                        const on = action === id;
                        return (
                          <Pressable
                            key={id}
                            role="radio"
                            aria-checked={on}
                            disabled={isProcessing}
                            onClick={() => setAction(id)}
                            contentClassName="items-start justify-start"
                            className={`relative rounded-2xl border p-4 text-start transition-colors duration-300 ${on ? 'border-whisker' : 'border-line'}`}
                            under={on && <motion.span layoutId="upload-option" transition={spring} className="absolute inset-0 -z-10 rounded-[inherit] bg-mint" />}
                          >
                            <span className="flex gap-3">
                              <span className={`grid place-items-center size-10 shrink-0 rounded-xl transition-colors duration-300 ${on ? 'bg-whisker text-on-accent' : 'bg-mint text-feather'}`}><Icon size={19} /></span>
                              <span>
                                <span className="block font-semibold text-ink">{label}</span>
                                <span className="block text-sm text-muted leading-snug mt-0.5">{body}</span>
                              </span>
                            </span>
                          </Pressable>
                        );
                      })}
                    </div>

                    <AnimatePresence>
                      {isProcessing && (
                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.4, ease: softEase }} className="overflow-hidden">
                          <ol className="flex flex-col sm:flex-row gap-2 sm:gap-4 pb-2">
                            {steps.map((s, i) => (
                              <li key={s} className={`flex items-center gap-2 text-sm transition-colors duration-300 ${i <= activeStep ? 'text-ink' : 'text-muted/60'}`}>
                                <span className={`grid place-items-center size-6 rounded-full text-xs font-bold transition-colors duration-300 ${i < activeStep ? 'bg-whisker text-on-accent' : i === activeStep ? 'bg-beak text-on-accent' : 'bg-mint'}`}>
                                  {i < activeStep ? <Check size={13} strokeWidth={3} /> : i + 1}
                                </span>
                                {s}
                              </li>
                            ))}
                          </ol>
                          <AnimatePresence mode="wait">
                            {detail && <motion.p key={detail} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pb-2 text-xs text-muted tabular-nums">{detail}</motion.p>}
                          </AnimatePresence>
                          <Bar value={progress} delay={0} />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <Button onClick={start} loading={isProcessing} className="w-full">
                      {isProcessing ? t('working') : action === 'bank' ? t('startBank') : t('start')}
                    </Button>
                    {uploadsLeft !== null && <p className="text-center text-xs text-muted">{t('uploadsLeft', { n: uploadsLeft, max: DAILY_LIMITS.uploads })}</p>}
                  </Panel>
                </Reveal>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- earlier uploads ---------- */}
      {earlier.length > 0 && (
        <Panel>
          <h2 className="text-xl font-bold mb-3">{t('earlier')}</h2>
          <ul className="divide-y divide-line">
            {earlier.map((m) => (
              <li key={m.id}>
                <Pressable
                  onClick={() => {
                    if (m.kind === 'bank' && m.quizId) {
                      setSelectedQuizId(m.quizId);
                      setCurrentPage('quiz');
                    } else if (m.lessonId) {
                      openLesson(m.lessonId);
                    }
                  }}
                  contentClassName="justify-start"
                  className="w-full flex gap-3 rounded-2xl px-2 py-3 text-start"
                >
                  {m.kind === 'bank' ? (
                    <ListChecks size={18} className="text-beak shrink-0" />
                  ) : (
                    <FileText size={18} className="text-feather shrink-0" />
                  )}
                  <span className="min-w-0 flex-1 truncate" dir="auto">
                    {m.title}
                    {m.kind === 'bank' && <span className="text-xs text-muted ms-1.5 font-normal">({t('bankOpt')})</span>}
                  </span>
                  <span className="text-xs text-muted shrink-0">{m.date}</span>
                </Pressable>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </Page>
  );
};
