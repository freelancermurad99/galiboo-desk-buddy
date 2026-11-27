export type DisplayMode = 'full' | 'minimal';
export type AccentTheme = 'cyan' | 'mint' | 'amber' | 'rose' | 'ice';
export type ClockIdleSeconds = 0 | 15 | 20 | 45;

export interface AccentPalette {
  id: AccentTheme;
  label: string;
  primary: string;
  bright: string;
  deep: string;
  cheek: string;
}

export const ACCENT_PALETTES: Record<AccentTheme, AccentPalette> = {
  cyan: {
    id: 'cyan',
    label: 'Cyan',
    primary: '#38BDF8',
    bright: '#E0F2FE',
    deep: '#0284C7',
    cheek: '#FB7185',
  },
  mint: {
    id: 'mint',
    label: 'Mint',
    primary: '#34D399',
    bright: '#D1FAE5',
    deep: '#059669',
    cheek: '#F9A8D4',
  },
  amber: {
    id: 'amber',
    label: 'Amber',
    primary: '#FBBF24',
    bright: '#FEF3C7',
    deep: '#D97706',
    cheek: '#FB7185',
  },
  rose: {
    id: 'rose',
    label: 'Rose',
    primary: '#FB7185',
    bright: '#FFE4E6',
    deep: '#E11D48',
    cheek: '#FDA4AF',
  },
  ice: {
    id: 'ice',
    label: 'Ice',
    primary: '#E2E8F0',
    bright: '#FFFFFF',
    deep: '#64748B',
    cheek: '#93C5FD',
  },
};

export interface GalibooSettings {
  displayMode: DisplayMode;
  accentTheme: AccentTheme;
  scale: number; // 0.6 to 1.4
  motionEnabled: boolean;
  motionSensitivity: number; // 1 to 10
  cameraEnabled: boolean;
  micEnabled: boolean;
  soundEnabled: boolean;
  wakeLockEnabled: boolean;
  showStatusHud: boolean;
  clockIdleSeconds: ClockIdleSeconds;
  clock24Hour: boolean;
  bondPoints: number;
}

export const SETTINGS_STORAGE_KEY = 'galiboo:settings:v1';

export const DEFAULT_SETTINGS: GalibooSettings = {
  displayMode: 'full',
  accentTheme: 'cyan',
  scale: 1,
  motionEnabled: true,
  motionSensitivity: 5,
  cameraEnabled: false,
  micEnabled: false,
  soundEnabled: false,
  wakeLockEnabled: false,
  showStatusHud: true,
  clockIdleSeconds: 20,
  clock24Hour: false,
  bondPoints: 0,
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function getBondLevelLabel(points: number): string {
  if (points >= 40) return 'Best Friend';
  if (points >= 20) return 'Playful Buddy';
  if (points >= 8) return 'Friendly';
  return 'Curious';
}

const VALID_CLOCK_IDLE: ClockIdleSeconds[] = [0, 15, 20, 45];

export function sanitizeSettings(raw: unknown): GalibooSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }

  const candidate = raw as Record<string, unknown>;

  const displayMode: DisplayMode =
    candidate.displayMode === 'minimal' ? 'minimal' : 'full';

  const accentTheme: AccentTheme =
    typeof candidate.accentTheme === 'string' && candidate.accentTheme in ACCENT_PALETTES
      ? (candidate.accentTheme as AccentTheme)
      : DEFAULT_SETTINGS.accentTheme;

  const rawScale = typeof candidate.scale === 'number' ? candidate.scale : DEFAULT_SETTINGS.scale;
  const scale = Number.isFinite(rawScale)
    ? Number(Math.max(0.6, Math.min(1.4, rawScale)).toFixed(2))
    : DEFAULT_SETTINGS.scale;

  const motionEnabled =
    typeof candidate.motionEnabled === 'boolean'
      ? candidate.motionEnabled
      : DEFAULT_SETTINGS.motionEnabled;

  const rawSens =
    typeof candidate.motionSensitivity === 'number'
      ? candidate.motionSensitivity
      : DEFAULT_SETTINGS.motionSensitivity;
  const motionSensitivity = Number.isFinite(rawSens)
    ? Math.round(Math.max(1, Math.min(10, rawSens)))
    : DEFAULT_SETTINGS.motionSensitivity;

  const cameraEnabled =
    typeof candidate.cameraEnabled === 'boolean'
      ? candidate.cameraEnabled
      : DEFAULT_SETTINGS.cameraEnabled;

  const micEnabled =
    typeof candidate.micEnabled === 'boolean'
      ? candidate.micEnabled
      : DEFAULT_SETTINGS.micEnabled;

  const soundEnabled =
    typeof candidate.soundEnabled === 'boolean'
      ? candidate.soundEnabled
      : DEFAULT_SETTINGS.soundEnabled;

  const wakeLockEnabled =
    typeof candidate.wakeLockEnabled === 'boolean'
      ? candidate.wakeLockEnabled
      : DEFAULT_SETTINGS.wakeLockEnabled;

  const showStatusHud =
    typeof candidate.showStatusHud === 'boolean'
      ? candidate.showStatusHud
      : DEFAULT_SETTINGS.showStatusHud;

  const clockIdleSeconds: ClockIdleSeconds =
    typeof candidate.clockIdleSeconds === 'number' &&
    VALID_CLOCK_IDLE.includes(candidate.clockIdleSeconds as ClockIdleSeconds)
      ? (candidate.clockIdleSeconds as ClockIdleSeconds)
      : DEFAULT_SETTINGS.clockIdleSeconds;

  const clock24Hour =
    typeof candidate.clock24Hour === 'boolean'
      ? candidate.clock24Hour
      : DEFAULT_SETTINGS.clock24Hour;

  const rawBond = typeof candidate.bondPoints === 'number' ? candidate.bondPoints : 0;
  const bondPoints = Number.isFinite(rawBond) ? Math.max(0, Math.min(9999, Math.floor(rawBond))) : 0;

  return {
    displayMode,
    accentTheme,
    scale,
    motionEnabled,
    motionSensitivity,
    cameraEnabled,
    micEnabled,
    soundEnabled,
    wakeLockEnabled,
    showStatusHud,
    clockIdleSeconds,
    clock24Hour,
    bondPoints,
  };
}

export function loadSettings(storage?: StorageLike | null): GalibooSettings {
  if (!storage) {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizeSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(
  settings: GalibooSettings,
  storage?: StorageLike | null
): GalibooSettings {
  const sanitized = sanitizeSettings(settings);
  if (!storage) {
    return sanitized;
  }
  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or private-mode restriction errors safely
  }
  return sanitized;
}

export function resetSettings(storage?: StorageLike | null): GalibooSettings {
  if (storage) {
    try {
      storage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return { ...DEFAULT_SETTINGS };
}
