import { useCallback, useEffect, useRef, useState } from 'react';
import {
  extractFaceDescriptor,
  matchFaceProfile,
  type FaceBox,
  type FaceProfile,
} from '../core/faceProfiles';
import type { GazeVector } from '../core/stateMachine';
import {
  analyzeVisionFrame,
  buildSceneSummary,
  createWaveTrackerState,
  estimateFacialExpression,
  evaluateVisionInteraction,
  type FaceZone,
  type FacialExpression,
  type VisionEventKind,
  type WaveSide,
} from '../core/visionEngine';

export type CameraStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'unsupported';

interface BrowserFaceDetector {
  detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

export interface VisionEventPayload {
  event: Exclude<VisionEventKind, 'none'>;
  faceX: number;
  waveSide: WaveSide;
  expression: FacialExpression;
  sceneSummary: string;
}

interface UseCameraVisionOptions {
  enabled: boolean;
  paused: boolean;
  faceProfiles: FaceProfile[];
  onGaze: (gaze: GazeVector) => void;
  onEvent: (payload: VisionEventPayload) => void;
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
  onPersonDetected,
}: UseCameraVisionOptions) {
  const [supported] = useState<boolean>(() => {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function')
    );
  });

  const [status, setStatus] = useState<CameraStatus>(() => (supported ? 'idle' : 'unsupported'));
  const [faceVisible, setFaceVisible] = useState(false);
  const [sceneSummary, setSceneSummary] = useState<string | null>(null);
  const [recognizedName, setRecognizedName] = useState<string | null>(null);

  const onGazeRef = useRef(onGaze);
  const onEventRef = useRef(onEvent);
  const onPersonRef = useRef(onPersonDetected);
  const profilesRef = useRef(faceProfiles);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevLumaRef = useRef<Uint8Array | null>(null);
  const trackerRef = useRef(createWaveTrackerState());
  const intervalRef = useRef<number | null>(null);
  const lastSummaryRef = useRef<string | null>(null);
  const latestDescriptorRef = useRef<number[] | null>(null);
  const lastRecognizedRef = useRef<string | null>(null);
  const lastPersonGreetedAtRef = useRef<Map<string, number>>(new Map());
  const faceAbsentFramesRef = useRef(0);

  useEffect(() => {
    onGazeRef.current = onGaze;
    onEventRef.current = onEvent;
    onPersonRef.current = onPersonDetected;
  }, [onGaze, onEvent, onPersonDetected]);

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
    lastRecognizedRef.current = null;
    setFaceVisible(false);
    setSceneSummary(null);
    setRecognizedName(null);
  }, []);

  const captureFaceDescriptor = useCallback((): number[] | null => {
    return latestDescriptorRef.current;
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
          width: { ideal: 160 },
          height: { ideal: 120 },
          frameRate: { ideal: 15, max: 20 },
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

      const FaceDetectorCtor = (
        window as unknown as {
          FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => BrowserFaceDetector;
        }
      ).FaceDetector;
      const nativeDetector = FaceDetectorCtor
        ? new FaceDetectorCtor({ fastMode: true, maxDetectedFaces: 1 })
        : null;

      trackerRef.current = createWaveTrackerState();
      prevLumaRef.current = null;
      faceAbsentFramesRef.current = 0;
      setStatus('active');
      setSceneSummary('Watching...');

      // Snappy ~13fps loop for immediate head, eye, expression & gesture tracking
      intervalRef.current = window.setInterval(async () => {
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

        let activeFaceBox: FaceBox | null = analysis.faceBox ?? null;

        // Upgrade face coordinates & box with native FaceDetector when supported in Chromium
        if (nativeDetector && analysis.lighting !== 'dark') {
          try {
            const faces = await nativeDetector.detect(canvas);
            if (faces.length > 0) {
              const box = faces[0].boundingBox;
              activeFaceBox = {
                x: box.x,
                y: box.y,
                w: box.width,
                h: box.height,
              };
              const cx = (box.x + box.width / 2) / SAMPLE_W;
              const cy = (box.y + box.height / 2) / SAMPLE_H;
              const areaRatio = (box.width * box.height) / (SAMPLE_W * SAMPLE_H);
              const nx = Math.max(-1, Math.min(1, (0.5 - cx) * 2));
              const ny = Math.max(-1, Math.min(1, (cy - 0.5) * 2));
              const zone: FaceZone = nx < -0.26 ? 'left' : nx > 0.26 ? 'right' : 'center';
              const expr = estimateFacialExpression(luma, SAMPLE_W, SAMPLE_H, activeFaceBox);

              analysis.faceDetected = true;
              analysis.faceX = nx;
              analysis.faceY = ny;
              analysis.faceZone = zone;
              analysis.faceBox = activeFaceBox;
              analysis.expression = expr;
              analysis.faceCoverage = areaRatio;
              analysis.isCloseUp = areaRatio >= 0.24;
              analysis.sceneSummary = buildSceneSummary({
                lighting: analysis.lighting,
                warmth: analysis.warmth,
                faceDetected: true,
                faceZone: zone,
                isCloseUp: analysis.isCloseUp,
                motionScore: analysis.motionScore,
                expression: expr,
              });
            }
          } catch {
            // Fall back cleanly to pixel skin/motion analysis
          }
        }

        setFaceVisible(analysis.faceDetected);

        const now = performance.now();

        // On-device local face descriptor extraction & person recognition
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
            // Greet immediately if this person hasn't been greeted in the last 25 seconds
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

        const result = evaluateVisionInteraction(trackerRef.current, analysis, now);
        trackerRef.current = result.nextTracker;

        if (result.sceneSummary !== lastSummaryRef.current) {
          lastSummaryRef.current = result.sceneSummary;
          setSceneSummary(result.sceneSummary);
        }

        if (result.gaze) {
          onGazeRef.current(result.gaze);
        }
        if (result.event !== 'none') {
          onEventRef.current({
            event: result.event,
            faceX: analysis.faceX,
            waveSide: result.waveSide,
            expression: result.expression,
            sceneSummary: result.sceneSummary,
          });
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
    return () => stopCamera();
  }, [stopCamera]);

  return {
    supported,
    status,
    faceVisible,
    sceneSummary,
    recognizedName,
    captureFaceDescriptor,
    requestCamera: startCamera,
    stopCamera,
  };
}
