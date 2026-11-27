export type VoiceCommandKind =
  | 'galiboo'
  | 'dance'
  | 'sleep'
  | 'love'
  | 'shake'
  | 'hello'
  | 'none';

export interface VoiceMatchResult {
  command: VoiceCommandKind;
  matchedPhrase: string | null;
}

export interface AudioActivityState {
  baselineRms: number;
  rhythmStreak: number;
  lastBeatAt: number;
  lastClapAt: number;
  lastDanceAt: number;
  lastListenAt: number;
}

export interface AudioEventResult {
  event: 'none' | 'clap' | 'music_groove' | 'voice_heard';
  level: number; // normalized 0..1
  nextState: AudioActivityState;
}

export function createAudioActivityState(): AudioActivityState {
  return {
    baselineRms: 0.015,
    rhythmStreak: 0,
    lastBeatAt: -Infinity,
    lastClapAt: -Infinity,
    lastDanceAt: -Infinity,
    lastListenAt: -Infinity,
  };
}

const GALIBOO_PATTERNS = [
  /\bgaliboo\b/i,
  /\bgalibu\b/i,
  /\bgali\s*boo\b/i,
  /\bgali\s*bu\b/i,
  /\bgalliboo\b/i,
  /\bgallibu\b/i,
  /\bgully\s*boo\b/i,
  /\bgalibo\b/i,
  /\bgali\s*bo\b/i,
  /\bcalibu\b/i,
  /\brobo\b/i,
  /গ্যালিবু/,
  /গালিবু/,
  /গালিবো/,
  /গ্যালিবো/,
  /রোবো/,
];

const DANCE_PATTERNS = [/\bdance\b/i, /\bparty\b/i, /\bgroove\b/i, /\bnacho\b/i, /\bnach\b/i, /নাচো/, /নাচ/];
const SLEEP_PATTERNS = [/\bsleep\b/i, /\bgood\s*night\b/i, /\bghumao\b/i, /\bghum\b/i, /ঘুমাও/, /ঘুম/];
const LOVE_PATTERNS = [
  /\blove\s*you\b/i,
  /\bcute\b/i,
  /\bsweet\b/i,
  /\bbhalobashi\b/i,
  /\bvalobashi\b/i,
  /ভালোবাসি/,
  /ভালবাসি/,
  /কিউট/,
];
const SHAKE_PATTERNS = [/\bfall\b/i, /\bshake\b/i, /\btumble\b/i, /\bpore\s*jao\b/i, /পড়ে\s*যাও/];
const HELLO_PATTERNS = [/\bhello\b/i, /\bhi\b/i, /\bhey\b/i, /\bsalam\b/i, /হ্যালো/, /হাই/];

export function matchVoiceCommand(transcript: string): VoiceMatchResult {
  const cleaned = transcript.trim();
  if (!cleaned) {
    return { command: 'none', matchedPhrase: null };
  }

  for (const re of GALIBOO_PATTERNS) {
    const match = cleaned.match(re);
    if (match) {
      return { command: 'galiboo', matchedPhrase: match[0] };
    }
  }

  for (const re of DANCE_PATTERNS) {
    const match = cleaned.match(re);
    if (match) return { command: 'dance', matchedPhrase: match[0] };
  }

  for (const re of SLEEP_PATTERNS) {
    const match = cleaned.match(re);
    if (match) return { command: 'sleep', matchedPhrase: match[0] };
  }

  for (const re of LOVE_PATTERNS) {
    const match = cleaned.match(re);
    if (match) return { command: 'love', matchedPhrase: match[0] };
  }

  for (const re of SHAKE_PATTERNS) {
    const match = cleaned.match(re);
    if (match) return { command: 'shake', matchedPhrase: match[0] };
  }

  for (const re of HELLO_PATTERNS) {
    const match = cleaned.match(re);
    if (match) return { command: 'hello', matchedPhrase: match[0] };
  }

  return { command: 'none', matchedPhrase: null };
}

/**
 * Pure acoustic energy analyzer: distinguishes sharp claps, rhythmic music/humming,
 * and gentle speaking using adaptive ambient noise baseline.
 */
export function evaluateAudioRms(
  state: AudioActivityState,
  rms: number,
  now: number
): AudioEventResult {
  const safeRms = Number.isFinite(rms) && rms >= 0 ? rms : 0;
  const next: AudioActivityState = { ...state };
  const level = Math.max(0, Math.min(1, safeRms * 4.5));

  // Slowly adapt background room noise floor (ignore huge spikes so baseline stays honest)
  if (safeRms < state.baselineRms * 2.2) {
    next.baselineRms = state.baselineRms * 0.92 + Math.max(0.008, safeRms) * 0.08;
  }

  const ratio = safeRms / Math.max(0.012, state.baselineRms);
  let event: AudioEventResult['event'] = 'none';

  // 1. Sharp loud clap / snap
  if (safeRms >= 0.19 && ratio >= 3.8 && now - state.lastClapAt >= 2600) {
    event = 'clap';
    next.lastClapAt = now;
    next.rhythmStreak = 0;
    return { event, level, nextState: next };
  }

  // 2. Rhythmic beats / music / humming (3+ moderate energy pulses within 2.4s)
  if (safeRms >= 0.065 && ratio >= 2.0) {
    if (now - state.lastBeatAt >= 260 && now - state.lastBeatAt <= 1100) {
      next.rhythmStreak = state.rhythmStreak + 1;
      next.lastBeatAt = now;
    } else if (now - state.lastBeatAt > 1100) {
      next.rhythmStreak = 1;
      next.lastBeatAt = now;
    }

    if (next.rhythmStreak >= 4 && now - state.lastDanceAt >= 4800) {
      event = 'music_groove';
      next.lastDanceAt = now;
      next.rhythmStreak = 0;
      return { event, level, nextState: next };
    }

    // Gentle voice / talking heard
    if (now - state.lastListenAt >= 3200) {
      event = 'voice_heard';
      next.lastListenAt = now;
    }
  } else if (now - state.lastBeatAt > 1500) {
    next.rhythmStreak = 0;
  }

  return { event, level, nextState: next };
}
