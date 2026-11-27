import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Bell, Flame, Award, HelpCircle, Info } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { softEase } from './navItems';
import { Pressable } from '../motion/Pressable';
import { usePreferences } from '../../context/PreferencesContext';

const iconFor = (type: string) => {
  switch (type) {
    case 'achievement': return <Award size={18} className="text-[#b07a00]" />;
    case 'reminder': return <Flame size={18} className="text-[#d9901a]" />;
    case 'quiz': return <HelpCircle size={18} className="text-feather" />;
    default: return <Info size={18} className="text-feather" />;
  }
};

/** Notifications slide in from the side as a soft panel. */
export const NotificationsModal: React.FC = () => {
  const { isNotificationsModalOpen: open, setIsNotificationsModalOpen: setOpen, notifications, markNotificationsAsRead, unreadCount } = useApp();
  const { t, dir } = usePreferences();
  // The panel enters from the end side: right in English, left in Arabic
  const offscreen = dir === 'rtl' ? '-104%' : '104%';

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-[#05140f]/35 backdrop-blur-[2px]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={() => setOpen(false)}
          />
          <motion.aside
            role="dialog"
            aria-label={t('notif.title')}
            initial={{ x: offscreen }} animate={{ x: 0 }} exit={{ x: offscreen }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            className="absolute end-2 top-2 bottom-2 w-[min(400px,calc(100%-16px))] rounded-[28px] bg-paper border border-line shadow-[0_30px_60px_-24px_rgba(5,25,19,0.5)] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <h2 className="text-xl font-bold text-ink">{t('notif.title')}</h2>
              <Pressable onClick={() => setOpen(false)} className="grid place-items-center size-9 rounded-full" aria-label={t('notif.close')}>
                <X size={18} />
              </Pressable>
            </div>
            {unreadCount > 0 && (
              <Pressable onClick={markNotificationsAsRead} className="mx-4 mb-2 self-start rounded-full px-2 py-1 text-sm font-medium text-feather">
                {t('notif.markAll')}
              </Pressable>
            )}
            <ul className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
              {notifications.length === 0 ? (
                <li className="py-16 text-center text-muted">
                  <Bell className="mx-auto mb-3 text-line" size={36} />
                  {t('notif.empty')}
                </li>
              ) : notifications.map((n, i) => (
                <motion.li
                  key={n.id}
                  initial={{ opacity: 0, x: dir === 'rtl' ? -16 : 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.08 + i * 0.04, duration: 0.4, ease: softEase }}
                  className={`flex gap-3 rounded-2xl p-3 ${n.read ? '' : 'bg-mint-soft'}`}
                >
                  <span className="grid place-items-center size-9 shrink-0 rounded-full bg-mint">{iconFor(n.type)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-medium text-ink truncate">{n.title}</p>
                      <span className="text-xs text-muted shrink-0">{n.timestamp}</span>
                    </div>
                    <p className="text-sm text-muted mt-0.5 leading-relaxed">{n.message}</p>
                  </div>
                  {!n.read && <span className="size-2 mt-2 rounded-full bg-beak shrink-0" aria-label={t('notif.unreadDot')} />}
                </motion.li>
              ))}
            </ul>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
