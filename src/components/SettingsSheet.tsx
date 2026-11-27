import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Clock,
  Download,
  Flame,
  Gamepad2,
  Mic,
  Moon,
  Music,
  RotateCcw,
  Search,
  Smartphone,
  Smile,
  Sparkles,
  Star,
  Sun,
  Timer,
  UserPlus,
  Waves,
  X,
} from 'lucide-react';
import type { FaceProfile } from '../core/faceProfiles';
import {
  ACCENT_PALETTES,
  getBondLevelLabel,
  type AccentTheme,
  type ClockIdleSeconds,
  type GalibooSettings,
} from '../core/settings';
import type { VisionEventKind } from '../core/visionEngine';
import type { CameraStatus, VisionAiMode } from '../hooks/useCameraVision';
import type { MotionPermissionState } from '../hooks/useMotionSensors';
import type { MicStatus } from '../hooks/useVoiceAndAudio';

interface SettingsSheetProps {
  open: boolean;
  settings: GalibooSettings;
  isClockMode: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  immersiveMode: boolean;
  motionSupported: boolean;
  motionRequiresPermission: boolean;
  motionPermission: MotionPermissionState;
  motionHasData: boolean;
  cameraSupported: boolean;
  cameraStatus: CameraStatus;
  visionAiMode: VisionAiMode;
  faceVisible: boolean;
  cameraSceneSummary: string | null;
  faceProfiles: FaceProfile[];
  recognizedName: string | null;
  focusActive: boolean;
  micSupported: boolean;
  speechSupported: boolean;
  micStatus: MicStatus;
  lastHeardWord: string | null;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  reducedMotion: boolean;
  canPromptInstall: boolean;
  isInstalled: boolean;
  platform: 'android' | 'ios' | 'desktop';
  isOnline: boolean;
  swStatus: 'unsupported' | 'registering' | 'ready' | 'error';
  onClose: () => void;
  onUpdateSettings: (patch: Partial<GalibooSettings>) => void;
  onResetSettings: () => void;
  onRequestMotionPermission: () => void;
  onToggleCamera: () => void;
  onToggleMic: () => void;
  onToggleClockMode: () => void;
  onStartRpsGame: () => void;
  onToggleFocusTimer: () => void;
  onSaveFaceProfile: (name: string) => void;
  onRemoveFaceProfile: (id: string) => void;
  onPreviewVisionEvent: (event: Exclude<VisionEventKind, 'none'>) => void;
  onTestShake: () => void;
  onCallGaliboo: () => void;
  onTriggerDance: () => void;
  onToggleFullscreen: () => void;
  onEnterImmersive: () => void;
  onInstallPWA: () => void;
}

const ACCENT_ORDER: AccentTheme[] = ['cyan', 'mint', 'amber', 'rose', 'ice'];
const CLOCK_IDLE_OPTIONS: Array<{ value: ClockIdleSeconds; label: string }> = [
  { value: 0, label: 'Off' },
  { value: 15, label: '15s' },
  { value: 20, label: '20s' },
  { value: 45, label: '45s' },
];

function getMotionStatusLabel(
  supported: boolean,
  enabled: boolean,
  permission: MotionPermissionState,
  hasData: boolean
): string {
  if (!supported) return 'Not available in this browser';
  if (!enabled) return 'Paused';
  if (permission === 'prompt') return 'Tap Enable to authorize motion';
  if (permission === 'denied') return 'Permission denied in browser';
  if (hasData || permission === 'active') return 'Active';
  return 'Ready — shake phone or use Test Shake';
}

function getCameraStatusLabel(
  supported: boolean,
  status: CameraStatus,
  faceVisible: boolean,
  sceneSummary: string | null
): string {
  if (!supported || status === 'unsupported') return 'Camera API unavailable';
  if (status === 'requesting') return 'Requesting camera permission...';
  if (status === 'denied') return 'Camera permission denied';
  if (status === 'active') {
    if (sceneSummary) return `Active — ${sceneSummary}`;
    return faceVisible ? 'Active — following your face' : 'Active — watching for face, light & waves';
  }
  return 'Off — face tracking, waves, flash, dark room & peek-a-boo';
}

function getMicStatusLabel(
  supported: boolean,
  speechSupported: boolean,
  status: MicStatus,
  lastHeard: string | null
): string {
  if (!supported || status === 'unsupported') return 'Microphone API unavailable';
  if (status === 'requesting') return 'Requesting microphone permission...';
  if (status === 'denied') return 'Microphone permission denied';
  if (status === 'active') {
    if (lastHeard) return `Listening · heard "${lastHeard}"`;
    return speechSupported
      ? 'Listening for "Galiboo", music & claps'
      : 'Listening for claps & music (voice words unavailable)';
  }
  return 'Off — enable to call "Galiboo", clap, or play music';
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  settings,
  isClockMode,
  isFullscreen,
  fullscreenSupported,
  immersiveMode,
  motionSupported,
  motionRequiresPermission,
  motionPermission,
  motionHasData,
  cameraSupported,
  cameraStatus,
  visionAiMode,
  faceVisible,
  cameraSceneSummary,
  faceProfiles,
  recognizedName,
  focusActive,
  micSupported,
  speechSupported,
  micStatus,
  lastHeardWord,
  wakeLockSupported,
  wakeLockActive,
  reducedMotion,
  canPromptInstall,
  isInstalled,
  platform,
  isOnline,
  swStatus,
  onClose,
  onUpdateSettings,
  onResetSettings,
  onRequestMotionPermission,
  onToggleCamera,
  onToggleMic,
  onToggleClockMode,
  onStartRpsGame,
  onToggleFocusTimer,
  onSaveFaceProfile,
  onRemoveFaceProfile,
  onPreviewVisionEvent,
  onTestShake,
  onCallGaliboo,
  onTriggerDance,
  onToggleFullscreen,
  onEnterImmersive,
  onInstallPWA,
}) => {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [faceNameInput, setFaceNameInput] = useState('');

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const sizePercent = Math.round(settings.scale * 100);
  const bondLabel = getBondLevelLabel(settings.bondPoints);
  const motionLabel = getMotionStatusLabel(
    motionSupported,
    settings.motionEnabled,
    motionPermission,
    motionHasData
  );
  const cameraLabel = getCameraStatusLabel(
    cameraSupported,
    cameraStatus,
    faceVisible,
    cameraSceneSummary
  );
  const micLabel = getMicStatusLabel(micSupported, speechSupported, micStatus, lastHeardWord);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="galiboo-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-h-[88dvh] sm:max-h-full sm:w-[410px] overflow-y-auto rounded-t-3xl sm:rounded-none sm:rounded-l-3xl border-t sm:border-t-0 sm:border-l border-white/10 bg-[#0A0E14] text-slate-100 safe-sheet-bottom">
        {/* Mobile grab affordance */}
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="h-1 w-10 rounded-full bg-white/15" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#0A0E14]/95 px-6 py-4 backdrop-blur-sm">
          <div>
            <h2 id="galiboo-settings-title" className="text-lg font-semibold tracking-tight text-white">
              Galiboo Settings
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Robo · {bondLabel}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-11 w-11 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-6 space-y-8">
          {/* 1. Display & OLED Light Theme */}
          <section className="space-y-4">
            <h3 className="text-sm font-medium text-slate-300">Character Display</h3>

            <div
              className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/60 p-1.5 border border-white/10"
              role="group"
              aria-label="Character display mode"
            >
              <button
                type="button"
                aria-pressed={settings.displayMode === 'full'}
                onClick={() => onUpdateSettings({ displayMode: 'full' })}
                className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  settings.displayMode === 'full'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Full Robo
              </button>
              <button
                type="button"
                aria-pressed={settings.displayMode === 'minimal'}
                onClick={() => onUpdateSettings({ displayMode: 'minimal' })}
                className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  settings.displayMode === 'minimal'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Minimal Face
              </button>
            </div>

            {/* OLED Accent Color Selector */}
            <div className="space-y-2 pt-1">
              <span className="block text-sm text-slate-200">OLED Glow Color</span>
              <div className="grid grid-cols-5 gap-2" role="group" aria-label="OLED glow color theme">
                {ACCENT_ORDER.map((id) => {
                  const p = ACCENT_PALETTES[id];
                  const active = settings.accentTheme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ accentTheme: id })}
                      className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                        active
                          ? 'border-white/40 bg-white/10 text-white'
                          : 'border-white/10 bg-black/50 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: p.primary }}
                        aria-hidden="true"
                      />
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="robo-size-slider" className="text-slate-200">
                  Character Size
                </label>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs tabular-nums text-sky-300">
                    {sizePercent}%
                  </span>
                  {settings.scale !== 1 && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ scale: 1 })}
                      className="text-xs text-slate-400 underline underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <input
                id="robo-size-slider"
                type="range"
                min="0.6"
                max="1.4"
                step="0.05"
                value={settings.scale}
                onChange={(e) => onUpdateSettings({ scale: Number(e.target.value) })}
                className="oled-slider w-full h-11"
              />
            </div>

            {/* Live Mood, Seeing & Thinking HUD toggle */}
            <div className="flex items-center justify-between min-h-[44px] pt-1">
              <div>
                <p className="text-sm text-slate-200">Show Mood & Thought Status</p>
                <p className="text-xs text-slate-400">Displays what Robo sees, thinks & feels</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showStatusHud}
                aria-label="Toggle mood and thought status bar"
                onClick={() => onUpdateSettings({ showStatusHud: !settings.showStatusHud })}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  settings.showStatusHud ? 'bg-sky-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    settings.showStatusHud ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Idle Visor Desk Clock settings */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-200">Idle Visor Desk Clock</p>
                  <p className="text-xs text-slate-400">Shows live clock on Robo’s face when idle</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onToggleClockMode();
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isClockMode ? 'Wake Up' : 'Show Now'}</span>
                </button>
              </div>

              <div
                className="grid grid-cols-4 gap-1.5"
                role="group"
                aria-label="Idle visor clock timeout"
              >
                {CLOCK_IDLE_OPTIONS.map((opt) => {
                  const active = settings.clockIdleSeconds === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ clockIdleSeconds: opt.value })}
                      className={`min-h-[40px] rounded-lg border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                        active
                          ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
                          : 'border-white/10 bg-black/50 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between min-h-[40px]">
                <span className="text-xs text-slate-400">24-Hour Clock Format</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.clock24Hour}
                  aria-label="Toggle 24-hour clock format"
                  onClick={() => onUpdateSettings({ clock24Hour: !settings.clock24Hour })}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    settings.clock24Hour ? 'bg-sky-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.clock24Hour ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          <hr className="border-white/10" />

          {/* 2. Camera Vision & Voice / Mic Wake Word */}
          <section className="space-y-4">
            <h3 className="text-sm font-medium text-slate-300">Camera Vision & Voice</h3>

            {/* Camera Vision Toggle */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-slate-200">Camera Face & Wave Vision</p>
                <p className="text-xs text-slate-400 mt-0.5">{cameraLabel}</p>
              </div>
              <button
                type="button"
                role="switch"
                disabled={!cameraSupported}
                aria-checked={cameraStatus === 'active' || settings.cameraEnabled}
                aria-label="Toggle camera face and wave vision"
                onClick={onToggleCamera}
                className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  cameraStatus === 'active' || settings.cameraEnabled ? 'bg-sky-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    cameraStatus === 'active' || settings.cameraEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Mic & Galiboo Wake Word Toggle */}
            <div className="flex items-start justify-between gap-3 pt-1">
              <div>
                <p className="text-sm text-slate-200">Mic & "Galiboo" Voice Wake</p>
                <p className="text-xs text-slate-400 mt-0.5">{micLabel}</p>
              </div>
              <button
                type="button"
                role="switch"
                disabled={!micSupported}
                aria-checked={micStatus === 'active' || settings.micEnabled}
                aria-label="Toggle microphone and Galiboo voice commands"
                onClick={onToggleMic}
                className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  micStatus === 'active' || settings.micEnabled ? 'bg-sky-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    micStatus === 'active' || settings.micEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px]">
              <span className="text-slate-400">Vision AI Engine</span>
              <span
                className={
                  visionAiMode === 'mediapipe'
                    ? 'font-semibold text-emerald-300'
                    : visionAiMode === 'loading'
                      ? 'font-medium text-amber-300'
                      : 'text-slate-300'
                }
              >
                {visionAiMode === 'mediapipe'
                  ? 'MediaPipe 3D AI Active'
                  : visionAiMode === 'loading'
                    ? 'Loading MediaPipe AI...'
                    : 'Local Pixel Engine'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartRpsGame();
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 transition-colors hover:bg-emerald-500/25 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Gamepad2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                <span>Play ✊✋✌️</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onToggleFocusTimer();
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-xs font-medium text-sky-200 transition-colors hover:bg-sky-500/25 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Timer className="h-4 w-4 text-sky-300" aria-hidden="true" />
                <span>{focusActive ? 'Stop Focus' : 'Focus 25m'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCallGaliboo();
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Star className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span>Call "Galiboo"</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTriggerDance();
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Music className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span>Dance Groove</span>
              </button>
            </div>

            {/* On-Device Face Recognition & Spoken Name Greeting */}
            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/50 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-200">Remembered Faces (Voice Greeting)</p>
                {recognizedName && (
                  <span className="text-[11px] font-medium text-emerald-300">
                    Seeing {recognizedName}
                  </span>
                )}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">
                Look at the camera, type a name (like Galib or a friend), and save. Robo will greet them aloud: &ldquo;Hi Name! How are you?&rdquo;
              </p>
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = faceNameInput.trim();
                  if (!trimmed) return;
                  onSaveFaceProfile(trimmed);
                  setFaceNameInput('');
                }}
              >
                <input
                  type="text"
                  value={faceNameInput}
                  onChange={(e) => setFaceNameInput(e.target.value)}
                  placeholder="Name (e.g. Galib)"
                  maxLength={28}
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!faceNameInput.trim() || cameraStatus !== 'active'}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 text-xs font-medium text-sky-200 transition-colors hover:bg-sky-500/30 disabled:opacity-40"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Face</span>
                </button>
              </form>
              {faceProfiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {faceProfiles.map((profile) => (
                    <span
                      key={profile.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200"
                    >
                      <span>{profile.name}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveFaceProfile(profile.id)}
                        aria-label={`Remove ${profile.name}`}
                        className="text-slate-400 hover:text-rose-300"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Preview varied Camera Vision reactions anytime */}
            <div className="space-y-2 pt-1">
              <p className="text-xs font-medium text-slate-400">Preview Camera Reactions</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewVisionEvent('happy_face');
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Smile className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  <span>Happy Smile</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewVisionEvent('angry_face');
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-rose-400/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Flame className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                  <span>Angry Face</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewVisionEvent('dark_room');
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Moon className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>Dark / Cozy</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewVisionEvent('bright_flash');
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>Bright Flash</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewVisionEvent('staring_contest');
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Sparkles className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                  <span>Shy Wink</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewVisionEvent('face_left');
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Search className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  <span>Looking Around</span>
                </button>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-500">
              Try covering the lens (Cozy), shining light (Dazzled), waving, leaning close, peeking left/right, or stepping away. Say <strong className="text-slate-300">"Galiboo"</strong>, <strong className="text-slate-300">"Dance"</strong>, or <strong className="text-slate-300">"Sleep"</strong>. Everything stays 100% local.
            </p>
          </section>

          <hr className="border-white/10" />

          {/* 3. Motion & Natural Fall Physics */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium text-slate-300">Motion & Shake Physics</h3>
                <p className="text-xs text-slate-400 mt-0.5">{motionLabel}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.motionEnabled}
                aria-label="Toggle motion interactions"
                onClick={() => onUpdateSettings({ motionEnabled: !settings.motionEnabled })}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  settings.motionEnabled ? 'bg-sky-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    settings.motionEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="motion-sensitivity-slider" className="text-slate-200">
                  Shake Sensitivity
                </label>
                <span className="font-mono text-xs tabular-nums text-sky-300">
                  {settings.motionSensitivity} / 10
                </span>
              </div>
              <input
                id="motion-sensitivity-slider"
                type="range"
                min="1"
                max="10"
                step="1"
                disabled={!settings.motionEnabled}
                value={settings.motionSensitivity}
                onChange={(e) =>
                  onUpdateSettings({ motionSensitivity: Number(e.target.value) })
                }
                className="oled-slider w-full h-11 disabled:opacity-40"
              />
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {(motionRequiresPermission || motionPermission === 'prompt' || motionPermission === 'denied') && (
                <button
                  type="button"
                  onClick={onRequestMotionPermission}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-4 py-2 text-sm font-medium text-sky-200 transition-colors hover:bg-sky-500/25 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  <span>Enable Motion Sensors</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTestShake();
                }}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Waves className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span>Test Fall & Recovery</span>
              </button>
            </div>
          </section>

          <hr className="border-white/10" />

          {/* 4. Experience Controls */}
          <section className="space-y-4">
            <h3 className="text-sm font-medium text-slate-300">Experience</h3>

            <div className="flex items-center justify-between min-h-[44px]">
              <div>
                <p className="text-sm text-slate-200">Sound Effects</p>
                <p className="text-xs text-slate-400">Synthesized Robo chirps & Galiboo chime</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled}
                aria-label="Toggle Robo sound effects"
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  settings.soundEnabled ? 'bg-sky-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between min-h-[44px]">
              <div>
                <p className="text-sm text-slate-200">Keep Screen Awake</p>
                <p className="text-xs text-slate-400">
                  {wakeLockSupported
                    ? wakeLockActive
                      ? 'Screen Wake Lock active'
                      : 'Prevents screen dimming on desk'
                    : 'Not supported in this browser'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                disabled={!wakeLockSupported}
                aria-checked={settings.wakeLockEnabled}
                aria-label="Toggle keep screen awake"
                onClick={() => onUpdateSettings({ wakeLockEnabled: !settings.wakeLockEnabled })}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  settings.wakeLockEnabled ? 'bg-sky-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    settings.wakeLockEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onToggleFullscreen}
                disabled={!fullscreenSupported}
                className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-white/10 disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEnterImmersive();
                }}
                className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                {immersiveMode ? 'Exit Immersive' : 'Immersive Mode'}
              </button>
            </div>
          </section>

          <hr className="border-white/10" />

          {/* 5. Install App (PWA) */}
          <section className="space-y-3">
            <h3 className="text-sm font-medium text-slate-300">Install Galiboo (PWA)</h3>

            {isInstalled ? (
              <p className="text-xs leading-relaxed text-slate-400">
                Galiboo is running as an installed standalone app and works offline once cached.
              </p>
            ) : canPromptInstall ? (
              <button
                type="button"
                onClick={onInstallPWA}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Install Galiboo</span>
              </button>
            ) : (
              <div className="text-xs leading-relaxed text-slate-400 space-y-1.5">
                {platform === 'ios' ? (
                  <p>
                    In Safari, tap <strong className="text-slate-200">Share</strong> then choose{' '}
                    <strong className="text-slate-200">Add to Home Screen</strong> for a full OLED experience.
                  </p>
                ) : platform === 'android' ? (
                  <p>
                    In Chrome, open the menu (<strong className="text-slate-200">⋮</strong>) and tap{' '}
                    <strong className="text-slate-200">Install app</strong> or{' '}
                    <strong className="text-slate-200">Add to Home screen</strong>.
                  </p>
                ) : (
                  <p>
                    On Android Chrome, open the browser menu and select{' '}
                    <strong className="text-slate-200">Install app</strong>. On desktop Chrome/Edge, use the install icon in the address bar.
                  </p>
                )}
              </div>
            )}
          </section>

          <hr className="border-white/10" />

          {/* 6. Browser Capabilities & Reset */}
          <section className="space-y-4">
            <h3 className="text-sm font-medium text-slate-300">Capabilities & Privacy</h3>

            <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
              <dt className="text-slate-400">Camera Vision</dt>
              <dd className="text-right text-slate-200">{cameraSupported ? 'Available' : 'Unavailable'}</dd>

              <dt className="text-slate-400">Mic & Voice</dt>
              <dd className="text-right text-slate-200">
                {micSupported ? (speechSupported ? 'Full Voice + Audio' : 'Audio only') : 'Unavailable'}
              </dd>

              <dt className="text-slate-400">Motion API</dt>
              <dd className="text-right text-slate-200">{motionSupported ? 'Available' : 'Unavailable'}</dd>

              <dt className="text-slate-400">Wake Lock API</dt>
              <dd className="text-right text-slate-200">{wakeLockSupported ? 'Available' : 'Unavailable'}</dd>

              <dt className="text-slate-400">Offline Cache</dt>
              <dd className="text-right text-slate-200">
                {swStatus === 'ready'
                  ? 'Ready'
                  : swStatus === 'registering'
                    ? 'Preparing'
                    : 'Unavailable'}
              </dd>

              <dt className="text-slate-400">Connection · Motion</dt>
              <dd className="text-right text-slate-200">
                {isOnline ? 'Online' : 'Offline'} · {reducedMotion ? 'Reduced' : 'Standard'}
              </dd>
            </dl>

            <div className="flex items-center gap-3 text-xs text-slate-500">
              <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>All video, audio, and companion bond data stay 100% on-device.</span>
            </div>

            <button
              type="button"
              onClick={onResetSettings}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-transparent px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-rose-400/40 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Settings</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
