# Galiboo — Development Log

Chronological engineering record of research, architecture, implementation, testing, bug fixes, and verification milestones.

---

## Entry 001 — Stage 1: Research, Architecture & Documentation
- **Date/Time**: 2026-11-27 01:48 PST
- **Task ID**: T-01, T-02
- **Task Description**: Conduct pre-implementation web standards research and create the complete Phase 1 documentation suite before writing application code.
- **Work Completed**:
  - Audited workspace environment (Vite 8, React 19, TypeScript, Tailwind CSS v4, Playwright CLI, `tsx`).
  - Researched official MDN/W3C guidance for `DeviceMotionEvent.requestPermission()`, `Screen Wake Lock API`, `Fullscreen API`, Android Chrome PWA installability, maskable icon safe zones, and GitHub Pages repository-subpath Service Worker scopes.
  - Authored all 11 required markdown documents and configured `metadata.json`.
- **Files Created**: `docs/PROJECT_OVERVIEW.md`, `docs/RESEARCH.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/FEATURE_SPECIFICATION.md`, `docs/ROADMAP.md`, `docs/TASKS.md`, `docs/TESTING.md`, `docs/USER_GUIDE.md`, `CHANGELOG.md`, `DEVELOPMENT_LOG.md`, `README.md`.
- **Files Modified**: `metadata.json`.
- **Testing Performed**: Documentation audit against all project requirements.
- **Test Result**: Passed.
- **Problems Encountered**: None.
- **Problems Fixed**: N/A.
- **Remaining Work**: Stages 2–11.
- **Next Step**: Implement foundation config, core modules, unit tests, UI components, and PWA assets.

---

## Entry 002 — Stages 2–9: Full Implementation, Unit Tests & PWA Build
- **Date/Time**: 2026-11-27 02:11 PST
- **Task ID**: T-03, T-04, T-05, T-06, T-07, T-08, T-09, T-10
- **Task Description**: Build pure logic core, articulated SVG Robo character, idle/touch/motion engines, minimal OLED controls, accessible Settings sheet, subpath-safe PWA manifest/SW/icons, and GitHub Pages workflow.
- **Work Completed**:
  - Configured `vite.config.ts` with `base: './'` and updated `index.html` with pure `#000000` OLED meta tags and relative manifest/icon paths.
  - Built decoupled core engines (`stateMachine.ts`, `motionDetector.ts`, `physics.ts`, `settings.ts`, `sound.ts`) and 7 comprehensive `node:test` unit tests (`core.test.ts`).
  - Built `RoboCharacter.tsx` (Full Robo + Minimal Face modes), `StageControls.tsx`, `SettingsSheet.tsx`, `useMotionSensors.ts`, `usePWAInstall.ts`, `useWakeLock.ts`, and `App.tsx`.
  - Generated crisp anti-aliased RGBA PNG icons (`192x192`, `512x512`, `512x512` maskable with safe-zone padding, `180x180` apple-touch-icon) alongside `icon.svg`, `manifest.webmanifest`, `sw.js`, and `.github/workflows/deploy.yml`.
- **Files Created**: `src/core/{stateMachine,motionDetector,physics,settings,sound,core.test}.ts`, `src/hooks/{useMotionSensors,usePWAInstall,useWakeLock}.ts`, `src/components/{RoboCharacter,StageControls,SettingsSheet}.tsx`, `public/manifest.webmanifest`, `public/sw.js`, `public/icons/{icon.svg,icon-192.png,icon-512.png,icon-maskable-512.png,apple-touch-icon.png}`, `.github/workflows/deploy.yml`.
- **Files Modified**: `vite.config.ts`, `index.html`, `src/index.css`, `src/App.tsx`, `src/main.tsx`.
- **Testing Performed**: Executed `npx --yes tsx --test src/core/core.test.ts`, `compile_applet`, `lint_applet`, and inspected `dist/index.html` relative asset paths.
- **Test Result**: Passed (7/7 unit tests, 0 TypeScript errors, clean build with `./` relative paths).
- **Problems Encountered**: None during compilation.
- **Problems Fixed**: N/A.
- **Remaining Work**: Live browser QA (Playwright desktop/mobile screenshots, video, E2E checks) and final documentation sync.
- **Next Step**: Execute Round 1 Playwright browser verification.

---

## Entry 003 — Stage 10 & 11: Browser Verification, Bug Fixes & Final Delivery
- **Date/Time**: 2026-11-27 02:21 PST
- **Task ID**: T-11, T-12
- **Task Description**: Visually and functionally verify Galiboo in headless Chromium across desktop (`1440x900`) and mobile (`390x844`), record animation video, fix discovered defects, re-verify, and finalize project documentation.
- **Work Completed**:
  - Round 1 Playwright verification captured desktop (`1440x900`), mobile (`390x844`) Full Robo, Minimal Face, Settings sheet, and `.webm` video of the shake-fall-bounce-recover sequence.
  - Fixed 3 defects discovered in Round 1 & Round 2 critique:
    1. Wrapped Immersive hint toast cleanly in `rounded-2xl` and cleared notice immediately upon exiting Immersive Mode.
    2. Centered Minimal Face vertically (`translateY(38px)`) and balanced subtle idle cheek luminance; replaced sparkle icon with purposeful wave icon on Test Shake.
    3. Unified Robo's eye hitbox across the full eye band (`x="80" y="100" width="120" height="46"`) after Round 2 caught center-eye clicks falling through to the head zone.
  - Re-verified post-edit compilation, TypeScript lint, unit tests, and automated browser assertions (`afterEyesTap === "surprised"`).
- **Files Modified**: `src/components/RoboCharacter.tsx`, `src/components/SettingsSheet.tsx`, `src/App.tsx`, `docs/TASKS.md`, `docs/TESTING.md`, `CHANGELOG.md`, `DEVELOPMENT_LOG.md`.
- **Testing Performed**: Unit tests (7/7), `compile_applet`, `lint_applet`, Playwright Chromium E2E assertions, console/network audit (0 errors, all PWA assets 200 OK, SW registered).
- **Test Result**: Passed completely after final code edit.
- **Problems Encountered**: Center-eye hit gap, mobile toast wrapping/lingering, slight Minimal Face vertical offset.
- **Problems Fixed**: All 3 fixed and verified.
- **Remaining Work**: None for Phase 1. Ready for user preview and optional GitHub Pages push.
- **Next Step**: Deliver final summary and verified preview URL.

---

## Entry 004 — v1.1.0: Natural Fall/Push-Up Physics, Local Camera & Mic Vision/Voice, "Galiboo" Signature & Unique OLED Features
- **Date/Time**: 2026-11-27 04:08 PST
- **Task ID**: T-13
- **Task Description**: Upgrade fall/recovery physics to feel genuinely organic, add opt-in local camera face/wave interaction and microphone/voice "Galiboo" wake-word celebration, add unique OLED companion features, verify via unit tests + Playwright video/screenshots, and report in Bengali.
- **Work Completed**:
  - Rebuilt `src/core/physics.ts` with 3-phase multi-stage motion (`jolt` → `tumble`/`impact`/`resting` → `pushup`/`shakeoff`) with 62°–78° side tumble, double bounce, articulated limb bracing, head inertia lag, and feet kick.
  - Created `src/core/visionEngine.ts` + `src/hooks/useCameraVision.ts` (100% local face gaze, peek-a-boo, lean-in blush, and hand-wave detection) and `src/core/voiceCommands.ts` + `src/hooks/useVoiceAndAudio.ts` (English/Bangla `"Galiboo"` wake-word, voice commands, clap detection, and music groove detection).
  - Upgraded `RoboCharacter.tsx`, `SettingsSheet.tsx`, `StageControls.tsx`, `sound.ts`, `settings.ts`, `stateMachine.ts`, `index.css`, and `App.tsx` with `galiboo_special` starlight celebration, `waving`, `dancing`, `listening`, continuous head-rub petting, 5 OLED color themes (`Cyan`/`Mint`/`Amber`/`Rose`/`Ice`), local Companion Bond tier, and ±3px/90s OLED burn-in pixel drift.
  - Caught and fixed mobile right-edge antenna clipping during 75° side tumble in `computeSafeBounds` during Playwright inspection.
- **Testing Performed**: `npx --yes tsx --test src/core/core.test.ts` (8/8 pass), `compile_applet`, `lint_applet` (0 errors), and Playwright Chromium verification on `390x844` & `1280x800` (uninterrupted fall/recovery `.webm` video, mid-tumble & mid-pushup captures, `G`/`D`/`W`, head-rub petting, Settings sheet, Amber theme persistence across reload, 0 console errors/warnings).
- **Test Result**: Passed completely after final edit.
- **Next Step**: Deliver concise Bengali report to the user.
