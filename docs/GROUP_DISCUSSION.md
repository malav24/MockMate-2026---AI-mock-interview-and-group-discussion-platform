# AI Group Discussion — module design

The Group Discussion (GD) module puts the student at a 3D conference table with three AI
participants — **AVA**, **LEO** and **MAX** — and an AI moderator, **MOD**. Everything else in
MockMate (accounts, dashboard, interview, quiz, history, reports) is unchanged; the module reuses
the existing Gemini client, Whisper pipeline, scoring system, auth and results storage.

```
React (features/group-discussion)                  FastAPI (app/)
──────────────────────────────────                 ─────────────────────────────────────────────
Setup ─▶ Start ─▶ immersive / normal layout         routers/group_discussions.py
  │                                                   │
  │  POST /next ────────────────────────────────────▶ services/group_discussion/discussion_service
  │                                                   │   agents/agent_orchestrator  (MOD)
  │                                                   │     ├─ turn_manager       who speaks next
  │                                                   │     ├─ conversation_memory shared context
  │                                                   │     └─ AvaAgent / LeoAgent / MaxAgent / ModModerator
  │                                                   │          └─ ai/gemini.py  (existing client)
  │                                                   │   speech_service    Gemini TTS, one voice per agent
  │  ◀── turn: text + voice URL + lip-sync track ──── │   lip_sync_service  visemes + Whisper word timing
  │  GET /audio  → Web Audio → talking head           │
  │  mic → MediaRecorder clip                         │
  │  POST /user-turns ──────────────────────────────▶ │   transcription_service → ai/speech.py (Whisper)
  │  POST /complete  ───────────────────────────────▶ │   evaluation_service   → ai/scoring.py (existing)
  ▼                                                   ▼
Summary + full report (/results/:id)              tables: group_discussions, group_discussion_turns, results
```

## 1. Agents (backend `app/agents/`)

| File | Class | Role | Voice (Gemini TTS) |
| --- | --- | --- | --- |
| `ava_agent.py` | `AvaAgent` | Discussion Facilitator — connects arguments, adds perspectives, brings the student in | Aoede, warm |
| `leo_agent.py` | `LeoAgent` | Analytical Thinker — structured reasoning, evidence, pros vs cons | Charon, measured |
| `max_agent.py` | `MaxAgent` | Critical Challenger — questions assumptions, counterarguments, respectful | Fenrir, assertive |
| `mod_moderator.py` | `ModModerator` | Moderator (not seated) — opens, invites, steers, concludes | Schedar, neutral |
| `agent_orchestrator.py` | `AgentOrchestrator` | MOD's coordination: plans the turn, builds shared context, calls the agent | — |
| `base_agent.py` | `BaseAgent` | Shared mechanics: prompt from shared context, Gemini JSON call, validation, length limits | — |

Each agent has its own system prompt, responsibilities (`task()` changes with the situation —
e.g. MAX challenges the latest claim, LEO answers a challenge, AVA bridges), temperature, word
limit, voice, and offline fallback. All agents read the same conversation memory: the transcript,
the points already made (so nobody repeats them) and the student's contributions.

**Turn management** (`turn_manager.py`): MOD opens → LEO frames the topic → MAX challenges →
AVA bridges, and so on; an agent never speaks twice in a row; after the student speaks, an agent
responds to the student specifically; if the student is quiet for 5 agent turns, MOD invites them
(at most 3 times); every 7 panel turns MOD steers to an uncovered aspect; with 40 s left (or the
turn budget spent) MOD concludes.

**Cost control:** at most `GD_MAX_AGENT_TURNS` (default 36, and 4 per minute of discussion)
agent turns, 45–70 words per turn, one Gemini text call and one TTS call per turn; TTS failures
switch to browser voices for two minutes instead of retrying every turn.

**One voice at a time:** the server holds a per-discussion lock while it produces a turn, keeps at
most one prefetched ("pending") turn, and the web app has a single audio channel. When the student
turns the mic on, the current agent stops and the prefetched turn is discarded.

## 2. Photographic talking participants

The three people are **the photographs from the reference image**, not 3D models or drawings:

1. Cropped from the reference image, upscaled 4× with an EDSR super-resolution network (OpenCV
   `dnn_superres`), background removed with the IS-Net segmentation model (`rembg`), edges
   de-fringed → `public/assets/group-discussion/{ava,leo,max}.png`.
2. Facial landmarks (68-point LBF model, OpenCV) measured the lip outline, eyes, brows, nose,
   chin and face outline of each photo; values were then checked by hand → `data/agentProfiles.js`.
3. `talking-head/photoFaceMaterial.js` is a WebGL shader that animates the photo by re-mapping
   its pixels (a 2D image-warping talking head):
   - **jaw and lips** — the lower lip, chin and jaw move down and the upper lip up, following each
     photo's curved lip lines; the opening shows the photo's own teeth/tongue where the photo has
     them (AVA, MAX) and a shaded mouth with upper teeth where it does not (LEO);
   - **lip shape** — corners narrow for O/U/W and widen for E/I/S;
   - **blinking**, **brow raises**, **head tilts / nods / turns** (fading across the neck), **breathing**.
4. One reusable component, `components/TalkingParticipant.jsx`, serves all three with their own
   profile; `hooks/useParticipantAnimation.js` gives idle, listening (turn towards the speaker,
   occasional nod) and speaking body language.

**Lip-sync:** `lip_sync_service.py` converts each line to visemes (15 mouth shapes) and times
them with Whisper word timestamps measured on the generated voice (or spreads them over the
measured audio length). In the browser (`hooks/useLipSync.js`) the viseme track sets the mouth
shape and the **live audio level of the playing voice** (Web Audio analyser) drives the jaw, so
the mouth closes in pauses and only the speaking participant's mouth moves.

### Honest limits of this approach, and the upgrade path

Image warping moves the existing pixels; it cannot invent new detail. Mouth interiors, large
head turns and hand gestures are therefore limited (hands do not move). It runs in real time on
any laptop with no GPU server, which is why it was chosen. Apps such as Stimuler use **neural
talking-head models** (e.g. audio-driven video generation) that synthesise new frames. To reach
that quality, these are the requirements:

| Option | What it needs |
| --- | --- |
| Self-hosted neural lip-sync (e.g. MuseTalk, LivePortrait, SadTalker, Wav2Lip) | An NVIDIA GPU server, the model weights (downloaded from Hugging Face), and a video endpoint that takes the agent's image + TTS audio and returns a clip; ~1–5 s extra latency per line |
| Hosted streaming avatar service | A paid account and API key for a real-time talking-photo provider; audio would be sent to that provider |

The frontend is ready for either: the speech clock in `services/talkingHeadService.js` already
synchronises one speaker with one audio stream, so a video clip can be played against the same
clock in place of the shader.

## 3. 3D conference table (`three/`)

`ConferenceTable.jsx` builds an extruded oval with a rounded (bevelled) edge and real thickness,
plus a pedestal; `TableMaterials.jsx` generates a walnut veneer texture and matching roughness map
in the browser (no download); the lacquered top uses a blurred planar reflection, so the room and
the participants reflect softly in the wood. `SceneLighting.jsx` (key light, shadows, a light-panel
environment for reflections, wall and floor) and `CameraController.jsx` (entrance dolly, framing
computed from the aspect ratio so faces are never cropped, gentle lean towards the speaker).

## 4. Voices, speech-to-text and layouts

- **TTS:** Gemini TTS through the existing `GEMINI_API_KEY` (server-side only). Without a key, or
  when TTS fails, the browser's own voices are used (a different voice per agent where the system
  has them) and lip-sync follows the voice's word-boundary events. If the browser has no voice,
  lines are shown as captions and the UI says so.
- **Whisper:** each contribution is recorded from mic-on until mic-off (or ~3 s of silence after
  speaking) and transcribed by the existing Whisper pipeline after it ends — near-real-time, not
  streaming. While speaking, the browser's speech recognition shows a labelled *live preview*.
  Every clip carries an id, so a retried upload cannot duplicate a transcript entry.
- **Layouts:** Start opens the immersive full-screen room; Esc or the exit icon switches to the
  normal layout (top bar, stage, transcript sidebar with timestamps). Both layouts share the same
  mounted 3D stage and session state, so the timer, agents and audio keep running.

## 5. End and evaluation

End Discussion asks for confirmation, stops the agents, audio and microphone, waits for pending
transcriptions, saves the discussion and creates a scorecard with MockMate's existing evaluation:
Content (Gemini, or the built-in scorer), Delivery (Whisper metrics), and — because a GD is
audio-only — a Presence section based on participation. The summary shows duration, speaking time,
contributions, communication and participation feedback, strengths and improvements. If the student
did not speak, nothing is scored.

## 6. Dependencies

| Needed for | Dependency | Status |
| --- | --- | --- |
| Agent reasoning | `GEMINI_API_KEY` in `mockmate-backend/.env` | Add your key; without it agents use built-in talking points |
| Agent voices | Same key (Gemini TTS); free-tier TTS quotas are small | Without it: browser voices |
| Lip-sync timing / your speech | Whisper (`faster-whisper`, already installed) | Downloads once on first run |
| Neural photo-real faces (optional upgrade) | GPU server + model weights, or a paid avatar API | Not included — see §2 |
