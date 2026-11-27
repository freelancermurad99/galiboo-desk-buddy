export type RoboSoundKind =
  | 'happy'
  | 'angry'
  | 'pouting'
  | 'proud'
  | 'winking'
  | 'kiss'
  | 'sneezing'
  | 'yawning'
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
  | 'greeting'
  | 'rps_tick'
  | 'rps_win'
  | 'rps_lose'
  | 'galiboo_special';

let sharedAudioCtx: AudioContext | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;

function getAudioContext(): { ctx: AudioContext; destination: AudioNode } | null {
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
      sharedCompressor = sharedAudioCtx.createDynamicsCompressor();
      sharedCompressor.threshold.setValueAtTime(-14, sharedAudioCtx.currentTime);
      sharedCompressor.knee.setValueAtTime(18, sharedAudioCtx.currentTime);
      sharedCompressor.ratio.setValueAtTime(6, sharedAudioCtx.currentTime);
      sharedCompressor.attack.setValueAtTime(0.005, sharedAudioCtx.currentTime);
      sharedCompressor.release.setValueAtTime(0.12, sharedAudioCtx.currentTime);
      sharedCompressor.connect(sharedAudioCtx.destination);
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return {
    ctx: sharedAudioCtx,
    destination: sharedCompressor ?? sharedAudioCtx.destination,
  };
}

export function unlockAudioEngine(): void {
  getAudioContext();
}

function playTone(
  ctx: AudioContext,
  destination: AudioNode,
  startFreq: number,
  endFreq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.28
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.018, duration * 0.22));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Eilik / Vector-inspired emotive robo-gibberish synth sound effects.
 */
export function playRoboSound(kind: RoboSoundKind, enabled: boolean): void {
  if (!enabled) {
    return;
  }
  const audio = getAudioContext();
  if (!audio) {
    return;
  }
  const { ctx, destination } = audio;

  try {
    switch (kind) {
      case 'happy':
        // Cute "bi-boop!" chirp
        playTone(ctx, destination, 520, 840, 0, 0.11, 'triangle', 0.28);
        playTone(ctx, destination, 760, 1180, 0.1, 0.15, 'sine', 0.3);
        break;
      case 'angry':
        // Playful low "grr-boop!"
        playTone(ctx, destination, 240, 145, 0, 0.16, 'sawtooth', 0.22);
        playTone(ctx, destination, 195, 125, 0.15, 0.18, 'triangle', 0.26);
        break;
      case 'pouting':
        // Cute Eilik "hmph!" pout
        playTone(ctx, destination, 420, 260, 0, 0.13, 'triangle', 0.26);
        playTone(ctx, destination, 290, 210, 0.15, 0.18, 'sine', 0.24);
        break;
      case 'proud':
      case 'rps_win':
        // Triumphant "ta-da-daa!" fanfare
        playTone(ctx, destination, 523.25, 659.25, 0, 0.1, 'triangle', 0.28);
        playTone(ctx, destination, 659.25, 783.99, 0.1, 0.1, 'triangle', 0.28);
        playTone(ctx, destination, 783.99, 1046.5, 0.2, 0.22, 'sine', 0.32);
        break;
      case 'rps_lose':
        playTone(ctx, destination, 440, 349, 0, 0.14, 'triangle', 0.24);
        playTone(ctx, destination, 349, 261.6, 0.14, 0.22, 'sine', 0.24);
        break;
      case 'rps_tick':
        playTone(ctx, destination, 720, 880, 0, 0.08, 'sine', 0.24);
        break;
      case 'winking':
        playTone(ctx, destination, 680, 1020, 0, 0.09, 'sine', 0.26);
        break;
      case 'kiss':
        // Cute "mwah!" pop
        playTone(ctx, destination, 560, 960, 0, 0.08, 'sine', 0.28);
        playTone(ctx, destination, 920, 620, 0.09, 0.12, 'triangle', 0.24);
        break;
      case 'sneezing':
        // Cute "ah... choo!"
        playTone(ctx, destination, 380, 640, 0, 0.18, 'sine', 0.22);
        playTone(ctx, destination, 960, 320, 0.22, 0.14, 'sawtooth', 0.24);
        playTone(ctx, destination, 540, 680, 0.4, 0.09, 'sine', 0.2);
        break;
      case 'yawning':
        // Gentle descending "hwaaa..."
        playTone(ctx, destination, 460, 290, 0, 0.42, 'sine', 0.2);
        playTone(ctx, destination, 310, 240, 0.38, 0.28, 'sine', 0.18);
        break;
      case 'greeting':
        playTone(ctx, destination, 587.33, 783.99, 0, 0.12, 'sine', 0.28);
        playTone(ctx, destination, 783.99, 1046.5, 0.1, 0.16, 'triangle', 0.26);
        break;
      case 'playful':
        // Cute "whee-he-he!"
        playTone(ctx, destination, 640, 920, 0, 0.085, 'triangle', 0.26);
        playTone(ctx, destination, 840, 620, 0.09, 0.085, 'triangle', 0.26);
        playTone(ctx, destination, 700, 1080, 0.18, 0.12, 'sine', 0.28);
        break;
      case 'affectionate':
        playTone(ctx, destination, 440, 587, 0, 0.2, 'sine', 0.26);
        playTone(ctx, destination, 587, 740, 0.16, 0.24, 'triangle', 0.24);
        break;
      case 'surprised':
        playTone(ctx, destination, 460, 980, 0, 0.14, 'triangle', 0.3);
        break;
      case 'dazzled':
        playTone(ctx, destination, 980, 540, 0, 0.12, 'triangle', 0.26);
        playTone(ctx, destination, 880, 620, 0.11, 0.12, 'sine', 0.24);
        break;
      case 'cozy':
        playTone(ctx, destination, 392, 329.6, 0, 0.22, 'sine', 0.22);
        playTone(ctx, destination, 329.6, 261.6, 0.2, 0.26, 'sine', 0.2);
        break;
      case 'shy':
        playTone(ctx, destination, 587, 760, 0, 0.11, 'sine', 0.24);
        playTone(ctx, destination, 760, 659, 0.11, 0.16, 'sine', 0.24);
        break;
      case 'searching':
        playTone(ctx, destination, 440, 580, 0, 0.16, 'sine', 0.22);
        playTone(ctx, destination, 420, 560, 0.22, 0.16, 'sine', 0.22);
        break;
      case 'startled':
        playTone(ctx, destination, 780, 400, 0, 0.15, 'triangle', 0.3);
        playTone(ctx, destination, 520, 980, 0.08, 0.14, 'sine', 0.28);
        break;
      case 'bounce':
        playTone(ctx, destination, 210, 90, 0, 0.14, 'sine', 0.34);
        playTone(ctx, destination, 165, 105, 0.16, 0.1, 'sine', 0.24);
        break;
      case 'recover':
        playTone(ctx, destination, 360, 580, 0, 0.15, 'triangle', 0.26);
        playTone(ctx, destination, 580, 780, 0.16, 0.16, 'sine', 0.26);
        break;
      case 'waving':
        playTone(ctx, destination, 580, 880, 0, 0.11, 'triangle', 0.28);
        playTone(ctx, destination, 880, 1180, 0.11, 0.16, 'sine', 0.28);
        break;
      case 'dancing':
        playTone(ctx, destination, 440, 554, 0, 0.1, 'triangle', 0.26);
        playTone(ctx, destination, 554, 659, 0.12, 0.1, 'triangle', 0.26);
        playTone(ctx, destination, 659, 880, 0.24, 0.14, 'sine', 0.3);
        break;
      case 'galiboo_special':
        playTone(ctx, destination, 523.25, 587.33, 0, 0.12, 'triangle', 0.3);
        playTone(ctx, destination, 659.25, 783.99, 0.1, 0.13, 'triangle', 0.3);
        playTone(ctx, destination, 783.99, 1046.5, 0.21, 0.2, 'sine', 0.32);
        playTone(ctx, destination, 1046.5, 1318.5, 0.34, 0.28, 'triangle', 0.28);
        break;
    }
  } catch {
    // Ignore audio synthesis exceptions cleanly
  }
}

/**
 * Speaks a short greeting aloud using the browser's on-device Web Speech Synthesis API.
 */
export function speakRoboVoice(text: string, enabled: boolean): void {
  if (!enabled || !text.trim() || typeof window === 'undefined') {
    return;
  }
  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
    return;
  }

  try {
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.volume = 1;
    utter.rate = 1.02;
    utter.pitch = 1.15;
    synth.speak(utter);
  } catch {
    // Gracefully ignore speech synthesis blocks
  }
}
