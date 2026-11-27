import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { isFirebaseConfigured } from '../services/firebase';
import { LIBRARY_EVENT, addStudentAchievements } from '../services/learning';
import { buildBadges, earnedCount, emptyLibrary, fetchLibrary, LibraryCounts } from '../services/achievements';

/** The student's achievements, worked out from their profile, library and quiz results. */
export function useAchievements() {
  const { currentUser } = useApp();
  const { user } = useAuth();
  const [library, setLibrary] = useState<LibraryCounts>(emptyLibrary);
  useEffect(() => {
    if (!user || !isFirebaseConfigured) return;
    const load = () => void fetchLibrary(user.id).then(setLibrary).catch(() => undefined);
    load();
    window.addEventListener(LIBRARY_EVENT, load);
    return () => window.removeEventListener(LIBRARY_EVENT, load);
  }, [user]);
  const badges = useMemo(() => {
    // Earned once, earned for good: the saved list counts even if the numbers drop later
    const kept = new Set(currentUser.achievementsEarned ?? []);
    return buildBadges(currentUser, library, api.getQuizResults()).map((b) => ({ ...b, earned: kept.has(b.id) || b.value >= b.goal }));
  }, [currentUser, library]);
  return { badges, earned: earnedCount(badges) };
}

/**
 * Keeps the number of earned achievements on the profile, so the achievement
 * frame can be drawn anywhere (navbar, class list) without recounting.
 * Renders nothing; mounted once while signed in.
 */
export const AchievementSync = () => {
  const { currentUser, setCurrentUser } = useApp();
  const { badges, earned } = useAchievements();
  useEffect(() => {
    if (!currentUser.id || currentUser.role === 'teacher') return;
    const saved = currentUser.achievementsEarned ?? [];
    const ids = badges.filter((b) => b.earned).map((b) => b.id);
    if (ids.every((id) => saved.includes(id)) && currentUser.achievementCount === saved.length) return;
    const apply = (all: string[]) => {
      const next = { ...currentUser, achievementsEarned: all, achievementCount: all.length };
      setCurrentUser(next);
      api.updateUser(next);
    };
    if (isFirebaseConfigured) void addStudentAchievements(currentUser.id, ids).then(apply).catch(() => undefined);
    else apply([...new Set([...saved, ...ids])]);
  }, [badges, earned, currentUser, setCurrentUser]);
  return null;
};
