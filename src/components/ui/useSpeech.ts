import { useCallback, useEffect, useState } from 'react';

export type SpeechState = 'idle' | 'playing' | 'paused';

const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

/**
 * Reads text aloud with the browser's own voices (free, works offline).
 * Long text is split into sentences, because some browsers stop a single
 * long utterance after about 15 seconds.
 */
export function useSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [state, setState] = useState<SpeechState>('idle');
  /** True when the text is Arabic but this device has no Arabic voice installed. */
  const [missingVoice, setMissingVoice] = useState(false);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setState('idle');
  }, [supported]);

  const speak = useCallback((text: string) => {
    if (!supported || !text.trim()) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const arabic = hasArabic(text);
    const voices = synth.getVoices();
    const voice = voices.find((v) => v.lang.toLowerCase().startsWith(arabic ? 'ar' : 'en'));
    setMissingVoice(arabic && voices.length > 0 && !voice);

    // Sentences, merged into pieces of up to ~220 characters
    const sentences = text.match(/[^.!?؟\n]+[.!?؟]?/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
    const pieces: string[] = [];
    for (const s of sentences) {
      if (pieces.length && (pieces[pieces.length - 1] + ' ' + s).length <= 220) pieces[pieces.length - 1] += ' ' + s;
      else pieces.push(s);
    }
    pieces.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = arabic ? 'ar-EG' : 'en-US';
      if (voice) u.voice = voice;
      u.rate = 0.95;
      if (i === pieces.length - 1) u.onend = () => setState('idle');
      synth.speak(u);
    });
    setState('playing');
  }, [supported]);

  const pause = useCallback(() => { if (supported) { window.speechSynthesis.pause(); setState('paused'); } }, [supported]);
  const resume = useCallback(() => { if (supported) { window.speechSynthesis.resume(); setState('playing'); } }, [supported]);

  // Stop talking when the page closes
  useEffect(() => () => { if (supported) window.speechSynthesis.cancel(); }, [supported]);

  return { supported, state, missingVoice, speak, pause, resume, stop };
}
