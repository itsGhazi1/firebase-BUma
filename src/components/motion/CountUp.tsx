import React, { useEffect, useRef } from 'react';
import { animate, useInView, useReducedMotion } from 'motion/react';

/** A number that counts up from zero the first time it comes into view. */
export const CountUp: React.FC<{ to: number; decimals?: number; delay?: number; className?: string }> = ({ to, decimals = 0, delay = 0, className }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const format = (v: number) => v.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  useEffect(() => {
    const el = ref.current;
    if (!el || !inView) return;
    if (reduce) { el.textContent = format(to); return; }
    const controls = animate(0, to, { duration: 1.4, delay, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => { el.textContent = format(v); } });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, to, reduce]);

  return <span ref={ref} className={className}>{format(0)}</span>;
};
