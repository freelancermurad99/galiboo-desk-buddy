# Contributing to Galiboo

Thank you for your interest in contributing to **Galiboo**! We welcome improvements to Robo's animations, OLED accessibility, camera/voice interactions, physics, PWA reliability, and documentation.

## Guiding Principles

1. **Pure `#000000` OLED First**: Keep the main stage calm, uncluttered, and high-contrast. Avoid heavy background gradients or noisy dashboards.
2. **100% Local & Private**: Never introduce third-party analytics, remote telemetry, or cloud uploads for camera frames or microphone audio.
3. **Decoupled Pure Logic**: Keep math, state machines, vision/audio heuristics, and settings validation inside `src/core/` so they remain fast and unit-testable with `node:test`.
4. **GitHub Pages Subpath Compatibility**: Always use relative paths (`./`) for assets, icons, manifests, and Service Worker registration.

## Development Setup

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
npm run dev
```

## Verification Checklist Before Opening a PR

Run all checks locally and make sure they pass cleanly:

```bash
npm test      # Pure logic unit tests (node:test)
npm run lint  # TypeScript strict check (tsc --noEmit)
npm run build # Static Vite production build
```

If you modify animations or UI components:
- Verify both **Mobile portrait (`390x844`)** and **Desktop (`1280x800+`)** layouts have zero horizontal overflow.
- Respect `prefers-reduced-motion: reduce` for any new CSS keyframes or physics loops.
- Ensure interactive buttons maintain at least `44x44px` touch targets and visible keyboard focus rings.

## Pull Request Process

1. Fork the repository and create a descriptive feature branch (`feat/new-expression`, `fix/clock-alignment`).
2. Add or update unit tests in `src/core/core.test.ts` for any logic changes.
3. Update `CHANGELOG.md` and relevant docs if adding a user-facing feature.
4. Open a Pull Request using the repository PR template.
