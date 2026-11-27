import React from 'react';
import { Clock, Eye, MessageCircle } from 'lucide-react';
import type { CompanionMindSnapshot } from '../core/companionMind';
import { ACCENT_PALETTES, type AccentTheme } from '../core/settings';

interface CompanionStatusProps {
  visible: boolean;
  mind: CompanionMindSnapshot;
  accentTheme: AccentTheme;
  isClockMode: boolean;
}

export const CompanionStatus: React.FC<CompanionStatusProps> = ({
  visible,
  mind,
  accentTheme,
  isClockMode,
}) => {
  if (!visible) {
    return null;
  }

  const palette = ACCENT_PALETTES[accentTheme] ?? ACCENT_PALETTES.cyan;
  const moodColor =
    mind.moodTone === 'love'
      ? palette.cheek
      : mind.moodTone === 'star'
        ? '#FDE68A'
        : mind.moodTone === 'alert'
          ? '#FBBF24'
          : palette.primary;

  return (
    <aside
      aria-label="Galiboo mood and status"
      data-testid="companion-status"
      data-mood={mind.moodLabel}
      className="pointer-events-none fixed left-1/2 z-20 w-[min(calc(100vw-1.5rem),370px)] -translate-x-1/2 rounded-2xl border border-white/10 bg-[#05080F]/90 px-3.5 py-2.5 text-left transition-opacity duration-300"
      style={{ top: 'max(0.85rem, env(safe-area-inset-top, 0.85rem))' }}
    >
      {/* Row 1: Mood & Live Seeing Observation */}
      <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
        <span className="inline-flex items-center gap-1.5 font-semibold tracking-wide shrink-0" style={{ color: moodColor }}>
          <span
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: moodColor }}
            aria-hidden="true"
          />
          <span data-testid="status-mood">{mind.moodLabel}</span>
        </span>

        <span
          className="inline-flex min-w-0 items-center gap-1 text-slate-400"
          data-testid="status-seeing"
        >
          {isClockMode ? (
            <Clock className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
          ) : (
            <Eye className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
          )}
          <span className="truncate">{mind.seeing}</span>
        </span>
      </div>

      {/* Row 2: Inner Thought */}
      <div className="mt-1.5 flex items-start gap-1.5 text-xs leading-snug text-slate-200/90">
        <MessageCircle
          className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-65"
          style={{ color: palette.primary }}
          aria-hidden="true"
        />
        <p className="line-clamp-2" data-testid="status-thinking">
          {mind.thinking}
        </p>
      </div>
    </aside>
  );
};
