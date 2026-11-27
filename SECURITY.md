# Security & Privacy Policy

## Privacy-First Architecture

Galiboo is designed as a **100% client-side, static Progressive Web App**:
- Camera frames (`getUserMedia`) are sampled onto an offscreen in-memory canvas (`64x48`) and discarded immediately after pixel math completes.
- Microphone audio (`AnalyserNode`) is analyzed locally in memory; speech commands rely solely on the user's browser speech API when explicitly enabled.
- All settings and companion bond progress are stored strictly in browser `localStorage`.
- Camera and microphone tracks are released immediately when disabled or when the tab is hidden (`visibilitychange`).

## Reporting a Vulnerability

If you discover a security or privacy issue in Galiboo:
1. **Do not** disclose sensitive exploit details in a public issue before maintainers can review it.
2. Report it via GitHub's **Security Advisories** (*Security → Advisories → Report a vulnerability*) on the repository.
3. Include clear reproduction steps, affected browser/OS version, and any suggested mitigation.

We aim to acknowledge reports within 72 hours and ship fixes promptly.
