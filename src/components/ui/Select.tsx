import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { softEase, spring } from '../layout/navItems';

type Option = { value: string; label: string };

/**
 * A dropdown in the app's style (the browser's own <select> list can't be
 * styled). Click or Enter/Space opens it; arrows move; Enter picks; Esc closes.
 */
export const Select: React.FC<{ value: string; options: Option[]; onChange: (v: string) => void; label: string }> = ({ value, options, onChange, label }) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === value)));
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    const away = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open, options, value]);

  const pick = (i: number) => { onChange(options[i].value); setOpen(false); button.current?.focus(); };

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setOpen(true); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active); }
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKey}
        className={`flex w-full items-center justify-between gap-3 rounded-2xl border bg-paper px-4 py-3 text-start text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-300 ${open ? 'border-whisker shadow-[0_0_0_4px_rgba(76,196,154,0.18)]' : 'border-line focus-visible:border-whisker focus-visible:shadow-[0_0_0_4px_rgba(76,196,154,0.18)]'}`}
      >
        <span className="truncate">{current?.label}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={spring} className="shrink-0 text-muted"><ChevronDown size={18} /></motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listId}
            role="listbox"
            aria-label={label}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.22, ease: softEase }}
            style={{ transformOrigin: 'top center' }}
            className="absolute inset-x-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-line bg-paper p-1.5 shadow-[0_20px_40px_-18px_rgba(5,25,19,0.4)]"
          >
            {options.map((o, i) => {
              const selected = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={selected}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(i)}
                  onPointerMove={() => setActive(i)}
                  className={`relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors duration-150 ${selected ? 'font-semibold text-ink' : 'text-ink'}`}
                >
                  {i === active && <motion.span layoutId={`${listId}-hl`} transition={spring} className="absolute inset-0 -z-10 rounded-xl bg-mint" />}
                  <span className="flex-1">{o.label}</span>
                  {selected && <Check size={17} strokeWidth={2.8} className="shrink-0 text-feather" />}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};
