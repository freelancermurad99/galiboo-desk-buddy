import { useCallback, useEffect, useRef, useState } from 'react';
import {
  extractFaceDescriptor,
  matchFaceProfile,
  type FaceBox,
  type FaceProfile,
} from '../core/faceProfiles';
import {
  createMediaPipeEngine,
  type HandGestureKind,
  type MediaPipeEngineHandle,
  type MediaPipeExpression,
} from '../core/mediapipeVision';
import type { GazeVector } from '../core/stateMachine';
import {
  analyzeVisionFrame,
  buildSceneSummary,
  createWaveTrackerState,
  evaluateVisionInteraction,
  type FaceZone,
  type FacialExpression,
  type VisionEventKind,
  type WaveSide,
} from '../core/visionEngine';

export type CameraStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'unsupported';
export type VisionAiMode = 'local' | 'loading' | 'mediapipe';

export interface VisionEventPayload {
  event: Exclude<VisionEventKind, 'none'>;
  faceX: number;
  waveSide: WaveSide;
  expression: FacialExpression;
  sceneSummary: string;
}

export interface AiGesturePayload {
  gesture: Exclude<HandGestureKind, 'none'>;
  handSide: WaveSide;
  pointerX: number | null;
  pointerY: number | null;
}

export interface AiExpressionPayload {
  expression: Exclude<MediaPipeExpression, 'neutral'>;
}

interface UseCameraVisionOptions {
  enabled: boolean;
  paused: boolean;
  faceProfiles: FaceProfile[];
  onGaze: (gaze: GazeVector, headRoll?: number) => void;
  onEvent: (payload: VisionEventPayload) => void;
  onAiGesture?: (payload: AiGesturePayload) => void;
  onAiExpression?: (payload: AiExpressionPayload) => void;
  onPersonDetected?: (personName: string | null) => void;
}

const SAMPLE_W = 64;
const SAMPLE_H = 48;

export function useCameraVision({
  enabled,
  paused,
  faceProfiles,
  onGaze,
  onEvent,
  onAiGesture,
  onAiExpression,
  onPersonDetected,
}: UseCameraVisionOptions) {
  const [supported] = useState<boolean>(() => {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function')
    );
  });

  const [status, setStatus] = useState<CameraStatus>(() => (supported ? 'idle' : 'unsupported'));
  const [aiMode, setAiMode] = useState<VisionAiMode>('local');
  const [faceVisible, setFaceVisible] = useState(false);
  const [sceneSummary, setSceneSummary] = useState<string | null>(null);
  const [recognizedName, setRecognizedName] = useState<string | null>(null);

  const onGazeRef = useRef(onGaze);
  const onEventRef = useRef(onEvent);
  const onAiGestureRef = useRef(onAiGesture);
  const onAiExpressionRef = useRef(onAiExpression);
  const onPersonRef = useRef(onPersonDetected);
  const profilesRef = useRef(faceProfiles);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mpEngineRef = useRef<MediaPipeEngineHandle | null>(null);
  const mpLoadingRef = useRef(false);

  const prevLumaRef = useRef<Uint8Array | null>(null);
  const trackerRef = useRef(createWaveTrackerState());
  const intervalRef = useRef<number | null>(null);
  const lastSummaryRef = useRef<string | null>(null);
  const latestDescriptorRef = useRef<number[] | null>(null);
  const latestHandGestureRef = useRef<HandGestureKind>('none');
  const lastRecognizedRef = useRef<string | null>(null);
  const lastPersonGreetedAtRef = useRef<Map<string, number>>(new Map());
  const faceAbsentFramesRef = useRef(0);
  const smoothGazeRef = useRef<{ x: number; y: number; roll: number }>({ x: 0, y: 0, roll: 0 });
  const emittedGazeRef = useRef<{ x: number; y: number; roll: number }>({ x: 0, y: 0, roll: 0 });

  // Cooldowns for MediaPipe AI expressions & hand gestures
  const lastAiExprRef = useRef<{ expr: MediaPipeExpression; count: number; firedAt: number }>({
    expr: 'neutral',
    count: 0,
    firedAt: -Infinity,
  });
  const lastAiGestureRef = useRef<{ gesture: HandGestureKind; count: number; firedAt: number }>({
    gesture: 'none',
    count: 0,
    firedAt: -Infinity,
  });

  useEffect(() => {
    onGazeRef.current = onGaze;
    onEventRef.current = onEvent;
    onAiGestureRef.current = onAiGesture;
    onAiExpressionRef.current = onAiExpression;
    onPersonRef.current = onPersonDetected;
  }, [onGaze, onEvent, onAiGesture, onAiExpression, onPersonDetected]);

  useEffect(() => {
    profilesRef.current = faceProfiles;
  }, [faceProfiles]);

  const stopCamera = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current = null;
    }
    prevLumaRef.current = null;
    lastSummaryRef.current = null;
    latestDescriptorRef.current = null;
    latestHandGestureRef.current = 'none';
    lastRecognizedRef.current = null;
    setFaceVisible(false);
    setSceneSummary(null);
    setRecognizedName(null);
  }, []);

  // Low-pass EMA filter + deadzone eliminates camera micro-jitter so head & eyes glide smoothly
  const emitSmoothGaze = useCallback((targetX: number, targetY: number, targetRoll: number) => {
    const s = smoothGazeRef.current;
    s.x += (targetX - s.x) * 0.22;
    s.y += (targetY - s.y) * 0.22;
    s.roll += (targetRoll - s.roll) * 0.18;

    const e = emittedGazeRef.current;
    if (
      Math.abs(s.x - e.x) >= 0.03 ||
      Math.abs(s.y - e.y) >= 0.03 ||
      Math.abs(s.roll - e.roll) >= 1.4
    ) {
      e.x = Number(s.x.toFixed(3));
      e.y = Number(s.y.toFixed(3));
      e.roll = Number(s.roll.toFixed(1));
      onGazeRef.current({ x: e.x, y: e.y }, e.roll);
    }
  }, []);

  const captureFaceDescriptor = useCallback((): number[] | null => {
    return latestDescriptorRef.current;
  }, []);

  const getLatestHandGesture = useCallback((): HandGestureKind => {
    return latestHandGestureRef.current;
  }, []);

  const startCamera = useCallback(async (): Promise<CameraStatus> => {
    if (!supported) {
      setStatus('unsupported');
      return 'unsupported';
    }

    stopCamera();
    setStatus('requesting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 20, max: 24 },
        },
        audio: false,
      });

      streamRef.current = stream;

      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play().catch(() => {});
      videoRef.current = video;

      if (!canvasRef.current) {
        const canvas = document.createElement('canvas');
        canvas.width = SAMPLE_W;
        canvas.height = SAMPLE_H;
        canvasRef.current = canvas;
      }

      // Warm up Google MediaPipe FaceLandmarker + GestureRecognizer in background (100% on-device WASM)
      if (!mpEngineRef.current && !mpLoadingRef.current) {
        mpLoadingRef.current = true;
        setAiMode('loading');
        void createMediaPipeEngine().then((engine) => {
          mpLoadingRef.current = false;
          if (engine) {
            mpEngineRef.current = engine;
            setAiMode('mediapipe');
          } else {
            setAiMode('local');
          }
        });
      }

      trackerRef.current = createWaveTrackerState();
      prevLumaRef.current = null;
      faceAbsentFramesRef.current = 0;
      setStatus('active');
      setSceneSummary('Watching...');

      intervalRef.current = window.setInterval(() => {
        const vid = videoRef.current;
        const canvas = canvasRef.current;
        if (!vid || !canvas || vid.readyState < 2 || document.hidden) {
          return;
        }

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(vid, 0, 0, SAMPLE_W, SAMPLE_H);
        const frame = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
        const { analysis, luma } = analyzeVisionFrame(
          frame.data,
          SAMPLE_W,
          SAMPLE_H,
          prevLumaRef.current
        );
        prevLumaRef.current = luma;

        const now = performance.now();
        let activeFaceBox: FaceBox | null = analysis.faceBox ?? null;
        let headRoll = 0;
        let aiHandledGaze = false;

        // 1. High-accuracy MediaPipe AI Vision (52 ARKit Blendshapes + 3D Head Pose + Left/Right Hand Gestures)
        const mp = mpEngineRef.current;
        if (mp && analysis.lighting !== 'dark') {
          const mpRes = mp.processVideoFrame(vid, now, SAMPLE_W, SAMPLE_H);
          if (mpRes) {
            latestHandGestureRef.current = mpRes.hand.gesture;

            // Follow-the-Finger when pointing!
            if (
              mpRes.hand.gesture === 'pointing_up' &&
              mpRes.hand.pointerX !== null &&
              mpRes.hand.pointerY !== null
            ) {
              aiHandledGaze = true;
              emitSmoothGaze(mpRes.hand.pointerX, mpRes.hand.pointerY, mpRes.hand.pointerX * 8);
            }

            if (mpRes.faceDetected) {
              activeFaceBox = mpRes.faceBox;
              const zone: FaceZone =
                mpRes.faceX < -0.26 ? 'left' : mpRes.faceX > 0.26 ? 'right' : 'center';

              analysis.faceDetected = true;
              analysis.faceX = mpRes.faceX;
              analysis.faceY = mpRes.faceY;
              analysis.faceZone = zone;
              analysis.faceBox = mpRes.faceBox;
              analysis.isCloseUp = mpRes.isCloseUp;
              analysis.expression =
                mpRes.expression === 'happy' || mpRes.expression === 'angry'
                  ? mpRes.expression
                  : 'neutral';
              headRoll = mpRes.headPose.roll;

              // Smoothly blend head yaw + face position for silky 1:1 head & eye tracking
              if (!aiHandledGaze) {
                aiHandledGaze = true;
                const combinedX = Math.max(
                  -0.95,
                  Math.min(0.95, mpRes.faceX * 0.55 + mpRes.headPose.yaw * 0.65)
                );
                const combinedY = Math.max(
                  -0.75,
                  Math.min(0.75, mpRes.faceY * 0.5 + mpRes.headPose.pitch * 0.6)
                );
                emitSmoothGaze(combinedX, combinedY, headRoll);
              }

              // Debounced MediaPipe AI expression triggers (Smile, Angry, Surprised, Wink, Kiss)
              const exprTrack = lastAiExprRef.current;
              if (mpRes.expression !== 'neutral') {
                if (exprTrack.expr === mpRes.expression) {
                  exprTrack.count += 1;
                } else {
                  exprTrack.expr = mpRes.expression;
                  exprTrack.count = 1;
                }
                if (exprTrack.count >= 3 && now - exprTrack.firedAt >= 3200) {
                  exprTrack.firedAt = now;
                  exprTrack.count = 0;
                  onAiExpressionRef.current?.({ expression: mpRes.expression });
                }
              } else {
                exprTrack.count = 0;
              }

              analysis.sceneSummary = buildSceneSummary({
                lighting: analysis.lighting,
                warmth: analysis.warmth,
                faceDetected: true,
                faceZone: zone,
                isCloseUp: mpRes.isCloseUp,
                motionScore: analysis.motionScore,
                expression: analysis.expression,
              });
            }

            // Debounced MediaPipe Left/Right Hand Gesture triggers
            if (mpRes.hand.gesture !== 'none') {
              const gTrack = lastAiGestureRef.current;
              if (gTrack.gesture === mpRes.hand.gesture) {
                gTrack.count += 1;
              } else {
                gTrack.gesture = mpRes.hand.gesture;
                gTrack.count = 1;
              }
              if (gTrack.count >= 3 && now - gTrack.firedAt >= 2600) {
                gTrack.firedAt = now;
                gTrack.count = 0;
                onAiGestureRef.current?.({
                  gesture: mpRes.hand.gesture,
                  handSide: mpRes.hand.handSide,
                  pointerX: mpRes.hand.pointerX,
                  pointerY: mpRes.hand.pointerY,
                });
              }
            } else {
              lastAiGestureRef.current.count = 0;
            }
          }
        }

        setFaceVisible(analysis.faceDetected);

        // 2. On-device local face descriptor extraction & person recognition
        if (analysis.faceDetected && activeFaceBox) {
          faceAbsentFramesRef.current = 0;
          const descriptor = extractFaceDescriptor(frame.data, SAMPLE_W, SAMPLE_H, activeFaceBox);
          if (descriptor) {
            latestDescriptorRef.current = descriptor;
            const match = matchFaceProfile(descriptor, profilesRef.current);
            const matchedName = match.profile ? match.profile.name : null;

            if (matchedName !== lastRecognizedRef.current) {
              lastRecognizedRef.current = matchedName;
              setRecognizedName(matchedName);
            }

            const personKey = matchedName ? matchedName.toLowerCase() : '__guest__';
            const lastGreeted = lastPersonGreetedAtRef.current.get(personKey) ?? -Infinity;
            if (now - lastGreeted >= 25_000) {
              lastPersonGreetedAtRef.current.set(personKey, now);
              onPersonRef.current?.(matchedName);
            }
          }
        } else {
          faceAbsentFramesRef.current += 1;
          if (faceAbsentFramesRef.current >= 18) {
            latestDescriptorRef.current = null;
            if (lastRecognizedRef.current !== null) {
              lastRecognizedRef.current = null;
              setRecognizedName(null);
            }
          }
        }

        // 3. Ambient room lighting, motion & fallback pixel vision events
        const result = evaluateVisionInteraction(trackerRef.current, analysis, now);
        trackerRef.current = result.nextTracker;

        if (result.sceneSummary !== lastSummaryRef.current) {
          lastSummaryRef.current = result.sceneSummary;
          setSceneSummary(result.sceneSummary);
        }

        if (!aiHandledGaze && result.gaze) {
          emitSmoothGaze(result.gaze.x, result.gaze.y, headRoll);
        }

        // When MediaPipe is active, let MediaPipe handle expression & hand events accurately
        // while keeping room-lighting, close-up, peek, face-left & sudden-motion events
        if (result.event !== 'none') {
          const skipPixelDuplicate =
            Boolean(mp) &&
            (result.event === 'happy_face' ||
              result.event === 'angry_face' ||
              result.event === 'wave_detected');
          if (!skipPixelDuplicate) {
            onEventRef.current({
              event: result.event,
              faceX: analysis.faceX,
              waveSide: result.waveSide,
              expression: result.expression,
              sceneSummary: result.sceneSummary,
            });
          }
        }
      }, 75);

      return 'active';
    } catch {
      stopCamera();
      setStatus('denied');
      return 'denied';
    }
  }, [supported, stopCamera]);

  const prevEnabledRef = useRef(enabled);

  useEffect(() => {
    const wasEnabled = prevEnabledRef.current;
    prevEnabledRef.current = enabled;

    if (paused) {
      stopCamera();
      if (status === 'active') {
        setStatus('idle');
      }
      return;
    }

    if (!enabled) {
      if (wasEnabled || status === 'active') {
        stopCamera();
        if (status === 'active') {
          setStatus('idle');
        }
      }
      return;
    }

    if (status === 'idle') {
      startCamera();
    }
  }, [enabled, paused, status, startCamera, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
      mpEngineRef.current?.dispose();
      mpEngineRef.current = null;
    };
  }, [stopCamera]);

  return {
    supported,
    status,
    aiMode,
    faceVisible,
    sceneSummary,
    recognizedName,
    captureFaceDescriptor,
    getLatestHandGesture,
    requestCamera: startCamera,
    stopCamera,
  };
}
