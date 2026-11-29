import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Owl } from '../../components/brand/Owl';
import { softEase } from '../../components/layout/navItems';
import { Pressable } from '../../components/motion/Pressable';
import { LangToggle, ThemeToggle } from '../../components/layout/Navbar';
import { usePreferences } from '../../context/PreferencesContext';

/** Two-panel layout shared by sign in, sign up and password reset. */
export const AuthShell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({ title, subtitle, children }) => {
  const { t } = usePreferences();
  return (
  <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-mint-soft">
    {/* Brand panel */}
    <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-feather p-12 text-paper">
      <div className="flex items-center gap-2">
        <Owl size={36} />
        <span className="font-display text-2xl font-extrabold leading-none pt-1">BUma</span>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.9, ease: softEase, delay: 0.1 }}
        className="relative self-center"
      >
        <div className="absolute inset-0 -m-10 rounded-full bg-whisker/25 blur-2xl" />
        <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
          <Owl size={300} className="relative drop-shadow-[0_30px_40px_rgba(7,40,30,0.35)]" />
        </motion.div>
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: softEase, delay: 0.35 }}
        className="font-display text-[34px] leading-[1.15] font-bold max-w-[16ch]"
      >
        {t('auth.tagline')}
      </motion.p>
    </aside>

    {/* Form panel */}
    <main className="relative flex items-center justify-center px-5 pt-20 pb-10 lg:py-10">
      <div className="absolute top-4 end-4 flex items-center gap-1">
        <LangToggle />
        <ThemeToggle className="grid" />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: softEase, delay: 0.15 }}
        className="w-full max-w-[400px]"
      >
        <div className="lg:hidden mb-8 flex flex-col items-center gap-2">
          <Owl size={84} />
          <span className="font-display text-2xl font-extrabold text-ink">BUma</span>
        </div>
        <h1 className="text-[28px] sm:text-[34px] leading-tight font-extrabold text-ink">{title}</h1>
        <p className="mt-1 text-muted">{subtitle}</p>
        <div className="mt-8">{children}</div>
      </motion.div>
    </main>
  </div>
  );
};

export const FormError: React.FC<{ message: string | null }> = ({ message }) => (
  <AnimatePresence>
    {message && (
      <motion.p
        role="alert"
        initial={{ opacity: 0, height: 0, marginBottom: 0 }}
        animate={{ opacity: 1, height: 'auto', marginBottom: 20 }}
        exit={{ opacity: 0, height: 0, marginBottom: 0 }}
        transition={{ duration: 0.3, ease: softEase }}
        className="overflow-hidden rounded-2xl bg-rose-950 px-4 py-3 text-sm text-rose-300"
      >
        {message}
      </motion.p>
    )}
  </AnimatePresence>
);

const inputClass =
  'w-full rounded-2xl border border-line bg-paper px-4 py-3 text-[15px] text-ink placeholder:text-slate-500 outline-none transition-[border-color,box-shadow] duration-300 focus:border-whisker focus:shadow-[0_0_0_4px_rgba(76,196,154,0.18)]';

export const Field: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { label: string; aside?: React.ReactNode }> = ({ label, aside, type, ...props }) => {
  const { t } = usePreferences();
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-sm font-medium text-ink">
        {label}
        {aside}
      </span>
      <span className="relative block">
        <input {...props} type={isPassword && show ? 'text' : type} className={`${inputClass} ${isPassword ? 'pe-12' : ''}`} />
        {isPassword && (
          <Pressable
            type="button"
            onClick={() => setShow((s) => !s)}
            style={{ position: 'absolute' }}
            className="end-2 top-1/2 -translate-y-1/2 grid place-items-center size-9 rounded-full text-muted"
            aria-label={show ? t('auth.hidePassword') : t('auth.showPassword')}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={show ? 'off' : 'on'}
                initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.6, rotate: 20 }}
                transition={{ duration: 0.22, ease: softEase }}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </motion.span>
            </AnimatePresence>
          </Pressable>
        )}
      </span>
    </label>
  );
};


export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }> = ({ loading, children, className = '', ...props }) => (
  <Pressable
    disabled={loading || props.disabled}
    {...(props as React.ComponentProps<typeof Pressable>)}
    highlight="bg-feather"
    className={`w-full flex gap-2 rounded-2xl bg-ink py-3.5 text-[15px] font-semibold text-paper shadow-[0_12px_24px_-12px_rgba(5,25,19,0.6)] disabled:opacity-60 ${className}`}
  >
    {loading ? <Loader2 size={18} className="animate-spin" /> : children}
  </Pressable>
);
