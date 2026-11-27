import { useEffect, useRef } from 'react';
import { isFirebaseConfigured } from '../services/firebase';
import { useApp } from '../context/AppContext';
import { CLASSES_CHANGED, getMyClasses, syncMemberStats } from '../services/classes';
import type { Classroom } from '../types';

/**
 * Keeps the student's entry in each of their classes up to date (XP, streak,
 * quizzes, hours), a few seconds after any of them changes. Renders nothing.
 */
export const ClassSync = () => {
  const { currentUser } = useApp();
  const classes = useRef<Classroom[] | null>(null);
  const userRef = useRef(currentUser);
  userRef.current = currentUser;

  // Which classes am I in? Loaded once, and again after joining or leaving
  useEffect(() => {
    const load = () => {
      if (!currentUser.id || !isFirebaseConfigured) return;
      getMyClasses(currentUser.id).then((c) => { classes.current = c; }).catch(() => { classes.current = []; });
    };
    load();
    window.addEventListener(CLASSES_CHANGED, load);
    return () => window.removeEventListener(CLASSES_CHANGED, load);
  }, [currentUser.id]);

  const { xp, streak, quizzesCompleted, studyHours, name, avatar, achievementCount } = currentUser;
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (classes.current?.length) void syncMemberStats(userRef.current, classes.current).catch(() => undefined);
    }, 3000);
    return () => window.clearTimeout(id);
  }, [xp, streak, quizzesCompleted, studyHours, name, avatar, achievementCount]);

  return null;
};
