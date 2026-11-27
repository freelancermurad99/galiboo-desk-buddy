import type { FaceBox } from './faceProfiles';
import type { WaveSide } from './visionEngine';

export type MediaPipeExpression =
  | 'neutral'
  | 'happy'
  | 'angry'
  | 'surprised'
  | 'wink'
  | 'kiss';

export type HandGestureKind =
  | 'none'
  | 'open_palm'
  | 'thumb_up'
  | 'victory'
  | 'closed_fist'
  | 'pointing_up'
  | 'i_love_you'
  | 'thumb_down';

export interface BlendshapeCategory {
  categoryName: string;
  score: number;
}

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

export interface HeadPoseAngles {
  yaw: number; // -1..1 (left to right)
  pitch: number; // -1..1 (up to down)
  roll: number; // degrees (-25..25)
}

export interface HandDetectionSummary {
  gesture: HandGestureKind;
  handSide: WaveSide; // mirrored for front selfie camera: 'left' | 'right' | 'both' | 'none'
  pointerX: number | null; // -1..1 mirrored X of index fingertip
  pointerY: number | null; // -1..1 Y of index fingertip
  handsCount: number;
}

export interface MediaPipeFrameResult {
  faceDetected: boolean;
  faceX: number;
  faceY: number;
  faceBox: FaceBox | null;
  headPose: HeadPoseAngles;
  expression: MediaPipeExpression;
  isCloseUp: boolean;
  hand: HandDetectionSummary;
}

const MEDIAPIPE_BUNDLE_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs';
const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const FACE_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const GESTURE_RECOGNIZER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';

/**
 * Pure classifier mapping MediaPipe's 52 ARKit blendshapes into Robo's expressive reactions.
 */
export function classifyBlendshapes(
  categories: BlendshapeCategory[] | undefined | null
): MediaPipeExpression {
  if (!categories || categories.length === 0) {
    return 'neutral';
  }

  const map = new Map<string, number>();
  for (const c of categories) {
    map.set(c.categoryName, c.score);
  }

  const get = (name: string) => map.get(name) ?? 0;

  const smile = (get('mouthSmileLeft') + get('mouthSmileRight')) / 2;
  const browDown = (get('browDownLeft') + get('browDownRight')) / 2;
  const frown = (get('mouthFrownLeft') + get('mouthFrownRight')) / 2;
  const jawOpen = get('jawOpen');
  const eyeWide = (get('eyeWideLeft') + get('eyeWideRight')) / 2;
  const pucker = get('mouthPucker');
  const blinkL = get('eyeBlinkLeft');
  const blinkR = get('eyeBlinkRight');

  // Surprised: jaw open + wide eyes
  if (jawOpen >= 0.44 && eyeWide >= 0.22) {
    return 'surprised';
  }
  // Angry: clear furrowed brows (+ optional frown/press)
  if (browDown >= 0.34 && smile < 0.25) {
    return 'angry';
  }
  if (browDown >= 0.24 && frown >= 0.35 && smile < 0.2) {
    return 'angry';
  }
  // Kiss / cute pucker
  if (pucker >= 0.58 && smile < 0.3) {
    return 'kiss';
  }
  // Intentional single-eye wink
  if ((blinkL >= 0.58 && blinkR <= 0.24) || (blinkR >= 0.58 && blinkL <= 0.24)) {
    return 'wink';
  }
  // Happy smile
  if (smile >= 0.42) {
    return 'happy';
  }

  return 'neutral';
}

/**
 * Extracts normalized yaw, pitch (-1..1) and roll (degrees) from MediaPipe's 4x4 facial transformation matrix.
 */
export function extractHeadPoseFromMatrix(matrixData?: Float32Array | number[] | null): HeadPoseAngles {
  if (!matrixData || matrixData.length < 16) {
    return { yaw: 0, pitch: 0, roll: 0 };
  }

  // Column-major 4x4 rotation matrix
  const r00 = matrixData[0];
  const r10 = matrixData[1];
  const r20 = matrixData[2];
  const r21 = matrixData[6];
  const r22 = matrixData[10];

  const sy = Math.sqrt(r00 * r00 + r10 * r10);
  const pitchRad = Math.atan2(r21, r22);
  const yawRad = Math.atan2(-r20, Math.max(1e-5, sy));
  const rollRad = Math.atan2(r10, r00);

  const deg = 180 / Math.PI;
  const yawDeg = yawRad * deg;
  const pitchDeg = pitchRad * deg;
  const rollDeg = rollRad * deg;

  return {
    yaw: Math.max(-1, Math.min(1, Number((-yawDeg / 28).toFixed(3)))),
    pitch: Math.max(-1, Math.min(1, Number((pitchDeg / 24).toFixed(3)))),
    roll: Math.max(-24, Math.min(24, Number((-rollDeg).toFixed(1)))),
  };
}

/**
 * Pure mapper converting MediaPipe GestureRecognizer output into mirrored Left/Right hand side & gesture.
 */
export function classifyHandGestures(raw: {
  gestures?: Array<Array<{ categoryName: string; score: number }>>;
  handednesses?: Array<Array<{ categoryName: string; score: number }>>;
  landmarks?: Array<NormalizedLandmark[]>;
} | null | undefined): HandDetectionSummary {
  const empty: HandDetectionSummary = {
    gesture: 'none',
    handSide: 'none',
    pointerX: null,
    pointerY: null,
    handsCount: 0,
  };

  if (!raw || !raw.landmarks || raw.landmarks.length === 0) {
    return empty;
  }

  const handsCount = raw.landmarks.length;
  let sawLeft = false;
  let sawRight = false;
  let bestGesture: HandGestureKind = 'none';
  let bestScore = 0;
  let pointerX: number | null = null;
  let pointerY: number | null = null;

  for (let i = 0; i < handsCount; i++) {
    const handMarks = raw.landmarks[i];
    const wrist = handMarks[0];
    const indexTip = handMarks[8];

    // Use wrist X on mirrored selfie camera as authoritative visual side (left vs right of screen)
    const handedLabel = raw.handednesses?.[i]?.[0]?.categoryName?.toLowerCase() ?? '';
    if (handedLabel === 'left') {
      // MediaPipe reports anatomical handedness on unmirrored selfie frame -> visual right on screen
      sawRight = true;
    } else if (handedLabel === 'right') {
      sawLeft = true;
    } else if (wrist) {
      if (wrist.x > 0.5) sawLeft = true;
      else sawRight = true;
    }

    if (indexTip && pointerX === null) {
      pointerX = Math.max(-1, Math.min(1, Number(((0.5 - indexTip.x) * 2).toFixed(3))));
      pointerY = Math.max(-1, Math.min(1, Number(((indexTip.y - 0.5) * 2).toFixed(3))));
    }

    const topGesture = raw.gestures?.[i]?.[0];
    if (topGesture && topGesture.score >= 0.52 && topGesture.score > bestScore) {
      const mapped = mapGestureName(topGesture.categoryName);
      if (mapped !== 'none') {
        bestGesture = mapped;
        bestScore = topGesture.score;
      }
    }
  }

  const handSide: WaveSide =
    sawLeft && sawRight ? 'both' : sawLeft ? 'left' : sawRight ? 'right' : 'none';

  return {
    gesture: bestGesture,
    handSide,
    pointerX,
    pointerY,
    handsCount,
  };
}

function mapGestureName(name: string): HandGestureKind {
  switch (name) {
    case 'Open_Palm':
      return 'open_palm';
    case 'Thumb_Up':
      return 'thumb_up';
    case 'Victory':
      return 'victory';
    case 'Closed_Fist':
      return 'closed_fist';
    case 'Pointing_Up':
      return 'pointing_up';
    case 'ILoveYou':
      return 'i_love_you';
    case 'Thumb_Down':
      return 'thumb_down';
    default:
      return 'none';
  }
}

interface MediaPipeFaceLandmarkerLike {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => {
    faceLandmarks?: NormalizedLandmark[][];
    faceBlendshapes?: Array<{ categories: BlendshapeCategory[] }>;
    facialTransformationMatrixes?: Array<{ data: Float32Array }>;
  };
  close: () => void;
}

interface MediaPipeGestureRecognizerLike {
  recognizeForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => {
    gestures?: Array<Array<{ categoryName: string; score: number }>>;
    handednesses?: Array<Array<{ categoryName: string; score: number }>>;
    landmarks?: NormalizedLandmark[][];
  };
  close: () => void;
}

export interface MediaPipeEngineHandle {
  processVideoFrame: (
    video: HTMLVideoElement,
    timestampMs: number,
    sampleW: number,
    sampleH: number
  ) => MediaPipeFrameResult | null;
  dispose: () => void;
}

/**
 * Dynamically initializes Google MediaPipe FaceLandmarker + GestureRecognizer on-device in WebAssembly.
 * Returns null cleanly if offline or unsupported so the local pixel vision engine takes over seamlessly.
 */
export async function createMediaPipeEngine(): Promise<MediaPipeEngineHandle | null> {
  if (typeof window === 'undefined' || !navigator.onLine) {
    return null;
  }

  try {
    const mod = (await import(/* @vite-ignore */ MEDIAPIPE_BUNDLE_URL)) as {
      FilesetResolver: { forVisionTasks: (wasmRoot: string) => Promise<unknown> };
      FaceLandmarker: {
        createFromOptions: (vision: unknown, opts: unknown) => Promise<MediaPipeFaceLandmarkerLike>;
      };
      GestureRecognizer: {
        createFromOptions: (
          vision: unknown,
          opts: unknown
        ) => Promise<MediaPipeGestureRecognizerLike>;
      };
    };

    const vision = await mod.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

    const [faceLandmarker, gestureRecognizer] = await Promise.all([
      mod.FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: FACE_LANDMARKER_MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      }).catch(() =>
        mod.FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: FACE_LANDMARKER_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        })
      ),
      mod.GestureRecognizer.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: GESTURE_RECOGNIZER_MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
      }).catch(() =>
        mod.GestureRecognizer.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: GESTURE_RECOGNIZER_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
        })
      ),
    ]);

    let lastTimestamp = -1;

    return {
      processVideoFrame(video, timestampMs, sampleW, sampleH) {
        if (video.readyState < 2 || video.videoWidth === 0) {
          return null;
        }
        const safeTs = timestampMs <= lastTimestamp ? lastTimestamp + 1 : Math.floor(timestampMs);
        lastTimestamp = safeTs;

        let faceDetected = false;
        let faceX = 0;
        let faceY = 0;
        let faceBox: FaceBox | null = null;
        let headPose: HeadPoseAngles = { yaw: 0, pitch: 0, roll: 0 };
        let expression: MediaPipeExpression = 'neutral';
        let isCloseUp = false;

        try {
          const faceRes = faceLandmarker.detectForVideo(video, safeTs);
          const marks = faceRes.faceLandmarks?.[0];
          if (marks && marks.length > 10) {
            faceDetected = true;
            let minX = 1;
            let maxX = 0;
            let minY = 1;
            let maxY = 0;
            for (let i = 0; i < marks.length; i += 4) {
              const p = marks[i];
              if (p.x < minX) minX = p.x;
              if (p.x > maxX) maxX = p.x;
              if (p.y < minY) minY = p.y;
              if (p.y > maxY) maxY = p.y;
            }
            const cx = (minX + maxX) / 2;
            const cy = (minY + maxY) / 2;
            const bw = maxX - minX;
            const bh = maxY - minY;
            faceX = Math.max(-1, Math.min(1, Number(((0.5 - cx) * 2).toFixed(3))));
            faceY = Math.max(-1, Math.min(1, Number(((cy - 0.5) * 2).toFixed(3))));
            isCloseUp = bw * bh >= 0.22;
            faceBox = {
              x: minX * sampleW,
              y: minY * sampleH,
              w: bw * sampleW,
              h: bh * sampleH,
            };

            const matrix = faceRes.facialTransformationMatrixes?.[0]?.data;
            headPose = extractHeadPoseFromMatrix(matrix);
            expression = classifyBlendshapes(faceRes.faceBlendshapes?.[0]?.categories);
          }
        } catch {
          // Non-fatal frame error
        }

        let hand: HandDetectionSummary = {
          gesture: 'none',
          handSide: 'none',
          pointerX: null,
          pointerY: null,
          handsCount: 0,
        };

        try {
          const handRes = gestureRecognizer.recognizeForVideo(video, safeTs);
          hand = classifyHandGestures(handRes);
        } catch {
          // Non-fatal hand frame error
        }

        return {
          faceDetected,
          faceX,
          faceY,
          faceBox,
          headPose,
          expression,
          isCloseUp,
          hand,
        };
      },
      dispose() {
        try {
          faceLandmarker.close();
        } catch {
          // Ignore close error
        }
        try {
          gestureRecognizer.close();
        } catch {
          // Ignore close error
        }
      },
    };
  } catch {
    return null;
  }
}
