import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Cpu, Cloud, Download, Check } from 'lucide-react';
import { useLocalT } from '../context/PreferencesContext';
import { DeviceStatus, checkDeviceModel, onDeviceStatus, prepareDeviceModel } from '../services/ai';
import { isFirebaseConfigured } from '../services/firebase';

/**
 * Starts loading Gemini Nano on the student's first tap or key press.
 * Chrome requires a user gesture before the on-device model is initialised.
 * Renders nothing.
 */
export const DeviceModelBootstrap = () => {
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    void checkDeviceModel();
    const start = () => {
      void prepareDeviceModel();
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
    };
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
    return () => { window.removeEventListener('pointerdown', start); window.removeEventListener('keydown', start); };
  }, []);
  return null;
};

const dict = {
  en: {
    available: 'On-device AI ready',
    downloading: 'Downloading on-device AI {p}%',
    downloadable: 'On-device AI can be downloaded',
    cloud: 'Cloud AI',
    availableLong: 'Gemini Nano is ready in this browser. Short lessons, Master Shifu and page reading run on your device: private, free and offline-friendly. Long material goes to the cloud.',
    downloadingLong: 'Gemini Nano is downloading in Chrome ({p}%). Until it finishes, the cloud model answers.',
    downloadableLong: 'Gemini Nano can run in this browser. It starts downloading after your first tap; until then the cloud model answers.',
    cloudLong: 'This browser has no on-device model, so the cloud model answers. For on-device AI use Chrome 139+ on a computer with the Prompt API enabled.',
  },
  ar: {
    available: 'الذكاء على الجهاز جاهز',
    downloading: 'تحميل الذكاء على الجهاز {p}%',
    downloadable: 'يمكن تحميل الذكاء على الجهاز',
    cloud: 'ذكاء سحابي',
    availableLong: 'Gemini Nano جاهز في هذا المتصفح. الدروس القصيرة والأسئلة وقراءة الصفحات تعمل على جهازك: خاصة ومجانية وتعمل دون إنترنت. المواد الطويلة تذهب للسحابة.',
    downloadingLong: 'جارٍ تحميل Gemini Nano في Chrome ‏({p}%). حتى يكتمل، يجيب النموذج السحابي.',
    downloadableLong: 'يمكن تشغيل Gemini Nano في هذا المتصفح. يبدأ تحميله بعد أول ضغطة لك، وحتى ذلك يجيب النموذج السحابي.',
    cloudLong: 'هذا المتصفح لا يحتوي على نموذج على الجهاز، لذلك يجيب النموذج السحابي. للذكاء على الجهاز استخدم Chrome 139 أو أحدث على كمبيوتر مع تفعيل Prompt API.',
  },
};

function useDeviceStatus() {
  const [s, setS] = useState<{ status: DeviceStatus; progress: number }>({ status: 'unknown', progress: 0 });
  useEffect(() => onDeviceStatus(setS), []);
  return s;
}

const kindOf = (status: DeviceStatus) =>
  status === 'available' ? 'available' : status === 'downloading' ? 'downloading' : status === 'downloadable' ? 'downloadable' : 'cloud';

/** Small pill: where answers are coming from right now. */
export const DeviceModelBadge: React.FC<{ className?: string }> = ({ className = '' }) => {
  const t = useLocalT(dict);
  const { status, progress } = useDeviceStatus();
  if (!isFirebaseConfigured) return null;
  const kind = kindOf(status);
  const p = Math.round(progress * 100);
  const Icon = kind === 'available' ? Cpu : kind === 'cloud' ? Cloud : Download;
  return (
    <motion.span
      key={kind}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      title={t(`${kind}Long` as 'availableLong', { p })}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${kind === 'available' ? 'bg-mint text-feather' : kind === 'cloud' ? 'bg-mint-soft text-muted border border-line' : 'bg-beak-soft text-ink'} ${className}`}
    >
      <Icon size={13} className={kind === 'downloading' ? 'animate-pulse' : ''} />
      {t(kind as 'available', { p })}
    </motion.span>
  );
};

/** Longer explanation with a progress bar, for Settings. */
export const DeviceModelPanel: React.FC = () => {
  const t = useLocalT(dict);
  const { status, progress } = useDeviceStatus();
  if (!isFirebaseConfigured) return null;
  const kind = kindOf(status);
  const p = Math.round(progress * 100);
  return (
    <div className="flex gap-3 rounded-2xl bg-mint-soft p-4">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${kind === 'available' ? 'bg-whisker text-on-accent' : 'bg-mint text-feather'}`}>
        {kind === 'available' ? <Check size={19} strokeWidth={3} /> : kind === 'cloud' ? <Cloud size={19} /> : <Download size={19} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t(kind as 'available', { p })}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-muted">{t(`${kind}Long` as 'availableLong', { p })}</p>
        {kind === 'downloading' && (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-mint">
            <motion.div className="h-full rounded-full bg-whisker" animate={{ width: `${p}%` }} transition={{ duration: 0.4 }} />
          </div>
        )}
      </div>
    </div>
  );
};
