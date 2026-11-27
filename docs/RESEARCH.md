# Galiboo — Pre-Implementation Research

This document captures technical research conducted prior to building Galiboo, focusing on official web standards, Android Chrome compatibility, OLED efficiency, sensor permissions, and GitHub Pages subpath PWA deployment.

---

## 1. Research Questions

1. How do we make a PWA installable and offline-capable when deployed to a **GitHub Pages repository subpath** (`https://<user>.github.io/<repo>/`) without breaking root deployments?
2. How do `DeviceMotionEvent` and `DeviceOrientationEvent` behave across Android Chrome, iOS Safari, and desktop browsers, including permission models and false-positive shake filtering?
3. What is the most battery- and OLED-efficient rendering & animation architecture for an articulated cute robot on smartphones?
4. How do the **Fullscreen API**, **Screen Wake Lock API**, and **Page Visibility API** interact on Android Chrome and iOS Safari?
5. How can we provide subtle audio feedback without remote assets or large audio bundles?

---

## 2. Key Findings & Sources

### 2.1 GitHub Pages Subpath & PWA Scope
- **Finding**: Root-relative paths (`/sw.js`, `/manifest.webmanifest`, `/icons/icon-192.png`) break on GitHub Pages project sites (`https://username.github.io/repository-name/`) because they resolve against the domain root instead of the repository subpath.
- **Solution**:
  - Configure Vite with `base: './'` so all built JS/CSS references in `dist/index.html` are relative.
  - Reference `./manifest.webmanifest` in `index.html`.
  - Inside `manifest.webmanifest`, use relative values: `"id": "./"`, `"start_url": "./"`, `"scope": "./"`, and `"src": "./icons/..."`. Per the W3C Web App Manifest specification, relative URLs in a manifest resolve relative to the manifest's own URL.
  - Register the Service Worker via `navigator.serviceWorker.register('./sw.js', { scope: './' })`. Inside `sw.js`, resolve all precache URLs against `self.registration.scope` using `new URL(relPath, self.registration.scope).href`.
- **Sources**: MDN Web Docs (*Web App Manifests*, *Service Worker API*), W3C Web App Manifest spec, GitHub Pages documentation.

### 2.2 Android Chrome PWA Installability & Icons
- **Finding**: Chromium/Android Chrome requires:
  - Served over HTTPS (or `localhost`).
  - Valid Web App Manifest with `name`, `short_name` ($\le 12$ chars), `start_url`, `display: "standalone"` (or `"fullscreen"`), `icons` including at least `192x192` and `512x512` PNGs.
  - Separate `"purpose": "any"` and `"purpose": "maskable"` icon entries, with maskable artwork kept inside the inner 80% safe circle (10–15% padding on all sides) so Android adaptive icon masks never clip Robo's antenna or face.
  - iOS Safari requires a PNG `<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png">` (`180x180`), as WebKit ignores SVG apple-touch-icons and does not fire `beforeinstallprompt`.
- **Decision**: Ship dedicated `192x192`, `512x512`, `512x512` maskable (with generous 16% OLED black padding), `180x180` apple-touch-icon PNGs, plus `icon.svg`. Implement `beforeinstallprompt` capture with graceful Android/iOS/Desktop manual guidance when the prompt event isn't exposed.

### 2.3 Motion Sensors (`DeviceMotionEvent` & `DeviceOrientationEvent`)
- **Finding**:
  - **Android Chrome**: Exposes `DeviceMotionEvent` and `DeviceOrientationEvent` in secure contexts (HTTPS / localhost) without requiring `requestPermission()`, though users can disable sensors via site settings.
  - **iOS Safari (13+)**: Requires `DeviceMotionEvent.requestPermission()` (and `DeviceOrientationEvent.requestPermission()`) to be called **strictly inside a synchronous user-gesture click handler**.
  - **Desktop browsers**: `DeviceMotionEvent` may exist on `window`, yet never emit sensor events with non-null acceleration values.
  - **Shake detection accuracy**: Using raw `accelerationIncludingGravity` triggers falsely when tilting the phone slowly. Best practice is:
    1. Prefer `event.acceleration` (gravity-removed linear acceleration) when available and non-null.
    2. Fall back to `accelerationIncludingGravity` passed through a simple low-pass gravity estimator ($\alpha = 0.8$) to isolate linear acceleration.
    3. Require consecutive or windowed samples exceeding the sensitivity threshold plus a cooldown window (e.g., 2.4s) to prevent re-triggering during Robo's bounce/recovery.
- **Sources**: W3C DeviceOrientation Event Specification, MDN (*DeviceMotionEvent*, *DeviceOrientationEvent*).

### 2.4 OLED Display Design & Battery Efficiency
- **Finding**: On AMOLED/OLED panels, pure `#000000` pixels draw virtually zero power because individual subpixels switch completely off. Large glowing CSS `box-shadow` halos or full-screen `backdrop-filter` layers light up huge pixel regions and waste both GPU fill-rate and battery.
- **Solution**:
  - Pure `#000000` background everywhere on the main canvas.
  - Use crisp inline SVG vector shapes with subtle, localized cyan accents (`#38BDF8` / `#22D3EE`) and minimal SVG gradients—avoiding expensive `feGaussianBlur` filters on every frame.
  - Animate only compositor-friendly CSS/SVG transforms (`transform`, `opacity`) and pause idle timers + `requestAnimationFrame` physics loops immediately when `document.hidden === true` (`visibilitychange`).

### 2.5 Fullscreen API & Screen Wake Lock API
- **Finding**:
  - **Fullscreen API**: Supported on Android Chrome and desktop browsers via `document.documentElement.requestFullscreen()`. Not supported on iPhone Safari (only iPadOS/desktop). Must be initiated from a user gesture and always provide a graceful fallback (**Immersive Mode** hides all UI chrome cleanly even if native Fullscreen is unavailable or blocked inside an iframe).
  - **Screen Wake Lock API**: `navigator.wakeLock.request('screen')` prevents the OLED display from dimming while Robo sits on a desk. Per the W3C Screen Wake Lock spec, the browser automatically releases the lock when the page loses visibility; apps must re-acquire it on `visibilitychange` when visible again (if enabled by the user).
- **Sources**: MDN (*Fullscreen API*, *Screen Wake Lock API*, *Page Visibility API*).

### 2.6 Touch, Pointer Events & Accessibility
- **Finding**: Using unified **Pointer Events** (`onPointerDown`, `onPointerUp`, `onPointerCancel`) with `touch-action: manipulation` / `none` on the character surface eliminates 300ms click delays, avoids duplicate touch+mouse events, and handles mouse, touch, and stylus uniformly.
- **Accessibility**: Interactive SVG regions should be paired with accessible buttons or ARIA roles/labels, respect `@media (prefers-reduced-motion: reduce)`, and maintain $\ge 44\times 44\text{px}$ tap targets on all controls.

### 2.7 Zero-Asset Synthesized Sound (Web Audio API)
- **Finding**: Rather than shipping MP3/WAV files (which bloat cache size and add decode overhead), tiny procedural cute robot chirps (short sine/triangle pitch envelopes via `AudioContext`) take <1 KB of code, work 100% offline, and can be muted by default or toggled in Settings.

---

## 3. Alternatives Considered & Architectural Decisions

| Area | Options Evaluated | Decision | Rationale |
| :--- | :--- | :--- | :--- |
| **Rendering** | Canvas 2D, Three.js WebGL, Inline Component SVG | **Inline Component SVG** | Resolution-independent crispness on high-DPI Android OLED screens, individual part animation (eyes, mouth, antenna, arms, feet), tiny footprint, accessible hit targets, zero WebGL battery drain. |
| **App Architecture** | Plain HTML/JS vs. Existing Vite + TypeScript + React workspace | **Lightweight Modular TypeScript + React + Pure TS Core Engines** | Adapts cleanly to the container's Vite environment while keeping core logic (`stateMachine`, `motionDetector`, `physics`, `settings`, `sound`) in zero-dependency pure TypeScript modules that are unit-tested via `node:test` and produce a tiny static bundle with `base: './'`. |
| **PWA Service Worker** | `vite-plugin-pwa` vs. Custom Subpath-Safe `public/sw.js` | **Custom Subpath-Safe `public/sw.js` + `public/manifest.webmanifest`** | Zero extra npm dependencies, zero Vite 8 plugin incompatibility risk, explicit cache versioning/cleanup, guaranteed dynamic subpath resolution (`self.registration.scope`) for both `/` and `/<repo>/`. |
| **Fonts** | Google Fonts CDN vs. Local System Geometric Stack | **Zero-Request System Stack** | Preserves strict privacy ("no unnecessary network requests") and 100% offline reliability without external font fetches. |
| **Motion Testing** | Rely solely on hardware vs. Built-in Shake Simulator | **Real Sensors + Accessible Shake Test Trigger** | Allows immediate verification on desktop browsers, emulators, and devices with restricted sensors while supporting real `DeviceMotionEvent` / `DeviceOrientationEvent` on Android & iOS. |

---

## 4. Known Technical Limitations

1. **Desktop & Headless Browser Motion**: Desktop browsers do not provide real accelerometer hardware; shake reactions can be triggered via the "Test Shake" control or keyboard shortcut (`S`) and verified via synthetic `DeviceMotionEvent` dispatch in automated tests.
2. **Iframe Fullscreen Restrictions**: When previewed inside an embedded iframe without `allowfullscreen`, native Fullscreen may be declined by the browser; Galiboo gracefully falls back to UI-hidden **Immersive Mode** with clear user feedback.
3. **iOS Safari PWA & Motion**: iOS Safari does not emit `beforeinstallprompt` (manual Share → Add to Home Screen guidance is shown) and requires explicit user tap to grant `DeviceMotionEvent` permission.
4. **Always-On Display / Lock Screen**: Web PWAs cannot run on the native Android hardware lock screen; Screen Wake Lock is provided as the closest standard web capability while the app is open.
