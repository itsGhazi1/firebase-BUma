import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { usePreferences } from '../../context/PreferencesContext';
import { Pressable } from '../../components/motion/Pressable';
import { AuthShell, Field, FormError, PrimaryButton } from './AuthShell';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { setCurrentPage } = useApp();
  const { t } = usePreferences();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const res = await login(email, password);
    setIsSubmitting(false);
    if (res.success) setCurrentPage('dashboard');
    else setError(res.error || t('login.failed'));
  };

  return (
    <AuthShell title={t('login.title')} subtitle={t('login.subtitle')}>
      <FormError message={error} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label={t('auth.email')} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.emailPlaceholder')} />
        <Field
          label={t('auth.password')}
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aside={
            <Pressable type="button" onClick={() => setCurrentPage('forgot-password')} className="-my-1 rounded-full px-2 py-1 text-sm font-medium text-feather">
              {t('login.forgot')}
            </Pressable>
          }
        />
        <div className="pt-2">
          <PrimaryButton type="submit" loading={isSubmitting}>{t('login.submit')}</PrimaryButton>
        </div>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        {t('login.new')}{' '}
        <button onClick={() => setCurrentPage('register')} className="font-semibold text-ink underline decoration-beak decoration-2 underline-offset-4 hover:decoration-whisker">
          {t('login.create')}
        </button>
      </p>
    </AuthShell>
  );
};
