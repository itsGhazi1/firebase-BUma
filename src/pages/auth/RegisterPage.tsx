import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { usePreferences } from '../../context/PreferencesContext';
import type { StringKey } from '../../i18n/strings';
import { AuthShell, Field, FormError, PrimaryButton } from './AuthShell';
import { Select } from '../../components/ui/Select';

// Saved value (kept in English for the profile) and its label key
const studyLevels: { value: string; key: StringKey }[] = [
  { value: 'High School Senior', key: 'level.highSchool' },
  { value: 'Computer Science Major', key: 'level.cs' },
  { value: 'Physics & Engineering', key: 'level.physics' },
  { value: 'Mathematics & Statistics', key: 'level.math' },
  { value: 'Biomedical Sciences', key: 'level.bio' },
];

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { setCurrentPage } = useApp();
  const { t } = usePreferences();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [grade, setGrade] = useState(studyLevels[0].value);
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!agreed) { setError(t('register.acceptTerms')); return; }
    setIsSubmitting(true);
    const res = await register(name, email, password, grade, role);
    setIsSubmitting(false);
    if (res.success) setCurrentPage('dashboard');
    else setError(res.error || t('register.failed'));
  };

  return (
    <AuthShell title={t('register.title')} subtitle={t('register.subtitle')}>
      <FormError message={error} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label={t('register.name')} required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('register.namePlaceholder')} />
        <Field label={t('auth.email')} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.emailPlaceholder')} />
        <Field label={t('auth.password')} type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('register.passwordPlaceholder')} />
        <div>
          <span className="mb-1.5 block text-sm font-medium text-ink">{t('register.iam')}</span>
          <div role="radiogroup" aria-label={t('register.iam')} className="grid grid-cols-2 gap-1 rounded-2xl bg-mint p-1">
            {(['student', 'teacher'] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={role === r}
                onClick={() => setRole(r)}
                className={`rounded-xl py-2.5 text-sm font-semibold ${role === r ? 'bg-paper text-ink shadow-sm' : 'text-muted'}`}
              >
                {t(r === 'student' ? 'register.student' : 'register.teacher')}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-ink">{t(role === 'teacher' ? 'register.teaching' : 'register.studying')}</span>
          <Select label={t('register.studying')} value={grade} onChange={setGrade} options={studyLevels.map((l) => ({ value: l.value, label: t(l.key) }))} />
        </div>
        <label className="flex items-start gap-3 pt-1 text-sm text-muted cursor-pointer select-none">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-[18px] rounded accent-[#158A63]" />
          {t('register.terms')}
        </label>
        <div className="pt-2">
          <PrimaryButton type="submit" loading={isSubmitting}>{t('register.submit')}</PrimaryButton>
        </div>
      </form>
      <p className="mt-8 text-center text-sm text-muted">
        {t('register.have')}{' '}
        <button onClick={() => setCurrentPage('login')} className="font-semibold text-ink underline decoration-beak decoration-2 underline-offset-4 hover:decoration-whisker">
          {t('register.signIn')}
        </button>
      </p>
    </AuthShell>
  );
};
