# Galiboo — Technical Architecture

## 1. Selected Technology Stack

- **Markup & Styling**: HTML5, CSS3, Tailwind CSS v4 (compiled cleanly at build time; zero runtime CSS-in-JS overhead).
- **Language & Modules**: TypeScript (ES2022 ES Modules) with zero-dependency pure logic core modules (`src/core/`).
- **UI Layer**: Lightweight React 19 functional components for clean declarative SVG composition and accessible settings sheet rendering.
- **Character Graphics**: Hand-crafted, articulated inline SVG (`RoboCharacter.tsx`) with independently addressable sub-groups (`head`, `visor`, `eyes`, `mouth`, `cheeks`, `antenna`, `body`, `arms`, `feet`).
- **Animation Engine**: Hybrid architecture:
  - Compositor-only CSS transitions & keyframes (`transform`, `opacity`) for ambient floating, gentle breathing, blinking, and expression morphing.
  - On-demand `requestAnimationFrame` physics driver **active only during physical impulse/fall/bounce/recovery sequences** and stopped completely once settled at idle (preserving battery).
- **Audio**: Procedural Web Audio API synthesizer (`src/core/sound.ts`) with zero external audio assets.
- **PWA & Offline**: Subpath-safe `public/manifest.webmanifest` + custom versioned Service Worker (`public/sw.js`) + crisp PNG/SVG icons (`public/icons/`).
- **Persistence**: `window.localStorage` with schema validation, clamping, and safe fallback (`src/core/settings.ts`).
- **Build & Static Hosting**: Vite static production build configured with `base: './'` for universal root and GitHub Pages repository-subpath compatibility.

---

## 2. Directory Structure

```text
/
├── index.html                      # Entry HTML with relative PWA/meta tags & #000000 background
├── vite.config.ts                  # Relative base ('./') build config for GitHub Pages subpath safety
├── public/
│   ├── manifest.webmanifest        # Relative-path Web App Manifest (Galiboo)
│   ├── sw.js                       # Versioned, subpath-aware Service Worker
│   └── icons/
│       ├── icon.svg                # Crisp Robo vector app icon
│       ├── icon-192.png            # Android standard icon (192x192)
│       ├── icon-512.png            # Android splash/install icon (512x512)
│       ├── icon-maskable-512.png   # Android adaptive maskable icon (512x512, safe-zone padded)
│       └── apple-touch-icon.png    # iOS Home Screen PNG icon (180x180)
├── src/
│   ├── main.tsx                    # App mount + subpath-safe Service Worker registration
│   ├── index.css                   # Pure OLED #000000 theme, safe areas, keyframe animations, reduced-motion
│   ├── App.tsx                     # Root stage, interaction orchestration, visibility/wake-lock/fullscreen
│   ├── core/                       # Zero-DOM pure logic modules (unit-tested with node:test)
│   │   ├── stateMachine.ts         # Priority-based character state machine & idle planner
│   │   ├── motionDetector.ts       # Gravity-compensated shake detection & tilt-to-gaze math
│   │   ├── physics.ts              # Fall, bounce, rotation, and spring-recovery physics engine
│   │   ├── settings.ts             # Persisted user preferences schema, clamping, LocalStorage I/O
│   │   ├── sound.ts                # Procedural Web Audio cute Robo chirps
│   │   └── *.test.ts               # Automated unit tests
│   ├── hooks/
│   │   ├── useMotionSensors.ts     # DeviceMotion / DeviceOrientation lifecycle & permission handling
│   │   ├── usePWAInstall.ts        # beforeinstallprompt, standalone detection, SW update & offline status
│   │   └── useWakeLock.ts          # Screen Wake Lock API with visibilitychange re-acquisition
│   └── components/
│       ├── RoboCharacter.tsx       # Articulated SVG Robo (Full Robo + Minimal Face modes)
│       ├── StageControls.tsx       # Unobtrusive corner controls & Immersive exit affordance
│       └── SettingsSheet.tsx       # Accessible minimal settings drawer & install guide
├── docs/                           # Complete project documentation suite
├── .github/workflows/deploy.yml    # Automated GitHub Pages deployment workflow
├── CHANGELOG.md
├── DEVELOPMENT_LOG.md
└── README.md
```

---

## 3. Character & Rendering Architecture

Robo is built as a single unified SVG (`viewBox="0 0 280 340"` in Full mode, dynamically cropped/framed smoothly when switching to Minimal Face mode without unmounting or switching characters):

- **Layer Hierarchy**:
  1. `robo-aura`: Ultra-subtle localized cyan ambient reflection under Robo (disabled in reduced-motion / dimmed in Minimal Face).
  2. `robo-feet`: Left & right hovering thruster pods with independent dangle/kick transforms.
  3. `robo-arms`: Left & right articulated rounded stubs capable of waving, bracing during a fall, and hugging/wiggling.
  4. `robo-body`: Compact rounded capsule torso with a minimalist cyan chest core indicator (breathes subtly, never gaudy).
  5. `robo-antenna`: Flexible spring stem and glowing cyan tip orb that wags on happiness, droops when sleepy, and vibrates on shake impact.
  6. `robo-head`: Smooth futuristic rounded-squircle helmet with dark OLED visor cavity (`#050911` with subtle specular rim).
  7. `robo-face` (shared core for both **Full Robo** and **Minimal Face** modes):
     - `robo-eyes`: Left & right luminous cyan OLED eyes (`#38BDF8` / `#7DD3FC`) supporting blinking (`scaleY`), directional gaze offsets (`x, y`), happy crescents, heart/affectionate eyes, wide startled rings, dizzy spirals/crosses, curious asymmetric tilt, and sleepy half-lids.
     - `robo-cheeks`: Soft blush ellipses that illuminate gently during happy or affectionate states.
     - `robo-mouth`: Morphing SVG path supporting neutral smile, beamed grin, surprised "O", wavy startled wobble, curious slant, sleepy tiny "o", and playful tongue/smile.

In **Minimal Face Mode**, the shell layers (`antenna`, `head-shell`, `body`, `arms`, `feet`, `visor-frame`) smoothly transition out (`opacity: 0; pointer-events: none`) while the facial group scales slightly up and centers cleanly on pure `#000000`, keeping the exact same character identity, expressions, touch reactions, and physics.

---

## 4. Animation State Machine (`src/core/stateMachine.ts`)

Every character reaction is governed by a deterministic finite state machine with explicit priorities to prevent overlapping or conflicting animations:

| State | Priority | Duration | Interruptible By | Return State |
| :--- | :---: | :---: | :--- | :--- |
| `idle` | 0 | ∞ | Any higher state | `idle` |
| `sleepy` | 1 | ∞ (until interaction) | Any interaction / motion | `idle` |
| `blink` | 2 | 190ms | Any state priority $\ge 3$ | `idle` |
| `curious` | 3 | 1600ms | Priority $\ge 4$ | `idle` |
| `happy` | 4 | 1500ms | Priority $\ge 5$ (or same after cooldown) | `idle` |
| `playful` | 4 | 1650ms | Priority $\ge 5$ | `idle` |
| `affectionate` | 5 | 2200ms | Priority $\ge 6$ | `idle` |
| `surprised` | 5 | 1200ms | Priority $\ge 6$ | `idle` |
| `startled` | 7 | 280ms | None (auto-chains to `falling`) | `falling` |
| `falling` | 8 | 1150ms | None (auto-chains to `recovering`) | `recovering` |
| `recovering` | 7 | 950ms | None (safely completes settle) | `idle` |

- **Idle Scheduler**: Runs only while state is `idle` and document is visible. Schedules randomized natural timers (blinking every 2.8–5.8s, subtle glances every 3.5–7s, rare curious head tilts, and entering `sleepy` after 45s of zero interaction).
- **Visibility Pause**: When `document.hidden` becomes `true`, all timers and `requestAnimationFrame` loops pause immediately and resume cleanly on return.

---

## 5. Shake Physics & Motion Pipeline

1. **Input**: `DeviceMotionEvent` (`acceleration` or gravity-filtered `accelerationIncludingGravity`) + optional gentle `DeviceOrientationEvent` tilt gaze (capped to small subtle eye/head parallax so it never induces motion sickness).
2. **Detection (`motionDetector.ts`)**:
   - Sensitivity slider (`1` low to `10` high) maps cleanly to acceleration threshold ($24\text{ m/s}^2$ down to $7.5\text{ m/s}^2$).
   - Requires sustained impulse (2 samples within 220ms or a single strong spike $> 1.45 \times \text{threshold}$) and respects a 2600ms cooldown.
3. **Physics Sequence (`physics.ts`)**:
   - **Phase 1 (`startled`, 0–280ms)**: Sudden upward jolt, wide startled eyes, rapid antenna shiver.
   - **Phase 2 (`falling`, 280–1430ms)**: Horizontal impulse in the shake direction, rotational tumble (`±28°–42°`), downward gravity arc bounded to stay safely inside the viewport (`maxDropY`), followed by two damped elastic floor bounces with squash-and-stretch impact.
   - **Phase 3 (`recovering`, 1430–2380ms)**: Damped spring uprighting back to `(0, 0, 0°)`, dizzy/relieved blink, quick antenna shake-off.
   - **Phase 4 (`idle`)**: Physics loop stops completely (`rAF` cancelled); Robo resumes gentle floating.

---

## 6. PWA, Offline & Subpath Deployment Architecture

- **Relative Asset Resolution**: `vite.config.ts` sets `base: './'`. `index.html` references `./manifest.webmanifest` and `./icons/...`.
- **Service Worker (`public/sw.js`)**:
  - `CACHE_NAME = 'galiboo-cache-v1'`
  - Resolves all precached paths relative to `self.registration.scope`.
  - **Navigation requests**: Network-first with immediate cache fallback to `./index.html` (ensuring offline launch always succeeds).
  - **Static assets (JS, CSS, SVG, PNG, manifest)**: Cache-first with background revalidation / dynamic caching of built hashed Vite assets on first load.
  - **Cache cleanup**: On `activate`, deletes any cache keys starting with `galiboo-cache-` that do not match `CACHE_NAME`.
  - **Updates**: Calls `self.skipWaiting()` and `self.clients.claim()` cleanly so new builds activate predictably.

---

## 7. Security, Privacy & Future Extensibility

- **Privacy**: Zero analytics, zero cookies, zero external font/image/API calls, zero camera/mic requests. Sensor readings are processed purely in ephemeral memory and discarded every frame.
- **Future Extensibility**:
  - Adding new characters (Phase 2+) only requires implementing the same `CharacterState` + `PhysicsTransform` prop contract.
  - Adding camera face/gesture detection (Phase 3) or audio reactivity (Phase 4) plugs directly into `stateMachine.dispatch(event)` without modifying character rendering or settings persistence.
