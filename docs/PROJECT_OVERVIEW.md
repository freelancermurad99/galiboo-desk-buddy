# Galiboo — Project Overview

## 1. Project Vision

**Galiboo** is an intimate, minimal digital creature that lives directly on a smartphone's pure-black OLED display (`#000000`). Rather than feeling like a conventional utility app, dashboard, or website, Galiboo turns the screen itself into a quiet living habitat for its first companion character, **Robo**.

When opened, the user sees almost nothing except Robo floating gently in true OLED darkness—blinking, glancing curiously around, responding to gentle touches, and tumbling playfully when the phone is shaken.

---

## 2. Purpose

Modern mobile interfaces are saturated with cards, feeds, badges, and notifications. Galiboo explores the opposite direction:

- **Calm ambient presence**: A charming companion that sits on a desk or bedside stand with minimal visual noise and maximum OLED power efficiency.
- **Tactile physicality**: Turning a phone's touchscreen and motion sensors into a playful, responsive toy-like interaction without requiring logins, servers, or internet access.
- **Extensible foundation**: Establishing a clean, modular character, state-machine, and sensor architecture so future phases can introduce camera awareness, sound reactions, and personality systems without rewriting the core app.

---

## 3. User Experience

- **Instant immersion**: Opens immediately to pure `#000000` black with Robo centered and alive. No splash modals, no onboarding walls, no permanent navigation bars.
- **Unobtrusive controls**: Minimal, low-contrast controls sit quietly at the bottom-right corner and gently dim during idle periods. In **Immersive Mode**, controls vanish entirely until the user taps a safe corner or presses `Escape`.
- **Two complementary forms**:
  - **Full Robo Mode**: The full articulated futuristic robot (head, visor, expressive eyes, animated mouth, springy antenna, compact torso, arms, and hovering feet).
  - **Minimal Face Mode**: Strips away the chassis so only Robo's expressive cyan-lit eyes, cheeks, and mouth float directly in pure OLED blackness—ideal for ultra-minimal desk or night-stand companionship.
- **Zero friction & zero tracking**: Works offline immediately after the first visit, stores preferences strictly on-device, and makes zero external telemetry or API calls.

---

## 4. Target Users

- Smartphone owners who enjoy digital companions, desk buddies, Tamagotchi-like ambient creatures, or minimalist OLED aesthetics.
- Android Chrome users looking for lightweight, installable offline-first PWAs.
- Desktop users who want an unobtrusive companion window or want to test and customize Robo via mouse and keyboard.

---

## 5. Target Devices

- **Primary target**: Android smartphones (especially AMOLED/OLED displays running Android Chrome in standalone PWA mode).
- **Secondary target**: Modern desktop browsers (Chrome, Edge, Firefox, Safari) and iOS Safari (with graceful fallbacks for iOS motion permission and manual Add to Home Screen instructions).

---

## 6. Core Features (Phase 1)

1. **Articulated SVG Robo Character**: Componentized SVG with individually controllable eyes, pupils, eyelids, mouth, cheeks, head, antenna, body, arms, and feet.
2. **Full Robo & Minimal Face Modes**: Instant switching between the complete character and minimal floating OLED face, persisted locally.
3. **Structured Idle Behavior**: Randomized natural blinking, multi-directional glancing, gentle hovering, antenna twitches, curious tilts, and sleepy drowsiness after extended inactivity.
4. **Touch & Pointer Interactions**: Region-aware reactions for tapping the head, eyes, body, antenna, or surrounding space, plus double-tap/rapid-tap and long-press affectionate reactions.
5. **Phone Shake & Motion Reactions**: `DeviceMotionEvent` and `DeviceOrientationEvent` support with permission button, adjustable sensitivity, cooldowns, physically inspired fall-bounce-recover sequence, and an accessible shake simulation trigger for desktop or unsupported devices.
6. **Priority-Based Animation State Machine**: Prevents conflicting animations with explicit priority rules, safe interruption, cooldowns, and automatic idle recovery.
7. **Minimal Settings Interface**: Unobtrusive slide-up sheet / side panel for display mode, character scale, motion sensitivity, optional synthesized sound effects, wake lock, fullscreen/immersive mode, PWA installation, reset, and browser capability info.
8. **Immersive & Fullscreen Support**: Fullscreen API integration with graceful fallback, temporary control reveal, and Screen Wake Lock support.
9. **Installable Offline-First PWA**: Subpath-safe Web App Manifest, versioned Service Worker with offline caching and cache cleanup, maskable & standard PNG icons, and in-app install UI.
10. **GitHub Pages Ready**: Fully static, relative-path compatible (`https://<user>.github.io/<repo>/`), with automated GitHub Actions deployment workflow.

---

## 7. Non-Goals (Phase 1)

- No backend server, cloud database, user accounts, or login flows.
- No camera access, facial recognition, or hand-gesture tracking (reserved for Phase 3).
- No microphone/voice recognition or external LLM/AI API calls (reserved for Phase 4/5).
- No social feeds, leaderboards, ads, analytics, or telemetry.

---

## 8. Project Constraints

- **Hosting**: Free static hosting (GitHub Pages subpath-compatible).
- **Privacy**: 100% client-side; no personal data collected; no remote tracking or external network dependencies.
- **Performance**: Minimal CPU/GPU/battery footprint on Android OLED devices; pauses background loops when tab is hidden (`visibilitychange`); respects `prefers-reduced-motion`.
- **Accessibility**: Full keyboard navigation, screen-reader labels, ARIA live feedback for actions/permissions, and generous touch target sizes ($\ge 44\text{px}$).

---

## 9. Success Criteria

- Opens cleanly to `#000000` with Robo centered, zero clipping, and zero console errors across mobile (`390x844`) and desktop (`1440x900`) viewports.
- All touch zones, long-press, double-tap, shake simulation, mode switching, sizing, immersive mode, and settings persistence pass automated unit and Playwright browser tests.
- Service Worker caches core assets cleanly and serves the app offline; manifest and icons meet Android Chrome PWA installability standards.
- All paths resolve relatively so deployment to a GitHub Pages repository subpath works without broken assets or service worker scope errors.

---

## 10. Future Vision

Galiboo's modular architecture is designed to grow through five phases: from Phase 1's tactile OLED Robo companion into richer physics and seasonal moods (Phase 2), on-device camera face/gesture awareness (Phase 3), local personality/sound/circadian rhythms (Phase 4), and optional local AI or Android-native live wallpaper / Always-On Display integration (Phase 5).
