import React, { useCallback, useEffect, useRef, useState } from 'react';
import { isFirebaseConfigured } from '../services/firebase';
import { AnimatePresence, motion } from 'motion/react';
import { Crown, Flame, Copy, Share2, Check, LogIn, Plus, Users, Trash2, LogOut, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT } from '../context/PreferencesContext';
import { ClassMember, Classroom } from '../types';
import { CLASSES_CHANGED, CODE_LENGTH, ClassError, createClass, deleteClass, getClassMembers, getMyClasses, joinClass, leaveClass, normaliseCode } from '../services/classes';
import { Avatar, LevelFrame, levelFromXp, AchievementFrame } from '../components/brand/Avatar';
import { Pressable } from '../components/motion/Pressable';
import { softEase, spring } from '../components/layout/navItems';
import { Button, Chip, ChipRow, Loading, Notice, Page, PageHeader, Panel, Reveal, inputClass, rise } from '../components/ui/kit';

/** The class page lives under the "leaderboard" route: a class's ranking is its leaderboard. */

const dict = {
  en: {
    title: 'My class',
    subtitle: 'Join your class with the code from your teacher, or create one if you teach.',
    loading: 'Loading your classes…',
    joinTitle: 'Join a class',
    joinBody: 'Type the 6-character code your teacher gave you.',
    codeLabel: 'Class code',
    join: 'Join class',
    createTitle: 'Create a class',
    createBody: 'You get a code to share with your students and see their progress.',
    subtitleStudent: 'Join your class with the code from your teacher.',
    subtitleTeacher: 'Create a class and share its code with your students.',
    className: 'Class name',
    classPlaceholder: 'e.g. Grade 12, Physics',
    create: 'Create class',
    needName: 'Give the class a name.',
    needCode: 'The code has 6 characters.',
    notFound: 'No class has that code. Check it with your teacher.',
    already: 'You are already in this class.',
    ownClass: 'This is your own class.',
    failed: 'Something went wrong. Try again.',
    joined: 'You joined {name}',
    created: 'Class created. Share the code with your students.',
    teacher: 'Teacher: {name}',
    youTeach: 'You teach this class',
    members: '{n} students',
    member1: '1 student',
    member0: 'No students yet',
    code: 'Class code',
    copy: 'Copy code',
    copied: 'Code copied',
    share: 'Share',
    shareText: 'Join my class "{name}" on EduAI with the code {code}',
    ranking: 'Class ranking',
    students: 'Students',
    noStudents: 'No students yet. Share the code above so they can join.',
    colName: 'Student',
    colXp: 'XP',
    colStreak: 'Streak',
    colQuizzes: 'Quizzes',
    colHours: 'Hours this week',
    you: 'You',
    days: '{n} days',
    rank: 'Rank {n}',
    joinAnother: 'Join a class',
    createAnother: 'Create a class',
    leave: 'Leave class',
    del: 'Delete class',
    confirmLeave: 'Leave this class? You can join again with the code.',
    confirmDelete: 'Delete this class for everyone? Students lose its ranking.',
    yes: 'Yes',
    cancel: 'Cancel',
    close: 'Close',
  },
  ar: {
    title: 'الفصل',
    subtitle: 'انضم لفصلك بالكود من مدرّسك، أو أنشئ فصلاً إن كنت مدرّساً.',
    loading: 'جارٍ تحميل فصولك…',
    joinTitle: 'انضم لفصل',
    joinBody: 'اكتب الكود المكوّن من 6 خانات الذي أعطاه لك مدرّسك.',
    codeLabel: 'كود الفصل',
    join: 'انضم',
    createTitle: 'أنشئ فصلاً',
    createBody: 'ستحصل على كود تشاركه مع طلابك، وترى تقدّمهم.',
    subtitleStudent: 'انضم إلى فصلك بالكود الذي أعطاه لك المدرّس.',
    subtitleTeacher: 'أنشئ فصلاً وشارك الكود مع طلابك.',
    className: 'اسم الفصل',
    classPlaceholder: 'مثلاً: الصف الثالث الثانوي، فيزياء',
    create: 'أنشئ الفصل',
    needName: 'اكتب اسماً للفصل.',
    needCode: 'الكود مكوّن من 6 خانات.',
    notFound: 'لا يوجد فصل بهذا الكود. تأكّد منه مع مدرّسك.',
    already: 'أنت منضم لهذا الفصل بالفعل.',
    ownClass: 'هذا فصلك أنت.',
    failed: 'حدث خطأ. حاول مرة أخرى.',
    joined: 'انضممت إلى {name}',
    created: 'تم إنشاء الفصل. شارك الكود مع طلابك.',
    teacher: 'المدرّس: {name}',
    youTeach: 'أنت مدرّس هذا الفصل',
    members: 'عدد الطلاب: {n}',
    member1: 'طالب واحد',
    member0: 'لا يوجد طلاب بعد',
    code: 'كود الفصل',
    copy: 'نسخ الكود',
    copied: 'تم نسخ الكود',
    share: 'مشاركة',
    shareText: 'انضم لفصلي "{name}" على EduAI بالكود {code}',
    ranking: 'ترتيب الفصل',
    students: 'الطلاب',
    noStudents: 'لا يوجد طلاب بعد. شارك الكود بالأعلى لينضموا.',
    colName: 'الطالب',
    colXp: 'XP',
    colStreak: 'أيام متتالية',
    colQuizzes: 'اختبارات',
    colHours: 'ساعات الأسبوع',
    you: 'أنت',
    days: '{n} يوم',
    rank: 'المركز {n}',
    joinAnother: 'انضم لفصل',
    createAnother: 'أنشئ فصلاً',
    leave: 'مغادرة الفصل',
    del: 'حذف الفصل',
    confirmLeave: 'مغادرة هذا الفصل؟ يمكنك الانضمام مرة أخرى بالكود.',
    confirmDelete: 'حذف هذا الفصل للجميع؟ سيفقد الطلاب ترتيبه.',
    yes: 'نعم',
    cancel: 'إلغاء',
    close: 'إغلاق',
  },
};

/* ---------- code entry: six boxes over one real input ---------- */
const CodeInput: React.FC<{ value: string; onChange: (v: string) => void; onSubmit: () => void; label: string }> = ({ value, onChange, onSubmit, label }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative" dir="ltr" onClick={() => ref.current?.focus()}>
      <input
        ref={ref}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(normaliseCode(e.target.value))}
        onKeyDown={(e) => { if (e.key === 'Enter') onSubmit(); }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        maxLength={CODE_LENGTH + 2}
        className="absolute inset-0 z-10 w-full cursor-text opacity-0"
      />
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const ch = value[i];
          const active = focused && i === Math.min(value.length, CODE_LENGTH - 1);
          return (
            <div key={i} className={`relative grid h-14 place-items-center rounded-2xl border-2 bg-paper font-display text-2xl font-bold transition-colors duration-200 ${active ? 'border-whisker' : ch ? 'border-line' : 'border-line/70'}`}>
              <AnimatePresence mode="popLayout">
                {ch && <motion.span key={ch + i} initial={{ y: 10, opacity: 0, scale: 0.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={spring}>{ch}</motion.span>}
              </AnimatePresence>
              {active && !ch && <motion.span className="h-6 w-0.5 rounded bg-feather" animate={{ opacity: [1, 0, 1] }} transition={{ duration: 1, repeat: Infinity }} />}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ---------- join / create panels ---------- */
const JoinCreate: React.FC<{ t: ReturnType<typeof useLocalT<keyof typeof dict.en>>; onDone: (c: Classroom) => void; only?: 'join' | 'create'; onClose?: () => void }> = ({ t, onDone, only, onClose }) => {
  const { user } = useAuth();
  const { showToast } = useApp();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<'join' | 'create' | null>(null);
  const [error, setError] = useState<{ where: 'join' | 'create'; msg: string } | null>(null);

  const doJoin = async () => {
    if (!user) return;
    if (code.length !== CODE_LENGTH) { setError({ where: 'join', msg: t('needCode') }); return; }
    setBusy('join'); setError(null);
    try {
      const c = await joinClass(user, code);
      showToast(t('joined', { name: c.name }));
      onDone(c);
    } catch (e) {
      const reason = e instanceof ClassError ? e.reason : '';
      setError({ where: 'join', msg: reason === 'not-found' ? t('notFound') : reason === 'already-member' ? t('already') : reason === 'own-class' ? t('ownClass') : t('failed') });
    } finally { setBusy(null); }
  };

  const doCreate = async () => {
    if (!user) return;
    if (!name.trim()) { setError({ where: 'create', msg: t('needName') }); return; }
    setBusy('create'); setError(null);
    try {
      const c = await createClass(user, name);
      showToast(t('created'));
      onDone(c);
    } catch { setError({ where: 'create', msg: t('failed') }); }
    finally { setBusy(null); }
  };

  return (
    <motion.div variants={rise} className={`grid gap-5 ${only ? '' : 'lg:grid-cols-2'}`}>
      {only !== 'create' && (
        <Panel className="relative space-y-4">
          {onClose && <Pressable onClick={onClose} aria-label={t('close')} className="absolute top-4 end-4 grid size-9 place-items-center rounded-full text-muted"><X size={18} /></Pressable>}
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold"><LogIn size={20} className="text-feather rtl:-scale-x-100" /> {t('joinTitle')}</h2>
            <p className="mt-1 text-sm text-muted">{t('joinBody')}</p>
          </div>
          <CodeInput value={code} onChange={setCode} onSubmit={doJoin} label={t('codeLabel')} />
                    {error?.where === 'join' && <Notice tone="error">{error.msg}</Notice>}
          <Button onClick={doJoin} loading={busy === 'join'} disabled={code.length !== CODE_LENGTH} className="w-full">{t('join')}</Button>
        </Panel>
      )}
      {only !== 'join' && (
        <Panel className="relative space-y-4">
          {onClose && <Pressable onClick={onClose} aria-label={t('close')} className="absolute top-4 end-4 grid size-9 place-items-center rounded-full text-muted"><X size={18} /></Pressable>}
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold"><Users size={20} className="text-feather" /> {t('createTitle')}</h2>
            <p className="mt-1 text-sm text-muted">{t('createBody')}</p>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">{t('className')}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void doCreate(); }} placeholder={t('classPlaceholder')} className={inputClass} dir="auto" />
          </label>
          {error?.where === 'create' && <Notice tone="error">{error.msg}</Notice>}
          <Button variant="secondary" onClick={doCreate} loading={busy === 'create'} icon={<Plus size={16} />} className="w-full">{t('create')}</Button>
        </Panel>
      )}
    </motion.div>
  );
};

/* ---------- podium for the top three ---------- */
const podium = [
  { place: 2, h: 'h-24', ring: 'ring-slate-400', delay: 0.25 },
  { place: 1, h: 'h-32', ring: 'ring-beak', delay: 0.1 },
  { place: 3, h: 'h-16', ring: 'ring-[#c98d0e]', delay: 0.4 },
];

export const LeaderboardPage: React.FC = () => {
  const { currentUser, showToast } = useApp();
  const { user } = useAuth();
  const t = useLocalT(dict);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [members, setMembers] = useState<ClassMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState<'join' | 'create' | null>(null);
  // Teachers create classes; students join them
  const isTeacherAccount = (currentUser?.role ?? user?.role) === 'teacher';
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadClasses = useCallback(async (selectId?: string) => {
    if (!user || !isFirebaseConfigured) { setLoading(false); return; }
    try {
      const list = await getMyClasses(user.id);
      setClasses(list);
      setActiveId((cur) => selectId ?? (cur && list.some((c) => c.id === cur) ? cur : list[0]?.id ?? null));
    } catch { setClasses([]); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { void loadClasses(); }, [loadClasses]);

  const active = classes.find((c) => c.id === activeId) ?? null;
  const isTeacher = !!active && active.teacherId === user?.id;

  useEffect(() => {
    if (!active) { setMembers([]); return; }
    getClassMembers(active.id).then(setMembers).catch(() => setMembers([]));
  }, [active, currentUser.xp, currentUser.streak]);

  const afterJoinOrCreate = (c: Classroom) => {
    setAdding(null);
    void loadClasses(c.id);
    window.dispatchEvent(new Event(CLASSES_CHANGED));
  };

  const copyCode = () => {
    if (!active) return;
    navigator.clipboard?.writeText(active.code);
    setCopied(true);
    showToast(t('copied'));
    setTimeout(() => setCopied(false), 1800);
  };
  const share = () => {
    if (!active) return;
    const text = t('shareText', { name: active.name, code: active.code });
    if (navigator.share) void navigator.share({ text }).catch(() => undefined);
    else { navigator.clipboard?.writeText(text); showToast(t('copied')); }
  };

  const removeActive = async () => {
    if (!active || !user) return;
    setConfirming(false);
    try {
      if (isTeacher) await deleteClass(active.id); else await leaveClass(user.id, active.id);
    } catch { showToast(t('failed')); }
    void loadClasses();
    window.dispatchEvent(new Event(CLASSES_CHANGED));
  };

  if (loading) return <Page><Loading label={t('loading')} /></Page>;

  if (!classes.length) {
    return (
      <Page>
        <PageHeader title={t('title')} subtitle={isTeacherAccount ? t('subtitleTeacher') : t('subtitleStudent')} />
        <JoinCreate t={t} only={isTeacherAccount ? 'create' : 'join'} onDone={afterJoinOrCreate} />
      </Page>
    );
  }

  const ranked = [...members].sort((a, b) => b.xp - a.xp);
  const top = ranked.slice(0, 3);
  const studentCount = members.length;
  // Western digits, like the rest of the app
  const nf = new Intl.NumberFormat('en');

  return (
    <Page className="max-w-3xl mx-auto">
      <PageHeader
        title={t('title')}
        action={
          <>
            {isTeacherAccount
              ? <Button size="sm" variant="secondary" onClick={() => setAdding(adding === 'create' ? null : 'create')} icon={<Plus size={15} />}>{t('createAnother')}</Button>
              : <Button size="sm" variant="secondary" onClick={() => setAdding(adding === 'join' ? null : 'join')} icon={<LogIn size={15} className="rtl:-scale-x-100" />}>{t('joinAnother')}</Button>}
          </>
        }
      />

      <AnimatePresence>
        {adding && (
          <Reveal key={adding}>
            <JoinCreate t={t} only={adding} onDone={afterJoinOrCreate} onClose={() => setAdding(null)} />
          </Reveal>
        )}
      </AnimatePresence>

      {classes.length > 1 && (
        <motion.div variants={rise}>
          <ChipRow label={t('title')}>
            {classes.map((c) => <Chip key={c.id} group="classes" selected={c.id === activeId} onSelect={() => { setActiveId(c.id); setConfirming(false); }}>{c.name}</Chip>)}
          </ChipRow>
        </motion.div>
      )}

      {active && (
        <>
          {/* Class card with its code */}
          <Panel tone="feather" className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="font-display text-3xl font-extrabold leading-tight" dir="auto">{active.name}</h2>
              <p className="mt-1 text-paper/85" dir="auto">{isTeacher ? t('youTeach') : t('teacher', { name: active.teacherName })}</p>
              <p className="text-sm text-paper/75">{studentCount === 0 ? t('member0') : studentCount === 1 ? t('member1') : t('members', { n: studentCount })}</p>
            </div>
            <div className="shrink-0">
              <p className="mb-1.5 text-xs text-paper/75">{t('code')}</p>
              <div className="flex items-center gap-2">
                <span dir="ltr" className="rounded-2xl bg-paper/15 px-4 py-2 font-display text-2xl font-extrabold tracking-[0.3em]">{active.code}</span>
                <Pressable onClick={copyCode} aria-label={t('copy')} title={t('copy')} highlight="bg-paper/25" className="grid size-11 place-items-center rounded-full bg-paper/10">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={String(copied)} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>{copied ? <Check size={18} /> : <Copy size={18} />}</motion.span>
                  </AnimatePresence>
                </Pressable>
                <Pressable onClick={share} aria-label={t('share')} title={t('share')} highlight="bg-paper/25" className="grid size-11 place-items-center rounded-full bg-paper/10"><Share2 size={18} /></Pressable>
              </div>
            </div>
          </Panel>

          {isTeacher ? (
            /* Teacher: every student's numbers */
            <Panel className="p-3 sm:p-5">
              <h2 className="px-2 pb-3 text-xl font-bold">{t('students')}</h2>
              {ranked.length === 0 ? (
                <p className="px-2 pb-2 text-muted">{t('noStudents')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="text-xs text-muted">
                        <th className="px-2 py-2 text-start font-medium">{t('colName')}</th>
                        <th className="px-2 py-2 text-end font-medium">{t('colXp')}</th>
                        <th className="px-2 py-2 text-end font-medium">{t('colStreak')}</th>
                        <th className="px-2 py-2 text-end font-medium">{t('colQuizzes')}</th>
                        <th className="px-2 py-2 text-end font-medium">{t('colHours')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {ranked.map((m, i) => (
                        <motion.tr key={m.uid} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 + i * 0.03 }}>
                          <td className="px-2 py-2.5"><span className="flex items-center gap-2.5"><AchievementFrame earned={m.achievements}><LevelFrame level={levelFromXp(m.xp)}><Avatar src={m.avatar} name={m.name} className="size-8 rounded-full text-sm" /></LevelFrame></AchievementFrame><span className="truncate font-medium" dir="auto">{m.name}</span></span></td>
                          <td className="px-2 py-2.5 text-end font-semibold tabular-nums">{nf.format(m.xp)}</td>
                          <td className="px-2 py-2.5 text-end tabular-nums">{nf.format(m.streak)}</td>
                          <td className="px-2 py-2.5 text-end tabular-nums">{nf.format(m.quizzesCompleted)}</td>
                          <td className="px-2 py-2.5 text-end tabular-nums">{nf.format(m.studyHours)}</td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          ) : (
            /* Student: podium and ranking */
            <>
              {top.length >= 3 && (
                <motion.div variants={rise} className="grid grid-cols-3 items-end gap-3 sm:gap-5 pt-4">
                  {podium.map(({ place, h, ring, delay }) => {
                    const u = top[place - 1];
                    return (
                      <div key={place} className="flex flex-col items-center text-center">
                        {place === 1 && <motion.span initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.9 }}><Crown className="mb-1 text-beak fill-beak/30" size={26} /></motion.span>}
                        <AchievementFrame earned={u.achievements}><LevelFrame level={levelFromXp(u.xp)} size="md"><Avatar src={u.avatar} name={u.name} className={`size-14 sm:size-16 rounded-full text-xl ring-4 ${ring}`} /></LevelFrame></AchievementFrame>
                        <p className="mt-2 w-full truncate text-sm font-semibold" dir="auto">{u.uid === user?.id ? t('you') : u.name}</p>
                        <p className="text-xs text-muted">{nf.format(u.xp)} XP</p>
                        <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.8, ease: softEase, delay }} style={{ originY: 1 }}
                          className={`mt-2 w-full rounded-t-2xl ${place === 1 ? 'bg-beak text-on-accent' : 'bg-mint text-ink'} ${h} grid place-items-center font-display text-3xl font-extrabold`}>
                          {place}
                        </motion.div>
                      </div>
                    );
                  })}
                </motion.div>
              )}
              <Panel className="p-2 sm:p-3">
                <h2 className="px-3 pt-2 pb-1 text-xl font-bold">{t('ranking')}</h2>
                <ol className="divide-y divide-line">
                  {ranked.map((m, i) => {
                    const me = m.uid === user?.id;
                    return (
                      <motion.li key={m.uid} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.04, duration: 0.4, ease: softEase }}
                        className={`flex items-center gap-3 rounded-2xl px-3 py-3 ${me ? 'bg-mint' : ''}`} aria-label={t('rank', { n: i + 1 })}>
                        <span className="w-7 text-center font-display text-lg font-bold text-muted">{i + 1}</span>
                        <AchievementFrame earned={m.achievements}><LevelFrame level={levelFromXp(m.xp)}><Avatar src={m.avatar} name={m.name} className="size-10 rounded-full" /></LevelFrame></AchievementFrame>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium" dir="auto">{m.name} {me && <span className="ms-1 rounded-full bg-whisker px-2 py-0.5 text-[11px] font-semibold text-on-accent">{t('you')}</span>}</p>
                          <p className="flex items-center gap-1 text-xs text-muted"><Flame size={12} className="text-[#d9901a]" /> {t('days', { n: m.streak })}</p>
                        </div>
                        <span className="font-display text-lg font-bold tabular-nums">{nf.format(m.xp)}</span>
                      </motion.li>
                    );
                  })}
                </ol>
              </Panel>
            </>
          )}

          <motion.div variants={rise}>
            <AnimatePresence mode="wait" initial={false}>
              {confirming ? (
                <motion.div key="c" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted">{isTeacher ? t('confirmDelete') : t('confirmLeave')}</span>
                  <Button size="sm" variant="danger" onClick={removeActive}>{t('yes')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>{t('cancel')}</Button>
                </motion.div>
              ) : (
                <motion.div key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Button size="sm" variant="danger" className="-ms-3" onClick={() => setConfirming(true)}
                    icon={isTeacher ? <Trash2 size={15} /> : <LogOut size={15} className="rtl:-scale-x-100" />}>
                    {isTeacher ? t('del') : t('leave')}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </>
      )}
    </Page>
  );
};
