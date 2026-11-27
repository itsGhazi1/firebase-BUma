import { useCallback, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { usePreferences } from '../context/PreferencesContext';
import { api } from '../services/api';
import { saveStudentFields } from '../services/learning';
import { isFirebaseConfigured } from '../services/firebase';
import { DAY_GOAL_SECONDS, cairoDayKey, dayKey, deriveStats, pruneLog, visitStreak, withVisitToday } from '../services/studyStats';
import type { Page, User } from '../types';

/** Pages where time on screen counts as studying. */
const STUDY_PAGES: Page[] = ['lesson-detail', 'quiz', 'ai-chat', 'flashcards'];
/** Stop counting after this long without a tap, key, scroll or mouse move. */
const IDLE_MS = 3 * 60 * 1000;
/** How often counted time is saved while studying. */
const SAVE_EVERY_S = 30;

const STUDIED_EVENT = 'eduai:studied';
type Reward = { xp?: number; quizzes?: number };

/**
 * Call when the student finishes a quiz or a lesson: today counts as a study
 * day, and any XP or quiz count is added in the same update as the streak.
 */
export const markStudiedToday = (reward: Reward = {}) => window.dispatchEvent(new CustomEvent<Reward>(STUDIED_EVENT, { detail: reward }));

const XP_PER_LEVEL = 500;

/**
 * Counts active study time and keeps the streak and this week's hours up to
 * date. Renders nothing; mounted once while signed in.
 */
export const StudyTracker = () => {
  const { currentPage, currentUser, setCurrentUser, showToast } = useApp();
  const { t } = usePreferences();
  const userRef = useRef<User>(currentUser);
  userRef.current = currentUser;
  const helpers = useRef({ setCurrentUser, showToast, t });
  helpers.current = { setCurrentUser, showToast, t };
  /** Studied seconds not saved yet (fractional). */
  const pending = useRef(0);
  const lastInput = useRef(Date.now());
  const lastTick = useRef(Date.now());
  const active = STUDY_PAGES.includes(currentPage);

  /** Adds seconds to today, recomputes streak and weekly hours, then saves if anything changed. */
  const commit = useCallback((seconds: number, studiedToday = false, reward: Reward = {}) => {
    const u = userRef.current;
    if (!u.id) return;
    const k = dayKey();
    const log = { ...(u.studyLog ?? {}) };
    const before = log[k] ?? 0;
    log[k] = before + Math.round(seconds);
    if (studiedToday) log[k] = Math.max(log[k], DAY_GOAL_SECONDS);
    if (log[k] === 0) delete log[k];

    // The streak counts days the app was opened (Cairo time), for students and teachers alike
    // Older accounts have no visit list yet: start it from the days they studied, so their streak carries over
    const visitDays = withVisitToday(u.visitDays ?? Object.keys(u.studyLog ?? {}).filter((d) => (u.studyLog?.[d] ?? 0) >= DAY_GOAL_SECONDS));
    const newVisit = !(u.visitDays ?? []).includes(cairoDayKey());
    const stats = { ...deriveStats(log), streak: visitStreak(visitDays) };
    // Teachers never earn XP or count quizzes; only students do
    const isTeacher = u.role === 'teacher';
    const xp = isTeacher ? u.xp : u.xp + (reward.xp ?? 0);
    const quizzesCompleted = isTeacher ? u.quizzesCompleted : u.quizzesCompleted + (reward.quizzes ?? 0);
    const unchanged = !newVisit && log[k] === before && stats.streak === u.streak && stats.studyHours === u.studyHours;
    if (unchanged && xp === u.xp && quizzesCompleted === u.quizzesCompleted) return;

    const next: User = { ...u, ...stats, visitDays, xp, level: Math.floor(xp / XP_PER_LEVEL) + 1, quizzesCompleted, studyLog: pruneLog(log) };
    userRef.current = next;
    const { setCurrentUser, showToast, t } = helpers.current;
    setCurrentUser(next);
    api.updateUser(next);
    // Only the numbers this tracker owns; the photo, name and the rest are saved by the profile page
    if (isFirebaseConfigured) void saveStudentFields(next.id, { streak: next.streak, studyHours: next.studyHours, studyLog: next.studyLog, visitDays: next.visitDays }, { xp: next.xp - u.xp, quizzesCompleted: next.quizzesCompleted - u.quizzesCompleted }).catch(() => undefined);

    // First visit of a new day: celebrate the streak
    if (newVisit && next.streak > 1) showToast(t('streak.toast', { n: next.streak }));
  }, []);

  const flush = useCallback(() => {
    if (pending.current >= 1) {
      const s = pending.current;
      pending.current = 0;
      commit(s);
    }
  }, [commit]);

  // On sign-in (and each new user), re-derive: opening the app counts today, a missed day resets the streak, a new week resets the hours
  useEffect(() => { commit(0); }, [currentUser.id, commit]);
  // If the app stays open past midnight (Cairo), count the new day too
  useEffect(() => {
    let day = cairoDayKey();
    const id = window.setInterval(() => { const now = cairoDayKey(); if (now !== day) { day = now; commit(0); } }, 60_000);
    return () => window.clearInterval(id);
  }, [commit]);

  // Any interaction means the student is still here
  useEffect(() => {
    const seen = () => { lastInput.current = Date.now(); };
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, seen, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, seen));
  }, []);

  // While on a study page, add the real time that passed since the last tick.
  // Measuring the clock (not counting ticks) stays correct when the browser
  // slows timers down, e.g. in a background window or on battery saver.
  useEffect(() => {
    if (!active) { flush(); return; }
    lastInput.current = Date.now();
    lastTick.current = Date.now();
    const tick = () => {
      const now = Date.now();
      const elapsed = Math.min(now - lastTick.current, IDLE_MS);
      lastTick.current = now;
      if (document.visibilityState !== 'visible' || now - lastInput.current > IDLE_MS) return;
      const loggedToday = userRef.current.studyLog?.[dayKey()] ?? 0;
      pending.current += elapsed / 1000;
      // Save as soon as today reaches the goal so the streak lights up, then every 30 s
      if (pending.current >= SAVE_EVERY_S || (loggedToday < DAY_GOAL_SECONDS && loggedToday + pending.current >= DAY_GOAL_SECONDS)) flush();
    };
    const id = window.setInterval(tick, 1000);
    return () => { window.clearInterval(id); tick(); flush(); };
  }, [active, flush]);

  // Save when the tab is hidden or closed, and when a quiz or lesson is finished
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    const onStudied = (e: Event) => { const s = pending.current; pending.current = 0; commit(s, true, (e as CustomEvent<Reward>).detail ?? {}); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    window.addEventListener(STUDIED_EVENT, onStudied);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener(STUDIED_EVENT, onStudied);
    };
  }, [flush, commit]);

  return null;
};
