import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CompanionStatus } from './components/CompanionStatus';
import {
  RoboCharacter,
  type ClockDisplayData,
  type RoboTouchZone,
  type RpsVisorOverlay,
} from './components/RoboCharacter';
import { SettingsSheet } from './components/SettingsSheet';
import { StageControls } from './components/StageControls';
import { computeCompanionMind } from './core/companionMind';
import {
  loadFaceProfiles,
  removeFaceProfile,
  upsertFaceProfile,
  type FaceProfile,
} from './core/faceProfiles';
import {
  evaluateRpsOutcome,
  formatFocusCountdown,
  gestureToRpsMove,
  pickAutonomousPetAction,
  pickRoboRpsMove,
  rpsMoveEmoji,
} from './core/petBehaviors';
import {
  computeSafeBounds,
  evaluateShakePhysics,
  NEUTRAL_POSE,
  SHAKE_TIMING,
  type PhysicsPose,
} from './core/physics';
import {
  loadSettings,
  resetSettings,
  saveSettings,
  type GalibooSettings,
} from './core/settings';
import { playRoboSound, speakRoboVoice, unlockAudioEngine } from './core/sound';
import {
  advanceState,
  createInitialMachine,
  pickNextIdleBehavior,
  requestTransition,
  shouldBecomeSleepy,
  shouldEnterClockMode,
  type GazeVector,
  type RoboState,
  type StateMachineSnapshot,
} from './core/stateMachine';
import type { VisionEventKind, WaveSide } from './core/visionEngine';
import type { AudioEventResult, VoiceCommandKind } from './core/voiceCommands';
import {
  useCameraVision,
  type AiExpressionPayload,
  type AiGesturePayload,
  type VisionEventPayload,
} from './hooks/useCameraVision';
import { useMotionSensors } from './hooks/useMotionSensors';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useVoiceAndAudio } from './hooks/useVoiceAndAudio';
import { useWakeLock } from './hooks/useWakeLock';

const LONG_PRESS_MS = 520;
const RAPID_TAP_WINDOW_MS = 1400;

function formatClockDisplay(date: Date, use24Hour: boolean): ClockDisplayData {
  const rawH = date.getHours();
  const m = date.getMinutes();
  const s = date.getSeconds();
  const displayH = use24Hour ? rawH : rawH % 12 || 12;
  const period = use24Hour ? '' : rawH >= 12 ? 'PM' : 'AM';
  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const dateLabel = `${days[date.getDay()]} ${date.getDate()}`;

  return {
    hours: String(displayH).padStart(2, '0'),
    minutes: String(m).padStart(2, '0'),
    seconds: s,
    period,
    dateLabel,
  };
}

export function App() {
  const [settings, setSettings] = useState<GalibooSettings>(() =>
    loadSettings(typeof window !== 'undefined' ? window.localStorage : null)
  );
  const [machine, setMachine] = useState<StateMachineSnapshot>(() =>
    createInitialMachine(Date.now())
  );
  const [physicsPose, setPhysicsPose] = useState<PhysicsPose>(NEUTRAL_POSE);
  const [pixelDrift, setPixelDrift] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [clockTime, setClockTime] = useState<ClockDisplayData>(() =>
    formatClockDisplay(new Date(), loadSettings(typeof window !== 'undefined' ? window.localStorage : null).clock24Hour)
  );
  const [faceProfiles, setFaceProfiles] = useState<FaceProfile[]>(() =>
    loadFaceProfiles(typeof window !== 'undefined' ? window.localStorage : null)
  );
  const [waveSide, setWaveSide] = useState<WaveSide>('right');
  const [headRoll, setHeadRoll] = useState<number>(0);
  const [fireflyActive, setFireflyActive] = useState<boolean>(false);
  const [rpsOverlay, setRpsOverlay] = useState<RpsVisorOverlay | null>(null);
  const [focusSeconds, setFocusSeconds] = useState<number>(0);
  const [greetingBanner, setGreetingBanner] = useState<string | null>(null);
  const [lastVisionEvent, setLastVisionEvent] = useState<VisionEventKind>('none');
  const [lastTriggerSource, setLastTriggerSource] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [immersiveMode, setImmersiveMode] = useState(false);
  const [immersiveRevealVisible, setImmersiveRevealVisible] = useState(false);
  const [controlsDimmed, setControlsDimmed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pageHidden, setPageHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const stageRef = useRef<HTMLElement | null>(null);
  const machineRef = useRef(machine);
  const settingsRef = useRef(settings);
  const reducedMotionRef = useRef(reducedMotion);
  const faceVisibleRef = useRef(false);
  const physicsRafRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const petStrokeDistanceRef = useRef(0);
  const lastPetPosRef = useRef<{ x: number; y: number } | null>(null);
  const tapStreakRef = useRef<number[]>([]);
  const dimTimerRef = useRef<number | null>(null);
  const immersiveRevealTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const greetingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    machineRef.current = machine;
  }, [machine]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  // Live 1-second clock ticker for Visor Desk Clock Mode
  useEffect(() => {
    if (pageHidden) return;
    setClockTime(formatClockDisplay(new Date(), settings.clock24Hour));
    const id = window.setInterval(() => {
      setClockTime(formatClockDisplay(new Date(), settingsRef.current.clock24Hour));
    }, 1000);
    return () => window.clearInterval(id);
  }, [pageHidden, settings.clock24Hour]);

  const fullscreenSupported =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement.requestFullscreen) &&
    document.fullscreenEnabled !== false;

  const showNotice = useCallback((message: string) => {
    setFeedbackNotice(message);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackNotice(null);
      feedbackTimerRef.current = null;
    }, 2800);
  }, []);

  const bumpControlsVisibility = useCallback(() => {
    setControlsDimmed(false);
    if (dimTimerRef.current !== null) {
      window.clearTimeout(dimTimerRef.current);
    }
    dimTimerRef.current = window.setTimeout(() => {
      setControlsDimmed(true);
    }, 4500);
  }, []);

  useEffect(() => {
    bumpControlsVisibility();
    const unlock = () => unlockAudioEngine();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (dimTimerRef.current !== null) window.clearTimeout(dimTimerRef.current);
      if (immersiveRevealTimerRef.current !== null) window.clearTimeout(immersiveRevealTimerRef.current);
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      if (greetingTimerRef.current !== null) window.clearTimeout(greetingTimerRef.current);
    };
  }, [bumpControlsVisibility]);

  // Gentle OLED burn-in pixel protection drift (±3px every 90s while idle/clock)
  useEffect(() => {
    if (pageHidden || reducedMotion) return;
    const id = window.setInterval(() => {
      setPixelDrift({
        x: Math.round((Math.random() - 0.5) * 6),
        y: Math.round((Math.random() - 0.5) * 6),
      });
    }, 90_000);
    return () => window.clearInterval(id);
  }, [pageHidden, reducedMotion]);

  // Listen to prefers-reduced-motion changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Listen to visibilitychange to pause animations & sensors cleanly when backgrounded
  useEffect(() => {
    const onVisibility = () => {
      const hidden = document.hidden;
      setPageHidden(hidden);
      if (hidden && physicsRafRef.current !== null) {
        cancelAnimationFrame(physicsRafRef.current);
        physicsRafRef.current = null;
        setPhysicsPose(NEUTRAL_POSE);
        setMachine((prev) =>
          prev.state === 'startled' || prev.state === 'falling' || prev.state === 'recovering'
            ? createInitialMachine(Date.now())
            : prev
        );
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Listen to native fullscreen state changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const updateSettings = useCallback((patch: Partial<GalibooSettings>) => {
    setSettings((prev) => saveSettings({ ...prev, ...patch }, window.localStorage));
  }, []);

  const incrementBond = useCallback((delta = 1) => {
    setSettings((prev) =>
      saveSettings({ ...prev, bondPoints: prev.bondPoints + delta }, window.localStorage)
    );
  }, []);

  const handleResetSettings = useCallback(() => {
    const defaults = resetSettings(window.localStorage);
    setSettings(defaults);
    showNotice('Settings reset to defaults');
  }, [showNotice]);

  const dispatchRoboState = useCallback(
    (
      target: RoboState,
      options?: {
        isUserInteraction?: boolean;
        gaze?: GazeVector;
        antennaTwitch?: boolean;
        force?: boolean;
        awardBond?: number;
        triggerSource?: string;
        visionEvent?: VisionEventKind;
      }
    ): boolean => {
      const result = requestTransition(machineRef.current, target, Date.now(), options);
      if (!result.accepted) {
        return false;
      }
      machineRef.current = result.snapshot;
      setMachine(result.snapshot);

      if (options?.triggerSource !== undefined) {
        setLastTriggerSource(options.triggerSource);
      }
      if (options?.visionEvent !== undefined) {
        setLastVisionEvent(options.visionEvent);
      }

      if (options?.awardBond) {
        incrementBond(options.awardBond);
      }

      const soundEnabled = settingsRef.current.soundEnabled;
      if (
        target === 'happy' ||
        target === 'angry' ||
        target === 'pouting' ||
        target === 'proud' ||
        target === 'winking' ||
        target === 'kiss' ||
        target === 'sneezing' ||
        target === 'yawning' ||
        target === 'playful' ||
        target === 'affectionate' ||
        target === 'surprised' ||
        target === 'startled' ||
        target === 'waving' ||
        target === 'dancing' ||
        target === 'dazzled' ||
        target === 'cozy' ||
        target === 'shy' ||
        target === 'searching' ||
        target === 'galiboo_special'
      ) {
        playRoboSound(target, soundEnabled);
      }
      return true;
    },
    [incrementBond]
  );

  // Physics loop for natural fall -> bounce -> floor push-up recovery -> dust-off shake -> idle
  const triggerShakeReaction = useCallback(
    (directionX = 1, intensity = 0.85) => {
      const accepted = dispatchRoboState('startled', {
        isUserInteraction: true,
        gaze: { x: directionX * 0.5, y: -0.35 },
        triggerSource: 'Shake & gravity shift',
        visionEvent: 'none',
      });
      if (!accepted) {
        return;
      }

      if (physicsRafRef.current !== null) {
        cancelAnimationFrame(physicsRafRef.current);
      }

      const startTime = performance.now();
      let playedBounceSound = false;
      let playedRecoverSound = false;

      const step = (now: number) => {
        if (document.hidden) {
          physicsRafRef.current = null;
          setPhysicsPose(NEUTRAL_POSE);
          return;
        }

        const elapsed = now - startTime;
        const bounds = computeSafeBounds(
          window.innerWidth,
          window.innerHeight,
          settingsRef.current.scale
        );
        const pose = evaluateShakePhysics(
          elapsed,
          directionX,
          intensity,
          bounds,
          reducedMotionRef.current
        );

        setPhysicsPose(pose);

        if (!playedBounceSound && elapsed >= SHAKE_TIMING.startledEndMs + 465) {
          playedBounceSound = true;
          playRoboSound('bounce', settingsRef.current.soundEnabled);
        }
        if (!playedRecoverSound && elapsed >= SHAKE_TIMING.fallingEndMs + 315) {
          playedRecoverSound = true;
          playRoboSound('recover', settingsRef.current.soundEnabled);
        }

        if (!pose.done) {
          physicsRafRef.current = requestAnimationFrame(step);
        } else {
          physicsRafRef.current = null;
          setPhysicsPose(NEUTRAL_POSE);
        }
      };

      physicsRafRef.current = requestAnimationFrame(step);
    },
    [dispatchRoboState]
  );

  const triggerGalibooSpecial = useCallback(() => {
    bumpControlsVisibility();
    dispatchRoboState('galiboo_special', {
      isUserInteraction: true,
      gaze: { x: 0, y: -0.1 },
      antennaTwitch: true,
      awardBond: 2,
      triggerSource: 'Called by name: Galiboo!',
      visionEvent: 'none',
    });
  }, [bumpControlsVisibility, dispatchRoboState]);

  const triggerDanceGroove = useCallback(() => {
    bumpControlsVisibility();
    dispatchRoboState('dancing', {
      isUserInteraction: true,
      gaze: { x: 0, y: 0 },
      antennaTwitch: true,
      awardBond: 1,
      triggerSource: 'Music & rhythm groove',
      visionEvent: 'none',
    });
  }, [bumpControlsVisibility, dispatchRoboState]);

  const handleToggleClockMode = useCallback(() => {
    bumpControlsVisibility();
    if (machineRef.current.state === 'clock') {
      dispatchRoboState('happy', {
        isUserInteraction: true,
        force: true,
        gaze: { x: 0, y: 0 },
        antennaTwitch: true,
        triggerSource: 'Woke up from Visor Clock',
        visionEvent: 'none',
      });
    } else {
      dispatchRoboState('clock', {
        force: true,
        triggerSource: 'Visor Desk Clock active',
        visionEvent: 'none',
      });
    }
  }, [bumpControlsVisibility, dispatchRoboState]);

  useEffect(() => {
    return () => {
      if (physicsRafRef.current !== null) {
        cancelAnimationFrame(physicsRafRef.current);
      }
    };
  }, []);

  // State machine expiration timer
  useEffect(() => {
    if (pageHidden || machine.expiresAt === null) {
      return;
    }
    const remaining = Math.max(0, machine.expiresAt - Date.now());
    const timer = window.setTimeout(() => {
      const advanced = advanceState(machineRef.current, Date.now());
      if (advanced !== machineRef.current) {
        machineRef.current = advanced;
        setMachine(advanced);
      }
    }, remaining);

    return () => window.clearTimeout(timer);
  }, [machine.state, machine.expiresAt, machine.sequenceId, pageHidden]);

  // Automatic Idle -> Visor Desk Clock monitor (activates cleanly when nothing happens on screen)
  useEffect(() => {
    if (pageHidden || settings.clockIdleSeconds === 0 || settingsOpen) {
      return;
    }
    const id = window.setInterval(() => {
      // Do not switch into Desk Clock while the user's face is actively right in front of the camera
      if (faceVisibleRef.current) {
        return;
      }
      if (
        shouldEnterClockMode(
          machineRef.current,
          Date.now(),
          settingsRef.current.clockIdleSeconds * 1000
        )
      ) {
        dispatchRoboState('clock', {
          triggerSource: 'Quiet screen · Visor clock',
          visionEvent: 'none',
        });
      }
    }, 2000);
    return () => window.clearInterval(id);
  }, [pageHidden, settings.clockIdleSeconds, settingsOpen, dispatchRoboState]);

  // Structured randomized idle behavior scheduler
  useEffect(() => {
    if (pageHidden || machine.state !== 'idle') {
      return;
    }

    const plan = pickNextIdleBehavior();
    const timer = window.setTimeout(() => {
      const now = Date.now();
      if (machineRef.current.state !== 'idle') {
        return;
      }

      if (
        settingsRef.current.clockIdleSeconds === 0 &&
        shouldBecomeSleepy(machineRef.current, now)
      ) {
        dispatchRoboState('sleepy');
        return;
      }

      if (plan.kind === 'blink') {
        dispatchRoboState('blink');
      } else if (plan.kind === 'curious') {
        dispatchRoboState('curious', { gaze: plan.gaze });
      } else if (plan.kind === 'glance' || plan.kind === 'center') {
        setMachine((prev) => {
          if (prev.state !== 'idle') return prev;
          const next = {
            ...prev,
            gaze: plan.gaze ?? { x: 0, y: 0 },
            antennaTwitch: false,
            sequenceId: prev.sequenceId + 1,
          };
          machineRef.current = next;
          return next;
        });
      } else if (plan.kind === 'antenna') {
        setMachine((prev) => {
          if (prev.state !== 'idle') return prev;
          const next = {
            ...prev,
            antennaTwitch: true,
            sequenceId: prev.sequenceId + 1,
          };
          machineRef.current = next;
          return next;
        });
      }
    }, plan.nextDelayMs);

    return () => window.clearTimeout(timer);
  }, [machine.state, machine.sequenceId, pageHidden, dispatchRoboState]);

  // Shared live gaze & 3D head-roll tracker (follows you continuously across active states!)
  const applyAmbientGaze = useCallback((nextGaze: GazeVector, nextRoll?: number) => {
    const st = machineRef.current.state;
    if (
      reducedMotionRef.current ||
      st === 'clock' ||
      st === 'startled' ||
      st === 'falling' ||
      st === 'recovering' ||
      st === 'sleepy'
    ) {
      return;
    }
    if (typeof nextRoll === 'number') {
      setHeadRoll(nextRoll);
    }
    setMachine((prev) => {
      if (
        prev.state === 'clock' ||
        prev.state === 'startled' ||
        prev.state === 'falling' ||
        prev.state === 'recovering' ||
        prev.state === 'sleepy'
      ) {
        return prev;
      }
      const next = { ...prev, gaze: nextGaze };
      machineRef.current = next;
      return next;
    });
  }, []);

  // Autonomous Eilik/EMO-style pet behaviors when relaxing (sneeze, yawn, glowing firefly chase)
  useEffect(() => {
    if (pageHidden || settingsOpen || rpsOverlay !== null || machine.state !== 'idle') {
      return;
    }
    const delay = 19_000 + Math.round(Math.random() * 11_000);
    const timer = window.setTimeout(() => {
      if (machineRef.current.state !== 'idle') return;
      const action = pickAutonomousPetAction();
      if (action === 'sneeze') {
        dispatchRoboState('sneezing', { triggerSource: 'Achoo!' });
      } else if (action === 'yawn') {
        dispatchRoboState('yawning', { triggerSource: 'Big stretch' });
      } else if (action === 'firefly') {
        setFireflyActive(true);
        const steps = [
          { x: -0.7, y: -0.35 },
          { x: 0.75, y: -0.4 },
          { x: -0.5, y: -0.1 },
          { x: 0.4, y: -0.45 },
          { x: 0, y: 0 },
        ];
        steps.forEach((pt, idx) => {
          window.setTimeout(() => {
            applyAmbientGaze(pt, pt.x * 8);
            if (idx === steps.length - 1) setFireflyActive(false);
          }, idx * 850);
        });
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [pageHidden, settingsOpen, rpsOverlay, machine.state, machine.sequenceId, dispatchRoboState, applyAmbientGaze]);

  // Pomodoro Focus Buddy countdown ticker
  useEffect(() => {
    if (focusSeconds <= 0) return;
    const id = window.setInterval(() => {
      setFocusSeconds((prev) => {
        if (prev <= 1) {
          playRoboSound('proud', settingsRef.current.soundEnabled);
          speakRoboVoice('Focus session complete! Great job!', settingsRef.current.soundEnabled);
          dispatchRoboState('proud', {
            isUserInteraction: true,
            force: true,
            triggerSource: 'Focus complete!',
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusSeconds, dispatchRoboState]);

  // 1. Motion Sensors Hook
  const motion = useMotionSensors({
    enabled: settings.motionEnabled,
    sensitivity: settings.motionSensitivity,
    paused: pageHidden || settingsOpen,
    onShake: triggerShakeReaction,
    onTiltGaze: applyAmbientGaze,
  });

  const showGreeting = useCallback((text: string) => {
    setGreetingBanner(text);
    if (greetingTimerRef.current !== null) {
      window.clearTimeout(greetingTimerRef.current);
    }
    greetingTimerRef.current = window.setTimeout(() => {
      setGreetingBanner(null);
      greetingTimerRef.current = null;
    }, 4200);
  }, []);

  const handlePersonDetected = useCallback(
    (personName: string | null) => {
      const greeting = personName
        ? `Hi ${personName}! How are you?`
        : 'Hi friend! How are you?';
      showGreeting(greeting);
      playRoboSound('greeting', settingsRef.current.soundEnabled);
      speakRoboVoice(greeting, settingsRef.current.soundEnabled);
      dispatchRoboState('waving', {
        isUserInteraction: true,
        antennaTwitch: true,
        awardBond: 1,
        triggerSource: personName ? `Seeing ${personName}` : 'New face!',
      });
    },
    [showGreeting, dispatchRoboState]
  );

  // 2. Camera Vision Hook (expressions, instant head/eye tracking, wave mirroring & face greetings)
  const handleVisionEvent = useCallback(
    (payload: VisionEventPayload) => {
      const { event, faceX, waveSide: detectedWaveSide, sceneSummary } = payload;
      switch (event) {
        case 'happy_face':
          dispatchRoboState('happy', {
            isUserInteraction: true,
            antennaTwitch: true,
            awardBond: 2,
            visionEvent: event,
            triggerSource: 'Happy smile!',
          });
          break;
        case 'angry_face':
          dispatchRoboState('angry', {
            isUserInteraction: true,
            antennaTwitch: true,
            visionEvent: event,
            triggerSource: 'Angry face!',
          });
          break;
        case 'general_face':
          dispatchRoboState('curious', {
            isUserInteraction: true,
            visionEvent: event,
            triggerSource: 'Seeing you',
          });
          break;
        case 'wave_detected':
          setWaveSide(detectedWaveSide === 'none' ? 'right' : detectedWaveSide);
          dispatchRoboState('waving', {
            isUserInteraction: true,
            gaze: { x: faceX * 0.5, y: -0.05 },
            antennaTwitch: true,
            awardBond: 2,
            visionEvent: event,
            triggerSource: 'Hand wave!',
          });
          break;
        case 'bright_flash':
          dispatchRoboState('dazzled', {
            isUserInteraction: true,
            gaze: { x: 0, y: -0.15 },
            visionEvent: event,
            triggerSource: 'Bright light!',
          });
          break;
        case 'dark_room':
          dispatchRoboState('cozy', {
            isUserInteraction: true,
            gaze: { x: 0, y: 0.1 },
            visionEvent: event,
            triggerSource: 'Dark room',
          });
          break;
        case 'sudden_motion':
          dispatchRoboState('surprised', {
            isUserInteraction: true,
            gaze: { x: faceX * 0.5, y: -0.15 },
            antennaTwitch: true,
            visionEvent: event,
            triggerSource: 'Fast motion!',
          });
          break;
        case 'big_movement':
          setWaveSide('both');
          dispatchRoboState('dancing', {
            isUserInteraction: true,
            gaze: { x: 0, y: 0 },
            antennaTwitch: true,
            awardBond: 2,
            visionEvent: event,
            triggerSource: 'Dancing!',
          });
          break;
        case 'face_appeared':
          dispatchRoboState('happy', {
            isUserInteraction: true,
            antennaTwitch: true,
            awardBond: 1,
            visionEvent: event,
            triggerSource: 'Spotted you!',
          });
          break;
        case 'face_left':
          dispatchRoboState('searching', {
            isUserInteraction: false,
            gaze: { x: -0.65, y: 0 },
            visionEvent: event,
            triggerSource: 'Stepped away',
          });
          break;
        case 'close_up':
          dispatchRoboState('affectionate', {
            isUserInteraction: true,
            gaze: { x: 0, y: 0 },
            awardBond: 1,
            visionEvent: event,
            triggerSource: 'Super close!',
          });
          break;
        case 'staring_contest':
          dispatchRoboState('shy', {
            isUserInteraction: true,
            gaze: { x: 0, y: 0 },
            awardBond: 1,
            visionEvent: event,
            triggerSource: 'Eye contact',
          });
          break;
        case 'side_peek':
          dispatchRoboState('curious', {
            isUserInteraction: true,
            gaze: { x: faceX >= 0 ? 0.85 : -0.85, y: -0.1 },
            antennaTwitch: true,
            visionEvent: event,
            triggerSource: sceneSummary,
          });
          break;
      }
    },
    [dispatchRoboState]
  );

  // High-accuracy MediaPipe AI Face Expressions (Smile, Angry, Surprised, Wink, Kiss)
  const handleAiExpression = useCallback(
    (payload: AiExpressionPayload) => {
      switch (payload.expression) {
        case 'happy':
          dispatchRoboState('happy', {
            isUserInteraction: true,
            antennaTwitch: true,
            awardBond: 1,
            visionEvent: 'happy_face',
            triggerSource: 'Happy smile!',
          });
          break;
        case 'angry':
          dispatchRoboState('angry', {
            isUserInteraction: true,
            antennaTwitch: true,
            visionEvent: 'angry_face',
            triggerSource: 'Angry face!',
          });
          break;
        case 'surprised':
          dispatchRoboState('surprised', {
            isUserInteraction: true,
            antennaTwitch: true,
            triggerSource: 'Whoa! Surprised!',
          });
          break;
        case 'wink':
          dispatchRoboState('winking', {
            isUserInteraction: true,
            awardBond: 1,
            triggerSource: 'Winked at me!',
          });
          break;
        case 'kiss':
          dispatchRoboState('kiss', {
            isUserInteraction: true,
            awardBond: 2,
            triggerSource: 'Blowing kisses!',
          });
          break;
      }
    },
    [dispatchRoboState]
  );

  // High-accuracy MediaPipe Left/Right Hand Gestures (Wave, 👍, ✌️, ✊, 🤟)
  const handleAiGesture = useCallback(
    (payload: AiGesturePayload) => {
      const { gesture, handSide } = payload;
      if (handSide !== 'none') {
        setWaveSide(handSide);
      }
      switch (gesture) {
        case 'open_palm':
          dispatchRoboState('waving', {
            isUserInteraction: true,
            antennaTwitch: true,
            awardBond: 1,
            visionEvent: 'wave_detected',
            triggerSource:
              handSide === 'both'
                ? 'Both hands up!'
                : handSide === 'left'
                  ? 'Left hand wave!'
                  : 'Right hand wave!',
          });
          break;
        case 'thumb_up':
          dispatchRoboState('proud', {
            isUserInteraction: true,
            antennaTwitch: true,
            awardBond: 2,
            triggerSource: 'Thumbs up! 👍',
          });
          break;
        case 'victory':
          dispatchRoboState('playful', {
            isUserInteraction: true,
            antennaTwitch: true,
            awardBond: 1,
            triggerSource: 'Peace sign! ✌️',
          });
          break;
        case 'closed_fist':
          dispatchRoboState('happy', {
            isUserInteraction: true,
            antennaTwitch: true,
            awardBond: 1,
            triggerSource: 'Fist bump! ✊',
          });
          break;
        case 'i_love_you':
          dispatchRoboState('kiss', {
            isUserInteraction: true,
            awardBond: 2,
            triggerSource: 'Love sign! 🤟',
          });
          break;
        case 'thumb_down':
          dispatchRoboState('pouting', {
            isUserInteraction: true,
            triggerSource: 'Aww, thumbs down!',
          });
          break;
        default:
          break;
      }
    },
    [dispatchRoboState]
  );

  const camera = useCameraVision({
    enabled: settings.cameraEnabled,
    paused: pageHidden,
    faceProfiles,
    onGaze: applyAmbientGaze,
    onEvent: handleVisionEvent,
    onAiExpression: handleAiExpression,
    onAiGesture: handleAiGesture,
    onPersonDetected: handlePersonDetected,
  });

  useEffect(() => {
    faceVisibleRef.current = camera.status === 'active' && camera.faceVisible;
  }, [camera.status, camera.faceVisible]);

  // 3. Microphone & "Galiboo" Voice Command Hook
  const handleVoiceCommand = useCallback(
    (command: Exclude<VoiceCommandKind, 'none'>) => {
      switch (command) {
        case 'galiboo':
          triggerGalibooSpecial();
          break;
        case 'dance':
          triggerDanceGroove();
          break;
        case 'sleep':
          dispatchRoboState('sleepy', {
            force: true,
            triggerSource: 'Voice command: Sleep',
            visionEvent: 'none',
          });
          break;
        case 'love':
          dispatchRoboState('affectionate', {
            isUserInteraction: true,
            gaze: { x: 0, y: 0 },
            awardBond: 2,
            triggerSource: 'Voice command: Love you',
            visionEvent: 'none',
          });
          break;
        case 'shake':
          triggerShakeReaction(Math.random() > 0.5 ? 1 : -1, 0.85);
          break;
        case 'hello':
          dispatchRoboState('waving', {
            isUserInteraction: true,
            antennaTwitch: true,
            awardBond: 1,
            triggerSource: 'Voice command: Hello',
            visionEvent: 'none',
          });
          break;
      }
    },
    [triggerGalibooSpecial, triggerDanceGroove, dispatchRoboState, triggerShakeReaction]
  );

  const handleAudioEvent = useCallback(
    (event: Exclude<AudioEventResult['event'], 'none'>) => {
      if (event === 'clap') {
        dispatchRoboState('surprised', {
          isUserInteraction: true,
          gaze: { x: 0, y: -0.2 },
          antennaTwitch: true,
          triggerSource: 'Sharp clap heard!',
          visionEvent: 'none',
        });
      } else if (event === 'music_groove') {
        triggerDanceGroove();
      } else if (event === 'voice_heard') {
        dispatchRoboState('listening', {
          isUserInteraction: true,
          gaze: { x: 0, y: -0.1 },
          triggerSource: 'Voice sound detected',
          visionEvent: 'none',
        });
      }
    },
    [dispatchRoboState, triggerDanceGroove]
  );

  const voice = useVoiceAndAudio({
    enabled: settings.micEnabled,
    paused: pageHidden,
    onVoiceCommand: handleVoiceCommand,
    onAudioEvent: handleAudioEvent,
  });

  const wakeLock = useWakeLock(settings.wakeLockEnabled && !pageHidden);
  const pwa = usePWAInstall();

  const focusTimeLabel = focusSeconds > 0 ? formatFocusCountdown(focusSeconds) : null;

  // Compute live Mood, Seeing & Thinking companion status
  const companionMind = useMemo(
    () =>
      computeCompanionMind({
        state: machine.state,
        cameraActive: camera.status === 'active',
        cameraSceneSummary: camera.sceneSummary,
        lastVisionEvent,
        micActive: voice.status === 'active',
        lastHeardWord: voice.lastHeardWord,
        lastTriggerSource,
        recognizedPerson: camera.recognizedName,
        greetingBanner,
        fireflyActive,
        focusTimeLabel,
        sequenceId: machine.sequenceId,
      }),
    [
      machine.state,
      machine.sequenceId,
      camera.status,
      camera.sceneSummary,
      camera.recognizedName,
      greetingBanner,
      fireflyActive,
      focusTimeLabel,
      lastVisionEvent,
      voice.status,
      voice.lastHeardWord,
      lastTriggerSource,
    ]
  );

  const startupPermissionRequestedRef = useRef(false);

  // Ask for Camera & Microphone permissions immediately on app entry
  useEffect(() => {
    if (startupPermissionRequestedRef.current || pageHidden) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      return;
    }

    const needCam = !settingsRef.current.cameraEnabled;
    const needMic = !settingsRef.current.micEnabled;
    if (!needCam && !needMic) {
      startupPermissionRequestedRef.current = true;
      return;
    }

    startupPermissionRequestedRef.current = true;
    let cancelled = false;

    const requestInitialPermissions = async () => {
      // Request both Camera & Microphone together when neither is enabled yet
      if (needCam && needMic) {
        try {
          const probeStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user' },
            audio: true,
          });
          for (const track of probeStream.getTracks()) {
            track.stop();
          }
          if (!cancelled) {
            updateSettings({ cameraEnabled: true, micEnabled: true });
          }
          return;
        } catch {
          // Fall back to requesting individually (e.g. if one hardware device is missing)
        }
      }

      let camGranted = false;
      let micGranted = false;

      if (needCam) {
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user' },
            audio: false,
          });
          for (const track of camStream.getTracks()) {
            track.stop();
          }
          camGranted = true;
        } catch {
          // Camera denied or unavailable
        }
      }

      if (needMic) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
          for (const track of micStream.getTracks()) {
            track.stop();
          }
          micGranted = true;
        } catch {
          // Microphone denied or unavailable
        }
      }

      if (!cancelled && (camGranted || micGranted)) {
        updateSettings({
          ...(camGranted ? { cameraEnabled: true } : {}),
          ...(micGranted ? { micEnabled: true } : {}),
        });
      }
    };

    void requestInitialPermissions();

    return () => {
      cancelled = true;
    };
  }, [pageHidden, updateSettings]);

  const handleToggleCamera = useCallback(async () => {
    bumpControlsVisibility();
    if (camera.status === 'active' || settings.cameraEnabled) {
      camera.stopCamera();
      updateSettings({ cameraEnabled: false });
      showNotice('Camera vision turned off');
      return;
    }
    const nextStatus = await camera.requestCamera();
    if (nextStatus === 'active') {
      updateSettings({ cameraEnabled: true });
      showNotice('Camera vision active — wave, cover lens, or lean in');
    } else if (nextStatus === 'denied') {
      updateSettings({ cameraEnabled: false });
      showNotice('Camera permission was denied');
    } else {
      updateSettings({ cameraEnabled: false });
      showNotice('Camera is not available in this browser');
    }
  }, [bumpControlsVisibility, camera, settings.cameraEnabled, updateSettings, showNotice]);

  const handleToggleMic = useCallback(async () => {
    bumpControlsVisibility();
    if (voice.status === 'active' || settings.micEnabled) {
      voice.stopMic();
      updateSettings({ micEnabled: false });
      showNotice('Microphone turned off');
      return;
    }
    const nextStatus = await voice.requestMic();
    if (nextStatus === 'active') {
      updateSettings({ micEnabled: true });
      showNotice('Listening — say "Galiboo", clap, or play music');
    } else if (nextStatus === 'denied') {
      updateSettings({ micEnabled: false });
      showNotice('Microphone permission was denied');
    } else {
      updateSettings({ micEnabled: false });
      showNotice('Microphone is not available in this browser');
    }
  }, [bumpControlsVisibility, voice, settings.micEnabled, updateSettings, showNotice]);

  const handleRequestMotionPermission = useCallback(async () => {
    const result = await motion.requestPermission();
    if (result === 'granted' || result === 'active') {
      updateSettings({ motionEnabled: true });
      showNotice('Motion sensors enabled');
    } else if (result === 'denied') {
      showNotice('Motion sensor permission was denied');
    } else {
      showNotice('Motion sensors are not available in this browser');
    }
  }, [motion, updateSettings, showNotice]);

  const handleToggleFullscreen = useCallback(async () => {
    if (!fullscreenSupported) {
      showNotice('Fullscreen is not supported in this browser');
      return;
    }
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showNotice('Fullscreen blocked by browser — try Immersive Mode');
    }
  }, [fullscreenSupported, showNotice]);

  const handleToggleImmersive = useCallback(() => {
    setImmersiveMode((prev) => {
      const next = !prev;
      setImmersiveRevealVisible(false);
      if (next) {
        showNotice('Tap bottom-right or press Esc to exit');
      } else {
        setFeedbackNotice(null);
      }
      return next;
    });
  }, [showNotice]);

  const handleRevealImmersiveExit = useCallback(() => {
    setImmersiveRevealVisible(true);
    if (immersiveRevealTimerRef.current !== null) {
      window.clearTimeout(immersiveRevealTimerRef.current);
    }
    immersiveRevealTimerRef.current = window.setTimeout(() => {
      setImmersiveRevealVisible(false);
    }, 3600);
  }, []);

  const handleInstallPWA = useCallback(async () => {
    const outcome = await pwa.promptInstall();
    if (outcome === 'accepted') {
      showNotice('Galiboo installed');
    }
  }, [pwa, showNotice]);

  const handleSaveFaceProfile = useCallback(
    (name: string) => {
      const descriptor = camera.captureFaceDescriptor();
      if (!descriptor) {
        showNotice('Look directly at the camera first');
        return;
      }
      setFaceProfiles((prev) => upsertFaceProfile(prev, name, descriptor, window.localStorage));
      const greeting = `Hi ${name.trim()}! How are you?`;
      showGreeting(greeting);
      playRoboSound('greeting', settingsRef.current.soundEnabled);
      speakRoboVoice(greeting, settingsRef.current.soundEnabled);
      showNotice(`Saved face for ${name.trim()}`);
    },
    [camera, showGreeting, showNotice]
  );

  const handleRemoveFaceProfile = useCallback(
    (id: string) => {
      setFaceProfiles((prev) => removeFaceProfile(prev, id, window.localStorage));
      showNotice('Removed saved face');
    },
    [showNotice]
  );

  // Camera Rock-Paper-Scissors Mini-Game (3..2..1 -> reads your live ✊/✋/✌️ gesture!)
  const handleStartRpsGame = useCallback(() => {
    bumpControlsVisibility();
    const soundOn = settingsRef.current.soundEnabled;
    setRpsOverlay({ phase: 'countdown', countdown: 3, roboEmoji: '?', userEmoji: '?', label: '' });
    playRoboSound('rps_tick', soundOn);

    window.setTimeout(() => {
      setRpsOverlay({ phase: 'countdown', countdown: 2, roboEmoji: '?', userEmoji: '?', label: '' });
      playRoboSound('rps_tick', soundOn);
    }, 900);

    window.setTimeout(() => {
      setRpsOverlay({ phase: 'countdown', countdown: 1, roboEmoji: '?', userEmoji: '?', label: '' });
      playRoboSound('rps_tick', soundOn);
    }, 1800);

    window.setTimeout(() => {
      const roboMove = pickRoboRpsMove();
      const detectedUserMove = gestureToRpsMove(camera.getLatestHandGesture()) ?? pickRoboRpsMove();
      const outcome = evaluateRpsOutcome(detectedUserMove, roboMove);
      const label = outcome === 'win' ? 'YOU WIN!' : outcome === 'lose' ? 'ROBO WINS!' : 'DRAW!';
      setRpsOverlay({
        phase: 'reveal',
        countdown: 0,
        roboEmoji: rpsMoveEmoji(roboMove),
        userEmoji: rpsMoveEmoji(detectedUserMove),
        label,
      });
      if (outcome === 'win') {
        playRoboSound('rps_lose', soundOn);
        dispatchRoboState('pouting', { isUserInteraction: true, force: true, triggerSource: 'You won RPS!' });
      } else if (outcome === 'lose') {
        playRoboSound('rps_win', soundOn);
        dispatchRoboState('proud', { isUserInteraction: true, force: true, awardBond: 2, triggerSource: 'Robo won RPS!' });
      } else {
        playRoboSound('happy', soundOn);
        dispatchRoboState('happy', { isUserInteraction: true, force: true, triggerSource: 'RPS Draw!' });
      }
      window.setTimeout(() => setRpsOverlay(null), 2800);
    }, 2700);
  }, [bumpControlsVisibility, camera, dispatchRoboState]);

  const handleToggleFocusTimer = useCallback(() => {
    bumpControlsVisibility();
    setFocusSeconds((prev) => {
      if (prev > 0) {
        showNotice('Focus timer stopped');
        return 0;
      }
      showNotice('Focus Buddy started — 25 min');
      playRoboSound('greeting', settingsRef.current.soundEnabled);
      return 25 * 60;
    });
  }, [bumpControlsVisibility, showNotice]);

  const handlePreviewVisionEvent = useCallback(
    (event: Exclude<VisionEventKind, 'none'>) => {
      bumpControlsVisibility();
      handleVisionEvent({
        event,
        faceX: event === 'side_peek' ? 0.75 : 0,
        waveSide: 'right',
        expression: event === 'angry_face' ? 'angry' : event === 'happy_face' ? 'happy' : 'neutral',
        sceneSummary: 'Previewed reaction',
      });
    },
    [bumpControlsVisibility, handleVisionEvent]
  );

  // Keyboard shortcuts on stage
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape' && immersiveMode) {
        e.preventDefault();
        setImmersiveMode(false);
        setImmersiveRevealVisible(false);
        setFeedbackNotice(null);
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleToggleClockMode();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        triggerShakeReaction(Math.random() > 0.5 ? 1 : -1, 0.85);
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        triggerGalibooSpecial();
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        triggerDanceGroove();
      } else if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        dispatchRoboState('waving', {
          isUserInteraction: true,
          antennaTwitch: true,
          awardBond: 1,
          triggerSource: 'Waving hello!',
          visionEvent: 'wave_detected',
        });
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        handleToggleImmersive();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settingsOpen,
    immersiveMode,
    handleToggleClockMode,
    triggerShakeReaction,
    triggerGalibooSpecial,
    triggerDanceGroove,
    dispatchRoboState,
    handleToggleImmersive,
  ]);

  // Unified pointer gesture handlers (tap, rapid-tap, long-press, continuous head-rub petting)
  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
    lastPetPosRef.current = null;
    petStrokeDistanceRef.current = 0;
  }, []);

  const handleZonePointerDown = useCallback(
    (_zone: RoboTouchZone, e: React.PointerEvent<SVGElement>) => {
      e.stopPropagation();
      bumpControlsVisibility();
      clearLongPress();
      longPressFiredRef.current = false;
      longPressOriginRef.current = { x: e.clientX, y: e.clientY };
      lastPetPosRef.current = { x: e.clientX, y: e.clientY };
      petStrokeDistanceRef.current = 0;

      longPressTimerRef.current = window.setTimeout(() => {
        longPressFiredRef.current = true;
        longPressTimerRef.current = null;
        dispatchRoboState('affectionate', {
          isUserInteraction: true,
          gaze: { x: 0, y: 0 },
          awardBond: 2,
          triggerSource: 'pet',
          visionEvent: 'none',
        });
      }, LONG_PRESS_MS);
    },
    [bumpControlsVisibility, clearLongPress, dispatchRoboState]
  );

  // Continuous gentle head-rub petting gesture
  const handleZonePointerMove = useCallback(
    (zone: RoboTouchZone, e: React.PointerEvent<SVGElement>) => {
      if (!lastPetPosRef.current || (zone !== 'head' && zone !== 'eyes')) {
        return;
      }
      const dx = e.clientX - lastPetPosRef.current.x;
      const dy = e.clientY - lastPetPosRef.current.y;
      const step = Math.hypot(dx, dy);
      lastPetPosRef.current = { x: e.clientX, y: e.clientY };
      petStrokeDistanceRef.current += step;

      if (petStrokeDistanceRef.current > 46 && !longPressFiredRef.current) {
        longPressFiredRef.current = true;
        if (longPressTimerRef.current !== null) {
          window.clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        dispatchRoboState('affectionate', {
          isUserInteraction: true,
          gaze: { x: 0, y: 0 },
          awardBond: 2,
          triggerSource: 'pet',
          visionEvent: 'none',
        });
      }
    },
    [dispatchRoboState]
  );

  const handleZonePointerUp = useCallback(
    (zone: RoboTouchZone, e: React.PointerEvent<SVGElement>) => {
      e.stopPropagation();
      const origin = longPressOriginRef.current;
      clearLongPress();

      if (longPressFiredRef.current) {
        longPressFiredRef.current = false;
        return;
      }

      if (origin) {
        const dist = Math.hypot(e.clientX - origin.x, e.clientY - origin.y);
        if (dist > 28) {
          return;
        }
      }

      const now = Date.now();
      const recent = tapStreakRef.current.filter((t) => now - t <= RAPID_TAP_WINDOW_MS);
      recent.push(now);
      tapStreakRef.current = recent;

      if (recent.length >= 5) {
        tapStreakRef.current = [];
        dispatchRoboState('pouting', {
          isUserInteraction: true,
          gaze: { x: 0, y: 0 },
          antennaTwitch: true,
          triggerSource: 'Too many pokes!',
          visionEvent: 'none',
        });
        return;
      }

      if (recent.length === 3) {
        dispatchRoboState('playful', {
          isUserInteraction: true,
          gaze: { x: 0, y: 0 },
          antennaTwitch: true,
          awardBond: 1,
          triggerSource: 'Tickle taps!',
          visionEvent: 'none',
        });
        return;
      }

      if (zone === 'eyes') {
        dispatchRoboState('surprised', {
          isUserInteraction: true,
          gaze: { x: 0, y: 0 },
          triggerSource: 'Booped my visor!',
          visionEvent: 'none',
        });
      } else if (zone === 'body') {
        dispatchRoboState('playful', {
          isUserInteraction: true,
          gaze: { x: 0, y: 0 },
          awardBond: 1,
          triggerSource: 'Belly tickle!',
          visionEvent: 'none',
        });
      } else {
        dispatchRoboState('happy', {
          isUserInteraction: true,
          gaze: { x: 0, y: -0.1 },
          antennaTwitch: true,
          awardBond: 1,
          triggerSource: 'Friendly tap on head',
          visionEvent: 'none',
        });
      }
    },
    [clearLongPress, dispatchRoboState]
  );

  // Subtle curious gaze when tapping anywhere outside Robo on the OLED canvas
  const handleStagePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (settingsOpen) return;
      if (e.target !== e.currentTarget) return;

      bumpControlsVisibility();
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;

      dispatchRoboState('curious', {
        isUserInteraction: true,
        gaze: { x: nx, y: ny },
        triggerSource: nx < -0.2 ? 'Checking left side' : nx > 0.2 ? 'Checking right side' : 'Looking closely',
        visionEvent: 'none',
      });
    },
    [settingsOpen, bumpControlsVisibility, dispatchRoboState]
  );

  const handleKeyboardActivate = useCallback(() => {
    bumpControlsVisibility();
    dispatchRoboState('happy', {
      isUserInteraction: true,
      gaze: { x: 0, y: 0 },
      antennaTwitch: true,
      awardBond: 1,
      triggerSource: 'Friendly hello!',
      visionEvent: 'none',
    });
  }, [bumpControlsVisibility, dispatchRoboState]);

  const statusHudVisible = settings.showStatusHud && !immersiveMode;

  return (
    <main
      ref={stageRef}
      onPointerDown={handleStagePointerDown}
      data-testid="oled-stage"
      data-immersive={immersiveMode ? 'true' : 'false'}
      className="relative flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-black safe-stage"
    >
      <h1 className="sr-only">Galiboo — Robo OLED Companion</h1>

      {/* Live Companion Mood, Seeing & Thinking OLED Status Strip */}
      <CompanionStatus
        visible={statusHudVisible}
        mind={companionMind}
        accentTheme={settings.accentTheme}
        isClockMode={machine.state === 'clock'}
        priorityBanner={Boolean(greetingBanner)}
      />

      {/* Accessible transient status feedback (positioned cleanly below status HUD to prevent overlap) */}
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed left-1/2 z-40 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl border border-white/10 bg-zinc-950/95 px-4 py-2 text-center text-xs text-slate-200 transition-opacity duration-200 ${
          statusHudVisible ? 'top-24' : 'top-5'
        } ${feedbackNotice ? 'opacity-100' : 'opacity-0'}`}
      >
        {feedbackNotice ?? ''}
      </div>

      {/* Central OLED Companion */}
      <RoboCharacter
        state={machine.state}
        displayMode={settings.displayMode}
        accentTheme={settings.accentTheme}
        scale={settings.scale}
        gaze={machine.gaze}
        headRoll={headRoll}
        waveSide={waveSide}
        fireflyActive={fireflyActive}
        rpsOverlay={rpsOverlay}
        focusTimeLabel={focusTimeLabel}
        antennaTwitch={machine.antennaTwitch}
        physicsPose={physicsPose}
        pixelDrift={pixelDrift}
        audioLevel={voice.audioLevel}
        micActive={voice.status === 'active'}
        clockTime={clockTime}
        paused={pageHidden}
        reducedMotion={reducedMotion}
        onZonePointerDown={handleZonePointerDown}
        onZonePointerMove={handleZonePointerMove}
        onZonePointerUp={handleZonePointerUp}
        onZonePointerCancel={clearLongPress}
        onKeyboardActivate={handleKeyboardActivate}
      />

      {/* Minimal unobtrusive controls */}
      <StageControls
        displayMode={settings.displayMode}
        isClockMode={machine.state === 'clock'}
        immersiveMode={immersiveMode}
        immersiveRevealVisible={immersiveRevealVisible}
        controlsDimmed={controlsDimmed}
        cameraActive={camera.status === 'active'}
        faceVisible={camera.faceVisible}
        micActive={voice.status === 'active'}
        onToggleDisplayMode={() =>
          updateSettings({
            displayMode: settings.displayMode === 'full' ? 'minimal' : 'full',
          })
        }
        onToggleClockMode={handleToggleClockMode}
        onToggleImmersive={handleToggleImmersive}
        onOpenSettings={() => setSettingsOpen(true)}
        onRevealImmersiveExit={handleRevealImmersiveExit}
        onToggleCamera={handleToggleCamera}
        onToggleMic={handleToggleMic}
      />

      {/* Accessible Settings Drawer / Sheet */}
      <SettingsSheet
        open={settingsOpen}
        settings={settings}
        isClockMode={machine.state === 'clock'}
        isFullscreen={isFullscreen}
        fullscreenSupported={fullscreenSupported}
        immersiveMode={immersiveMode}
        motionSupported={motion.supported}
        motionRequiresPermission={motion.requiresPermission}
        motionPermission={motion.permissionState}
        motionHasData={motion.hasReceivedSensorData}
        cameraSupported={camera.supported}
        cameraStatus={camera.status}
        visionAiMode={camera.aiMode}
        faceVisible={camera.faceVisible}
        cameraSceneSummary={camera.sceneSummary}
        faceProfiles={faceProfiles}
        recognizedName={camera.recognizedName}
        focusActive={focusSeconds > 0}
        micSupported={voice.micSupported}
        speechSupported={voice.speechSupported}
        micStatus={voice.status}
        lastHeardWord={voice.lastHeardWord}
        wakeLockSupported={wakeLock.supported}
        wakeLockActive={wakeLock.active}
        reducedMotion={reducedMotion}
        canPromptInstall={pwa.canPromptInstall}
        isInstalled={pwa.isInstalled}
        platform={pwa.platform}
        isOnline={pwa.isOnline}
        swStatus={pwa.swStatus}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onResetSettings={handleResetSettings}
        onRequestMotionPermission={handleRequestMotionPermission}
        onToggleCamera={handleToggleCamera}
        onToggleMic={handleToggleMic}
        onToggleClockMode={handleToggleClockMode}
        onStartRpsGame={handleStartRpsGame}
        onToggleFocusTimer={handleToggleFocusTimer}
        onSaveFaceProfile={handleSaveFaceProfile}
        onRemoveFaceProfile={handleRemoveFaceProfile}
        onPreviewVisionEvent={handlePreviewVisionEvent}
        onTestShake={() => triggerShakeReaction(Math.random() > 0.5 ? 1 : -1, 0.85)}
        onCallGaliboo={triggerGalibooSpecial}
        onTriggerDance={triggerDanceGroove}
        onToggleFullscreen={handleToggleFullscreen}
        onEnterImmersive={handleToggleImmersive}
        onInstallPWA={handleInstallPWA}
      />
    </main>
  );
}

export default App;
