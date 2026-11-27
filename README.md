# Galiboo

**An immersive, pure-black `#000000` OLED interactive digital companion PWA featuring Robo.**

[![License: MIT](https://img.shields.io/badge/License-MIT-38BDF8.svg)](LICENSE)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline%20Ready-34D399.svg)](#install-as-a-pwa)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20On--Device-FBBF24.svg)](#privacy--local-first-architecture)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-E2E8F0.svg)](#deploy-to-github-pages)

Galiboo transforms any smartphone or desktop OLED screen into a quiet, living habitat for **Robo** — a lightweight articulated SVG companion that tracks your face locally, reacts to waves/lighting/movement, celebrates when you call **"Galiboo"**, tumbles and pushes itself back up with organic physics, tells time on its glowing visor when idle, and runs 100% offline with zero servers or tracking.

---

## Key Features

### Character & OLED Craftsmanship
- **Pure `#000000` OLED Canvas**: True pixel-off black stage with zero visual clutter, zero trackers, and ±3px/90s gentle pixel drift for OLED burn-in protection.
- **Full Robo & Minimal Face Modes**: Seamlessly toggle between the articulated full-body robot and a floating minimalist OLED face.
- **5 OLED Glow Color Themes**: `Cyan`, `Mint`, night-desk `Amber`, `Rose`, and `Ice` (persisted locally).
- **Live Companion Status Strip**: Optional compact OLED HUD showing Robo's live **Mood**, what it is currently **Seeing/Sensing**, and its contextual **Inner Thought** (auto-hidden in Immersive Mode).

### Idle Visor Desk Clock
- **Living Visor Clock**: After a configurable idle period (`Off / 15s / 20s / 45s`, default `20s`) — or instantly via the Clock button / `C` key — Robo's visor morphs into a glowing OLED digital clock (`HH:MM`, blinking colon, `AM/PM · DAY DATE`, sleek seconds bar, peeking micro-brows, and softly ticking pendulum antenna) in both Full Robo and Minimal Face modes.
- **Instant Wake**: Any tap, camera wave, voice call, or phone shake immediately wakes Robo back up.

### 100% On-Device Camera Vision (10 Distinct Reactions)
Opt-in local webcam/front-camera processing (`getUserMedia` + pure YCbCr/luma/motion pixel math + optional Chromium `FaceDetector` — **zero frames ever leave your device**):
1. **Face Gaze Tracking**: Robo's eyes smoothly follow your face left, right, up, and down.
2. **Dark Room / Lens Covered (`Cozy Night`)**: Relaxed crescent eyes and glowing moon (`☾`).
3. **Sudden Bright Light / Flash (`Dazzled`)**: Golden `> <` glare squint, shielding raised arm, and sun rays.
4. **Hand Wave (`Friendly`)**: Enthusiastic right-arm wave greeting.
5. **Steady Eye Contact (`Shy & Playful`)**: Playful staring-contest wink (`<`) with rosy blush.
6. **Stepped Out of View (`Looking for You`)**: Scans left & right searching with a floating `?`.
7. **Lean In Close (`Adoring`)**: Glowing heart eyes (`♥ ♥`) and warm blush.
8. **Side Peek (`Curious`)**: Mirror head-tilt toward the side you peek from.
9. **Sudden Fast Motion (`Surprised`)**: Wide-eyed pop jump.
10. **Lively Multi-Zone Movement (`Grooving`)**: Robo dances along with floating music notes (`♪ ♫`).

### Microphone, Voice Commands & "Galiboo" Signature Reaction
- **Call `"Galiboo"`** (supports English & Bangla variants: `"Galiboo"`, `"Galibu"`, `"গ্যালিবু"`, `"গালিবু"`, `"Robo"` — or press `G` / Settings button) to trigger Robo's signature celebration: golden starlight eyes (`✦ ✦`), dual expanding antenna beacon rings, floating pixel stars, raised celebratory arms, an ascending 4-note `"Ga-li-boo!"` Web Audio chime, and a subtle `Galiboo ✦` whisper.
- **Voice Commands**: `"Dance"` / `"নাচো"`, `"Sleep"` / `"ঘুমাও"`, `"Love you"` / `"ভালোবাসি"`, `"Shake"` / `"পড়ে যাও"`, `"Hello"`.
- **Ambient Audio**: Sharp hand claps trigger a startled jump; rhythmic music triggers automatic Dance Groove mode.

### Natural Touch, Petting & Organic Fall/Push-Up Physics
- **Tactile Zones & Petting**: Tap Robo's head, eyes, body, antenna, or dark stage; long-press or gently **rub Robo's head** (`>46px` stroke) for heart-eye affection; rapid-tap for giggles.
- **Organic Shake / Fall & Floor Push-Up Recovery**: Gravity-filtered `DeviceMotionEvent` shake detection triggers a multi-stage physics sequence — startled anticipation hop → parabolic drop → **62°–78° side tumble** → double damped elastic floor bounces → dizzy pause → **lower-arm floor-braced push-up lift** → puppy-style dust-off head & antenna shake.
- **Local Companion Bond**: Interactions gently grow your local bond tier (`Curious` → `Friendly` → `Playful Buddy` → `Best Friend`).

---

## Controls & Keyboard Shortcuts

| Action / Key | Effect |
| :--- | :--- |
| **Tap Head / Eyes / Body** | Happy / Surprised / Playful reactions |
| **Rub Head or Long-Press** | Affectionate heart-eyes (`♥ ♥`) |
| **Tap Dark Stage** | Robo glances curiously where you tapped |
| **`G`** | Trigger signature **"Galiboo"** starlight celebration |
| **`C`** | Toggle **Visor Desk Clock** mode |
| **`D`** | Trigger **Dance Groove** mode |
| **`W`** | Trigger friendly **Wave** |
| **`S`** | Trigger natural **Fall & Push-Up Recovery** |
| **`I`** / **`Esc`** | Enter / Exit UI-hidden **Immersive Mode** |

---

## Privacy & Local-First Architecture

- **Zero Backend / Zero Cloud AI Calls**: All camera vision (`src/core/visionEngine.ts`), acoustic RMS audio (`src/core/voiceCommands.ts`), motion physics (`src/core/physics.ts`), Web Audio synthesis (`src/core/sound.ts`), and settings/bond storage (`localStorage`) run 100% locally inside your browser.
- **Explicit Opt-In & Live Kill Switches**: Camera and microphone are off by default, pause/release tracks automatically when backgrounded (`visibilitychange`), and display one-tap privacy stop indicators whenever active.

---

## Tech Stack

- **React 19 + TypeScript + Vite 8 + Tailwind CSS v4**
- **Zero-Dependency Pure Logic Core (`src/core/`)** tested with Node's built-in `node:test`
- **Inline Articulated SVG** + GPU compositor CSS animations + bounded `requestAnimationFrame` physics
- **Web Platform APIs**: Pointer Events, `getUserMedia`, `FaceDetector` (optional), Web Audio `AnalyserNode` + Oscillator synth, `SpeechRecognition`, `DeviceMotionEvent`, `DeviceOrientationEvent`, Screen Wake Lock, Fullscreen, Page Visibility, Service Worker & Web App Manifest

---

## Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Start development server on http://localhost:3000
npm run dev
```

### Run Tests, Type-Check & Production Build

```bash
npm test          # Runs node:test core unit tests (src/core/core.test.ts)
npm run lint      # Strict TypeScript check (tsc --noEmit)
npm run build     # Builds subpath-safe static bundle into dist/
```

---

## Deploy to GitHub Pages

Galiboo uses relative paths (`base: './'` on build, `./manifest.webmanifest`, `./sw.js`, `./icons/*`) so it deploys out-of-the-box to both root domains and repository subpaths (`https://<username>.github.io/<repo-name>/`):

1. Push this repository to GitHub on the `main` branch.
2. Go to **Repository Settings → Pages** and set **Source** to **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` automatically installs, builds `dist/`, and publishes to GitHub Pages.

---

## Install as a PWA

- **Android Chrome**: Visit your HTTPS URL → open **Settings** → tap **Install Galiboo** (or Chrome menu `⋮` → *Install app*).
- **iOS Safari**: Tap **Share** → **Add to Home Screen**.
- **Desktop Chrome / Edge**: Click the install icon in the address bar.

---

## Project Structure

```text
.
├── .github/                  # GitHub Actions Pages deploy + Issue/PR templates
├── docs/                     # Architecture, feature spec, roadmap, testing & user guide
├── public/                   # PWA manifest, Service Worker (sw.js), PNG/SVG icons
├── src/
│   ├── components/           # RoboCharacter SVG, CompanionStatus HUD, StageControls, SettingsSheet
│   ├── core/                 # Pure unit-tested engines (stateMachine, physics, vision, voice, mind, settings, sound)
│   ├── hooks/                # Camera vision, voice/audio, motion sensors, wake lock, PWA install
│   ├── App.tsx               # Stage orchestration & interaction routing
│   └── index.css             # Tailwind v4 + GPU-only OLED animations
├── CHANGELOG.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── LICENSE
└── SECURITY.md
```

---

## Contributing & Documentation

Contributions, bug reports, and new expressive animations are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request.

Additional project documentation is available in [`docs/`](docs/):
- [Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Feature Specification](docs/FEATURE_SPECIFICATION.md)
- [Testing Strategy & Results](docs/TESTING.md)
- [User Guide](docs/USER_GUIDE.md)
- [Changelog](CHANGELOG.md)

---

## License

Released under the [MIT License](LICENSE).
