import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Moon, Sun, LogOut, Cpu, Cloud } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLocalT, usePreferences } from '../context/PreferencesContext';
import { isAppCheckConfigured, isFirebaseConfigured } from '../services/firebase';
import { Pressable } from '../components/motion/Pressable';
import { spring } from '../components/layout/navItems';
import { Button, Page, PageHeader, Panel, Toggle } from '../components/ui/kit';
import { DeviceModelPanel } from '../components/DeviceModel';

const dict = {
  en: {
    title: 'Settings',
    subtitle: 'Changes are saved as soon as you make them.',
    look: 'Look and language',
    theme: 'Theme',
    light: 'Light',
    dark: 'Dark',
    language: 'Language',
    ai: 'How Master Shifu answers',
    aiBody: 'Where EduAI runs the AI model when it writes lessons and answers.',
    hybrid: 'On this device first',
    hybridBody: 'Fast and private when your browser supports it; uses the cloud otherwise.',
    cloud: 'Always in the cloud',
    cloudBody: 'Best for long lessons and harder maths. Needs a connection.',
    alerts: 'Reminders',
    streak: 'Streak reminders',
    streakBody: 'A nudge before your streak resets.',
    weekly: 'Weekly progress summary',
    weeklyBody: 'What you studied and what to review next.',
    account: 'Account',
    connected: 'Connected to Firebase. {appcheck}',
    appcheckOk: 'App Check is set up.',
    appcheckMissing: 'App Check still needs a debug token or a reCAPTCHA key.',
    notConnected: 'Not connected to Firebase yet. Add your web app settings to .env.local to turn on sign-in, your library and Master Shifu.',
    signOut: 'Sign out',
    saved: 'Saved',
  },
  ar: {
    title: 'الإعدادات',
    subtitle: 'تُحفظ التغييرات فور قيامك بها.',
    look: 'الشكل واللغة',
    theme: 'المظهر',
    light: 'نهاري',
    dark: 'ليلي',
    language: 'اللغة',
    ai: 'كيف يجيب المعلّم شيفو',
    aiBody: 'أين يشغّل EduAI نموذج الذكاء الاصطناعي عند كتابة الدروس والإجابات.',
    hybrid: 'على جهازك أولاً',
    hybridBody: 'سريع وخاص إن كان متصفحك يدعمه، وإلا يستخدم السحابة.',
    cloud: 'عبر السحابة دائماً',
    cloudBody: 'الأفضل للدروس الطويلة والرياضيات الأصعب. يحتاج اتصالاً.',
    alerts: 'التذكيرات',
    streak: 'تذكير الأيام المتتالية',
    streakBody: 'تنبيه قبل أن تنقطع سلسلة مذاكرتك.',
    weekly: 'ملخص أسبوعي للتقدّم',
    weeklyBody: 'ما ذاكرته وما يجب مراجعته بعد ذلك.',
    account: 'الحساب',
    connected: 'متصل بـ Firebase. {appcheck}',
    appcheckOk: 'تم إعداد App Check.',
    appcheckMissing: 'App Check ما زال يحتاج رمز تصحيح أو مفتاح reCAPTCHA.',
    notConnected: 'غير متصل بـ Firebase بعد. أضف إعدادات تطبيق الويب في ‎.env.local لتفعيل الدخول والمكتبة والمعلّم شيفو.',
    signOut: 'تسجيل الخروج',
    saved: 'تم الحفظ',
  },
};

/** Two-option switch with a sliding background. */
const Segmented = <T extends string>({ id, value, options, onChange }: { id: string; value: T; options: { value: T; label: string; icon?: React.ReactNode }[]; onChange: (v: T, e: React.MouseEvent) => void }) => (
  <div className="flex rounded-full bg-mint p-1">
    {options.map((o) => {
      const on = o.value === value;
      return (
        <div key={o.value} className="relative flex-1">
          {on && <motion.span layoutId={`seg-${id}`} transition={spring} className="absolute inset-0 rounded-full bg-paper shadow-[0_2px_8px_rgba(5,25,19,0.15)]" />}
          <Pressable onClick={(e) => onChange(o.value, e)} aria-pressed={on} highlight="bg-paper/60" className={`z-10 w-full flex gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors duration-300 ${on ? 'text-ink' : 'text-muted'}`}>
            {o.icon}
            {o.label}
          </Pressable>
        </div>
      );
    })}
  </div>
);

export const SettingsPage: React.FC = () => {
  const { showToast } = useApp();
  const { logout } = useAuth();
  const { theme, toggleTheme, lang, toggleLang } = usePreferences();
  const t = useLocalT(dict);
  const [aiMode, setAiMode] = useState<'hybrid' | 'cloud'>(() => (localStorage.getItem('eduai_aiMode') === 'cloud' ? 'cloud' : 'hybrid'));
  const [streak, setStreak] = useState(() => localStorage.getItem('eduai_streakReminders') !== 'false');
  const [weekly, setWeekly] = useState(() => localStorage.getItem('eduai_emailAlerts') !== 'false');

  const store = (key: string, v: string) => { localStorage.setItem(key, v); showToast(t('saved')); };

  return (
    <Page className="max-w-2xl mx-auto">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      <Panel className="space-y-5">
        <h2 className="text-xl font-bold">{t('look')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-sm text-muted">{t('theme')}</p>
            <Segmented
              id="theme"
              value={theme}
              onChange={(v, e) => { if (v !== theme) toggleTheme({ x: e.clientX, y: e.clientY }); }}
              options={[{ value: 'light', label: t('light'), icon: <Sun size={16} /> }, { value: 'dark', label: t('dark'), icon: <Moon size={16} /> }]}
            />
          </div>
          <div>
            <p className="mb-2 text-sm text-muted">{t('language')}</p>
            <Segmented
              id="lang"
              value={lang}
              onChange={(v) => { if (v !== lang) toggleLang(); }}
              options={[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }]}
            />
          </div>
        </div>
      </Panel>

      <Panel className="space-y-4">
        <div>
          <h2 className="text-xl font-bold">{t('ai')}</h2>
          <p className="text-sm text-muted">{t('aiBody')}</p>
        </div>
        <DeviceModelPanel />
        <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
          {([['hybrid', Cpu, t('hybrid'), t('hybridBody')], ['cloud', Cloud, t('cloud'), t('cloudBody')]] as const).map(([id, Icon, label, body]) => {
            const on = aiMode === id;
            return (
              <Pressable
                key={id}
                role="radio"
                aria-checked={on}
                onClick={() => { setAiMode(id); store('eduai_aiMode', id); }}
                contentClassName="items-start justify-start"
                className={`relative rounded-2xl border p-4 text-start transition-colors duration-300 ${on ? 'border-whisker' : 'border-line'}`}
              
                under={on && <motion.span layoutId="ai-mode" transition={spring} className="absolute inset-0 -z-10 rounded-[inherit] bg-mint" />}
              >
                <span className="flex gap-3">
                  <span className={`grid place-items-center size-10 shrink-0 rounded-xl transition-colors duration-300 ${on ? 'bg-whisker text-on-accent' : 'bg-mint text-feather'}`}><Icon size={19} /></span>
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-muted">{body}</span>
                  </span>
                </span>
              </Pressable>
            );
          })}
        </div>
      </Panel>

      <Panel className="space-y-1">
        <h2 className="mb-2 text-xl font-bold">{t('alerts')}</h2>
        <Toggle checked={streak} onChange={(v) => { setStreak(v); store('eduai_streakReminders', String(v)); }} label={t('streak')} description={t('streakBody')} />
        <Toggle checked={weekly} onChange={(v) => { setWeekly(v); store('eduai_emailAlerts', String(v)); }} label={t('weekly')} description={t('weeklyBody')} />
      </Panel>

      <Panel className="space-y-4">
        <h2 className="text-xl font-bold">{t('account')}</h2>
        <p className="flex gap-2.5 text-sm leading-relaxed">
          <span className={`mt-1.5 size-2 shrink-0 rounded-full ${isFirebaseConfigured ? 'bg-whisker' : 'bg-beak'}`} />
          <span className="text-muted">
            {isFirebaseConfigured ? t('connected', { appcheck: isAppCheckConfigured ? t('appcheckOk') : t('appcheckMissing') }) : t('notConnected')}
          </span>
        </p>
        <Button variant="danger" onClick={logout} icon={<LogOut size={17} className="rtl:-scale-x-100" />} className="-ms-3">{t('signOut')}</Button>
      </Panel>
    </Page>
  );
};
