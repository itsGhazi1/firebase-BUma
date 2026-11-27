import React from 'react';
import { motion, type HTMLMotionProps, type Variants } from 'motion/react';

/**
 * The app's button. With a mouse, a soft highlight fades in behind it on
 * hover. On press (mouse, touch or key) the highlight blooms to full strength
 * and the content sinks a little, then both ease back on release.
 * Hover only fires for real pointers, so touch screens never get stuck states.
 */
const ease = [0.22, 1, 0.36, 1] as const;
const bloom: Variants = {
  rest: { opacity: 0, scale: 0.9, transition: { duration: 0.35, ease } },
  hover: { opacity: 0.55, scale: 1, transition: { duration: 0.3, ease } },
  pressed: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 520, damping: 30 } },
};
const sink: Variants = {
  rest: { scale: 1, transition: { type: 'spring', stiffness: 380, damping: 22 } },
  hover: { scale: 1, transition: { duration: 0.3, ease } },
  pressed: { scale: 0.94, transition: { type: 'spring', stiffness: 600, damping: 30 } },
};

type Props = HTMLMotionProps<'button'> & {
  /** Background of the press highlight, e.g. "bg-mint". */
  highlight?: string;
  /** Extra classes for the inner content wrapper. */
  contentClassName?: string;
  /** Layer drawn behind the content, edge to edge (e.g. a sliding "selected" background). */
  under?: React.ReactNode;
  children?: React.ReactNode;
};

export const Pressable = React.forwardRef<HTMLButtonElement, Props>(
  ({ highlight = 'bg-mint', className = '', contentClassName = '', under, children, ...props }, ref) => (
    <motion.button
      ref={ref}
      initial="rest"
      animate="rest"
      whileHover={props.disabled ? undefined : 'hover'}
      whileTap={props.disabled ? undefined : 'pressed'}
      className={`relative isolate ${className}`}
      {...props}
    >
      {under}
      <motion.span aria-hidden variants={bloom} className={`absolute inset-0 -z-10 rounded-[inherit] ${highlight}`} />
      {/* Full width so content is centred in wide buttons (e.g. "Sign in"); pass a justify-* class to align it differently */}
      <motion.span variants={sink} className={`relative flex w-full items-center gap-[inherit] ${contentClassName.includes('justify-') ? '' : 'justify-center'} ${contentClassName}`}>
        {children}
      </motion.span>
    </motion.button>
  ),
);
Pressable.displayName = 'Pressable';
