/**
 * Audio manager — one output channel for the whole discussion, so two
 * voices can never overlap.
 *
 *   playAudio()     plays a server voice (WAV from Gemini TTS) through the
 *                   Web Audio API with an analyser, so the talking head can
 *                   read the live audio level.
 *   speakBrowser()  speaks with one of the browser's voices
 *                   (speechSynthesis) and reports word-boundary events.
 *   stopAll()       stops whatever is playing (End Discussion, or the
 *                   student starting to speak).
 */
let context = null;
let current = null; // { stop() }

function getContext() {
  if (!context) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    context = new Ctx();
  }
  return context;
}

/** Call from a click (Start) so browsers allow audio playback. */
export async function unlockAudio() {
  const ctx = getContext();
  if (ctx?.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      /* resumes on the next gesture */
    }
  }
  try {
    window.speechSynthesis?.getVoices();
  } catch {
    /* not supported */
  }
}

export function stopAll() {
  const playing = current;
  current = null;
  playing?.stop();
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
}

/**
 * @param {ArrayBuffer} data  WAV bytes
 * @returns {Promise<{ started: Promise, done: Promise, getTime: () => number, getLevel: () => number, stop }>}
 */
export async function playAudio(data) {
  const ctx = getContext();
  if (!ctx) throw new Error('Web Audio is not supported in this browser.');
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  const buffer = await ctx.decodeAudioData(data.slice(0));
  stopAll();

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.3;
  source.connect(gain).connect(analyser).connect(ctx.destination);
  const samples = new Float32Array(analyser.fftSize);

  let resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });
  const startAt = ctx.currentTime + 0.05;
  source.onended = () => resolveDone('ended');
  source.start(startAt);

  const handle = {
    durationMs: buffer.duration * 1000,
    done,
    getTime: () => Math.max(0, (ctx.currentTime - startAt) * 1000),
    getLevel: () => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
      return Math.min(1, Math.sqrt(sum / samples.length) * 4.5);
    },
    stop: () => {
      // a short fade so it never clicks
      try {
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        source.stop(ctx.currentTime + 0.15);
      } catch {
        /* already stopped */
      }
      resolveDone('stopped');
    },
  };
  current = handle;
  return handle;
}

// ---------------------------------------------------------------- browser voices

const FEMALE = /female|woman|zira|samantha|aria|jenny|sonia|libby|neerja|heera|veena|kalpana|swara|susan|hazel|karen|moira|tessa|fiona|victoria|google uk english female|google us english/i;
const MALE = /male|david|mark|guy|ryan|prabhat|ravi|hemant|daniel|alex|fred|george|james|thomas|google uk english male/i;

let voiceCache = null;

function englishVoices() {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  return voices.filter((v) => /^en[-_]/i.test(v.lang) || /english/i.test(v.name));
}

/** Gives each agent a different browser voice where the system has enough voices. */
export function pickBrowserVoices() {
  const voices = englishVoices();
  if (!voices.length) return null;
  if (voiceCache && voiceCache.count === voices.length) return voiceCache.map;
  const females = voices.filter((v) => FEMALE.test(v.name) && !/\bmale\b/i.test(v.name.replace(/female/i, '')));
  const males = voices.filter((v) => MALE.test(v.name) && !FEMALE.test(v.name));
  const pick = (list, index) => list[index % Math.max(1, list.length)] ?? voices[index % voices.length];
  const map = {
    AVA: pick(females, 0),
    MOD: pick(females.length > 1 ? females : voices, 1),
    LEO: pick(males, 0),
    MAX: pick(males, 1),
  };
  voiceCache = { count: voices.length, map };
  return map;
}

export function hasBrowserVoices() {
  return Boolean(window.speechSynthesis) && englishVoices().length > 0;
}

/**
 * Speaks `text` with the browser's voice for `agentId`.
 * onWord(charIndex, elapsedMs) fires at each word boundary.
 */
export function speakBrowser(text, agentId, { pitch = 1, rate = 1 } = {}, onWord) {
  stopAll();
  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickBrowserVoices()?.[agentId];
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = 'en-IN';
  }
  utterance.pitch = pitch;
  utterance.rate = rate;

  const startedAt = { value: null };
  let resolveDone;
  let resolveStarted;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });
  const started = new Promise((resolve) => {
    resolveStarted = resolve;
  });
  utterance.onstart = () => {
    startedAt.value = performance.now();
    resolveStarted();
  };
  utterance.onboundary = (event) => {
    if (event.name && event.name !== 'word') return;
    if (startedAt.value == null) startedAt.value = performance.now();
    onWord?.(event.charIndex, performance.now() - startedAt.value);
  };
  utterance.onend = () => resolveDone('ended');
  utterance.onerror = () => resolveDone('error');

  const handle = {
    done,
    started,
    getTime: () => (startedAt.value == null ? 0 : performance.now() - startedAt.value),
    stop: () => {
      try {
        synth.cancel();
      } catch {
        /* ignore */
      }
      resolveDone('stopped');
    },
  };
  current = handle;
  synth.speak(utterance);
  return handle;
}
