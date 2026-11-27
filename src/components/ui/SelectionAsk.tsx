import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { MessageCircleQuestion } from 'lucide-react';
import { Pressable } from '../motion/Pressable';
import { spring } from '../layout/navItems';

type Selected = { text: string; x: number; top: number; bottom: number };

/**
 * When the student selects text inside `containerRef`, a small button appears
 * next to it to ask the tutor about exactly that part.
 */
export const SelectionAsk: React.FC<{ containerRef: React.RefObject<HTMLElement | null>; label: string; onAsk: (text: string) => void }> = ({ containerRef, label, onAsk }) => {
  const [sel, setSel] = useState<Selected | null>(null);
  // On touch screens the system menu sits above the selection, so the button goes below it
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    let timer: number | undefined;
    const update = () => {
      const s = window.getSelection();
      const text = s?.toString().trim() ?? '';
      if (!s || s.isCollapsed || !s.rangeCount || text.length < 3 || text.length > 800) { setSel(null); return; }
      const range = s.getRangeAt(0);
      if (!containerRef.current?.contains(range.commonAncestorContainer)) { setSel(null); return; }
      const r = range.getBoundingClientRect();
      setSel({ text, x: Math.min(window.innerWidth - 110, Math.max(110, r.left + r.width / 2)), top: r.top, bottom: r.bottom });
    };
    const onChange = () => { window.clearTimeout(timer); timer = window.setTimeout(update, 160); };
    document.addEventListener('selectionchange', onChange);
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', onChange);
      window.removeEventListener('scroll', update);
    };
  }, [containerRef]);

  return createPortal(
    <AnimatePresence>
      {sel && (
        <motion.div
          key="ask"
          initial={{ opacity: 0, scale: 0.85, y: touch ? -6 : 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={spring}
          style={{ position: 'fixed', left: sel.x, top: touch ? sel.bottom + 12 : Math.max(8, sel.top - 52), x: '-50%', zIndex: 60 }}
        >
          <Pressable
            // keep the text selected while pressing
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => { onAsk(sel.text); window.getSelection()?.removeAllRanges(); setSel(null); }}
            highlight="bg-feather"
            className="flex gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper shadow-[0_14px_30px_-12px_rgba(5,25,19,0.6)] whitespace-nowrap"
          >
            <MessageCircleQuestion size={17} className="text-beak" />
            {label}
          </Pressable>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

/** Hand-off from the lesson page to the tutor: the question to send on arrival. */
export const TUTOR_ASK_KEY = 'eduai_tutor_ask';
