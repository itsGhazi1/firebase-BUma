import React, { useEffect, useReducer, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, BookOpen, Check, Copy, RotateCcw, Upload, Cpu, Cloud } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT } from '../context/PreferencesContext';
import { useDomain } from '../i18n/domain';
import { ChatMessage, Lesson } from '../types';
import { getStudentAIResponse, getStudentLessons } from '../services/learning';
import { isFirebaseConfigured } from '../services/firebase';
import { Avatar, LevelFrame, AchievementFrame } from '../components/brand/Avatar';
import { Owl } from '../components/brand/Owl';
import { Pressable } from '../components/motion/Pressable';
import { spring } from '../components/layout/navItems';
import { Button, IconButton } from '../components/ui/kit';
import { Markdown } from '../components/ui/Markdown';
import { TUTOR_ASK_KEY } from '../components/ui/SelectionAsk';
import { DeviceModelBadge } from '../components/DeviceModel';
import { DAILY_LIMITS, USAGE_EVENT, remaining, spendAllowance } from '../services/limits';
import { checkDeviceModel } from '../services/ai';

const dict = {
  en: {
    tutor: 'Master Shifu',
    grounded: 'Answers come from your lesson',
    general: 'Answering without a lesson',
    welcome: 'Hi {name}, I am Master Shifu. Ask me anything about your lesson and I will answer from what it says.',
    welcomeNoLesson: 'Hi {name}, I am Master Shifu. Upload a PDF first, then I can answer from your own lesson.',
    useLesson: 'Using: {title}',
    lessonOff: 'Lesson off',
    toggleLesson: 'Use the lesson when answering',
    clear: 'Start over',
    cleared: 'New conversation. What would you like to go over?',
    placeholder: 'Ask about your lesson…',
    send: 'Send',
    copy: 'Copy answer',
    copied: 'Copied',
    thinking: 'Master Shifu is writing',
    answeredOn: 'Answered {source}',
    signIn: 'Sign in to talk to Master Shifu.',
    failed: 'Master Shifu could not answer. Try again.',
    upload: 'Upload a PDF',
    p1: 'Explain this lesson simply',
    p2: 'What are the key ideas?',
    p3: 'Give me an example',
    p4: 'Make a short revision plan',
    left: '{n} of {max} cloud messages left today. Answers on your device are free.',
    leftNone: 'Cloud messages are used up for today, so Master Shifu answers on your device. They come back at midnight (Cairo time).',
    limitReached: 'You have used your {max} cloud messages for today. They come back at midnight (Cairo time). With Gemini Nano on this device, Master Shifu could keep answering for free.',
  },
  ar: {
    tutor: 'المعلّم شيفو',
    grounded: 'الإجابات من درسك',
    general: 'إجابة بدون درس',
    welcome: 'أهلاً {name}، أنا المعلّم شيفو. اسألني أي شيء عن درسك وسأجيب مما فيه.',
    welcomeNoLesson: 'أهلاً {name}، أنا المعلّم شيفو. ارفع ملف PDF أولاً، وبعدها أجيبك من درسك أنت.',
    useLesson: 'الدرس: {title}',
    lessonOff: 'الدرس متوقف',
    toggleLesson: 'استخدم الدرس في الإجابة',
    clear: 'ابدأ من جديد',
    cleared: 'محادثة جديدة. ماذا تريد أن تراجع؟',
    placeholder: 'اسأل عن درسك…',
    send: 'إرسال',
    copy: 'نسخ الإجابة',
    copied: 'تم النسخ',
    thinking: 'المعلّم شيفو يكتب',
    answeredOn: 'تمت الإجابة {source}',
    signIn: 'سجّل الدخول لتتحدث مع المعلّم شيفو.',
    failed: 'تعذّر على المعلّم شيفو الإجابة. حاول مرة أخرى.',
    upload: 'ارفع ملف PDF',
    p1: 'اشرح الدرس ببساطة',
    p2: 'ما أهم الأفكار؟',
    p3: 'أعطني مثالاً',
    p4: 'اعمل لي خطة مراجعة قصيرة',
    left: 'باقي لك {n} من {max} رسالة سحابية اليوم. الإجابات على جهازك مجانية.',
    leftNone: 'انتهت رسائلك السحابية لليوم، فالمعلّم شيفو يجيب من جهازك. تعود الساعة 12 منتصف الليل بتوقيت القاهرة.',
    limitReached: 'استخدمت رسائلك السحابية الـ{max} لليوم، وتعود الساعة 12 منتصف الليل بتوقيت القاهرة. لو Gemini Nano متاح على جهازك، يكمل المعلّم شيفو الإجابة مجاناً.',
  },
};

type Msg = ChatMessage & { source?: string; kind?: 'welcome' | 'cleared' | 'error' };

const CHAT_STORAGE_KEY = 'eduai_chatMemory';

const loadSavedChat = (uid: string): Msg[] | null => {
  if (!uid) return null;
  try {
    const raw = sessionStorage.getItem(`${CHAT_STORAGE_KEY}_${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {}
  return null;
};

const saveSavedChat = (uid: string, msgs: Msg[]) => {
  if (!uid) return;
  try {
    sessionStorage.setItem(`${CHAT_STORAGE_KEY}_${uid}`, JSON.stringify(msgs));
  } catch {}
};

/**
 * The conversation lives in memory and sessionStorage while the tab is open, so leaving
 * the page and coming back keeps it, and reloading the page preserves it as well.
 * Signing in as someone else or clicking the clear button starts over.
 */
const chatMemory: { uid: string; messages: Msg[]; typing: boolean; redraw?: () => void } = {
  uid: '', messages: [{ id: 'welcome', sender: 'ai', text: '', timestamp: '', kind: 'welcome' }], typing: false,
};
const remember = (change: (prev: Msg[]) => Msg[]) => {
  chatMemory.messages = change(chatMemory.messages);
  if (chatMemory.uid) saveSavedChat(chatMemory.uid, chatMemory.messages);
  chatMemory.redraw?.();
};
const rememberTyping = (typing: boolean) => { chatMemory.typing = typing; chatMemory.redraw?.(); };

export const AIChatPage: React.FC = () => {
  const { currentUser, selectedLessonId, setCurrentPage } = useApp();
  const { user } = useAuth();
  const t = useLocalT(dict);
  const { source } = useDomain();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [lessonsReady, setLessonsReady] = useState(false);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { chatMemory.redraw = redraw; return () => { chatMemory.redraw = undefined; }; }, []);
  // A different account gets its own chat, or restores from session
  const currentUid = user?.id ?? '';
  if (chatMemory.uid !== currentUid) {
    chatMemory.uid = currentUid;
    const restored = loadSavedChat(currentUid);
    chatMemory.messages = restored || [{ id: 'welcome', sender: 'ai', text: '', timestamp: '', kind: 'welcome' }];
    chatMemory.typing = false;
  }
  const messages = chatMemory.messages;
  const isTyping = chatMemory.typing;
  const setMessages = remember;
  const setIsTyping = rememberTyping;
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [useLesson, setUseLesson] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  /** Cloud messages left today (null until loaded). */
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!user || !isFirebaseConfigured) return;
    const load = () => void remaining(user.id, 'chat').then(setLeft).catch(() => undefined);
    load();
    window.addEventListener(USAGE_EVENT, load);
    return () => window.removeEventListener(USAGE_EVENT, load);
  }, [user]);

  useEffect(() => {
    if (user && isFirebaseConfigured) void getStudentLessons(user.id).then(setLessons).catch(() => setLessons([])).finally(() => setLessonsReady(true));
    else setLessonsReady(true);
  }, [user]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, isTyping]);

  const lesson = lessons.find((l) => l.id === selectedLessonId) || lessons[0];
  const firstName = currentUser.name.split(' ')[0];

  // Messages written by the app are rendered in the current language
  const textOf = (m: Msg) =>
    m.kind === 'welcome' ? t(lesson ? 'welcome' : 'welcomeNoLesson', { name: firstName })
      : m.kind === 'cleared' ? t('cleared')
        : m.text;

  const send = async (preset?: string) => {
    const text = (preset ?? input).trim();
    if (!text || isTyping) return;
    const withLesson = useLesson && lesson;
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, sender: 'user', text, timestamp: '', attachedContext: withLesson ? lesson.title : undefined }]);
    setInput('');
    setIsTyping(true);
    try {
      if (!user) throw new Error(t('signIn'));
      // Recent turns go with the question: on-device inference answers single prompts, not chats
      const history = messages.filter((m) => !m.kind).map((m) => ({ sender: m.sender, text: m.text }));
      // Daily cloud allowance used up: answer on Gemini Nano only, or explain when it is not on this device
      const deviceOnly = (await remaining(user.id, 'chat')) <= 0;
      if (deviceOnly && (await checkDeviceModel()) !== 'available') throw new Error(t('limitReached', { max: DAILY_LIMITS.chat }));
      const res = await getStudentAIResponse(text, withLesson ? lesson.content : '', history, deviceOnly);
      // Only answers from the cloud are counted
      if (!deviceOnly && res.inferenceSource !== 'on_device') void spendAllowance(user.id, 'chat').catch(() => undefined);
      setMessages((prev) => [...prev, { id: `a_${Date.now()}`, sender: 'ai', text: res.text, timestamp: '', source: res.inferenceSource }]);
    } catch (e) {
      setMessages((prev) => [...prev, { id: `e_${Date.now()}`, sender: 'ai', text: e instanceof Error ? e.message : t('failed'), timestamp: '', kind: 'error' }]);
    } finally {
      setIsTyping(false);
      inputRef.current?.focus();
    }
  };

  // A question sent from the lesson page ("ask about this") goes out as soon as the lesson context is loaded
  useEffect(() => {
    if (!lessonsReady) return;
    const asked = sessionStorage.getItem(TUTOR_ASK_KEY);
    if (asked) { sessionStorage.removeItem(TUTOR_ASK_KEY); void send(asked); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonsReady]);

  const copy = (m: Msg) => {
    navigator.clipboard?.writeText(textOf(m));
    setCopiedId(m.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const prompts = lesson ? [t('p1'), t('p2'), t('p3'), t('p4')] : [];
  const onlyWelcome = messages.length === 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto flex h-[calc(100dvh-7.5rem)] max-w-3xl flex-col overflow-hidden rounded-[28px] border border-line bg-paper lg:h-[calc(100dvh-9rem)]"
    >
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
        <Owl size={42} />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 font-display text-lg font-bold leading-tight text-ink">{t('tutor')} <DeviceModelBadge className="font-sans" /></h1>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <span className={`size-1.5 rounded-full ${lesson && useLesson ? 'bg-whisker' : 'bg-slate-500'}`} />
            {lesson && useLesson ? t('grounded') : t('general')}
          </p>
        </div>
        <IconButton label={t('clear')} onClick={() => setMessages(() => [{ id: `c_${Date.now()}`, sender: 'ai', text: '', timestamp: '', kind: 'cleared' }])}>
          <RotateCcw size={18} />
        </IconButton>
      </div>

      {lesson && (
        <div className="border-b border-line px-4 py-2 sm:px-5">
          <Pressable
            onClick={() => setUseLesson((v) => !v)}
            aria-pressed={useLesson}
            title={t('toggleLesson')}
            contentClassName="justify-start"
            className={`max-w-full flex gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-300 ${useLesson ? 'bg-mint text-feather' : 'text-muted border border-line'}`}
          >
            <BookOpen size={14} className="shrink-0" />
            <span className="truncate" dir="auto">{useLesson ? t('useLesson', { title: lesson.title }) : t('lessonOff')}</span>
          </Pressable>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5" aria-live="polite">
        <AnimatePresence initial={false}>
          {messages.map((m) => {
            const mine = m.sender === 'user';
            return (
              <motion.div
                key={m.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={spring}
                className={`flex items-end gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}
              >
                {mine ? <AchievementFrame earned={currentUser.achievementCount} role={currentUser.role}><LevelFrame level={currentUser.level} role={currentUser.role}><Avatar src={currentUser.avatar} name={currentUser.name} className="size-8 rounded-full" /></LevelFrame></AchievementFrame> : <Owl size={32} blink={false} />}
                <div className={`group max-w-[85%] sm:max-w-[75%] ${mine ? 'items-end' : ''} flex flex-col`}>
                  {m.attachedContext && (
                    <span className="mb-1 flex items-center gap-1 self-end text-[11px] text-muted"><BookOpen size={11} /> <span className="truncate max-w-[200px]" dir="auto">{m.attachedContext}</span></span>
                  )}
                  <div
                    dir="auto"
                    className={`${mine || m.kind ? 'whitespace-pre-wrap' : ''} rounded-3xl px-4 py-3 text-[15px] leading-relaxed ${mine ? 'rounded-ee-md bg-ink text-paper' : m.kind === 'error' ? 'rounded-es-md bg-rose-950 text-rose-300' : 'rounded-es-md bg-mint text-ink'}`}
                  >
                    {mine || m.kind ? textOf(m) : <Markdown>{textOf(m)}</Markdown>}
                  </div>
                  {!mine && !m.kind && (
                    <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-muted">
                      {m.source !== undefined && (
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${String(m.source).includes('device') ? 'bg-mint text-feather' : 'bg-mint-soft'}`}>
                          {String(m.source).includes('device') ? <Cpu size={11} /> : <Cloud size={11} />}
                          {t('answeredOn', { source: source(m.source) })}
                        </span>
                      )}
                      <Pressable onClick={() => copy(m)} aria-label={t('copy')} className="grid place-items-center size-7 rounded-full">
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.span key={copiedId === m.id ? 'y' : 'n'} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>
                            {copiedId === m.id ? <Check size={13} className="text-feather" /> : <Copy size={13} />}
                          </motion.span>
                        </AnimatePresence>
                      </Pressable>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}

          {isTyping && (
            <motion.div key="typing" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-end gap-2.5" aria-label={t('thinking')}>
              <Owl size={32} />
              <div className="flex gap-1.5 rounded-3xl rounded-es-md bg-mint px-4 py-4">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} className="size-2 rounded-full bg-feather" animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {!lesson && onlyWelcome && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="ps-11">
            <Button size="sm" onClick={() => setCurrentPage('upload')} icon={<Upload size={15} />}>{t('upload')}</Button>
          </motion.div>
        )}
        <div ref={endRef} />
      </div>

      {/* Suggested questions */}
      {prompts.length > 0 && onlyWelcome && (
        <ul className="flex gap-2 overflow-x-auto px-4 pb-2 sm:px-5 [scrollbar-width:none]">
          {prompts.map((p, i) => (
            <motion.li key={p} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.06 }} className="shrink-0">
              <Pressable onClick={() => send(p)} className="rounded-full border border-line px-3.5 py-2 text-[13px] text-ink whitespace-nowrap">{p}</Pressable>
            </motion.li>
          ))}
        </ul>
      )}

      {/* Composer */}
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="border-t border-line p-3 sm:p-4">
        <div className="flex items-end gap-2 rounded-3xl border border-line bg-mint-soft p-1.5 transition-[border-color,box-shadow] duration-300 focus-within:border-whisker focus-within:shadow-[0_0_0_4px_rgba(76,196,154,0.18)]">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => { setInput(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${Math.min(140, e.target.scrollHeight)}px`; }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
            placeholder={t('placeholder')}
            aria-label={t('placeholder')}
            dir="auto"
            className="max-h-36 flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] text-ink placeholder:text-slate-500 outline-none"
          />
          <motion.div animate={{ scale: input.trim() ? 1 : 0.85, opacity: input.trim() ? 1 : 0.45 }} transition={spring}>
            <Pressable type="submit" disabled={!input.trim() || isTyping} aria-label={t('send')} highlight="bg-feather" className="grid place-items-center size-10 rounded-full bg-ink text-paper">
              <ArrowUp size={19} strokeWidth={2.5} />
            </Pressable>
          </motion.div>
        </div>
        {left !== null && (
          <p className={`mt-2 px-2 text-center text-[11px] ${left <= 5 ? 'text-[#b07a00] dark:text-beak' : 'text-muted'}`}>
            {left > 0 ? t('left', { n: left, max: DAILY_LIMITS.chat }) : t('leftNone')}
          </p>
        )}
      </form>
    </motion.div>
  );
};
