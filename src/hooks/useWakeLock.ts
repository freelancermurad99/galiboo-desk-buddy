import { useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export function useWakeLock(enabled: boolean) {
  const [supported] = useState<boolean>(() => {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as unknown as NavigatorWithWakeLock;
    return Boolean(nav.wakeLock && typeof nav.wakeLock.request === 'function');
  });

  const [active, setActive] = useState(false);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (!supported) {
      return;
    }

    let cancelled = false;
    const nav = navigator as unknown as NavigatorWithWakeLock;

    const releaseLock = async () => {
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current && !current.released) {
        try {
          await current.release();
        } catch {
          // Ignore release errors
        }
      }
      if (!cancelled) {
        setActive(false);
      }
    };

    const acquireLock = async () => {
      if (!enabled || document.visibilityState !== 'visible' || !nav.wakeLock) {
        return;
      }
      try {
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        setActive(true);
        sentinel.addEventListener('release', () => {
          if (!cancelled) {
            setActive(false);
          }
        });
      } catch {
        if (!cancelled) {
          setActive(false);
        }
      }
    };

    if (enabled) {
      acquireLock();
    } else {
      releaseLock();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabled) {
        acquireLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      releaseLock();
    };
  }, [enabled, supported]);

  return { supported, active };
}
