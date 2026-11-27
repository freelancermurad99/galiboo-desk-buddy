# Changelog

All notable changes to **Galiboo** are documented in this file.

## [1.2.0] - 2026-11-27

### Added
- **Live Companion Status Strip (`src/core/companionMind.ts`, `src/components/CompanionStatus.tsx`)**: Added an OLED-native top status bar displaying Galiboo's live **Mood**, what it is currently **Seeing/Sensing**, and its contextual **Inner Thought** (toggleable in Settings, auto-hidden in Immersive Mode).
- **Idle Visor Desk Clock Mode (`RoboCharacter.tsx`, `StageControls.tsx`, `SettingsSheet.tsx`)**: When the screen stays idle for a configurable timeout (`Off / 15s / 20s / 45s`, default `20s`) — or instantly via the bottom-right Clock button or `C` key — Robo's visor smoothly transforms into a live glowing OLED digital clock (`HH:MM`, blinking colon, `AM/PM · DAY DATE`, seconds bar, peeking micro-brows, and gently ticking antenna) in both Full Robo and Minimal Face modes. Any tap, wave, voice call, or shake wakes Robo immediately.
- **10 Varied On-Device Camera Vision Reactions (`src/core/visionEngine.ts`, `src/hooks/useCameraVision.ts`)**: Expanded local camera analysis with ambient brightness & color warmth sensing plus 10 distinct reactions: Face Gaze Tracking, Peek-a-Boo Return (`happy`), User Stepped Away (`searching` with `?`), Close-Up Lean-In (`affectionate`), Hand Wave (`waving`), Sudden Fast Motion (`surprised`), Lively Multi-Zone Movement (`dancing`), Room Dark / Lens Covered (`cozy` with crescent moon), Sudden Bright Flash (`dazzled` with glare rays & shielding arm), Steady Eye Contact Staring Contest (`shy` playful wink), and Side Peek (`curious` mirror tilt), plus quick reaction preview buttons in Settings.

## [1.1.0] - 2026-11-27

### Added
- **Organic Multi-Stage Fall & Floor Push-Up Recovery (`src/core/physics.ts`)**: Upgraded shake/fall physics with anticipation hop (`startled`), parabolic drop with airborne stretch, deep 62°–78° side-tumble, double damped elastic floor bounces, curved-helmet resting rock, dizzy floor pause, lower-arm floor bracing push-up lift (`pushup`), and a puppy-style dust-off head/antenna shake (`shakeoff`) with independent `headLag`, articulated `armLeftAngle`/`armRightAngle`, and `feetKick`.
- **100% Local On-Device Camera Vision (`src/core/visionEngine.ts`, `src/hooks/useCameraVision.ts`)**: Added opt-in camera permission (`getUserMedia`) for mirrored face-centroid gaze tracking, peek-a-boo greeting (`face_appeared`), lean-in affectionate blush (`close_up`), and oscillating hand-wave greeting (`wave_detected`) using zero-dependency YCbCr skin-tone/motion math plus optional Chromium `FaceDetector`.
- **Microphone Audio & "Galiboo" Voice Wake-Word (`src/core/voiceCommands.ts`, `src/hooks/useVoiceAndAudio.ts`)**: Added opt-in microphone permission (`getUserMedia` + Web Audio `AnalyserNode` + `SpeechRecognition`) supporting fuzzy English & Bangla wake-word matching (`"Galiboo"`, `"গ্যালিবু"`, `"গালিবু"`, `"Robo"`), voice commands (`"Dance"`, `"Sleep"`, `"Love you"`, `"Shake"`, `"Hello"`), sharp clap surprise, and rhythmic music groove auto-dance.
- **Signature "Galiboo" Celebration (`galiboo_special`)**: Calling "Galiboo" (or pressing `G` / Settings button) triggers golden starlight eyes (`✦ ✦`), dual expanding antenna beacon rings, floating pixel stars, raised celebratory arms, an ascending 4-note `"Ga-li-boo!"` synth chime, and a subtle `"Galiboo ✦"` caption.
- **Unique OLED Delight Features**: Added continuous head-rub petting gesture (`>46px` stroke on head/eyes -> `affectionate`), 5 selectable OLED Glow Color themes (`Cyan`, `Mint`, `Amber`, `Rose`, `Ice`), local Companion Bond progression (`Curious` → `Friendly` → `Playful Buddy` → `Best Friend`), gentle ±3px/90s OLED burn-in pixel drift, live privacy quick-off pills when camera/mic are active, and stage shortcuts (`G`, `D`, `W`, `S`, `I`, `Esc`).

### Fixed
- Tightened `computeSafeBounds` horizontal travel cap on narrow mobile viewports (`390px`) to account for Robo's rotated antenna radius during 75° side tumbles, eliminating right/left edge clipping.

## [1.0.0] - 2026-11-27

### Added
- **Documentation Suite**: Created complete project documentation (`docs/PROJECT_OVERVIEW.md`, `docs/RESEARCH.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/FEATURE_SPECIFICATION.md`, `docs/ROADMAP.md`, `docs/TASKS.md`, `docs/TESTING.md`, `docs/USER_GUIDE.md`, `DEVELOPMENT_LOG.md`, `README.md`).
- **Pure Logic Core (`src/core/`)**: Implemented priority-based animation state machine (`stateMachine.ts`), gravity-compensated motion & tilt gaze detector (`motionDetector.ts`), bounded fall-bounce-recover physics engine (`physics.ts`), validated LocalStorage settings (`settings.ts`), procedural Web Audio synthesizer (`sound.ts`), and automated `node:test` unit suite (`core.test.ts`).
- **Articulated SVG Character (`RoboCharacter.tsx`)**: Built futuristic OLED Robo with independent head, visor, eyes, cheeks, mouth, antenna, body, arms, and hovering feet, plus seamless **Full Robo** and **Minimal Face** modes.
- **Touch, Motion & Idle Interactions**: Implemented randomized natural idle behaviors, sleepy drowsiness, `visibilitychange` pausing, region-aware touch/pointer reactions, long-press affection, rapid-tap giggles, stage gaze-following, `DeviceMotionEvent` / `DeviceOrientationEvent` hooks, and accessible Shake Simulator (`Test Shake` / `S`).
- **Minimal OLED Controls & Settings**: Built fading corner controls, UI-hidden **Immersive Mode** with safe reveal/Escape exit, Fullscreen API toggle, Screen Wake Lock support, and accessible Settings drawer (`SettingsSheet.tsx`).
- **Subpath-Safe Installable PWA**: Added relative-path `manifest.webmanifest`, versioned `sw.js` with offline shell fallback and cache cleanup, generated crisp PNG/maskable/Apple touch icons (`192`, `512`, `maskable-512`, `180`, `icon.svg`), in-app install UI (`usePWAInstall.ts`), `base: './'` Vite config, and `.github/workflows/deploy.yml` for GitHub Pages.

### Fixed
- Refined Immersive Mode notice wrapping on narrow mobile screens and cleared transient status immediately on exit.
- Centered Minimal Face Mode vertically at exact viewport midpoint and tuned subtle cheek contrast on pure `#000000` OLED black.
- Unified Robo's eye touch target across the full eye band so center-eye taps trigger the `surprised` reaction reliably.
