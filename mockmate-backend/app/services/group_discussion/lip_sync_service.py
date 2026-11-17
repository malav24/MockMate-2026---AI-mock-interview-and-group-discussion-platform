"""
Lip-sync service — turns a spoken line into a timed viseme track.

1. Text → visemes. Each word is converted with English spelling rules into
   a sequence of visemes (mouth shapes, Oculus-style names):
       sil  PP(m b p)  FF(f v)  TH  DD(t d l n)  kk(k g)  CH(ch sh j)
       SS(s z)  nn  RR  aa  E  I  O  U
   Each viseme carries a relative duration weight (vowels last longer).

2. Timing.
   whisper   faster-whisper (the same model used for the student's speech)
             transcribes the generated agent audio with word timestamps,
             so every word's start/end is measured on the real audio.
   estimate  word times are spread over the measured audio duration in
             proportion to each word's viseme weight.
   browser   no server audio: words carry visemes but no times; the web
             app times them with the browser voice's word-boundary events.

The web app turns `words` into a viseme timeline and additionally drives
jaw opening from the live audio level, so the mouth follows the sound that
is actually playing.
"""
import logging
import re

from ...ai import speech
from ...config import get_settings

logger = logging.getLogger("mockmate.gd.lipsync")
settings = get_settings()

VOWEL_WEIGHT = 1.4
CONSONANT_WEIGHT = 0.8

# Longest patterns first.
PATTERNS: list[tuple[str, list[str]]] = [
    ("tion", ["CH", "E", "nn"]), ("sion", ["CH", "E", "nn"]), ("ough", ["O"]), ("augh", ["O"]),
    ("igh", ["aa", "I"]), ("eigh", ["E", "I"]), ("ture", ["CH", "RR"]),
    ("th", ["TH"]), ("sh", ["CH"]), ("ch", ["CH"]), ("ph", ["FF"]), ("wh", ["U"]), ("ck", ["kk"]),
    ("ng", ["nn"]), ("qu", ["kk", "U"]), ("oo", ["U"]), ("ee", ["I"]), ("ea", ["I"]), ("ie", ["I"]), ("eo", ["I", "O"]),
    ("ou", ["aa", "U"]), ("ow", ["O", "U"]), ("oi", ["O", "I"]), ("oy", ["O", "I"]), ("ai", ["E"]),
    ("ay", ["E"]), ("au", ["O"]), ("aw", ["O"]), ("oa", ["O"]), ("ue", ["U"]), ("ew", ["U"]),
    ("er", ["RR"]), ("ir", ["RR"]), ("ur", ["RR"]), ("ar", ["aa", "RR"]), ("or", ["O", "RR"]),
    ("ll", ["DD"]), ("ss", ["SS"]), ("tt", ["DD"]), ("pp", ["PP"]), ("mm", ["PP"]), ("nn", ["nn"]),
    ("ff", ["FF"]), ("dd", ["DD"]), ("bb", ["PP"]), ("gg", ["kk"]), ("cc", ["kk"]), ("zz", ["SS"]),
]
SINGLE = {
    "a": "aa", "e": "E", "i": "I", "o": "O", "u": "U", "y": "I",
    "b": "PP", "p": "PP", "m": "PP", "f": "FF", "v": "FF",
    "d": "DD", "t": "DD", "l": "DD", "n": "nn", "s": "SS", "z": "SS", "x": "kk",
    "k": "kk", "g": "kk", "q": "kk", "c": "kk", "j": "CH", "r": "RR", "w": "U",
}
VOWELS = {"aa", "E", "I", "O", "U"}
NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]


def _spell_numbers(word: str) -> str:
    return " ".join(NUMBER_WORDS[int(d)] for d in word if d.isdigit()) or word


def word_visemes(word: str) -> list[list]:
    """'people' → [['PP', 0.8], ['I', 1.4], ['PP', 0.8], ['DD', 0.8]]"""
    word = re.sub(r"[^a-z0-9]", "", word.lower())
    if any(ch.isdigit() for ch in word):
        return [v for part in _spell_numbers(word).split() for v in word_visemes(part)]
    if len(word) > 2 and word.endswith("e") and word[-2] not in "aeiouy":
        word = word[:-1]  # silent final e
    result: list[str] = []
    i = 0
    while i < len(word):
        for pattern, visemes in PATTERNS:
            if word.startswith(pattern, i):
                result += visemes
                i += len(pattern)
                break
        else:
            ch = word[i]
            if ch == "c" and i + 1 < len(word) and word[i + 1] in "eiy":
                result.append("SS")
            elif ch == "h":
                pass  # breathy: no distinct mouth shape
            elif ch == "y" and i == 0:
                result.append("I")
            elif ch in SINGLE:
                result.append(SINGLE[ch])
            i += 1
    # collapse repeats
    merged: list[str] = []
    for v in result:
        if not merged or merged[-1] != v:
            merged.append(v)
    return [[v, VOWEL_WEIGHT if v in VOWELS else CONSONANT_WEIGHT] for v in merged] or [["aa", 1.0]]


def split_words(text: str) -> list[str]:
    return re.findall(r"[A-Za-z0-9']+", text)


def _whisper_word_times(wav: bytes, text: str) -> list[dict] | None:
    if speech.model_status() != "ready":
        return None
    model = speech.load_model()
    if model is None:
        return None
    try:
        audio = speech.decode_audio(wav)
        segments, _ = model.transcribe(
            audio, language="en", beam_size=1, word_timestamps=True, vad_filter=False,
            initial_prompt=text[:200], condition_on_previous_text=False,
        )
        words = []
        for segment in segments:
            for w in segment.words or []:
                token = w.word.strip()
                if re.search(r"[A-Za-z0-9]", token):
                    words.append({"text": token, "start": round(w.start * 1000), "end": round(w.end * 1000)})
        return words or None
    except Exception as error:
        logger.warning("Whisper alignment failed, falling back to estimated timing: %s", error)
        return None


def _estimated_word_times(text: str, duration_ms: int) -> list[dict]:
    words = split_words(text)
    weights = [sum(w for _, w in word_visemes(word)) + 0.35 for word in words]  # +gap between words
    total = sum(weights) or 1
    lead, tail = 120, 180  # TTS audio has a little silence at both ends
    usable = max(1, duration_ms - lead - tail)
    t = lead
    out = []
    for word, weight in zip(words, weights):
        span = usable * weight / total
        out.append({"text": word, "start": round(t), "end": round(t + span * 0.88)})
        t += span
    return out


def build_track(text: str, wav: bytes | None, duration_ms: int | None) -> dict:
    """Returns {"method", "durationMs", "words": [{text, visemes, start?, end?}]}"""
    if wav is None:
        return {"method": "browser", "durationMs": None,
                "words": [{"text": w, "visemes": word_visemes(w)} for w in split_words(text)]}
    timed = None
    method = "estimated"
    if settings.gd_lipsync_alignment == "whisper":
        timed = _whisper_word_times(wav, text)
        if timed:
            method = "whisper-aligned"
    if not timed:
        timed = _estimated_word_times(text, duration_ms or 0)
    for word in timed:
        word["visemes"] = word_visemes(word["text"])
    return {"method": method, "durationMs": duration_ms, "words": timed}
