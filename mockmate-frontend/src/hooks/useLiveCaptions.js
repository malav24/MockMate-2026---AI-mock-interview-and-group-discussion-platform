import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * useLiveCaptions — live, word-by-word captions while the student speaks,
 * using the browser's built-in speech recognition (Chrome, Edge, Safari).
 *
 * Captions are instant but approximate. When the answer is submitted, the
 * recording goes to Whisper on the server and its more accurate transcript
 * replaces the captions (see InterviewPage).
 *
 * @returns {{ text, isSupported, isListening, start, stop, reset }}
 *   text — final words so far plus the words still being recognised
 */
const SpeechRecognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;

export function useLiveCaptions({ language = 'en-IN' } = {}) {
  const [finalText, setFinalText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const wantedRef = useRef(false); // keep listening until stop() — Chrome ends after silences

  const stop = useCallback(() => {
    wantedRef.current = false;
    setIsListening(false);
    setInterimText('');
    try {
      recognitionRef.current?.stop();
    } catch {
      /* already stopped */
    }
  }, []);

  const start = useCallback(() => {
    if (!SpeechRecognition) return;
    wantedRef.current = true;
    if (!recognitionRef.current) {
      const recognition = new SpeechRecognition();
      recognition.lang = language;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        let interim = '';
        let newlyFinal = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) newlyFinal += piece;
          else interim += piece;
        }
        if (newlyFinal) setFinalText((text) => `${text} ${newlyFinal}`.replace(/\s+/g, ' ').trim());
        setInterimText(interim.trim());
      };
      recognition.onend = () => {
        if (wantedRef.current) {
          try {
            recognition.start(); // resume after a pause in speech
          } catch {
            /* starting too quickly — the next end event retries */
          }
        }
      };
      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          wantedRef.current = false;
          setIsListening(false);
        }
      };
      recognitionRef.current = recognition;
    }
    try {
      recognitionRef.current.start();
    } catch {
      /* already running */
    }
    setIsListening(true);
  }, [language]);

  const reset = useCallback(() => {
    setFinalText('');
    setInterimText('');
  }, []);

  useEffect(
    () => () => {
      wantedRef.current = false;
      try {
        recognitionRef.current?.abort();
      } catch {
        /* ignore */
      }
    },
    [],
  );

  return {
    text: [finalText, interimText].filter(Boolean).join(' '),
    isSupported: Boolean(SpeechRecognition),
    isListening,
    start,
    stop,
    reset,
  };
}
