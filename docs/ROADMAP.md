# Galiboo — Product Roadmap

Galiboo is designed to evolve incrementally from a crisp, zero-dependency OLED companion into a deeply expressive multi-sensory creature—without needing to rewrite the core architecture.

---

## Phase 1: Core Robo OLED PWA (Current Release)
**Goal**: Deliver a polished, lightweight, offline-first, installable OLED companion featuring Robo.

- Articulated SVG Robo character with independent facial & body anatomy.
- **Full Robo Mode** and **Minimal Face Mode** with smooth transitions and local persistence.
- Natural randomized idle behaviors (blinking, looking around, gentle float, antenna movement, drowsiness).
- Region-aware touch/pointer interactions (head, eyes, body, antenna, long-press, rapid taps, stage gaze).
- Physically inspired shake-fall-bounce-recover sequence via `DeviceMotionEvent` + tilt gaze via `DeviceOrientationEvent` + accessible Shake Simulator.
- Priority-based animation state machine preventing overlapping animation conflicts.
- Minimal unobtrusive Settings sheet, Fullscreen / Immersive mode, Screen Wake Lock, optional Web Audio procedural chirps.
- Subpath-safe PWA (`manifest.webmanifest`, versioned `sw.js`, PNG + maskable icons, offline caching) and GitHub Pages deployment readiness.

---

## Phase 2: Advanced Physical Interaction & Expressive Depth
**Goal**: Deepen Robo's physical presence and micro-interactions.

- Continuous gravity physics when tilting the phone steeply (Robo slides gently along screen edges and peeks around corners).
- Drag-and-toss / pet-rubbing gesture recognition (stroking Robo's head continuously produces a cozy purring state).
- Custom OLED accent color presets (Cyan, Ice Blue, Soft Amber for night mode, Mint, Monochrome White).
- Time-of-day ambient awareness (subtle yawn in late evening, energetic morning stretch—100% local using device clock).
- Second unlockable character silhouette built on the same character rig interface.

---

## Phase 3: Optional On-Device Camera, Face & Gesture Awareness
**Goal**: Let Robo notice the user visually while preserving strict local privacy.

- Strictly opt-in camera permission with clear visual indicator when active.
- On-device lightweight face presence & head-position tracking (e.g., MediaPipe / WebAssembly local inference) so Robo looks directly at the user and smiles back.
- Simple hand-wave detection (waving at the phone makes Robo wave back).
- Automatic camera pause when hidden or on low battery.

---

## Phase 4: Companion Personality, Sound Reactivity & Contextual Behavior
**Goal**: Give Robo a charming evolving mood and subtle acoustic awareness.

- Strictly opt-in local ambient sound-level reactivity (startles slightly at sudden claps, bobs rhythmically to music beats—no audio recording or transmission).
- Local-only companion mood & affinity state (stored in IndexedDB/LocalStorage): Robo gradually warms up with frequent gentle care and gets playfully dramatic if neglected.
- Expanded procedural Web Audio vocabulary (chuckles, sleepy hums, curious beeps).

---

## Phase 5: Advanced AI Companion & Native Android Integration
**Goal**: Bridge web portability with deep OS-level presence.

- Optional plug-in conversational or local on-device WebGPU/Nano AI layer for contextual reactions (strictly opt-in, preserving zero-API offline core).
- Android Trusted Web Activity (TWA) packaging for Play Store / APK distribution.
- Native Android Live Wallpaper & Always-On Display (AOD) companion prototype with hardware-level OLED burn-in pixel shifting.
