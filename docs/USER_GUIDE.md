# Galiboo — User Guide

Welcome to **Galiboo**, your quiet OLED digital companion featuring **Robo**.

---

## 1. Opening Galiboo

Open Galiboo in Chrome on Android (or any modern mobile/desktop browser). Robo immediately appears floating in pure `#000000` black—no sign-in, no clutter, no setup screens.

---

## 2. Interacting with Robo

Robo responds naturally to touch, mouse clicks, and keyboard input:

- **Tap Robo's head or antenna**: Robo beams happily and wags its antenna.
- **Tap Robo's eyes**: Robo gives a quick surprised flutter-blink.
- **Tap Robo's body**: Robo does a playful wiggle and waves its arms.
- **Tap anywhere on the dark background**: Robo glances curiously toward where you tapped.
- **Long-press Robo** (hold for ~0.5 seconds): Robo melts into an affectionate, blushing cozy expression.
- **Tap Robo rapidly (3+ times)**: Robo gets playfully dizzy and giggles.
- **Keyboard shortcuts (Desktop)**:
  - Focus Robo and press `Enter` or `Space` to say hi.
  - Press `S` to simulate a playful phone shake.
  - Press `I` to toggle Immersive Mode.
  - Press `Escape` to close Settings or exit Immersive Mode.

---

## 3. Switching Display Modes (Full Robo vs. Minimal Face)

Galiboo offers two forms of the same Robo character:

- **Full Robo Mode**: Shows Robo's full helmet, antenna, eyes, mouth, compact torso, arms, and hovering feet.
- **Minimal Face Mode**: Hides the robot chassis so only Robo's luminous cyan eyes, subtle cheeks, and expressive mouth float directly in pure OLED darkness.

**How to switch**:
- Tap the subtle **Mode** icon at the bottom-right corner, **or**
- Open **Settings** (gear icon) and select **Full Robo** or **Minimal Face**.

Your chosen mode is saved automatically on your device.

---

## 4. Enabling Motion Sensing & Shake Reactions

When motion sensing is active, shaking your phone causes Robo to jolt in surprise, tumble with playful bounce physics, and dust itself off back to idle. Gentle phone tilts also shift Robo's gaze.

1. Open **Settings** (bottom-right gear icon).
2. Ensure **Motion Reactions** is turned **On**.
3. On iOS Safari (or browsers requiring explicit permission), tap **Enable Motion Sensors** and approve the browser prompt.
4. Adjust the **Shake Sensitivity** slider (`1` = requires a vigorous shake, `10` = reacts to gentle shakes).
5. On a desktop computer or if you want to preview the animation anytime, tap **Test Shake** in Settings (or press `S`).

---

## 5. Customizing Settings

Tap the quiet gear icon at the bottom-right to open **Settings**:

- **Display Mode**: Switch between Full Robo and Minimal Face.
- **Character Size**: Scale Robo from `60%` to `140%` (plus a one-tap **Reset Size** option).
- **Motion Reactions & Sensitivity**: Toggle sensors, grant permission, tune threshold, or run **Test Shake**.
- **Sound Effects**: Toggle gentle synthesized robotic chirps (off by default for quiet environments, zero external audio files).
- **Keep Screen Awake**: Uses the Screen Wake Lock API (where supported) so Robo stays visible on a desk stand.
- **Fullscreen & Immersive Mode**: Enter distraction-free full-bleed OLED mode.
- **Install App**: Install Galiboo directly to your home screen or view platform instructions.
- **Reset Settings**: Restore all options to factory defaults.
- **Browser Capabilities**: Inspect real-time support for Motion Sensors, Fullscreen, Wake Lock, Service Worker, and Reduced Motion.

---

## 6. Using Fullscreen & Immersive Mode

- Tap the **Immersive** button in Settings (or press `I`) to hide all on-screen controls.
- If your browser supports it, you can also toggle **Fullscreen** for edge-to-edge display.
- **How to exit Immersive Mode**: Tap near the bottom-right corner (or press `Escape`) to briefly reveal the **Exit Immersive** button.

---

## 7. Installing Galiboo as a PWA (Android Chrome & iOS)

### Android Chrome (Recommended)
1. Open Galiboo in **Chrome for Android**.
2. Open **Settings** in Galiboo and tap **Install Galiboo** (when available), **or** tap Chrome's three-dot menu (`⋮`) → **Add to Home screen** / **Install app**.
3. Launch **Galiboo** from your home screen for a standalone, browser-bar-free OLED experience.

### iPhone / iPad (Safari)
1. Open Galiboo in **Safari**.
2. Tap the **Share** button in Safari's toolbar.
3. Scroll down and tap **Add to Home Screen**, then tap **Add**.

---

## 8. Offline Usage

After loading Galiboo once while online, the Service Worker automatically caches the app shell, scripts, styles, manifest, and icons. You can reopen Galiboo offline from your home screen and continue interacting with Robo seamlessly.

---

## 9. Troubleshooting

- **Motion shake isn't responding**: Make sure you're viewing over HTTPS (or localhost), **Motion Reactions** is enabled in Settings, and on iOS you tapped **Enable Motion Sensors**. Desktop computers generally do not have accelerometers—use **Test Shake** instead.
- **Fullscreen didn't activate**: iPhone Safari and some embedded preview iframes restrict native Fullscreen. Use **Immersive Mode** instead, which hides all interface chrome cleanly.
- **Screen still turns off**: Enable **Keep Screen Awake** in Settings (supported in Chrome/Edge/Safari 16.4+). Note that switching tabs releases wake lock until you return.
- **Animations look reduced**: Galiboo respects your operating system's **Reduce Motion** accessibility preference automatically.
