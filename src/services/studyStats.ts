/**
 * Study log: seconds studied per local calendar day, e.g. { "2026-11-27": 1260 }.
 * The streak and this week's hours are always derived from it, so they stay
 * correct across devices and when days are skipped.
 */
export type StudyLog = Record<string, number>;

/** A day counts toward the streak after this much study time (or a finished quiz/lesson). */
export const DAY_GOAL_SECONDS = 60;
/** How many days of history to keep on the profile. */
const KEEP_DAYS = 70;

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

const studied = (log: StudyLog, d: Date) => (log[dayKey(d)] ?? 0) >= DAY_GOAL_SECONDS;

/**
 * Consecutive study days ending today. If today has no study yet, the streak
 * is still alive from yesterday, so it only resets after a whole missed day.
 */
export function computeStreak(log: StudyLog, today = new Date()): number {
  let d = studied(log, today) ? today : addDays(today, -1);
  let n = 0;
  while (studied(log, d)) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
}

/** The week starts on Saturday, as school weeks do in Egypt. */
export function weekStart(today = new Date()): Date {
  const x = new Date(today);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 1) % 7));
  return x;
}

/** The 7 days of the current week, Saturday to Friday. */
export function weekDays(log: StudyLog, today = new Date()) {
  const start = weekStart(today);
  const todayKey = dayKey(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const key = dayKey(date);
    return { key, date, seconds: log[key] ?? 0, isToday: key === todayKey, isFuture: date > today && key !== todayKey };
  });
}

export function weekSeconds(log: StudyLog, today = new Date()): number {
  return weekDays(log, today).reduce((sum, d) => sum + (d.isFuture ? 0 : d.seconds), 0);
}

/** Streak and this week's hours (one decimal), the two numbers stored on the user. */
export function deriveStats(log: StudyLog, today = new Date()) {
  return { streak: computeStreak(log, today), studyHours: Math.round((weekSeconds(log, today) / 3600) * 10) / 10 };
}

/* ---------- Streak: one day for every Cairo calendar day the app is opened ---------- */

const cairoFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
/** Today's date in Cairo ("YYYY-MM-DD"); a new day starts at midnight Cairo time, summer time included. */
export const cairoDayKey = (d = new Date()) => cairoFormat.format(d);

/** The key of the day before a "YYYY-MM-DD" key. */
const prevKey = (key: string) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

/**
 * Consecutive Cairo days the app was opened, ending today (or yesterday, so
 * the streak only breaks after a whole day without opening the app).
 */
export function visitStreak(days: string[], today = new Date()): number {
  const set = new Set(days);
  let k = cairoDayKey(today);
  if (!set.has(k)) k = prevKey(k);
  let n = 0;
  while (set.has(k)) { n += 1; k = prevKey(k); }
  return n;
}

/** Adds today to the visit list, keeping only the last 70 days. */
export function withVisitToday(days: string[] = [], today = new Date()): string[] {
  const k = cairoDayKey(today);
  let oldest = k;
  for (let i = 0; i < KEEP_DAYS; i++) oldest = prevKey(oldest);
  return [...new Set([...days, k])].filter((d) => d >= oldest).sort();
}

export function pruneLog(log: StudyLog, today = new Date()): StudyLog {
  const oldest = dayKey(addDays(today, -KEEP_DAYS));
  return Object.fromEntries(Object.entries(log).filter(([k]) => k >= oldest));
}
