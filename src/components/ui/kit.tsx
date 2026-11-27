import React from 'react';
import { motion, type Variants } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { Pressable } from '../motion/Pressable';
import { Owl } from '../brand/Owl';
import { softEase, spring } from '../layout/navItems';

/* ---------- motion presets: one orchestrated entrance per page ---------- */
export const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.04 } } };
export const rise: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: softEase } },
};

/** Page wrapper that plays the staggered entrance for its direct motion children. */
export const Page: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <motion.div variants={stagger} initial="hidden" animate="show" className={`space-y-6 sm:space-y-8 ${className}`}>
    {children}
  </motion.div>
);

/**
 * For content that appears after the page has loaded (inside AnimatePresence).
 * It animates with variant names, so Panels and other `rise` children inside
 * it play their entrance too. A plain motion.div with an object `animate`
 * would leave them stuck at "hidden" (invisible).
 */
export const Reveal: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 12 },
      show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: softEase, when: 'beforeChildren', staggerChildren: 0.06 } },
    }}
    initial="hidden"
    animate="show"
    exit={{ opacity: 0, y: -8, transition: { duration: 0.25 } }}
    className={className}
  >
    {children}
  </motion.div>
);

export const PageHeader: React.FC<{ title: string; subtitle?: string; action?: React.ReactNode; back?: React.ReactNode }> = ({ title, subtitle, action, back }) => (
  <motion.header variants={rise} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {back}
      <h1 className="font-display text-[32px] sm:text-[42px] leading-[1.1] font-extrabold text-ink">{title}</h1>
      {subtitle && <p className="mt-1.5 text-muted max-w-[60ch]">{subtitle}</p>}
    </div>
    {action && <div className="flex flex-wrap gap-2.5 shrink-0">{action}</div>}
  </motion.header>
);

export const Panel: React.FC<React.HTMLAttributes<HTMLElement> & { as?: 'section' | 'article' | 'div'; tone?: 'paper' | 'feather' | 'mint' }> = ({
  as = 'section', tone = 'paper', className = '', children, ...rest
}) => {
  const tones = {
    paper: 'bg-paper border border-line text-ink',
    feather: 'bg-feather text-paper',
    mint: 'bg-mint text-ink',
  };
  const Tag = motion[as];
  return (
    <Tag variants={rise} className={`rounded-[28px] p-5 sm:p-7 ${tones[tone]} ${className}`} {...(rest as object)}>
      {children}
    </Tag>
  );
};

type ButtonProps = React.ComponentProps<typeof Pressable> & {
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger' | 'dangerSolid';
  size?: 'md' | 'sm';
  icon?: React.ReactNode;
  loading?: boolean;
};

export const Button: React.FC<ButtonProps> = ({ variant = 'primary', size = 'md', icon, loading, className = '', children, disabled, ...rest }) => {
  const styles = {
    primary: { cls: 'bg-ink text-paper shadow-[0_12px_24px_-12px_rgba(5,25,19,0.6)]', hl: 'bg-feather' },
    secondary: { cls: 'bg-paper border border-line text-ink', hl: 'bg-mint' },
    accent: { cls: 'bg-beak text-on-accent shadow-[0_12px_24px_-12px_rgba(120,80,0,0.45)]', hl: 'bg-[#ffd56e]' },
    ghost: { cls: 'text-ink', hl: 'bg-mint' },
    danger: { cls: 'text-rose-400', hl: 'bg-rose-950' },
    dangerSolid: { cls: 'bg-[#d6334f] text-[#fff] shadow-[0_12px_24px_-12px_rgba(140,20,40,0.55)]', hl: 'bg-[#b8203c]' },
  }[variant];
  const sizes = size === 'sm' ? 'px-3.5 py-2 text-[13px]' : 'px-5 py-3 text-sm';
  return (
    <Pressable
      highlight={styles.hl}
      disabled={disabled || loading}
      className={`flex gap-2 rounded-full font-semibold disabled:opacity-50 ${sizes} ${styles.cls} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 size={17} className="animate-spin" /> : icon}
      {children}
    </Pressable>
  );
};

/** Square icon-only button with a press bloom. */
export const IconButton: React.FC<React.ComponentProps<typeof Pressable> & { label: string; active?: boolean }> = ({ label, active, className = '', children, ...rest }) => (
  <Pressable aria-label={label} title={label} aria-pressed={active} className={`grid place-items-center size-10 rounded-full ${active ? 'bg-mint text-feather' : 'text-ink'} ${className}`} {...rest}>
    {children}
  </Pressable>
);

/** A pill in a single-choice group; the selected background glides between pills. */
export const Chip: React.FC<{ group: string; selected: boolean; onSelect: () => void; children: React.ReactNode }> = ({ group, selected, onSelect, children }) => (
  <li className="relative shrink-0">
    {selected && <motion.span layoutId={`chip-${group}`} transition={spring} className="absolute inset-0 rounded-full bg-ink" />}
    <Pressable
      onClick={onSelect}
      aria-pressed={selected}
      highlight={selected ? 'bg-paper/15' : 'bg-mint'}
      className={`z-10 rounded-full px-4 py-2 text-[13px] font-medium whitespace-nowrap transition-colors duration-300 ${selected ? 'text-paper' : 'text-muted'}`}
    >
      {children}
    </Pressable>
  </li>
);

export const ChipRow: React.FC<{ children: React.ReactNode; label: string }> = ({ children, label }) => (
  <ul aria-label={label} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
    {children}
  </ul>
);

/** Progress bar that fills smoothly. */
export const Bar: React.FC<{ value: number; tone?: 'whisker' | 'beak' | 'feather'; className?: string; delay?: number }> = ({ value, tone = 'whisker', className = 'h-2', delay = 0.2 }) => (
  <div className={`rounded-full bg-mint overflow-hidden ${className}`} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
    <motion.div
      className={`h-full rounded-full ${{ whisker: 'bg-whisker', beak: 'bg-beak', feather: 'bg-feather' }[tone]}`}
      initial={{ width: 0 }}
      animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      transition={{ duration: 1.1, ease: softEase, delay }}
    />
  </div>
);

export const Notice: React.FC<{ tone?: 'error' | 'info' | 'success'; children: React.ReactNode; className?: string }> = ({ tone = 'info', children, className = '' }) => {
  const map = {
    error: { cls: 'bg-rose-950 text-rose-300', icon: <AlertCircle size={18} className="shrink-0 mt-0.5" /> },
    info: { cls: 'bg-beak-soft text-ink', icon: <Info size={18} className="shrink-0 mt-0.5 text-[#b07a00]" /> },
    success: { cls: 'bg-mint text-ink', icon: <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-feather" /> },
  }[tone];
  return (
    <motion.div
      role={tone === 'error' ? 'alert' : 'status'}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: softEase }}
      className={`flex gap-3 rounded-2xl px-4 py-3 text-sm leading-relaxed ${map.cls} ${className}`}
    >
      {map.icon}
      <div className="min-w-0">{children}</div>
    </motion.div>
  );
};

/** Empty screens invite the next action, with the owl for company. */
export const EmptyState: React.FC<{ title: string; body: string; action?: React.ReactNode }> = ({ title, body, action }) => (
  <motion.div variants={rise} className="flex flex-col items-center text-center rounded-[28px] border-2 border-dashed border-line px-6 py-12 sm:py-16">
    <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.25 }}>
      <Owl size={96} />
    </motion.div>
    <h2 className="mt-4 text-2xl font-bold text-ink">{title}</h2>
    <p className="mt-1 text-muted max-w-[44ch]">{body}</p>
    {action && <div className="mt-6">{action}</div>}
  </motion.div>
);

export const Loading: React.FC<{ label: string }> = ({ label }) => (
  <motion.div variants={rise} className="flex items-center gap-3 py-10 justify-center text-muted">
    <Loader2 size={20} className="animate-spin text-feather" /> {label}
  </motion.div>
);

/** On/off switch; the knob springs across and the track fills. */
export const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }> = ({ checked, onChange, label, description }) => (
  <Pressable
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    contentClassName="justify-between"
    className="w-full flex gap-4 rounded-2xl px-3 py-3 text-start"
  >
    <span className="min-w-0 flex-1">
      <span className="block font-medium text-ink">{label}</span>
      {description && <span className="block text-sm text-muted">{description}</span>}
    </span>
    <span className={`relative flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-300 ${checked ? 'bg-whisker justify-end' : 'bg-line justify-start'}`}>
      <motion.span layout transition={spring} className="size-5 rounded-full bg-paper shadow-[0_2px_6px_rgba(5,25,19,0.3)]" />
    </span>
  </Pressable>
);

/** Text input with the brand focus ring. */
export const inputClass =
  'w-full rounded-2xl border border-line bg-paper px-4 py-3 text-[15px] text-ink placeholder:text-slate-500 outline-none transition-[border-color,box-shadow] duration-300 focus:border-whisker focus:shadow-[0_0_0_4px_rgba(76,196,154,0.18)]';

/** Back link used on detail pages; the arrow flips in Arabic. */
export const BackLink: React.FC<{ onClick: () => void; children: React.ReactNode; icon: React.ReactNode }> = ({ onClick, children, icon }) => (
  <Pressable onClick={onClick} className="-ms-2 mb-3 flex gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-muted">
    <span className="rtl:-scale-x-100">{icon}</span>
    {children}
  </Pressable>
);
