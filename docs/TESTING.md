# Galiboo — Testing Strategy & Results

## 1. Test Strategy

Galiboo uses a layered verification strategy designed to validate both pure mathematical/state logic and real rendered browser behavior:

1. **Automated Unit Tests (`node:test` via `tsx`)**: Fast, deterministic verification of the animation state machine, shake detector filtering/thresholds/cooldowns, fall-bounce-recovery physics bounds, and LocalStorage settings validation.
2. **Static Type & Build Verification**: TypeScript strict type-checking (`npm run lint` / `tsc --noEmit`), Vite production build (`npm run build`), and subpath path audit on `dist/`.
3. **Automated Browser Verification (Headless Chromium via Playwright CLI)**:
   - Functional interaction journeys (touch zones, long press, shake simulation, mode switching, sizing, persistence across reload, settings reset, immersive mode).
   - Visual inspection on both Desktop (`1440x900`) and Android Mobile (`390x844`) viewports.
   - Motion verification via `.webm` video capture of idle floating and the shake-fall-bounce-recover sequence.
   - PWA checks (manifest fetch & JSON validity, all 5 icon assets HTTP 200, Service Worker registration).
   - Console error & network request audit.
   - Accessibility checks (ARIA roles/labels, keyboard shortcuts, Escape key closure, touch target sizing $\ge 44\text{px}$).

---

## 2. Executed Test Matrix

| Category | Test Case | Method | Result |
| :--- | :--- | :--- | :---: |
| **Core Logic** | State priority & interruption protection | Unit (`node:test`) | **Passed** |
| **Core Logic** | Cooldown enforcement & sleepy wake-up | Unit (`node:test`) | **Passed** |
| **Core Logic** | Gravity-filtered shake threshold & sensitivity | Unit (`node:test`) | **Passed** |
| **Core Logic** | Fall-bounce-recover trajectory & viewport clamping | Unit (`node:test`) | **Passed** |
| **Core Logic** | Settings validation, clamping & corrupt storage recovery | Unit (`node:test`) | **Passed** |
| **Build & Types** | TypeScript strict type check (`tsc --noEmit`) | `lint_applet` | **Passed (0 errors)** |
| **Build & Types** | Vite production static bundle (`base: './'`) | `compile_applet` | **Passed** |
| **Functional** | App loads to `#000000` (`rgb(0, 0, 0)`) with Robo centered | Playwright | **Passed** |
| **Functional** | Full Robo ↔ Minimal Face mode switching | Playwright | **Passed** |
| **Functional** | Character size scaling (`1.25x`) & persistence across reload | Playwright | **Passed** |
| **Functional** | Touch zones (`head` → `happy`, `body` → `playful`, `eyes` → `surprised`, stage → `curious`) | Playwright | **Passed** |
| **Functional** | Long press (`520ms+`) → `affectionate` | Playwright | **Passed** |
| **Functional** | Shake sequence (`startled` → `falling` → `recovering` → `idle`) | Playwright + Video | **Passed** |
| **Functional** | Immersive mode chrome hide & immediate clean Escape exit | Playwright | **Passed** |
| **Functional** | Reset Settings restores Full Robo & defaults | Playwright | **Passed** |
| **PWA** | `manifest.webmanifest` valid JSON with relative `./` paths | Playwright | **Passed** |
| **PWA** | All icons (`icon.svg`, `192`, `512`, `maskable-512`, `apple-touch-icon`) return HTTP 200 | Playwright | **Passed** |
| **PWA** | Service Worker (`./sw.js`) registers cleanly with `./` scope | Playwright | **Passed** |
| **Deployment** | `dist/index.html` uses exclusively `./` relative paths for GitHub Pages subpath | Build Audit | **Passed** |
| **UI / Mobile** | Android portrait (`390x844`) & Desktop (`1440x900`), zero scroll overflow (`390/390`, `844/844`) | Playwright Screenshots | **Passed** |
| **Quality** | Zero browser console errors or warnings; zero failed network requests | Playwright | **Passed (0 errors)** |
| **v1.1.0 Physics** | Natural 62°–78° side tumble, floor push-up recovery & dust-off shake without mobile clipping | Unit + Playwright Video | **Passed** |
| **v1.1.0 Vision & Voice** | YCbCr skin-tone face centroid/wave math, English/Bangla `"Galiboo"` wake-word & clap/music RMS logic | Unit (`node:test`, 8/8) | **Passed** |
| **v1.1.0 Interactions** | `"Galiboo"` starlight celebration (`G`), Dance Groove (`D`), Wave (`W`), Continuous Head-Rub Petting (`affectionate`) | Playwright Screenshots | **Passed** |
| **v1.1.0 Themes & Settings** | 5 OLED glow themes (`Amber` reload persistence), Camera/Mic toggles, local Companion Bond | Playwright | **Passed** |

---

## 3. Bugs Discovered & Fixed During QA

1. **Toast Wrap & Stale Notice on Immersive Exit**: In Round 1 mobile testing (`390x844`), the immersive hint toast wrapped across 3 lines inside a `rounded-full` container and remained briefly visible after exiting with `Escape`. Fixed by switching to a compact `rounded-2xl max-w-[calc(100vw-2rem)]` toast with concise text and clearing `feedbackNotice` immediately upon exiting Immersive Mode.
2. **Minimal Face Vertical Alignment**: In Round 1 mobile capture, Minimal Face sat ~10px above mathematical viewport center. Adjusted the Minimal Face vertical offset (`translateY(38px)`) and subtle cheek luminance (`0.24`) for exact visual balance.
3. **Eye Zone Center Hit Gap**: In Round 2 automated testing, clicking the exact midpoint of `[data-zone="eyes"]` fell through the gap between the two separate left/right eye hit rectangles into `[data-zone="head"]`, producing `happy` instead of `surprised`. Fixed by unifying the transparent eye hit area into a single continuous eye-band rectangle (`x="80" y="100" width="120" height="46"`) and re-verified `afterEyesTap === "surprised"`.
4. **Mobile Edge Antenna Clipping During Deep Side-Tumble (v1.1.0)**: In v1.1.0 mobile (`390x844`) capture, rotating Robo ~75° sideways while translating `maxShiftX` horizontally caused the antenna orb to clip slightly past the right screen edge. Fixed by factoring Robo's rotated antenna radius into `computeSafeBounds` (`src/core/physics.ts`) and verified zero clipping on both left and right tumbles.

---

## 4. Known Testing Environment Limitations

- **Physical Smartphone Hardware (Sensors, Camera & Microphone)**: All browser tests ran in headless Linux Chromium (`390x844` mobile and `1280x800` / `1440x900` desktop). Physical webcam feeds, physical microphones (`SpeechRecognition` audio capture), phone accelerometers, OS-level Chrome Home Screen installation sheets, and OLED power draw cannot be physically exercised inside the headless container. All pure vision math (`visionEngine.ts`), voice/audio matching (`voiceCommands.ts`), motion math (`motionDetector.ts`), physics trajectories, UI reactions, and theme persistence were verified programmatically and visually; live camera eye-contact, hand waves, and spoken `"Galiboo"` wake-word should be tested on a real phone/laptop browser using the live preview URL.
- **GitHub Repository Push**: No authorized GitHub repository remote is attached to this sandbox; `.github/workflows/deploy.yml` and relative subpath build configuration (`base: './'`) are fully prepared and audited for instant GitHub Pages deployment once pushed.
