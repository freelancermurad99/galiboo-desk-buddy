export type RoboSoundKind =
  | 'happy'
  | 'playful'
  | 'affectionate'
  | 'surprised'
  | 'startled'
  | 'bounce'
  | 'recover'
  | 'waving'
  | 'dancing'
  | 'dazzled'
  | 'cozy'
  | 'shy'
  | 'searching'
  | 'galiboo_special';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  startFreq: number,
  endFreq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.06
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.02, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playRoboSound(kind: RoboSoundKind, enabled: boolean): void {
  if (!enabled) {
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }

  try {
    switch (kind) {
      case 'happy':
        playTone(ctx, 520, 780, 0, 0.11, 'sine', 0.055);
        playTone(ctx, 740, 1020, 0.09, 0.13, 'sine', 0.05);
        break;
      case 'playful':
        playTone(ctx, 640, 880, 0, 0.075, 'triangle', 0.045);
        playTone(ctx, 820, 620, 0.08, 0.075, 'triangle', 0.045);
        playTone(ctx, 700, 980, 0.16, 0.09, 'sine', 0.045);
        break;
      case 'affectionate':
        playTone(ctx, 440, 560, 0, 0.18, 'sine', 0.045);
        playTone(ctx, 560, 660, 0.15, 0.22, 'sine', 0.04);
        break;
      case 'surprised':
        playTone(ctx, 460, 920, 0, 0.12, 'sine', 0.05);
        break;
      case 'dazzled':
        playTone(ctx, 980, 540, 0, 0.11, 'triangle', 0.05);
        playTone(ctx, 880, 620, 0.11, 0.1, 'sine', 0.04);
        break;
      case 'cozy':
        playTone(ctx, 392, 329.6, 0, 0.22, 'sine', 0.038);
        playTone(ctx, 329.6, 261.6, 0.2, 0.26, 'sine', 0.035);
        break;
      case 'shy':
        playTone(ctx, 587, 740, 0, 0.1, 'sine', 0.042);
        playTone(ctx, 740, 659, 0.11, 0.14, 'sine', 0.04);
        break;
      case 'searching':
        playTone(ctx, 440, 580, 0, 0.16, 'sine', 0.04);
        playTone(ctx, 420, 560, 0.22, 0.16, 'sine', 0.038);
        break;
      case 'startled':
        playTone(ctx, 780, 420, 0, 0.14, 'triangle', 0.055);
        playTone(ctx, 520, 960, 0.08, 0.12, 'sine', 0.05);
        break;
      case 'bounce':
        playTone(ctx, 210, 95, 0, 0.12, 'sine', 0.065);
        playTone(ctx, 165, 110, 0.16, 0.08, 'sine', 0.035);
        break;
      case 'recover':
        playTone(ctx, 360, 580, 0, 0.15, 'sine', 0.045);
        playTone(ctx, 580, 740, 0.16, 0.14, 'sine', 0.045);
        break;
      case 'waving':
        playTone(ctx, 580, 860, 0, 0.1, 'sine', 0.05);
        playTone(ctx, 860, 1140, 0.11, 0.14, 'sine', 0.05);
        break;
      case 'dancing':
        playTone(ctx, 440, 554, 0, 0.09, 'triangle', 0.045);
        playTone(ctx, 554, 659, 0.12, 0.09, 'triangle', 0.045);
        playTone(ctx, 659, 880, 0.24, 0.12, 'sine', 0.05);
        break;
      case 'galiboo_special':
        // Signature 4-note ascending "Ga-li-boo!" melodic chime
        playTone(ctx, 523.25, 587.33, 0, 0.11, 'sine', 0.06);
        playTone(ctx, 659.25, 783.99, 0.1, 0.12, 'sine', 0.06);
        playTone(ctx, 783.99, 1046.5, 0.21, 0.18, 'sine', 0.065);
        playTone(ctx, 1046.5, 1318.5, 0.34, 0.26, 'triangle', 0.045);
        break;
    }
  } catch {
    // Ignore audio synthesis exceptions cleanly
  }
}
