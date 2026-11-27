import { useCallback } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import type { Lesson } from '../types';

const subjects: Record<Lesson['subject'], { en: string; ar: string }> = {
  Mathematics: { en: 'Mathematics', ar: 'الرياضيات' },
  'Computer Science': { en: 'Computer Science', ar: 'علوم الحاسب' },
  Physics: { en: 'Physics', ar: 'الفيزياء' },
  Biology: { en: 'Biology', ar: 'الأحياء' },
  Chemistry: { en: 'Chemistry', ar: 'الكيمياء' },
  'AI & Data': { en: 'AI & Data', ar: 'الذكاء الاصطناعي' },
};

const levels: Record<Lesson['level'], { en: string; ar: string }> = {
  Beginner: { en: 'Beginner', ar: 'مبتدئ' },
  Intermediate: { en: 'Intermediate', ar: 'متوسط' },
  Advanced: { en: 'Advanced', ar: 'متقدم' },
};

/** Words that come from saved data (subjects, levels, durations) shown in the current language. */
export function useDomain() {
  const { lang } = usePreferences();
  const subject = useCallback((s: string) => subjects[s as Lesson['subject']]?.[lang] ?? s, [lang]);
  const level = useCallback((l: string) => levels[l as Lesson['level']]?.[lang] ?? l, [lang]);
  const duration = useCallback((d: string) => {
    const n = parseInt(d, 10);
    if (Number.isNaN(n)) return d;
    return lang === 'ar' ? `${n} دقيقة` : `${n} min`;
  }, [lang]);
  const source = useCallback((s?: string) => {
    if (!s) return lang === 'ar' ? 'مختلط' : 'hybrid';
    // Firebase AI Logic reports "on_device" or "in_cloud"
    if (s.toLowerCase().includes('device')) return lang === 'ar' ? 'على جهازك' : 'on this device';
    return lang === 'ar' ? 'عبر السحابة' : 'in the cloud';
  }, [lang]);
  return { subject, level, duration, source, subjectKeys: Object.keys(subjects) as Lesson['subject'][] };
}
