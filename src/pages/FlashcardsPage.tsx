import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { isFirebaseConfigured } from '../services/firebase';
import { AnimatePresence, motion, useMotionValue, useTransform, animate, type PanInfo } from 'motion/react';
import { X, Layers, RotateCcw, Check, Sparkles, Upload, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT } from '../context/PreferencesContext';
import { useDomain } from '../i18n/domain';
import { FlashcardDeck, Lesson } from '../types';
import { completePlanTask, createDeckForLesson, getStudentDecks, getStudentLessons, saveStudentDeck } from '../services/learning';
import { Rating, daysFor, dueCount, isDue, learnedCount, review } from '../services/srs';
import { Owl } from '../components/brand/Owl';
import { Markdown } from '../components/ui/Markdown';
import { markStudiedToday } from '../components/StudyTracker';
import { softEase, spring } from '../components/layout/navItems';
import { Bar, Button, EmptyState, IconButton, Loading, Notice, Page, PageHeader, Panel, rise } from '../components/ui/kit';

const dict = {
  en: {
    title: 'Review',
    subtitle: 'Short card reviews, spaced out so you remember for longer.',
    loading: 'Loading your cards…',
    dueTitle: '{n} cards to review today',
    dueBody: 'About {m} min. Cards you know well come back less often.',
    start: 'Start review',
    caughtUp: 'All caught up',
    caughtUpBody: 'Nothing is due today. Come back tomorrow, or make cards from another lesson.',
    decks: 'Your lessons',
    cards: '{n} cards',
    learned: '{a} of {b} learned',
    due: '{n} due',
    review: 'Review',
    make: 'Make cards',
    making: 'Writing cards…',
    makeFailed: 'Could not make cards from this lesson. Try again.',
    noLessonsTitle: 'No lessons yet',
    noLessonsBody: 'Upload a class PDF first. Each lesson can become a set of review cards.',
    upload: 'Upload a PDF',
    close: 'End review',
    progress: '{a} of {b}',
    tapToFlip: 'Tap the card or press Space to see the answer',
    show: 'Show answer',
    question: 'Question',
    answer: 'Answer',
    again: 'Again',
    good: 'Good',
    easy: 'Easy',
    now: 'today',
    inDays: '{n} d',
    swipeHint: 'Swipe right if you knew it, left to see it again',
    doneTitle: 'Review finished',
    doneBody: 'You reviewed {n} cards. {m} will come back later today.',
    doneBodyAll: 'You reviewed {n} cards and knew them all.',
    backToDecks: 'Back to review',
    madeToast: '{n} cards ready',
  },
  ar: {
    title: 'المراجعة',
    subtitle: 'مراجعة سريعة ببطاقات، متباعدة بذكاء لتتذكّر لفترة أطول.',
    loading: 'جارٍ تحميل بطاقاتك…',
    dueTitle: '{n} بطاقة للمراجعة اليوم',
    dueBody: 'حوالي {m} دقيقة. البطاقات التي تعرفها جيداً تعود على فترات أبعد.',
    start: 'ابدأ المراجعة',
    caughtUp: 'لا شيء متأخر',
    caughtUpBody: 'لا توجد بطاقات مستحقة اليوم. عد غداً، أو اصنع بطاقات من درس آخر.',
    decks: 'دروسك',
    cards: '{n} بطاقة',
    learned: 'حفظت {a} من {b}',
    due: '{n} مستحقة',
    review: 'راجع',
    make: 'اصنع بطاقات',
    making: 'جارٍ كتابة البطاقات…',
    makeFailed: 'تعذّر صنع بطاقات من هذا الدرس. حاول مرة أخرى.',
    noLessonsTitle: 'لا توجد دروس بعد',
    noLessonsBody: 'ارفع ملف PDF أولاً. كل درس يمكن أن يتحوّل إلى مجموعة بطاقات مراجعة.',
    upload: 'ارفع ملف PDF',
    close: 'إنهاء المراجعة',
    progress: '{a} من {b}',
    tapToFlip: 'اضغط على البطاقة أو زر المسافة لترى الإجابة',
    show: 'اعرض الإجابة',
    question: 'سؤال',
    answer: 'الإجابة',
    again: 'مرة أخرى',
    good: 'عرفتها',
    easy: 'سهلة',
    now: 'اليوم',
    inDays: '{n} يوم',
    swipeHint: 'اسحب يميناً إن عرفتها، ويساراً لتراها مرة أخرى',
    doneTitle: 'انتهت المراجعة',
    doneBody: 'راجعت {n} بطاقة. {m} منها ستعود لاحقاً اليوم.',
    doneBodyAll: 'راجعت {n} بطاقة وعرفتها كلها.',
    backToDecks: 'العودة للمراجعة',
    madeToast: 'جهزت {n} بطاقة',
  },
};

type QueueItem = { deckId: string; cardId: string };
const SWIPE = 110;

/* ---------------------------------------------------------------- card */

const ReviewCard: React.FC<{
  front: string; back: string; flipped: boolean; onFlip: () => void; onSwipe: (r: Rating) => void; labels: { q: string; a: string };
}> = ({ front, back, flipped, onFlip, onSwipe, labels }) => {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-12, 0, 12]);
  const goodGlow = useTransform(x, [0, SWIPE], [0, 1]);
  const againGlow = useTransform(x, [-SWIPE, 0], [1, 0]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > SWIPE) onSwipe('good');
    else if (info.offset.x < -SWIPE) onSwipe('again');
    else animate(x, 0, spring);
  };

  const face = 'absolute inset-0 flex flex-col rounded-[28px] border p-6 sm:p-8 [backface-visibility:hidden]';
  return (
    <motion.div
      style={{ x, rotate }}
      drag={flipped ? 'x' : false}
      dragSnapToOrigin={false}
      onDragEnd={onDragEnd}
      className="relative h-[340px] sm:h-[380px] w-full cursor-grab active:cursor-grabbing touch-pan-y [perspective:1200px]"
    >
      <motion.div
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        onClick={onFlip}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        className="relative h-full w-full [transform-style:preserve-3d] outline-none"
      >
        <div className={`${face} border-line bg-paper`}>
          <span className="text-sm font-medium text-feather">{labels.q}</span>
          <p className="m-auto text-center font-display text-xl sm:text-3xl font-bold leading-snug text-ink"><Markdown inline>{front}</Markdown></p>
        </div>
        <div className={`${face} border-whisker bg-mint [transform:rotateY(180deg)]`}>
          <span className="text-sm font-medium text-feather">{labels.a}</span>
          <p className="m-auto text-center text-lg sm:text-xl leading-relaxed text-ink"><Markdown inline>{back}</Markdown></p>
        </div>
      </motion.div>
      {/* swipe feedback */}
      <motion.span style={{ opacity: goodGlow }} className="pointer-events-none absolute top-5 left-5 grid size-12 place-items-center rounded-full bg-whisker text-on-accent"><Check size={24} strokeWidth={3} /></motion.span>
      <motion.span style={{ opacity: againGlow }} className="pointer-events-none absolute top-5 right-5 grid size-12 place-items-center rounded-full bg-beak text-on-accent"><RotateCcw size={22} strokeWidth={2.6} /></motion.span>
    </motion.div>
  );
};

/* ---------------------------------------------------------------- page */

export const FlashcardsPage: React.FC = () => {
  const { setCurrentPage, showToast } = useApp();
  const { user } = useAuth();
  const t = useLocalT(dict);
  const { subject } = useDomain();
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [making, setMaking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // session
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [exitDir, setExitDir] = useState(1);
  const [stats, setStats] = useState({ reviewed: 0, again: 0 });
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (!user || !isFirebaseConfigured) { setLoading(false); return; }
    Promise.all([getStudentLessons(user.id), getStudentDecks(user.id)])
      .then(([l, d]) => { setLessons(l); setDecks(d); })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user]);

  const totalDue = dueCount(decks);

  const startSession = (onlyDeck?: string) => {
    const items = decks
      .filter((d) => !onlyDeck || d.id === onlyDeck)
      .flatMap((d) => d.cards.filter((c) => isDue(c)).map((c) => ({ deckId: d.id, cardId: c.id, box: c.box })))
      .sort((a, b) => a.box - b.box)
      .slice(0, 40)
      .map(({ deckId, cardId }) => ({ deckId, cardId }));
    if (!items.length) return;
    setQueue(items); setPos(0); setFlipped(false); setStats({ reviewed: 0, again: 0 }); setFinished(false);
    window.scrollTo({ top: 0 });
  };

  const make = async (lesson: Lesson) => {
    if (!user) return;
    setMaking(lesson.id); setError(null);
    try {
      const deck = await createDeckForLesson(user.id, lesson);
      setDecks((ds) => [...ds.filter((d) => d.id !== deck.id), deck]);
      showToast(t('madeToast', { n: deck.cards.length }));
    } catch {
      setError(t('makeFailed'));
    } finally { setMaking(null); }
  };

  const current = queue?.[pos];
  const currentCard = useMemo(() => {
    if (!current) return undefined;
    return decks.find((d) => d.id === current.deckId)?.cards.find((c) => c.id === current.cardId);
  }, [current, decks]);

  const rate = useCallback((r: Rating) => {
    if (!current || !currentCard || !user) return;
    const updated = review(currentCard, r);
    const deck = decks.find((d) => d.id === current.deckId)!;
    const nextDeck = { ...deck, cards: deck.cards.map((c) => (c.id === updated.id ? updated : c)) };
    setDecks((ds) => ds.map((d) => (d.id === nextDeck.id ? nextDeck : d)));
    void saveStudentDeck(user.id, nextDeck).catch(() => undefined);

    setExitDir(r === 'again' ? -1 : 1);
    setStats((s) => ({ reviewed: s.reviewed + 1, again: s.again + (r === 'again' ? 1 : 0) }));
    // "Again" cards come back at the end of this session
    const q = r === 'again' ? [...queue!, current] : queue!;
    if (r === 'again') setQueue(q);
    setFlipped(false);
    if (pos + 1 >= q.length) {
      setFinished(true);
      markStudiedToday({ xp: (stats.reviewed + 1) * 2 });
      // Tick the plan once for each lesson whose cards were in this review
      void (async () => { for (const id of new Set(q.map((x) => x.deckId))) await completePlanTask(user.id, 'cards', id); })();
    } else setPos(pos + 1);
  }, [current, currentCard, decks, queue, pos, stats.reviewed, user]);

  // Keyboard: Space flips, 1/2/3 rate
  useEffect(() => {
    if (!queue || finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped((f) => !f); }
      if (!flipped) return;
      if (e.key === '1') rate('again');
      if (e.key === '2') rate('good');
      if (e.key === '3') rate('easy');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [queue, finished, flipped, rate]);

  const endSession = () => { setQueue(null); setFinished(false); };
  const dayLabel = (n: number) => (n === 0 ? t('now') : t('inDays', { n }));

  /* ---------- session view ---------- */
  if (queue) {
    if (finished) {
      return (
        <Page className="max-w-xl mx-auto">
          <motion.div variants={rise} className="flex flex-col items-center text-center pt-6">
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: [20, -12, 0], opacity: 1 }} transition={{ duration: 0.8, ease: softEase }}>
              <Owl size={120} />
            </motion.div>
            <h1 className="mt-5 font-display text-[30px] sm:text-[36px] font-extrabold">{t('doneTitle')}</h1>
            <p className="mt-1 max-w-[40ch] text-muted">
              {stats.again ? t('doneBody', { n: stats.reviewed, m: stats.again }) : t('doneBodyAll', { n: stats.reviewed })}
            </p>
            <Button className="mt-6" onClick={endSession}>{t('backToDecks')}</Button>
          </motion.div>
        </Page>
      );
    }
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center gap-3">
          <IconButton label={t('close')} onClick={endSession}><X size={20} /></IconButton>
          <Bar value={(pos / queue.length) * 100} className="h-2 flex-1" delay={0} />
          <span className="text-sm font-semibold tabular-nums text-muted">{t('progress', { a: pos + 1, b: queue.length })}</span>
        </div>

        <div className="relative">
          <AnimatePresence mode="popLayout" custom={exitDir} initial={false}>
            {currentCard && (
              <motion.div
                key={`${current!.cardId}_${pos}`}
                custom={exitDir}
                variants={{
                  enter: { opacity: 0, scale: 0.92, y: 18 },
                  center: { opacity: 1, scale: 1, y: 0, x: 0, rotate: 0, transition: { type: 'spring', stiffness: 300, damping: 28 } },
                  leave: (d: number) => ({ opacity: 0, x: d * 320, rotate: d * 10, transition: { duration: 0.35, ease: softEase } }),
                }}
                initial="enter"
                animate="center"
                exit="leave"
              >
                <ReviewCard
                  front={currentCard.front}
                  back={currentCard.back}
                  flipped={flipped}
                  onFlip={() => setFlipped((f) => !f)}
                  onSwipe={rate}
                  labels={{ q: t('question'), a: t('answer') }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {flipped && currentCard ? (
            <motion.div key="rate" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.25 }} className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                {([['again', 'secondary'], ['good', 'primary'], ['easy', 'accent']] as const).map(([r, v], i) => (
                  <Button key={r} variant={v} onClick={() => rate(r)} contentClassName="flex-col !gap-0" className="!px-2 py-2.5">
                    <span>{t(r)}</span>
                    <span className="text-[11px] font-normal opacity-75">
                      {dayLabel(daysFor(currentCard, r))}
                      <kbd className="ms-1.5 hidden rounded border border-current/30 px-1 font-sans lg:inline">{i + 1}</kbd>
                    </span>
                  </Button>
                ))}
              </div>
              <p className="text-center text-xs text-muted">{t('swipeHint')}</p>
            </motion.div>
          ) : (
            <motion.div key="show" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="space-y-2">
              <Button className="w-full" onClick={() => setFlipped(true)}>{t('show')}</Button>
              <p className="text-center text-xs text-muted">{t('tapToFlip')}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  /* ---------- overview ---------- */
  if (loading) return <Page><Loading label={t('loading')} /></Page>;
  if (!lessons.length) {
    return (
      <Page>
        <PageHeader title={t('title')} subtitle={t('subtitle')} />
        <EmptyState title={t('noLessonsTitle')} body={t('noLessonsBody')} action={<Button onClick={() => setCurrentPage('upload')} icon={<Upload size={17} />}>{t('upload')}</Button>} />
      </Page>
    );
  }

  return (
    <Page className="max-w-3xl mx-auto">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      {totalDue > 0 ? (
        <Panel tone="feather" className="relative overflow-hidden">
          <div className="relative z-10 max-w-[70%]">
            <h2 className="text-2xl sm:text-3xl font-bold">{t('dueTitle', { n: totalDue })}</h2>
            <p className="mt-1 text-paper/85">{t('dueBody', { m: Math.max(1, Math.round(totalDue * 0.25)) })}</p>
            <Button variant="accent" className="mt-5" onClick={() => startSession()} icon={<Layers size={17} />}>{t('start')}</Button>
          </div>
          {/* a small fanned stack of cards */}
          <div className="pointer-events-none absolute -bottom-6 end-4 sm:end-10 h-36 w-28">
            {[0, 1, 2].map((i) => (
              <motion.div key={i} initial={{ rotate: 0, y: 30, opacity: 0 }} animate={{ rotate: (i - 1) * 9, y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.3 + i * 0.08 }}
                className="absolute inset-0 rounded-2xl border border-whisker/50 bg-mint shadow-[0_10px_24px_-12px_rgba(0,0,0,0.5)]" style={{ transformOrigin: 'bottom center' }} />
            ))}
          </div>
        </Panel>
      ) : decks.length > 0 ? (
        <Panel tone="mint" className="flex items-center gap-4">
          <Owl size={56} />
          <div>
            <h2 className="text-xl font-bold">{t('caughtUp')}</h2>
            <p className="text-sm text-muted">{t('caughtUpBody')}</p>
          </div>
        </Panel>
      ) : null}

      {error && <Notice tone="error">{error}</Notice>}

      <Panel className="p-3 sm:p-4">
        <h2 className="px-2 pt-2 pb-3 text-xl font-bold">{t('decks')}</h2>
        <ul className="divide-y divide-line">
          {lessons.map((l) => {
            const deck = decks.find((d) => d.id === l.id);
            const due = deck ? deck.cards.filter((c) => isDue(c)).length : 0;
            return (
              <motion.li key={l.id} layout className="flex flex-col gap-3 px-2 py-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium" dir="auto">{l.title}</p>
                  {deck ? (
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-muted">
                      <span className="shrink-0">{t('cards', { n: deck.cards.length })}</span>
                      <Bar value={(learnedCount(deck) / deck.cards.length) * 100} className="h-1.5 w-24 sm:w-32" tone="feather" />
                      <span className="shrink-0">{t('learned', { a: learnedCount(deck), b: deck.cards.length })}</span>
                    </div>
                  ) : (
                    <p className="mt-0.5 text-xs text-muted">{subject(l.subject)}</p>
                  )}
                </div>
                {deck ? (
                  <div className="flex items-center gap-2">
                    {due > 0 && <span className="rounded-full bg-beak-soft px-2.5 py-1 text-xs font-semibold">{t('due', { n: due })}</span>}
                    <Button size="sm" variant={due ? 'primary' : 'secondary'} disabled={!due} onClick={() => startSession(deck.id)} icon={<Sparkles size={14} />}>{t('review')}</Button>
                  </div>
                ) : (
                  <Button size="sm" variant="secondary" loading={making === l.id} disabled={!!making} onClick={() => make(l)} icon={<Plus size={15} />}>
                    {making === l.id ? t('making') : t('make')}
                  </Button>
                )}
              </motion.li>
            );
          })}
        </ul>
      </Panel>
    </Page>
  );
};
