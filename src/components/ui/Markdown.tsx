import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

/**
 * Renders lesson and tutor text written in Markdown, with maths in LaTeX
 * ($…$ inline, $$…$$ on its own line). Each block picks its own direction,
 * so Arabic and English paragraphs both read correctly.
 */
const components: Components = {
  h1: ({ children }) => <h2 dir="auto" className="pt-3 text-2xl font-bold leading-snug">{children}</h2>,
  h2: ({ children }) => <h2 dir="auto" className="pt-3 text-2xl font-bold leading-snug">{children}</h2>,
  h3: ({ children }) => <h3 dir="auto" className="pt-2 text-xl font-bold leading-snug">{children}</h3>,
  h4: ({ children }) => <h4 dir="auto" className="pt-1 text-lg font-semibold">{children}</h4>,
  p: ({ children }) => <p dir="auto">{children}</p>,
  ul: ({ children }) => <ul dir="auto" className="list-disc space-y-1.5 ps-6 marker:text-beak">{children}</ul>,
  ol: ({ children }) => <ol dir="auto" className="list-decimal space-y-1.5 ps-6 marker:font-semibold marker:text-feather">{children}</ol>,
  li: ({ children }) => <li className="ps-1">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  em: ({ children }) => <em className="text-feather not-italic font-medium">{children}</em>,
  blockquote: ({ children }) => <blockquote dir="auto" className="rounded-2xl border-s-4 border-beak bg-beak-soft/60 px-4 py-2">{children}</blockquote>,
  code: ({ children, className }) =>
    className ? <code className={`${className} block`}>{children}</code> : <code dir="ltr" className="rounded-md bg-mint px-1.5 py-0.5 text-[0.9em]">{children}</code>,
  pre: ({ children }) => <pre dir="ltr" className="overflow-x-auto rounded-2xl bg-mint p-4 text-sm leading-relaxed">{children}</pre>,
  table: ({ children }) => <div className="overflow-x-auto"><table dir="auto" className="w-full border-collapse text-[0.95em]">{children}</table></div>,
  th: ({ children }) => <th className="border border-line bg-mint px-3 py-2 text-start font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-line px-3 py-2">{children}</td>,
  a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer" className="text-feather underline decoration-beak underline-offset-4">{children}</a>,
  hr: () => <hr className="border-line" />,
};

/**
 * remark-math only treats $$…$$ as a centred equation when the $$ marks sit on
 * their own lines. AI output often writes "$$ x = 1 $$" on one line, so such
 * lines are rewritten into the block form first.
 */
const normaliseMath = (md: string) => md.replace(/^[ \t]*\$\$(.+?)\$\$[ \t]*$/gm, (_, tex: string) => `$$\n${tex.trim()}\n$$`);

/** Short text (a quiz question, an option, a card): bold and maths, no block spacing. */
const inlineComponents: Components = { ...components, p: ({ children }) => <span dir="auto">{children}</span> };

export const Markdown: React.FC<{ children: string; className?: string; inline?: boolean }> = ({ children, className = '', inline }) =>
  inline ? (
    <span className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={inlineComponents}>
        {children}
      </ReactMarkdown>
    </span>
  ) : (
    <div className={`md space-y-4 ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={components}>
        {normaliseMath(children)}
      </ReactMarkdown>
    </div>
  );

/** Plain text for reading aloud: Markdown marks and LaTeX are dropped. */
export const markdownToSpeech = (md: string) =>
  md
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]+\$/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_>`|~-]+/g, ' ')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
