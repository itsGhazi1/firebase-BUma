import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { spring } from '../layout/navItems';
import { Button } from './kit';

/**
 * A small "are you sure?" dialog, drawn on <body> so it covers the whole screen.
 * Escape or a tap outside cancels.
 */
export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, body, confirmLabel, cancelLabel, danger, busy, onConfirm, onCancel }) => {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-[#05140f]/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !busy && onCancel()} />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={spring}
            className="relative w-full max-w-sm rounded-[28px] bg-paper p-6 shadow-[0_30px_60px_-24px_rgba(5,25,19,0.5)]"
          >
            <h2 id="confirm-dialog-title" className="text-2xl font-bold text-ink">{title}</h2>
            <div className="mt-2 text-muted leading-relaxed">{body}</div>
            <div className="mt-6 flex flex-col gap-2">
              <Button variant={danger ? 'dangerSolid' : 'accent'} onClick={onConfirm} loading={busy} disabled={busy} autoFocus>{confirmLabel}</Button>
              <Button variant="ghost" onClick={onCancel} disabled={busy}>{cancelLabel}</Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
