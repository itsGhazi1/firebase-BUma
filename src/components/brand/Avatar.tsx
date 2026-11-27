import React from 'react';
import { motion } from 'motion/react';
import { GraduationCap, Feather } from 'lucide-react';
import { Owl } from './Owl';

/** Owl avatars in the brand colours, stored on the profile as "owl:<name>". */
export const OWL_AVATARS = {
  mint: '#E6F4EE',
  whisker: '#4CC49A',
  feather: '#158A63',
  beak: '#F2B630',
  cream: '#FDF1D2',
  ink: '#12352B',
} as const;
export const owlAvatar = (name: keyof typeof OWL_AVATARS) => `owl:${name}`;

/** The user's photo, an owl avatar, or their first initial on whisker green. */
export const Avatar: React.FC<{ src?: string; name?: string; className?: string }> = ({ src, name, className = 'size-8 rounded-full' }) => {
  if (src?.startsWith('owl:')) {
    const bg = OWL_AVATARS[src.slice(4) as keyof typeof OWL_AVATARS] ?? OWL_AVATARS.mint;
    return (
      <span aria-hidden className={`grid shrink-0 place-items-center overflow-hidden ${className}`} style={{ backgroundColor: bg }}>
        <Owl ring={false} blink={false} className="size-[86%] translate-y-[6%]" />
      </span>
    );
  }
  return src ? (
    <img src={src} alt="" className={`shrink-0 object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`grid place-items-center shrink-0 bg-whisker font-display font-bold text-on-accent ${className}`}>
      {(name || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
};

/* ---------------- Level frames ---------------- */

export type FrameTier = 'none' | 'green' | 'gold' | 'shimmer' | 'crest' | 'legend';

/**
 * Levels 1–4: no frame. 5–9: green. 10–14: beak gold. 15–29: gold with a soft
 * moving shine. 30–49: gold and green with a graduation cap. 50+: the top frame,
 * a turning ring of the brand colours with the cap and a feather.
 */
export function frameTier(level: number, role?: string): FrameTier {
  if (role === 'teacher') return 'none';
  if (level >= 50) return 'legend';
  if (level >= 30) return 'crest';
  if (level >= 15) return 'shimmer';
  if (level >= 10) return 'gold';
  if (level >= 5) return 'green';
  return 'none';
}
/** The level where the next frame starts, or null at the top. */
export const nextFrameLevel = (level: number) => [5, 10, 15, 30, 50].find((l) => l > level) ?? null;

const gradients: Record<Exclude<FrameTier, 'none'>, string> = {
  green: 'linear-gradient(135deg, #4CC49A, #158A63)',
  gold: 'linear-gradient(135deg, #FFD56E, #F2B630 55%, #C98D0E)',
  shimmer: 'conic-gradient(from 0deg, #F2B630, #FFE7A3, #F2B630 30%, #C98D0E 55%, #F2B630 75%, #FFE7A3 90%, #F2B630)',
  crest: 'conic-gradient(from 0deg, #F2B630, #4CC49A, #F2B630 50%, #158A63, #F2B630)',
  legend: 'conic-gradient(from 0deg, #F2B630, #FFE7A3, #4CC49A, #158A63, #12352B, #158A63, #4CC49A, #FFE7A3, #F2B630)',
};

/**
 * Draws the level frame around an avatar. `rounded` must match the avatar's
 * corner class; `size` scales the ring and the small badges.
 */
export const LevelFrame: React.FC<{ level: number; role?: string; rounded?: string; size?: 'sm' | 'md' | 'lg'; children: React.ReactNode; className?: string }> = ({
  level, role, rounded = 'rounded-full', size = 'sm', children, className = '',
}) => {
  const tier = frameTier(level, role);
  if (tier === 'none') return <span className={`relative inline-flex shrink-0 ${rounded} ${className}`}>{children}</span>;
  const pad = size === 'lg' ? 'p-[5px]' : size === 'md' ? 'p-[3px]' : 'p-[2px]';
  const turning = tier === 'shimmer' || tier === 'crest' || tier === 'legend';
  const badge = size === 'lg' ? 'size-9 [&_svg]:size-[18px]' : size === 'md' ? 'size-6 [&_svg]:size-3.5' : 'size-4 [&_svg]:size-2.5';
  return (
    <span className={`relative inline-flex shrink-0 ${rounded} ${className}`} title={`Level ${level}`}>
      {/* soft glow behind the top frame */}
      {tier === 'legend' && (
        <motion.span aria-hidden className={`absolute -inset-1.5 ${rounded} bg-beak/50 blur-md`} animate={{ opacity: [0.35, 0.8, 0.35] }} transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }} />
      )}
      <span className={`relative inline-flex overflow-hidden ${rounded} ${pad}`}>
        {turning ? (
          <motion.span
            aria-hidden
            className="absolute -inset-1/2"
            style={{ background: gradients[tier] }}
            animate={{ rotate: 360 }}
            transition={{ duration: tier === 'legend' ? 5 : tier === 'crest' ? 8 : 6, repeat: Infinity, ease: 'linear' }}
          />
        ) : (
          <span aria-hidden className="absolute inset-0" style={{ background: gradients[tier] }} />
        )}
        <span className={`relative inline-flex ${rounded} bg-paper p-[1.5px]`}>{children}</span>
      </span>
      {(tier === 'crest' || tier === 'legend') && (
        <span aria-hidden className={`absolute -top-1.5 -end-1.5 grid place-items-center rounded-full bg-ink text-beak ring-2 ring-paper ${badge}`}>
          <GraduationCap />
        </span>
      )}
      {tier === 'legend' && (
        <span aria-hidden className={`absolute -bottom-1.5 -start-1.5 grid place-items-center rounded-full bg-beak text-ink ring-2 ring-paper ${badge}`}>
          <Feather />
        </span>
      )}
    </span>
  );
};

/** Level from total XP (500 XP per level), for people whose level is not stored, e.g. class members. */
export const levelFromXp = (xp: number) => Math.floor((xp || 0) / 500) + 1;

/* ---------------- Achievement frames ---------------- */

export type AchievementTier = 0 | 1 | 2 | 3;
/** 10 achievements: a laurel of feather leaves. 20: a gold hexagon badge. 30: owl wings with a star. */
export const achievementTier = (earned = 0, role?: string): AchievementTier =>
  role === 'teacher' ? 0 : earned >= 30 ? 3 : earned >= 20 ? 2 : earned >= 10 ? 1 : 0;

// Drawn in a 100×100 box; the avatar sits in the middle circle (radius ≈ 32).
const Laurel = () => {
  const leaves = Array.from({ length: 7 }, (_, i) => {
    const a = ((112 + i * 17) * Math.PI) / 180; // from the bottom up the left side
    const x = 50 + 41 * Math.cos(a);
    const y = 50 + 41 * Math.sin(a);
    const rot = (a * 180) / Math.PI + 90 + 28;
    return { x, y, rot, fill: i % 2 ? '#158A63' : '#4CC49A' };
  });
  return (
    <>
      {[1, -1].map((side) => (
        <g key={side} transform={side === -1 ? 'translate(100 0) scale(-1 1)' : undefined}>
          <path d="M50 92 Q14 84 10 44" fill="none" stroke="#158A63" strokeWidth="1.6" strokeLinecap="round" />
          {leaves.map((l, i) => <ellipse key={i} cx={l.x} cy={l.y} rx="6.2" ry="2.9" fill={l.fill} transform={`rotate(${l.rot} ${l.x} ${l.y})`} />)}
        </g>
      ))}
      <circle cx="50" cy="93" r="3.4" fill="#F2B630" stroke="#12352B" strokeWidth="1" />
    </>
  );
};

const hex = (r: number) => Array.from({ length: 6 }, (_, i) => {
  const a = ((60 * i - 90) * Math.PI) / 180;
  return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
}).join(' ');

const HexBadge = () => (
  <>
    <defs>
      <linearGradient id="ach-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFD56E" /><stop offset="0.55" stopColor="#F2B630" /><stop offset="1" stopColor="#C98D0E" />
      </linearGradient>
    </defs>
    {/* ribbon tails */}
    <path d="M36 80 L30 99 L38 94 L42 99 L46 84 Z" fill="#158A63" />
    <path d="M64 80 L70 99 L62 94 L58 99 L54 84 Z" fill="#0F6E4F" />
    <polygon points={hex(45)} fill="url(#ach-gold)" stroke="#12352B" strokeWidth="2.2" strokeLinejoin="round" />
    <polygon points={hex(39.5)} fill="none" stroke="#FDF1D2" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
  </>
);

const Wing = () => (
  <g>
    <path d="M24 46 C10 34 2 40 1 52 C9 50 13 52 16 56 C8 58 5 64 6 72 C13 66 18 66 22 68" fill="#158A63" />
    <path d="M24 50 C14 44 8 48 6 56 C12 55 16 57 19 60 C14 63 12 67 13 72 C18 68 21 68 24 69" fill="#4CC49A" />
    <path d="M1 52 C3 51 5 51 7 51.6 M6 72 C7 70 8 69 9.5 68" stroke="#F2B630" strokeWidth="2.4" strokeLinecap="round" />
  </g>
);

const Wings = () => (
  <>
    <motion.g style={{ originX: '24px', originY: '56px' }} animate={{ rotate: [0, -5, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}><Wing /></motion.g>
    <g transform="translate(100 0) scale(-1 1)">
      <motion.g style={{ originX: '24px', originY: '56px' }} animate={{ rotate: [0, -5, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}><Wing /></motion.g>
    </g>
    {/* star on top */}
    <path d="M50 1.5 L53.1 8.2 L60.4 8.9 L54.9 13.8 L56.5 21 L50 17.3 L43.5 21 L45.1 13.8 L39.6 8.9 L46.9 8.2 Z" fill="#F2B630" stroke="#12352B" strokeWidth="1.2" strokeLinejoin="round" />
  </>
);

/**
 * Draws the achievement frame around an avatar (and its level frame). It sits
 * outside the level ring, so both show together. `earned` is the number of
 * achievements earned.
 */
export const AchievementFrame: React.FC<{ earned?: number; role?: string; children: React.ReactNode; className?: string }> = ({ earned = 0, role, children, className = '' }) => {
  const tier = achievementTier(earned, role);
  if (!tier) return <>{children}</>;
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[30%] size-[160%] overflow-visible">
        {tier === 1 ? <Laurel /> : tier === 2 ? <HexBadge /> : <Wings />}
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
};
