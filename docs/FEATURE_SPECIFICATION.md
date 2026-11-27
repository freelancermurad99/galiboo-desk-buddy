# Galiboo — Phase 1 Feature Specification

This document defines every Phase 1 feature, its expected behavior, user interactions, implementation strategy, acceptance criteria, edge cases, and test requirements.

---

## F-01: Pure OLED Immersive Stage & Responsive Positioning

- **Purpose**: Provide an authentic OLED companion habitat without traditional web app chrome.
- **Expected Behavior**: Viewport background is strictly `#000000`. Robo is centered horizontally and vertically within `env(safe-area-inset-*)` boundaries, scaled responsively so it remains fully visible with generous margin for fall/bounce animations without clipping.
- **User Interaction**: Passive viewing; resizing window or rotating device re-centers automatically; optional "Reset Position & Scale" in Settings.
- **Implementation Strategy**: Full-viewport `100dvh` black flex container with `overflow-hidden`, `select-none`, safe-area padding, and CSS variable-driven scale factor clamped to viewport bounds.
- **Acceptance Criteria**:
  - Computed background color is `rgb(0, 0, 0)`.
  - Zero horizontal/vertical scrollbars on `390x844` and `1440x900`.
  - Robo remains unclipped during idle float and peak fall/bounce offsets.
- **Dependencies**: None.
- **Edge Cases**: Ultra-short landscape screens (`844x390`), notches/rounded corners, user scale set to max `1.4x`.
- **Testing Requirements**: Visual inspection on desktop and mobile viewports; bounding-box containment checks.

---

## F-02: Articulated Robo Character & Display Modes (Full Robo / Minimal Face)

- **Purpose**: Deliver a cute, recognizable futuristic robot with individually animated anatomy and an ultra-minimal OLED face mode.
- **Expected Behavior**:
  - **Full Robo Mode**: Displays rounded helmet head, dark visor, cyan expressive eyes with specular highlights, soft cheek glow, animated mouth, springy antenna with glowing orb, compact torso with cyan core, small arms, and hovering feet.
  - **Minimal Face Mode**: Hides shell/body/arms/feet/antenna so only the expressive eyes, cheeks, and mouth float on `#000000` black.
  - Switching modes is instant, smooth, and persists in `localStorage`.
- **User Interaction**: Toggle via quick corner mode button or Settings sheet segmented control.
- **Implementation Strategy**: Single unified `RoboCharacter.tsx` SVG component toggling shell group visibility and adjusting `viewBox`/framing smoothly.
- **Acceptance Criteria**:
  - Both modes render cleanly with crisp vector edges and distinct expressions.
  - Mode selection persists across full page reloads.
- **Dependencies**: F-01, F-07.
- **Edge Cases**: Switching modes mid-animation (e.g., while happy or falling) preserves animation continuity without visual glitching.
- **Testing Requirements**: DOM attribute verification (`data-display-mode`), screenshot verification of both modes, persistence test after reload.

---

## F-03: Natural Idle Behavior System

- **Purpose**: Make Robo feel genuinely alive while idle without distracting or mechanical loops.
- **Expected Behavior**: Robo gently floats, blinks at randomized intervals (2.8–5.8s), glances left/right/up/down, occasionally tilts curiously or wags its antenna, and gently becomes drowsy (`sleepy`) after 45 seconds without interaction.
- **User Interaction**: None required; any touch or shake wakes Robo immediately from `sleepy`.
- **Implementation Strategy**: State-machine-driven randomized timeouts in `App.tsx` backed by `src/core/stateMachine.ts`; automatically paused when `document.hidden === true`.
- **Acceptance Criteria**:
  - Animations never clash or pile up.
  - Reduced-motion preference disables bobbing and lowers glance amplitude while keeping gentle blinks.
- **Dependencies**: F-02, F-06.
- **Edge Cases**: Tab backgrounded for minutes (timers must pause and not fire a burst on foreground return).
- **Testing Requirements**: Unit tests for idle scheduling & sleepy transition; browser recording verifying smooth motion.

---

## F-04: Touch, Pointer & Keyboard Interactions

- **Purpose**: Give Robo playful, tactile responsiveness across touchscreens, mice, and keyboards.
- **Expected Behavior**:
  - **Tap Head / Antenna**: Happy smile, crescent eyes, joyful hop & antenna wag.
  - **Tap Eyes**: Quick double-blink / surprised flutter.
  - **Tap Body**: Playful side-to-side wiggle with waving arms.
  - **Long Press ($\ge 520\text{ms}$)**: Affectionate warm reaction (glowing cheeks, sweet eyes, gentle cozy sway).
  - **Rapid / Double Tap ($\ge 3$ taps within 1.4s)**: Funny playful giggling/dizzy reaction.
  - **Tap Outside Robo**: Robo glances curiously toward the tapped spot on screen.
- **User Interaction**: Single tap/click, long press, rapid tap, or keyboard activation (`Enter`/`Space` on Robo, `S` for shake test).
- **Implementation Strategy**: Unified Pointer Events (`onPointerDown`/`Up`/`Cancel`) with hit-zone tagging (`head`, `eyes`, `body`, `antenna`, `stage`), long-press timer, tap-streak counter, and cooldown enforcement.
- **Acceptance Criteria**:
  - Every region triggers its distinct reaction within $\le 150\text{ms}$ and cleanly returns to `idle`.
  - No duplicate mouse+touch firing on mobile.
- **Dependencies**: F-02, F-06.
- **Edge Cases**: Dragging finger away cancels long-press; rapid taps during `falling` are safely ignored by state priority.
- **Testing Requirements**: Unit tests for state transitions & cooldowns; Playwright interactive click & DOM state assertions.

---

## F-05: Phone Shake & Motion Reaction Sequence

- **Purpose**: Make Robo react physically and playfully when the user shakes or tilts their phone.
- **Expected Behavior**:
  1. Motion sensor detects shake exceeding user sensitivity threshold (or user triggers **Test Shake**).
  2. Robo jolts (`startled`), tumbles sideways with rotation and gravity (`falling`), hits the virtual floor with damped bounces, then springs upright, shakes off its antenna (`recovering`), and resumes `idle`.
  3. Subtle device tilt gently shifts Robo's gaze while idle.
- **User Interaction**: Enable motion sensing via explicit permission button in Settings; shake device; adjust sensitivity (1–10); toggle motion on/off; or click **Test Shake** / press `S`.
- **Implementation Strategy**: `src/core/motionDetector.ts` + `src/core/physics.ts` + `src/hooks/useMotionSensors.ts`. Supports `DeviceMotionEvent.requestPermission()` where present, automatic activation on Android Chrome, and graceful status reporting when unsupported.
- **Acceptance Criteria**:
  - Full 4-stage sequence (`startled` → `falling` → `recovering` → `idle`) executes smoothly without clipping or overlapping re-triggers.
  - Cooldown blocks duplicate triggers during the sequence.
  - Clean event listener teardown when disabled or unmounted.
- **Dependencies**: F-02, F-06, F-07.
- **Edge Cases**: iOS permission denied; desktop browsers lacking accelerometer; sudden orientation change; `prefers-reduced-motion` (replaces large tumble with gentle startled wobble).
- **Testing Requirements**: Unit tests for gravity filtering, threshold sensitivity, cooldowns, and physics bounds; Playwright test triggering shake simulation and verifying full state progression back to `idle`.

---

## F-06: Priority-Based Animation State Machine

- **Purpose**: Guarantee Robo never enters broken or overlapping animation states.
- **Expected Behavior**: Enforces priority hierarchy, valid transitions, cooldowns, and automatic return to `idle`.
- **Implementation Strategy**: Pure TypeScript module `src/core/stateMachine.ts`.
- **Acceptance Criteria**: 100% unit-test pass rate covering priorities, interruption blocking, cooldown gating, and forced fall-sequence chaining.
- **Dependencies**: None.

---

## F-07: Minimal Settings Interface & Local Persistence

- **Purpose**: Expose all configuration cleanly without cluttering the OLED main screen.
- **Expected Behavior**: Accessible bottom sheet (mobile) / side drawer (desktop) containing:
  - Display Mode (`Full Robo` / `Minimal Face`)
  - Character Size (`60%`–`140%`) + Reset Size
  - Motion Interaction On/Off + Motion Sensitivity (`1`–`10`) + Enable Motion Sensor Permission button + Test Shake button
  - Sound Effects On/Off (subtle procedural chirps)
  - Screen Wake Lock On/Off (where supported)
  - Fullscreen toggle & Immersive Mode toggle
  - Install Galiboo PWA action / platform instructions
  - Reset All Settings button
  - Browser Capabilities & Limitations info panel
- **Acceptance Criteria**:
  - Keyboard accessible (`Tab`, `Escape` closes sheet), focus managed, ARIA labeled.
  - All preferences persist across reloads and reset cleanly to defaults.
- **Dependencies**: `src/core/settings.ts`.

---

## F-08: Fullscreen, Immersive Mode & Screen Wake Lock

- **Purpose**: Maximize OLED immersion for desk or handheld companionship.
- **Expected Behavior**:
  - **Immersive Mode**: Hides all on-screen buttons. Tapping anywhere along the bottom edge (or pressing `Escape`) reveals a subtle temporary "Exit Immersive" control for 3.5 seconds.
  - **Fullscreen**: Requests native `requestFullscreen()` on user interaction; degrades gracefully with feedback if unsupported or restricted.
  - **Wake Lock**: Keeps screen awake when toggled on, auto-reacquiring after tab visibility changes.
- **Acceptance Criteria**: Clean entry/exit without trapping the user; Escape always exits.

---

## F-09: Installable Offline-First PWA & GitHub Pages Subpath Compatibility

- **Purpose**: Allow Android Chrome users to install Galiboo to their home screen and use it completely offline, hosted for free on GitHub Pages.
- **Expected Behavior**:
  - Valid relative `manifest.webmanifest` (`name: "Galiboo"`, `short_name: "Galiboo"`, `theme_color: "#000000"`, `background_color: "#000000"`, `display: "standalone"`, `orientation: "portrait-primary"`).
  - Real PNG icons (`192x192`, `512x512`, `512x512` maskable, `180x180` apple-touch-icon) + `icon.svg`.
  - Versioned `sw.js` with precaching, offline fallback, old-cache cleanup, and subpath-relative scope.
  - In-app install button handling `beforeinstallprompt` + fallback instructions for Android Chrome / iOS Safari / Desktop.
- **Acceptance Criteria**:
  - Manifest parses with 0 errors and all icon URLs return HTTP 200.
  - Service Worker registers cleanly without errors.
  - Built output contains zero hardcoded root-absolute asset paths that would break on `/<repo>/`.
