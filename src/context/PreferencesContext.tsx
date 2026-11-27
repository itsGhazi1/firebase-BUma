import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Lang, StringKey, strings } from '../i18n/strings';

export type Theme = 'light' | 'dark';

interface PreferencesContextType {
  theme: Theme;
  /** Switches theme; when a point is given the new theme spreads out from it. */
  toggleTheme: (from?: { x: number; y: number }) => void;
  lang: Lang;
  dir: 'ltr' | 'rtl';
  toggleLang: () => void;
  t: (key: StringKey, vars?: Record<string, string | number>) => string;
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined);

// index.html sets these attributes before React loads, so there is no flash.
const initialTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
const initialLang = (): Lang => (document.documentElement.lang === 'ar' ? 'ar' : 'en');

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [lang, setLang] = useState<Lang>(initialLang);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a1d17' : '#f2f9f5');
    localStorage.setItem('eduai-theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = dir;
    localStorage.setItem('eduai-lang', lang);
  }, [lang, dir]);

  const toggleTheme = useCallback((from?: { x: number; y: number }) => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const doc = document as ViewTransitionDoc;
    const apply = () => {
      flushSync(() => setTheme(next));
      document.documentElement.dataset.theme = next;
    };
    if (!doc.startViewTransition || reducedMotion()) { apply(); return; }

    const x = from?.x ?? window.innerWidth / 2;
    const y = from?.y ?? 0;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const root = document.documentElement;
    root.setAttribute('data-theme-switch', '');
    const vt = doc.startViewTransition(apply);
    vt.finished.finally(() => root.removeAttribute('data-theme-switch'));
    vt.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  }, [theme]);

  const toggleLang = useCallback(() => {
    const next: Lang = lang === 'ar' ? 'en' : 'ar';
    const doc = document as ViewTransitionDoc;
    const apply = () => {
      flushSync(() => setLang(next));
      document.documentElement.lang = next;
      document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
    };
    // A soft cross-fade while the layout mirrors
    if (!doc.startViewTransition || reducedMotion()) apply();
    else doc.startViewTransition(apply);
  }, [lang]);

  const t = useCallback((key: StringKey, vars?: Record<string, string | number>) => {
    let s = strings[lang][key] ?? strings.en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
    return s;
  }, [lang]);

  return (
    <PreferencesContext.Provider value={{ theme, toggleTheme, lang, dir, toggleLang, t }}>
      {children}
    </PreferencesContext.Provider>
  );
};

const fill = (s: string, vars?: Record<string, string | number>) => {
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
};

/**
 * Translations that belong to one page, kept next to that page:
 *   const t = useLocalT({ en: { title: 'Lessons' }, ar: { title: 'الدروس' } });
 */
export function useLocalT<K extends string>(dict: { en: Record<K, string>; ar: Record<K, string> }) {
  const { lang } = usePreferences();
  return useCallback((key: K, vars?: Record<string, string | number>) => fill(dict[lang][key] ?? dict.en[key] ?? key, vars),
    // the dictionaries are module constants
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang]);
}

export const usePreferences = () => {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
};
