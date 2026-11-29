import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pencil, Check, X, Flame, Clock, Camera, Lock, GraduationCap, Presentation, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLocalT } from '../context/PreferencesContext';
import { api } from '../services/api';
import { saveStudentFields } from '../services/learning';
import { isFirebaseConfigured } from '../services/firebase';
import { Avatar, LevelFrame, OWL_AVATARS, frameTier, nextFrameLevel, owlAvatar, AchievementFrame, achievementTier } from '../components/brand/Avatar';
import { Pressable } from '../components/motion/Pressable';
import { CountUp } from '../components/motion/CountUp';
import { softEase, spring } from '../components/layout/navItems';
import { Button, Page, Panel, inputClass, rise } from '../components/ui/kit';

const dict = {
  en: {
    edit: 'Edit profile',
    save: 'Save changes',
    cancel: 'Cancel',
    level: 'Level {n}',
    joined: 'Joined {d}',
    streak: 'Streak',
    days: 'days',
    xp: 'XP',
    quizzes: 'Quizzes',
    hours: 'Hours this week',
    about: 'About you',
    photo: 'Photo',
    roleStudent: 'Student',
    roleTeacher: 'Teacher',
    roleAdmin: 'Admin',
    noPhoto: 'Use my initial',
    upload: 'Upload a photo',
    uploadShort: 'Photo',
    photoBad: 'Choose a JPG, PNG or WebP photo.',
    frames: 'Level frames',
    achFrames: 'Achievement frames',
    achFramesBody: 'A second frame for the achievements you earn. You have {n}.',
    achFrameAt: '{n} achievements',
    framesBody: 'Your photo gets a new frame as you level up.',
    frameFrom: 'Level {n}+',
    frameNone: 'No frame',
    frameYours: 'Yours',
    frameNext: 'Next frame at level {n}.',
    frameTop: 'You have the top frame.',
    name: 'Full name',
    email: 'Email',
    study: 'What you study',
    school: 'School or university',
    bio: 'Goals',
    bioPlaceholder: 'What do you want to get better at?',
    goal: 'Weekly study goal',
    goalValue: '{n} hours a week',
    empty: 'Not added yet',
    saved: 'Profile saved',
    savedLocal: 'Saved on this device. Connect Firebase to sync it.',
    saveFailed: 'Could not save your profile.',
  },
  ar: {
    edit: 'تعديل الملف',
    save: 'حفظ التغييرات',
    cancel: 'إلغاء',
    level: 'المستوى {n}',
    joined: 'انضم في {d}',
    streak: 'أيام متتالية',
    days: 'يوم',
    xp: 'XP',
    quizzes: 'اختبارات',
    hours: 'ساعات هذا الأسبوع',
    about: 'عنك',
    photo: 'الصورة',
    roleStudent: 'طالب',
    roleTeacher: 'مدرّس',
    roleAdmin: 'أدمن',
    noPhoto: 'استخدم الحرف الأول',
    upload: 'ارفع صورة',
    uploadShort: 'صورة',
    photoBad: 'اختر صورة JPG أو PNG أو WebP.',
    frames: 'إطارات المستوى',
    achFrames: 'إطارات الإنجازات',
    achFramesBody: 'إطار ثانٍ تكسبه بالإنجازات. معك {n} إنجاز.',
    achFrameAt: '{n} إنجاز',
    framesBody: 'صورتك تأخذ إطاراً جديداً كلما ارتفع مستواك.',
    frameFrom: 'المستوى {n}+',
    frameNone: 'بدون إطار',
    frameYours: 'إطارك',
    frameNext: 'الإطار التالي عند المستوى {n}.',
    frameTop: 'معك أعلى إطار في التطبيق.',
    name: 'الاسم بالكامل',
    email: 'البريد الإلكتروني',
    study: 'ماذا تدرس',
    school: 'المدرسة أو الجامعة',
    bio: 'أهدافك',
    bioPlaceholder: 'في أي شيء تريد أن تتحسّن؟',
    goal: 'هدف المذاكرة الأسبوعي',
    goalValue: '{n} ساعات أسبوعياً',
    empty: 'لم يُضف بعد',
    saved: 'تم حفظ الملف',
    savedLocal: 'حُفظ على هذا الجهاز. اربط Firebase للمزامنة.',
    saveFailed: 'تعذّر حفظ ملفك.',
  },
};

const avatarOptions = (Object.keys(OWL_AVATARS) as (keyof typeof OWL_AVATARS)[]).map(owlAvatar);

/** Crops a photo to a square and shrinks it to 160 px, small enough to keep on the profile itself. */
async function photoToAvatar(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 160, 160);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

/** The frame ladder shown on the profile, from no frame to the top one. */
const ladder = [1, 5, 10, 15, 30, 50];

export const ProfilePage: React.FC = () => {
  const { currentUser, refreshUser, setCurrentUser, showToast } = useApp();
  const t = useLocalT(dict);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(currentUser);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const photoRef = useRef<HTMLInputElement>(null);
  const pickPhoto = async (file: File) => {
    if (!file.type.startsWith('image/') || file.size > 15 * 1024 * 1024) { showToast(t('photoBad')); return; }
    try { set('avatar', await photoToAvatar(file)); } catch { showToast(t('photoBad')); }
  };
  const startEdit = () => { setForm(currentUser); setEditing(true); };
  const save = () => {
    const updated = { ...currentUser, ...form };
    const done = (msg: string) => { api.updateUser(updated); setCurrentUser(updated); refreshUser(); showToast(msg); };
    // Only what this page edits: an older copy of the profile must never overwrite XP, level or achievements
    const fields = { name: updated.name, email: updated.email, grade: updated.grade, school: updated.school, avatar: updated.avatar, bio: updated.bio };
    if (isFirebaseConfigured) void saveStudentFields(updated.id, fields).then(() => done(t('saved'))).catch((e) => showToast(e instanceof Error ? e.message : t('saveFailed')));
    else done(t('savedLocal'));
    setEditing(false);
  };

  const u = editing ? form : currentUser;
  const fields: { key: 'name' | 'email' | 'grade' | 'school'; label: string; type?: string }[] = [
    { key: 'name', label: t('name') },
    { key: 'email', label: t('email'), type: 'email' },
    { key: 'grade', label: t('study') },
    { key: 'school', label: t('school') },
  ];

  return (
    <Page className="max-w-3xl mx-auto">
      {/* Identity */}
      <motion.header variants={rise} className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-end sm:text-start">
        <motion.div layout transition={spring}>
          <AchievementFrame earned={currentUser.achievementCount} role={currentUser.role} className="m-6 sm:m-8">
          <LevelFrame level={currentUser.level} role={currentUser.role} rounded="rounded-[32px]" size="lg">
            <Avatar src={u.avatar} name={u.name} className="size-28 rounded-[28px] text-5xl shadow-[0_18px_36px_-18px_rgba(5,25,19,0.5)]" />
          </LevelFrame>
          </AchievementFrame>
        </motion.div>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[30px] sm:text-[42px] font-extrabold leading-tight" dir="auto">{u.name}</h1>
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-muted sm:justify-start">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${currentUser.role === 'admin' ? 'bg-beak text-on-accent' : currentUser.role === 'teacher' ? 'bg-ink text-paper' : 'bg-mint text-feather'}`}>
              {currentUser.role === 'admin' ? <ShieldCheck size={13} /> : currentUser.role === 'teacher' ? <Presentation size={13} /> : <GraduationCap size={13} />}
              {currentUser.role === 'admin' ? t('roleAdmin') : currentUser.role === 'teacher' ? t('roleTeacher') : t('roleStudent')}
            </span>
            {currentUser.role !== 'teacher' && <span className="font-semibold text-ink">{t('level', { n: currentUser.level })}</span>}
            {currentUser.joinedDate && <span>{t('joined', { d: currentUser.joinedDate })}</span>}
          </p>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <motion.div key="save" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="flex gap-2">
              <Button variant="ghost" onClick={() => setEditing(false)} icon={<X size={16} />}>{t('cancel')}</Button>
              <Button onClick={save} icon={<Check size={16} />}>{t('save')}</Button>
            </motion.div>
          ) : (
            <motion.div key="edit" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <Button variant="secondary" onClick={startEdit} icon={<Pencil size={16} />}>{t('edit')}</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      {/* Stats */}
      <motion.dl variants={rise} className="grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-[24px] border border-line bg-line">
        {[
          { label: t('streak'), value: currentUser.streak, icon: <Flame size={15} className="text-[#d9901a] fill-beak" /> },
          ...(currentUser.role === 'teacher' ? [] : [{ label: t('xp'), value: currentUser.xp }, { label: t('quizzes'), value: currentUser.quizzesCompleted }]),
          { label: t('hours'), value: currentUser.studyHours, icon: <Clock size={15} className="text-feather" /> },
        ].map((s) => (
          <div key={s.label} className="bg-paper p-4 text-center">
            <dt className="flex items-center justify-center gap-1 text-xs text-muted">{s.icon}{s.label}</dt>
            <dd className="mt-1 font-display text-2xl font-bold"><CountUp to={s.value} decimals={s.value % 1 ? 1 : 0} /></dd>
          </div>
        ))}
      </motion.dl>

      {/* Level frames */}
      {currentUser.role !== 'teacher' && (
        <Panel className="space-y-4">
          <div>
            <h2 className="text-xl font-bold">{t('frames')}</h2>
            <p className="text-sm text-muted">{t('framesBody')} {nextFrameLevel(currentUser.level) ? t('frameNext', { n: nextFrameLevel(currentUser.level)! }) : t('frameTop')}</p>
          </div>
          <ul className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {ladder.map((lv) => {
              const mine = frameTier(currentUser.level) === frameTier(lv);
              const locked = currentUser.level < lv;
              return (
                <li key={lv} className={`flex flex-col items-center gap-2 rounded-2xl p-2 text-center ${mine ? 'bg-mint' : ''}`}>
                  <LevelFrame level={lv} size="md"><Avatar src={currentUser.avatar} name={currentUser.name} className="size-12 rounded-full text-lg" /></LevelFrame>
                  <span className={`flex items-center gap-1 text-xs font-semibold ${locked ? 'text-muted' : ''}`}>{locked && <Lock size={11} />}{lv === 1 ? t('frameNone') : t('frameFrom', { n: lv })}</span>
                  {mine && <span className="rounded-full bg-beak px-2 py-0.5 text-[10px] font-bold text-on-accent">{t('frameYours')}</span>}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      {/* Achievement frames */}
      {currentUser.role !== 'teacher' && (
        <Panel className="space-y-4">
          <div>
            <h2 className="text-xl font-bold">{t('achFrames')}</h2>
            <p className="text-sm text-muted">{t('achFramesBody', { n: currentUser.achievementCount ?? 0 })}</p>
          </div>
          <ul className="grid grid-cols-3 gap-4">
            {[10, 20, 30].map((n) => {
              const mine = achievementTier(currentUser.achievementCount) === achievementTier(n);
              const locked = (currentUser.achievementCount ?? 0) < n;
              return (
                <li key={n} className={`flex flex-col items-center gap-3 rounded-2xl px-2 pb-3 pt-6 text-center ${mine ? 'bg-mint' : ''}`}>
                  <AchievementFrame earned={n}><Avatar src={currentUser.avatar} name={currentUser.name} className="size-14 rounded-full text-xl" /></AchievementFrame>
                  <span className={`mt-2 flex items-center gap-1 text-xs font-semibold ${locked ? 'text-muted' : ''}`}>{locked && <Lock size={11} />}{t('achFrameAt', { n })}</span>
                  {mine && <span className="rounded-full bg-beak px-2 py-0.5 text-[10px] font-bold text-on-accent">{t('frameYours')}</span>}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      {/* Details */}
      <Panel className="space-y-6">
        <h2 className="text-xl font-bold">{t('about')}</h2>

        <AnimatePresence initial={false}>
          {editing && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.4, ease: softEase }} className="overflow-hidden">
              <p className="mb-2 text-sm font-medium">{t('photo')}</p>
              <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pickPhoto(f); }} />
              <div className="flex flex-wrap gap-2.5">
                <Pressable onClick={() => photoRef.current?.click()} aria-label={t('upload')} title={t('upload')} contentClassName="flex-col gap-0.5"
                  className={`size-[52px] rounded-2xl border-2 border-dashed text-[10px] font-medium text-muted ${form.avatar.startsWith('data:') ? 'border-whisker' : 'border-line'}`}>
                  {form.avatar.startsWith('data:') ? <Avatar src={form.avatar} className="size-12 rounded-[14px]" /> : <><Camera size={18} className="text-feather" />{t('uploadShort')}</>}
                </Pressable>
                {[...avatarOptions, ''].map((src) => {
                  const on = form.avatar === src;
                  return (
                    <Pressable key={src || 'none'} onClick={() => set('avatar', src)} aria-pressed={on} aria-label={src ? undefined : t('noPhoto')} title={src ? undefined : t('noPhoto')}
                      className={`rounded-2xl p-0.5 transition-shadow duration-300 ${on ? 'ring-[3px] ring-whisker' : 'ring-1 ring-line'}`}>
                      <Avatar src={src} name={form.name} className="size-12 rounded-[14px] text-lg" />
                    </Pressable>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <dl className="grid gap-5 sm:grid-cols-2">
          {fields.map(({ key, label, type }) => (
            <div key={key}>
              <dt className="mb-1.5 text-sm text-muted"><label htmlFor={`p-${key}`}>{label}</label></dt>
              <dd>
                <AnimatePresence mode="wait" initial={false}>
                  {editing ? (
                    <motion.input key="in" id={`p-${key}`} type={type || 'text'} value={form[key]} onChange={(e) => set(key, e.target.value)} dir="auto"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className={inputClass} />
                  ) : (
                    <motion.p key="out" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
                      className={`py-3 text-[15px] ${currentUser[key] ? 'text-ink' : 'text-muted/70'}`} dir="auto">{currentUser[key] || t('empty')}</motion.p>
                  )}
                </AnimatePresence>
              </dd>
            </div>
          ))}
          <div className="sm:col-span-2">
            <dt className="mb-1.5 text-sm text-muted"><label htmlFor="p-bio">{t('bio')}</label></dt>
            <dd>
              {editing ? (
                <textarea id="p-bio" rows={3} value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder={t('bioPlaceholder')} dir="auto" className={`${inputClass} resize-none`} />
              ) : (
                <p className={`py-3 text-[15px] leading-relaxed ${currentUser.bio ? '' : 'text-muted/70'}`} dir="auto">{currentUser.bio || t('empty')}</p>
              )}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="mb-1.5 flex justify-between text-sm"><label htmlFor="p-goal" className="text-muted">{t('goal')}</label><span className="font-semibold">{t('goalValue', { n: u.targetWeeklyHours })}</span></dt>
            <dd>
              <input id="p-goal" type="range" min={2} max={40} step={1} disabled={!editing} value={u.targetWeeklyHours}
                onChange={(e) => set('targetWeeklyHours', Number(e.target.value))}
                className="w-full accent-[#4cc49a] disabled:opacity-60 disabled:cursor-not-allowed" />
            </dd>
          </div>
        </dl>
      </Panel>
    </Page>
  );
};
