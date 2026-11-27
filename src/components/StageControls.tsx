import React from 'react';
import {
  Camera,
  CameraOff,
  Clock,
  Eye,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Settings2,
  Smile,
} from 'lucide-react';
import type { DisplayMode } from '../core/settings';

interface StageControlsProps {
  displayMode: DisplayMode;
  isClockMode: boolean;
  immersiveMode: boolean;
  immersiveRevealVisible: boolean;
  controlsDimmed: boolean;
  cameraActive: boolean;
  faceVisible: boolean;
  micActive: boolean;
  onToggleDisplayMode: () => void;
  onToggleClockMode: () => void;
  onToggleImmersive: () => void;
  onOpenSettings: () => void;
  onRevealImmersiveExit: () => void;
  onToggleCamera: () => void;
  onToggleMic: () => void;
}

export const StageControls: React.FC<StageControlsProps> = ({
  displayMode,
  isClockMode,
  immersiveMode,
  immersiveRevealVisible,
  controlsDimmed,
  cameraActive,
  faceVisible,
  micActive,
  onToggleDisplayMode,
  onToggleClockMode,
  onToggleImmersive,
  onOpenSettings,
  onRevealImmersiveExit,
  onToggleCamera,
  onToggleMic,
}) => {
  if (immersiveMode) {
    return (
      <>
        {!immersiveRevealVisible && (
          <button
            type="button"
            onClick={onRevealImmersiveExit}
            aria-label="Reveal exit immersive control"
            className="fixed safe-corner z-30 h-14 w-14 rounded-full bg-transparent focus-visible:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          />
        )}

        {immersiveRevealVisible && (
          <div className="fixed safe-corner z-30">
            <button
              type="button"
              onClick={onToggleImmersive}
              aria-label="Exit immersive mode"
              className="flex min-h-[44px] items-center gap-2 rounded-full border border-white/15 bg-zinc-950/90 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap shrink-0"
            >
              <Minimize2 className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Exit Immersive</span>
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {/* Persistent Camera & Mic toggle controls (always stay on stage even when turned off) */}
      <div
        className={`fixed safe-corner-left z-30 flex items-center gap-1.5 transition-opacity duration-500 ${
          !cameraActive && !micActive && controlsDimmed
            ? 'opacity-40 hover:opacity-100 focus-within:opacity-100'
            : 'opacity-90 hover:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={onToggleCamera}
          aria-pressed={cameraActive}
          aria-label={
            cameraActive
              ? 'Camera vision active — tap to turn off'
              : 'Camera vision off — tap to turn on'
          }
          title={
            cameraActive
              ? faceVisible
                ? 'Camera active (face detected) — tap to turn off'
                : 'Camera active — tap to turn off'
              : 'Camera off — tap to turn on'
          }
          className={`flex h-11 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            cameraActive
              ? 'border-sky-400/35 bg-zinc-950/85 text-sky-300 hover:border-rose-400/40 hover:text-rose-300'
              : 'border-white/10 bg-zinc-950/80 text-slate-400 hover:border-sky-400/40 hover:text-sky-300'
          }`}
        >
          {cameraActive ? (
            <Camera className="h-4 w-4" aria-hidden="true" />
          ) : (
            <CameraOff className="h-4 w-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {cameraActive ? (faceVisible ? 'Watching' : 'Camera') : 'Cam Off'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleMic}
          aria-pressed={micActive}
          aria-label={
            micActive
              ? 'Microphone listening — tap to turn off'
              : 'Microphone off — tap to turn on'
          }
          title={
            micActive
              ? 'Mic listening for Galiboo & sounds — tap to turn off'
              : 'Microphone off — tap to turn on'
          }
          className={`flex h-11 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            micActive
              ? 'border-emerald-400/35 bg-zinc-950/85 text-emerald-300 hover:border-rose-400/40 hover:text-rose-300'
              : 'border-white/10 bg-zinc-950/80 text-slate-400 hover:border-emerald-400/40 hover:text-emerald-300'
          }`}
        >
          {micActive ? (
            <Mic className="h-4 w-4" aria-hidden="true" />
          ) : (
            <MicOff className="h-4 w-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {micActive ? 'Listening' : 'Mic Off'}
          </span>
        </button>
      </div>

      {/* Minimal bottom-right controls */}
      <div
        className={`fixed safe-corner z-30 flex items-center gap-1.5 transition-opacity duration-500 ${
          controlsDimmed
            ? 'opacity-35 hover:opacity-100 focus-within:opacity-100'
            : 'opacity-85 hover:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={onToggleClockMode}
          aria-pressed={isClockMode}
          aria-label={isClockMode ? 'Wake Robo from Visor Clock' : 'Switch Robo visor to Desk Clock'}
          title={isClockMode ? 'Wake from Clock (C)' : 'Desk Clock Mode (C)'}
          className={`flex h-11 w-11 items-center justify-center rounded-full border bg-zinc-950/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            isClockMode
              ? 'border-sky-400/50 text-sky-300'
              : 'border-white/10 text-slate-300 hover:border-sky-400/40 hover:text-sky-300'
          }`}
        >
          <Clock className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleDisplayMode}
          aria-label={
            displayMode === 'full'
              ? 'Switch to Minimal Face mode'
              : 'Switch to Full Robo mode'
          }
          title={displayMode === 'full' ? 'Minimal Face mode' : 'Full Robo mode'}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-zinc-950/80 text-slate-300 transition-colors hover:border-sky-400/40 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          {displayMode === 'full' ? (
            <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
          ) : (
            <Smile className="h-[18px] w-[18px]" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleImmersive}
          aria-label="Enter immersive mode"
          title="Immersive mode"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-zinc-950/80 text-slate-300 transition-colors hover:border-sky-400/40 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <Maximize2 className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          title="Settings"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-zinc-950/80 text-slate-300 transition-colors hover:border-sky-400/40 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <Settings2 className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
    </>
  );
};
