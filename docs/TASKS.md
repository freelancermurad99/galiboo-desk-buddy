# Galiboo — Development Task List

Statuses: `Pending` | `In Progress` | `Completed` | `Blocked`

---

## Stage 1 — Research & Documentation

### T-01: Pre-Implementation Technical Research
- **Description**: Research PWA subpath deployment, Android Chrome installability, `DeviceMotionEvent`/`DeviceOrientationEvent`, Fullscreen API, Screen Wake Lock API, OLED battery optimization, and SVG character animation.
- **Dependencies**: None
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: Findings, compatibility matrices, decisions, and limitations documented in `docs/RESEARCH.md`.
- **Testing Criteria**: Documentation review against official MDN/W3C specifications.

### T-02: Complete Project Documentation Suite
- **Description**: Create `docs/PROJECT_OVERVIEW.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/RESEARCH.md`, `docs/FEATURE_SPECIFICATION.md`, `docs/ROADMAP.md`, `docs/TASKS.md`, `docs/TESTING.md`, `docs/USER_GUIDE.md`, `CHANGELOG.md`, `DEVELOPMENT_LOG.md`, and `README.md`.
- **Dependencies**: T-01
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: All 11 required markdown documents exist with thorough, structured Phase 1 specifications and logs.
- **Testing Criteria**: Verified all files exist and match implementation paths.

---

## Stage 2 — Project Foundation & Pure Logic Core

### T-03: Foundation Configuration & OLED Shell
- **Description**: Configure `vite.config.ts` with `base: './'`, sync `index.html` meta/PWA tags, pure `#000000` background, safe-area support, reduced-motion CSS rules, and `metadata.json`.
- **Dependencies**: T-02
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: App loads on pure `#000000` background with zero external network calls and subpath-relative asset references.
- **Testing Criteria**: Verified `dist/index.html` uses `./` relative paths; verified `rgb(0, 0, 0)` computed background in Chromium.

### T-04: Pure Logic Core Modules & Unit Tests
- **Description**: Implement `src/core/stateMachine.ts`, `src/core/motionDetector.ts`, `src/core/physics.ts`, `src/core/settings.ts`, `src/core/sound.ts`, and comprehensive `node:test` unit tests (`src/core/core.test.ts`).
- **Dependencies**: T-03
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: Deterministic priority state machine, gravity-compensated shake detector, bounded fall-bounce-recover physics, validated LocalStorage settings, and Web Audio procedural chirps.
- **Testing Criteria**: `npx --yes tsx --test src/core/core.test.ts` — 7/7 tests passed.

---

## Stage 3 — Robo Character Design & Modes

### T-05: Articulated SVG Robo Component (Full & Minimal Face Modes)
- **Description**: Create `src/components/RoboCharacter.tsx` with individually controllable head, visor, eyes, pupils, eyelids, cheeks, mouth, antenna, body, arms, and feet, supporting smooth Full Robo / Minimal Face switching.
- **Dependencies**: T-04
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: Recognizable futuristic cute Robo silhouette with subtle cyan OLED lighting; Minimal Face preserves full expressiveness centered vertically on `#000000`.
- **Testing Criteria**: Visually verified in both modes at desktop (`1440x900`) and Android mobile (`390x844`) viewports with zero clipping.

---

## Stage 4 & 5 — Idle Animation & Touch Interactions

### T-06: Idle Behavior Scheduler & Touch/Pointer Interaction System
- **Description**: Wire natural idle blinking, glancing, floating, antenna movement, sleepy timeout, visibility pausing, and region-aware Pointer Events (head, eyes, body, antenna, stage gaze, long-press, rapid taps, keyboard interaction).
- **Dependencies**: T-05
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: Every touch region triggers its distinct reaction with cooldown gating and smooth return to idle; hidden tab pauses idle timers.
- **Testing Criteria**: Playwright verified `happy` (head), `playful` (body), `surprised` (eyes), `affectionate` (long press), and `curious` (stage tap).

---

## Stage 6 — Motion, Shake Detection & Physics

### T-07: Motion Sensor Hook & Shake-Fall-Bounce-Recover Sequence
- **Description**: Implement `src/hooks/useMotionSensors.ts` with `DeviceMotionEvent` / `DeviceOrientationEvent` listeners, iOS permission gesture handling, sensitivity tuning, tilt gaze, cleanup, and on-demand `requestAnimationFrame` physics loop driven by `physics.ts`.
- **Dependencies**: T-04, T-06
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: Shake triggers `startled` → `falling` → `recovering` → `idle` smoothly without viewport clipping or overlapping triggers; listeners clean up when disabled.
- **Testing Criteria**: Unit tests passed + Playwright `.webm` video and state progression confirmed `["startled", "falling", "recovering", "idle"]`.

---

## Stage 7 — Minimal UI, Settings, Immersive Mode & Wake Lock

### T-08: Unobtrusive Stage Controls, Settings Sheet & Immersive Mode
- **Description**: Build `src/components/StageControls.tsx`, `src/components/SettingsSheet.tsx`, and `src/hooks/useWakeLock.ts`. Include mode switch, size slider, motion toggle/sensitivity/permission/test-shake, sound toggle, wake lock, fullscreen/immersive mode, reset, and browser info.
- **Dependencies**: T-07
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: Main screen remains pure black and uncluttered; controls dim quietly; Immersive Mode hides all UI with safe tap/Escape exit; settings persist and reset cleanly.
- **Testing Criteria**: Playwright verified mode switch, scale `1.25` reload persistence, reset to defaults, and clean Immersive enter/Escape exit.

---

## Stage 8 & 9 — PWA, Icons, Offline & GitHub Pages

### T-09: PWA Icons, Manifest, Service Worker & Install UI
- **Description**: Generate crisp PNG icons (`192x192`, `512x512`, `512x512` maskable, `180x180` apple-touch-icon) + `icon.svg`; author subpath-safe `public/manifest.webmanifest` and versioned `public/sw.js`; wire `src/hooks/usePWAInstall.ts` and in-app install UI in Settings.
- **Dependencies**: T-08
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: Valid manifest with relative URLs; SW registers cleanly with `./` scope, caches assets, cleans old caches, and serves offline fallback; in-app install UI handles native prompt and platform guides.
- **Testing Criteria**: Verified HTTP 200 for manifest, SW, and all 5 icon assets; verified active Service Worker registration.

### T-10: GitHub Pages Subpath Deployment Workflow
- **Description**: Add `.github/workflows/deploy.yml` and validate `dist/` contains exclusively relative paths compatible with `https://<user>.github.io/<repo>/`.
- **Dependencies**: T-09
- **Priority**: Medium
- **Status**: Completed
- **Acceptance Criteria**: `npm run build` succeeds cleanly and audit confirms zero broken root-absolute links in `dist/index.html` and `dist/manifest.webmanifest`.
- **Testing Criteria**: Inspected `dist/index.html` — all asset, manifest, and icon URLs use `./` relative paths.

---

## Stage 10 & 11 — Verification, Critique, Bug Fixing & Handoff

### T-11: Automated Unit, Browser Visual & Functional QA
- **Description**: Run unit tests, `compile_applet`, `lint_applet`, and Playwright Chromium visual/functional verification across desktop (`1440x900`) and mobile (`390x844`), including video recording of animations and shake physics. Fix all identified defects.
- **Dependencies**: T-10
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: Zero console errors, zero broken assets, all journeys pass, visual inspection confirms sleek OLED minimalist presentation.
- **Testing Criteria**: Passed Round 1 & Round 2 visual/functional QA + post-fix re-verification.

### T-12: Final Documentation Sync & Delivery Package
- **Description**: Update `docs/TASKS.md`, `DEVELOPMENT_LOG.md`, `CHANGELOG.md`, `docs/TESTING.md`, and `README.md` with actual test results, fixed bugs, and verified preview URL.
- **Dependencies**: T-11
- **Priority**: High
- **Status**: Completed
- **Acceptance Criteria**: All docs accurately reflect verified state with zero false claims.
- **Testing Criteria**: Final audit of all required docs and preview server health.
