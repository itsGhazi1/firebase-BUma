import React from 'react';

/** The EduAI owl, drawn as SVG so it stays crisp and can blink. */
export const Owl: React.FC<{ size?: number; className?: string; blink?: boolean; ring?: boolean }> = ({
  size = 40,
  className,
  blink = true,
  ring = true,
}) => (
  <svg width={size} height={size} viewBox="0 0 120 120" className={className} role="img" aria-label="EduAI owl">
    {ring && <circle cx="60" cy="60" r="60" fill="#E6F4EE" />}
    {/* wings */}
    <ellipse cx="28" cy="74" rx="12" ry="22" fill="#0F6E4F" transform="rotate(12 28 74)" />
    <ellipse cx="92" cy="74" rx="12" ry="22" fill="#0F6E4F" transform="rotate(-12 92 74)" />
    {/* body and belly */}
    <ellipse cx="60" cy="66" rx="30" ry="34" fill="#158A63" />
    <ellipse cx="60" cy="78" rx="21" ry="20" fill="#E6F4EE" />
    {/* whiskers */}
    <path d="M48 66q3 3 6 0q3 3 6 0q3 3 6 0q3 3 6 0" fill="none" stroke="#4CC49A" strokeWidth="2" strokeLinecap="round" />
    <path d="M52 73q3 3 6 0q3 3 6 0" fill="none" stroke="#4CC49A" strokeWidth="2" strokeLinecap="round" />
    {/* glasses */}
    <circle cx="47" cy="50" r="11.5" fill="#fff" stroke="#12352B" strokeWidth="3" />
    <circle cx="73" cy="50" r="11.5" fill="#fff" stroke="#12352B" strokeWidth="3" />
    <path d="M58.5 50h3" stroke="#12352B" strokeWidth="3" />
    <g className={blink ? 'owl-eye' : undefined}>
      <circle cx="48" cy="51" r="5" fill="#12352B" />
      <circle cx="72" cy="51" r="5" fill="#12352B" />
      <circle cx="49.6" cy="49.2" r="1.6" fill="#fff" />
      <circle cx="73.6" cy="49.2" r="1.6" fill="#fff" />
    </g>
    {/* beak */}
    <path d="M56 59h8l-4 7z" fill="#F2B630" />
    {/* book */}
    <rect x="43" y="86" width="34" height="15" rx="3" fill="#F2B630" />
    <rect x="45.5" y="88.5" width="13.5" height="10" rx="1.5" fill="#FDFCF7" />
    <rect x="61" y="88.5" width="13.5" height="10" rx="1.5" fill="#FDFCF7" />
    {/* feet */}
    <ellipse cx="51" cy="106" rx="6" ry="2.6" fill="#F2B630" />
    <ellipse cx="69" cy="106" rx="6" ry="2.6" fill="#F2B630" />
    {/* cap */}
    <path d="M38 30h44v8q-22 6-44 0z" fill="#0F2B22" />
    <path d="M60 14l34 12-34 12-34-12z" fill="#12352B" />
    <path d="M60 26h23v14" fill="none" stroke="#F2B630" strokeWidth="2" strokeLinecap="round" />
    <circle cx="60" cy="26" r="2.6" fill="#F2B630" />
    <rect x="80.5" y="39" width="5" height="8" rx="1.5" fill="#F2B630" />
  </svg>
);
