import React, { useEffect, useRef, useState } from 'react';
import { Clock, Eye, MessageCircle } from 'lucide-react';
import type { CompanionMindSnapshot } from '../core/companionMind';
import { ACCENT_PALETTES, type AccentTheme } from '../core/settings';

interface CompanionStatusProps {
  visible: boolean;
  mind: CompanionMindSnapshot;
  accentTheme: AccentTheme;
  isClockMode: boolean;
  priorityBanner?: boolean;
}

const MIN_HOLD_MS = 2200;

export const CompanionStatus: React.FC<CompanionStatusProps> = ({
  visible,
  mind,
  accentTheme,
  isClockMode,
  priorityBanner = false,
}) => {
  const [shownMind, setShownMind] = useState<CompanionMindSnapshot>(mind);
  const lastUpdatedAtRef = useRef<number>(Date.now());
  const pendingTimerRef = useRef<number | null>(null);

  // Hold each short status long enough to read comfortably without rapid flickering
  useEffect(() => {
    if (
      mind.moodLabel === shownMind.moodLabel &&
      mind.seeing === shownMind.seeing &&
      mind.thinking === shownMind.thinking
    ) {
      return;
    }

    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }

    const elapsed = Date.now() - lastUpdatedAtRef.current;
    if (priorityBanner || isClockMode || elapsed >= MIN_HOLD_MS) {
      lastUpdatedAtRef.current = Date.now();
      setShownMind(mind);
      return;
    }

    pendingTimerRef.current = window.setTimeout(() => {
      lastUpdatedAtRef.current = Date.now();
      setShownMind(mind);
      pendingTimerRef.current = null;
    }, MIN_HOLD_MS - elapsed);

    return () => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
    };
  }, [mind, shownMind, priorityBanner, isClockMode]);

  if (!visible) {
    return null;
  }

  const palette = ACCENT_PALETTES[accentTheme] ?? ACCENT_PALETTES.cyan;
  const moodColor =
    shownMind.moodTone === 'love'
      ? palette.cheek
      : shownMind.moodTone === 'star'
        ? '#FDE68A'
        : shownMind.moodTone === 'alert'
          ? '#FBBF24'
          : palette.primary;

  return (
    <aside
      aria-label="Galiboo mood and status"
      data-testid="companion-status"
      data-mood={shownMind.moodLabel}
      className="pointer-events-none fixed left-1/2 z-20 w-[min(calc(100vw-2rem),290px)] -translate-x-1/2 rounded-2xl border border-white/10 bg-[#05080F]/90 px-3 py-2 text-left transition-opacity duration-300"
      style={{ top: 'max(0.8rem, env(safe-area-inset-top, 0.8rem))' }}
    >
      {/* Row 1: Short Mood & Seeing */}
      <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
        <span
          className="inline-flex items-center gap-1.5 font-semibold tracking-wide shrink-0"
          style={{ color: moodColor }}
        >
          <span
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: moodColor }}
            aria-hidden="true"
          />
          <span data-testid="status-mood">{shownMind.moodLabel}</span>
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
          <span className="truncate">{shownMind.seeing}</span>
        </span>
      </div>

      {/* Row 2: Short, Scannable Single-Line Status / Greeting */}
      <div className="mt-1 flex items-center gap-1.5 text-xs font-medium leading-snug text-slate-100">
        <MessageCircle
          className="h-3.5 w-3.5 shrink-0 opacity-70"
          style={{ color: palette.primary }}
          aria-hidden="true"
        />
        <p className="truncate" data-testid="status-thinking">
          {shownMind.thinking}
        </p>
      </div>
    </aside>
  );
};
