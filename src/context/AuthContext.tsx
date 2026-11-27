import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '../types';
import { api } from '../services/api';
import { onFirebaseAuthStateChanged, isFirebaseConfigured } from '../services/firebase';
import { logoutStudent, registerStudent, resetStudentPassword, signInStudent, syncStudentProfile } from '../services/learning';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  register: (name: string, email: string, pass: string, grade: string, role?: 'student' | 'teacher') => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  forgotPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    if (isFirebaseConfigured) {
      void onFirebaseAuthStateChanged(async (firebaseUser) => {
        try {
          if (!firebaseUser) { setUser(null); setIsLoading(false); return; }
          setUser(await syncStudentProfile(firebaseUser));
        } catch {
          if (firebaseUser) setUser({ ...api.getUser(), id: firebaseUser.uid, email: firebaseUser.email || '' });
        } finally { setIsLoading(false); }
      }).then((stop) => { unsubscribe = stop; }).catch(() => setIsLoading(false));
      return () => unsubscribe?.();
    }
    setUser(null);
    setIsLoading(false);
    return undefined;
  }, []);

  const login = async (email: string, pass: string) => {
    try {
      if (!isFirebaseConfigured) throw new Error('Firebase is not configured. Add your project settings to .env.local first.');
      setIsLoading(true);
      const signedInUser = await signInStudent(email.trim(), pass);
      setUser(signedInUser);
      return { success: true };
    } catch (error) { return { success: false, error: error instanceof Error ? error.message : 'Sign in failed.' }; }
    finally { setIsLoading(false); }
  };

  const register = async (name: string, email: string, pass: string, grade: string, role: 'student' | 'teacher' = 'student') => {
    try {
      if (!name.trim() || pass.length < 6) throw new Error('Enter your name and a password with at least 6 characters.');
      setIsLoading(true);
      const registeredUser = await registerStudent(name.trim(), email.trim(), pass, grade, role);
      setUser(registeredUser);
      return { success: true };
    } catch (error) { return { success: false, error: error instanceof Error ? error.message : 'Registration failed.' }; }
    finally { setIsLoading(false); }
  };

  const logout = () => { void logoutStudent().catch(() => undefined); setUser(null); };
  const forgotPassword = async (email: string) => {
    try { await resetStudentPassword(email.trim()); return { success: true }; }
    catch (error) { return { success: false, error: error instanceof Error ? error.message : 'Could not send a reset email.' }; }
  };

  return <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, login, register, logout, forgotPassword }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
