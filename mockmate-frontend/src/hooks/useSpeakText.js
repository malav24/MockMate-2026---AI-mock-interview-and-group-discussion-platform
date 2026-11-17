import { useCallback, useEffect, useState } from 'react';

/**
 * useSpeakText — reads text aloud with the browser's speech synthesis,
 * like an interviewer asking the question. Prefers an Indian or British
 * English voice when one is installed.
 *
 * @returns {{ speak, cancel, isSpeaking, isSupported }}
 */
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
const PREFERRED_LANGUAGES = ['en-IN', 'en-GB', 'en-US'];

function pickVoice() {
  const voices = synth?.getVoices() ?? [];
  for (const language of PREFERRED_LANGUAGES) {
    const voice = voices.find((v) => v.lang === language) ?? voices.find((v) => v.lang?.startsWith(language));
    if (voice) return voice;
  }
  return voices.find((v) => v.lang?.startsWith('en')) ?? null;
}

export function useSpeakText() {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const cancel = useCallback(() => {
    synth?.cancel();
    setIsSpeaking(false);
  }, []);

  const speak = useCallback((text) => {
    if (!synth || !text) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? 'en-IN';
    utterance.rate = 0.95;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    synth.speak(utterance);
  }, []);

  // Voices load asynchronously in some browsers; stop speaking on unmount.
  useEffect(() => {
    synth?.getVoices();
    return () => synth?.cancel();
  }, []);

  return { speak, cancel, isSpeaking, isSupported: Boolean(synth) };
}
