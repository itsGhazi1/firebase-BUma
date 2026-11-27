import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { usePreferences } from '../../context/PreferencesContext';
import { Pressable } from '../../components/motion/Pressable';
import { softEase } from '../../components/layout/navItems';
import { AuthShell, Field, FormError, PrimaryButton } from './AuthShell';

export const ForgotPasswordPage: React.FC = () => {
  const { forgotPassword } = useAuth();
  const { setCurrentPage } = useApp();
  const { t } = usePreferences();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const res = await forgotPassword(email);
    setIsSubmitting(false);
    if (res.success) setSent(true);
    else setError(res.error || t('forgot.failed'));
  };

  return (
    <AuthShell title={t('forgot.title')} subtitle={t('forgot.subtitle')}>
      <AnimatePresence mode="wait">
        {sent ? (
          <motion.div key="sent" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: softEase }} className="rounded-3xl bg-mint p-6">
            <MailCheck className="text-feather" size={28} />
            <p className="mt-3 font-semibold text-ink">{t('forgot.sent')}</p>
            <p className="mt-1 text-sm text-muted leading-relaxed">
              {t('forgot.sentBody', { email })}
            </p>
          </motion.div>
        ) : (
          <motion.form key="form" exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }} onSubmit={handleSubmit} className="space-y-4">
            <FormError message={error} />
            <Field label={t('auth.email')} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.emailPlaceholder')} />
            <div className="pt-2">
              <PrimaryButton type="submit" loading={isSubmitting}>{t('forgot.submit')}</PrimaryButton>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
      <Pressable onClick={() => setCurrentPage('login')} className="mt-8 -ms-2 flex gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-muted">
        <ArrowLeft size={16} className="rtl:-scale-x-100" /> {t('forgot.back')}
      </Pressable>
    </AuthShell>
  );
};
