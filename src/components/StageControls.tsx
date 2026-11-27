import React from 'react';
import { Camera, Clock, Eye, Maximize2, Mic, Minimize2, Settings2, Smile } from 'lucide-react';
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
  onStopCamera: () => void;
  onStopMic: () => void;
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
  onStopCamera,
  onStopMic,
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
      {/* Live Camera / Mic privacy quick-off indicators (rendered ONLY when stream is genuinely active) */}
      {(cameraActive || micActive) && (
        <div className="fixed safe-corner-left z-30 flex items-center gap-1.5">
          {cameraActive && (
            <button
              type="button"
              onClick={onStopCamera}
              aria-label="Camera vision active — tap to turn off"
              title={faceVisible ? 'Camera active (face detected) — tap to turn off' : 'Camera active — tap to turn off'}
              className="flex h-11 items-center gap-2 rounded-full border border-sky-400/30 bg-zinc-950/85 px-3 text-xs font-medium text-sky-300 transition-colors hover:border-rose-400/40 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{faceVisible ? 'Watching' : 'Camera'}</span>
            </button>
          )}
          {micActive && (
            <button
              type="button"
              onClick={onStopMic}
              aria-label="Microphone listening — tap to turn off"
              title="Mic listening for Galiboo & sounds — tap to turn off"
              className="flex h-11 items-center gap-2 rounded-full border border-emerald-400/30 bg-zinc-950/85 px-3 text-xs font-medium text-emerald-300 transition-colors hover:border-rose-400/40 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Listening</span>
            </button>
          )}
        </div>
      )}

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
