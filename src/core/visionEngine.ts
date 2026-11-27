import type { FaceBox } from './faceProfiles';
import type { GazeVector } from './stateMachine';

export type LightingLevel = 'dark' | 'dim' | 'normal' | 'bright';
export type SceneWarmth = 'warm' | 'neutral' | 'cool';
export type FaceZone = 'left' | 'center' | 'right' | 'none';
export type FacialExpression = 'neutral' | 'happy' | 'angry';
export type WaveSide = 'left' | 'right' | 'both' | 'none';

export type VisionEventKind =
  | 'none'
  | 'face_appeared'
  | 'face_left'
  | 'wave_detected'
  | 'close_up'
  | 'sudden_motion'
  | 'big_movement'
  | 'dark_room'
  | 'bright_flash'
  | 'staring_contest'
  | 'side_peek'
  | 'happy_face'
  | 'angry_face'
  | 'general_face';

export interface VisionFrameAnalysis {
  faceDetected: boolean;
  faceX: number; // -1 (left) to 1 (right), mirrored naturally for front camera
  faceY: number; // -1 (up) to 1 (down)
  faceCoverage: number; // 0..1 fraction of frame showing face/skin
  faceZone: FaceZone;
  faceBox?: FaceBox | null;
  expression?: FacialExpression;
  waveSide?: WaveSide;
  isCloseUp: boolean;
  motionScore: number; // 0..1 overall frame motion
  leftZoneMotion: number;
  rightZoneMotion: number;
  motionCentroidX: number; // -1..1
  avgLuma: number; // 0..255
  lighting: LightingLevel;
  warmth: SceneWarmth;
  sceneSummary: string;
}

export interface WaveTrackerState {
  lastMotionSide: -1 | 0 | 1;
  directionFlips: number;
  windowStartAt: number;
  lastWaveTriggeredAt: number;
  faceWasPresent: boolean;
  facePresentSince: number;
  faceAbsentSince: number;
  steadyCenterSince: number;
  lastGreetingAt: number;
  lastFaceLeftAt: number;
  lastCloseUpAt: number;
  lastSuddenMotionAt: number;
  lastBigMovementAt: number;
  lastDarkRoomAt: number;
  lastBrightFlashAt: number;
  lastStaringAt: number;
  lastSidePeekAt: number;
  lastHappyFaceAt: number;
  lastAngryFaceAt: number;
  lastGeneralFaceAt: number;
  happyFrames: number;
  angryFrames: number;
  neutralFrames: number;
  prevAvgLuma: number | null;
  prevMotionScore: number;
  bigMotionFrames: number;
  wasDark: boolean;
}

export interface VisionEventOutput {
  gaze: GazeVector | null;
  event: VisionEventKind;
  waveSide: WaveSide;
  expression: FacialExpression;
  sceneSummary: string;
  nextTracker: WaveTrackerState;
}

export function createWaveTrackerState(): WaveTrackerState {
  return {
    lastMotionSide: 0,
    directionFlips: 0,
    windowStartAt: 0,
    lastWaveTriggeredAt: -Infinity,
    faceWasPresent: false,
    facePresentSince: 0,
    faceAbsentSince: 0,
    steadyCenterSince: 0,
    lastGreetingAt: -Infinity,
    lastFaceLeftAt: -Infinity,
    lastCloseUpAt: -Infinity,
    lastSuddenMotionAt: -Infinity,
    lastBigMovementAt: -Infinity,
    lastDarkRoomAt: -Infinity,
    lastBrightFlashAt: -Infinity,
    lastStaringAt: -Infinity,
    lastSidePeekAt: -Infinity,
    lastHappyFaceAt: -Infinity,
    lastAngryFaceAt: -Infinity,
    lastGeneralFaceAt: -Infinity,
    happyFrames: 0,
    angryFrames: 0,
    neutralFrames: 0,
    prevAvgLuma: null,
    prevMotionScore: 0,
    bigMotionFrames: 0,
    wasDark: false,
  };
}

/**
 * Lightweight YCbCr skin-tone classifier (works across diverse lighting & skin tones
 * with zero external ML model downloads).
 */
export function isSkinTonePixel(r: number, g: number, b: number): boolean {
  if (r < 42 || g < 26 || b < 16) return false;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  if (maxC - minC < 14) return false;
  if (r <= g || r <= b || r - g < 12) return false;

  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return cb >= 74 && cb <= 133 && cr >= 133 && cr <= 179;
}

/**
 * Lightweight on-device facial expression estimator operating on the face bounding box.
 * Compares brow-furrow shadow density vs cheek/mouth-lift contrast to distinguish
 * happy (smiling), angry (furrowed brow / tense), and neutral (general) faces.
 */
export function estimateFacialExpression(
  luma: Uint8Array,
  width: number,
  height: number,
  box: FaceBox | null
): FacialExpression {
  if (!box || box.w < 8 || box.h < 8) {
    return 'neutral';
  }

  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const bw = Math.min(width - x0, Math.floor(box.w));
  const bh = Math.min(height - y0, Math.floor(box.h));
  if (bw < 8 || bh < 8) {
    return 'neutral';
  }

  const regionStats = (
    rx0: number,
    ry0: number,
    rx1: number,
    ry1: number
  ): { mean: number; std: number; brightRatio: number; darkRatio: number } => {
    const sx = x0 + Math.floor(bw * rx0);
    const ex = Math.max(sx + 1, x0 + Math.floor(bw * rx1));
    const sy = y0 + Math.floor(bh * ry0);
    const ey = Math.max(sy + 1, y0 + Math.floor(bh * ry1));

    let sum = 0;
    let sumSq = 0;
    let count = 0;
    for (let y = sy; y < ey; y++) {
      for (let x = sx; x < ex; x++) {
        const v = luma[y * width + x];
        sum += v;
        sumSq += v * v;
        count++;
      }
    }
    if (count === 0) return { mean: 128, std: 0, brightRatio: 0, darkRatio: 0 };
    const mean = sum / count;
    const variance = Math.max(0, sumSq / count - mean * mean);
    const std = Math.sqrt(variance);

    let bright = 0;
    let dark = 0;
    for (let y = sy; y < ey; y++) {
      for (let x = sx; x < ex; x++) {
        const v = luma[y * width + x];
        if (v > mean + 22) bright++;
        if (v < mean - 22) dark++;
      }
    }
    return {
      mean,
      std,
      brightRatio: bright / count,
      darkRatio: dark / count,
    };
  };

  const forehead = regionStats(0.25, 0.08, 0.75, 0.24);
  const browCenter = regionStats(0.32, 0.24, 0.68, 0.4);
  const cheeks = regionStats(0.16, 0.46, 0.84, 0.64);
  const mouth = regionStats(0.24, 0.65, 0.76, 0.86);

  // Smile: bright teeth / wide high-contrast mouth band + lifted bright cheeks
  const mouthContrast = mouth.std;
  const smileScore =
    (mouth.brightRatio >= 0.14 ? 1 : 0) +
    (mouthContrast >= 24 ? 1 : 0) +
    (cheeks.mean >= browCenter.mean + 6 ? 1 : 0);

  // Angry: dark furrowed brow crease compared to forehead + high brow contrast + tense mouth
  const browDrop = forehead.mean - browCenter.mean;
  const angryScore =
    (browDrop >= 18 ? 1 : 0) +
    (browCenter.darkRatio >= 0.16 ? 1 : 0) +
    (mouth.brightRatio < 0.09 && browCenter.std >= 22 ? 1 : 0);

  if (angryScore >= 3 && smileScore < 2) {
    return 'angry';
  }
  if (smileScore >= 3) {
    return 'happy';
  }
  return 'neutral';
}

export function buildSceneSummary(params: {
  lighting: LightingLevel;
  warmth: SceneWarmth;
  faceDetected: boolean;
  faceZone: FaceZone;
  isCloseUp: boolean;
  motionScore: number;
  expression?: FacialExpression;
}): string {
  const { lighting, faceDetected, faceZone, isCloseUp, motionScore, expression } = params;

  if (lighting === 'dark') {
    return 'Dark room';
  }
  if (lighting === 'bright' && !faceDetected) {
    return 'Very bright light';
  }
  if (isCloseUp) {
    return 'Super close!';
  }
  if (motionScore >= 0.68) {
    return 'Fast movement!';
  }
  if (faceDetected) {
    if (expression === 'happy') return 'Happy smile!';
    if (expression === 'angry') return 'Angry face!';
    const pos =
      faceZone === 'left'
        ? 'left'
        : faceZone === 'right'
          ? 'right'
          : 'center';
    return `Seeing you (${pos})`;
  }
  if (motionScore >= 0.18) {
    return 'Motion nearby';
  }
  if (lighting === 'dim') {
    return 'Dim room';
  }
  return 'Watching room';
}

/**
 * Pure pixel analyzer operating on a small RGBA frame (e.g. 64x48) plus optional previous grayscale frame.
 * Computes face centroid, face bounding box, expression, closeness, zone motion, brightness, and summary.
 */
export function analyzeVisionFrame(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  prevLuma?: Uint8Array | null
): { analysis: VisionFrameAnalysis; luma: Uint8Array } {
  const pixelCount = width * height;
  const luma = new Uint8Array(pixelCount);

  let skinCount = 0;
  let skinSumX = 0;
  let skinSumY = 0;
  let skinMinX = width;
  let skinMaxX = 0;
  let skinMinY = height;
  let skinMaxY = 0;

  let motionCount = 0;
  let motionSumX = 0;
  let leftMotion = 0;
  let rightMotion = 0;

  let sumLuma = 0;
  let sumR = 0;
  let sumB = 0;

  const halfW = width / 2;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const off = idx * 4;
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];

      const lum = (r * 77 + g * 150 + b * 29) >> 8;
      luma[idx] = lum;
      sumLuma += lum;
      sumR += r;
      sumB += b;

      // Focus face-skin estimation on upper 88% of frame where a user's face naturally sits
      if (y < height * 0.88 && isSkinTonePixel(r, g, b)) {
        skinCount++;
        skinSumX += x;
        skinSumY += y;
        if (x < skinMinX) skinMinX = x;
        if (x > skinMaxX) skinMaxX = x;
        if (y < skinMinY) skinMinY = y;
        if (y > skinMaxY) skinMaxY = y;
      }

      if (prevLuma && prevLuma.length === pixelCount) {
        const diff = Math.abs(lum - prevLuma[idx]);
        if (diff > 20) {
          motionCount++;
          motionSumX += x;
          if (x < halfW) leftMotion++;
          else rightMotion++;
        }
      }
    }
  }

  const avgLuma = pixelCount > 0 ? sumLuma / pixelCount : 0;
  const avgR = pixelCount > 0 ? sumR / pixelCount : 0;
  const avgB = pixelCount > 0 ? sumB / pixelCount : 0;

  const lighting: LightingLevel =
    avgLuma < 36
      ? 'dark'
      : avgLuma < 74
        ? 'dim'
        : avgLuma > 205
          ? 'bright'
          : 'normal';

  const warmth: SceneWarmth =
    avgR - avgB > 18 ? 'warm' : avgB - avgR > 18 ? 'cool' : 'neutral';

  const faceCoverage = pixelCount > 0 ? skinCount / pixelCount : 0;
  const faceDetected = lighting !== 'dark' && faceCoverage >= 0.025;

  // Mirror X so moving your head right on a selfie camera moves Robo's gaze right toward you
  const rawFaceX = skinCount > 0 ? skinSumX / skinCount / width : 0.5;
  const rawFaceY = skinCount > 0 ? skinSumY / skinCount / height : 0.5;
  const faceX = faceDetected ? Number(((0.5 - rawFaceX) * 2).toFixed(3)) : 0;
  const faceY = faceDetected ? Number(((rawFaceY - 0.5) * 2).toFixed(3)) : 0;
  const clampedFaceX = Math.max(-1, Math.min(1, faceX));
  const clampedFaceY = Math.max(-1, Math.min(1, faceY));

  const faceZone: FaceZone = !faceDetected
    ? 'none'
    : clampedFaceX < -0.26
      ? 'left'
      : clampedFaceX > 0.26
        ? 'right'
        : 'center';

  const faceBox: FaceBox | null =
    faceDetected && skinMaxX > skinMinX && skinMaxY > skinMinY
      ? {
          x: skinMinX,
          y: skinMinY,
          w: skinMaxX - skinMinX + 1,
          h: skinMaxY - skinMinY + 1,
        }
      : null;

  const expression: FacialExpression = faceDetected
    ? estimateFacialExpression(luma, width, height, faceBox)
    : 'neutral';

  const motionScore = pixelCount > 0 ? Math.min(1, motionCount / (pixelCount * 0.2)) : 0;
  const leftZoneMotion = pixelCount > 0 ? Math.min(1, leftMotion / (pixelCount * 0.1)) : 0;
  const rightZoneMotion = pixelCount > 0 ? Math.min(1, rightMotion / (pixelCount * 0.1)) : 0;
  const rawMotionX = motionCount > 0 ? motionSumX / motionCount / width : 0.5;
  const motionCentroidX = motionCount > 0 ? Number(((0.5 - rawMotionX) * 2).toFixed(3)) : 0;
  const isCloseUp = faceDetected && faceCoverage >= 0.3;

  // Determine which side the hand wave/gesture occurred on (mirrored for selfie camera)
  const waveSide: WaveSide =
    leftZoneMotion >= 0.22 && rightZoneMotion >= 0.22
      ? 'both'
      : motionCentroidX < -0.14
        ? 'left'
        : motionCentroidX > 0.14
          ? 'right'
          : 'none';

  const sceneSummary = buildSceneSummary({
    lighting,
    warmth,
    faceDetected,
    faceZone,
    isCloseUp,
    motionScore,
    expression,
  });

  return {
    luma,
    analysis: {
      faceDetected,
      faceX: clampedFaceX,
      faceY: clampedFaceY,
      faceCoverage: Number(faceCoverage.toFixed(4)),
      faceZone,
      faceBox,
      expression,
      waveSide,
      isCloseUp,
      motionScore: Number(motionScore.toFixed(3)),
      leftZoneMotion: Number(leftZoneMotion.toFixed(3)),
      rightZoneMotion: Number(rightZoneMotion.toFixed(3)),
      motionCentroidX: Math.max(-1, Math.min(1, motionCentroidX)),
      avgLuma: Number(avgLuma.toFixed(1)),
      lighting,
      warmth,
      sceneSummary,
    },
  };
}

/**
 * Evaluates frame analysis against temporal tracker state to emit rich, varied camera reactions:
 * - bright_flash, dark_room, wave_detected (with left/right/both mirror side),
 * - sudden_motion, big_movement, happy_face, angry_face, general_face,
 * - face_appeared, face_left, close_up, staring_contest, side_peek
 */
export function evaluateVisionInteraction(
  tracker: WaveTrackerState,
  analysis: VisionFrameAnalysis,
  now: number
): VisionEventOutput {
  const next: WaveTrackerState = { ...tracker };
  let event: VisionEventKind = 'none';
  const expression: FacialExpression = analysis.expression ?? 'neutral';
  const waveSide: WaveSide = analysis.waveSide ?? 'right';

  const lumaDelta =
    tracker.prevAvgLuma !== null ? analysis.avgLuma - tracker.prevAvgLuma : 0;

  // 1. Sudden Bright Flash / Glare (dazzled)
  if (
    (lumaDelta >= 44 && analysis.avgLuma >= 155) ||
    (analysis.lighting === 'bright' && tracker.prevAvgLuma !== null && tracker.prevAvgLuma < 170)
  ) {
    if (now - tracker.lastBrightFlashAt >= 5500) {
      event = 'bright_flash';
      next.lastBrightFlashAt = now;
    }
  }

  // 2. Room Went Dark / Hand Covered Lens (cozy night mode)
  const isDarkNow = analysis.lighting === 'dark';
  if (event === 'none' && isDarkNow && !tracker.wasDark) {
    if (now - tracker.lastDarkRoomAt >= 5500) {
      event = 'dark_room';
      next.lastDarkRoomAt = now;
    }
  }
  next.wasDark = isDarkNow;

  // 3. Hand-wave oscillation detection (alternating horizontal motion + side mirroring)
  if (event === 'none' && analysis.motionScore >= 0.14 && analysis.motionScore <= 0.88) {
    const side: -1 | 0 | 1 =
      analysis.motionCentroidX < -0.1
        ? -1
        : analysis.motionCentroidX > 0.1
          ? 1
          : 0;

    if (now - next.windowStartAt > 1650) {
      next.windowStartAt = now;
      next.directionFlips = 0;
      next.lastMotionSide = side;
    } else if (side !== 0 && next.lastMotionSide !== 0 && side !== next.lastMotionSide) {
      next.directionFlips += 1;
      next.lastMotionSide = side;
    } else if (side !== 0 && next.lastMotionSide === 0) {
      next.lastMotionSide = side;
    }

    if (next.directionFlips >= 2 && now - next.lastWaveTriggeredAt >= 3200) {
      event = 'wave_detected';
      next.lastWaveTriggeredAt = now;
      next.directionFlips = 0;
      next.windowStartAt = now;
    }
  } else if (now - next.windowStartAt > 1750) {
    next.directionFlips = 0;
    next.lastMotionSide = 0;
  }

  // 4. Sudden Fast Motion Burst (startled jump-scare / quick movement)
  if (
    event === 'none' &&
    analysis.motionScore >= 0.7 &&
    tracker.prevMotionScore < 0.28 &&
    now - tracker.lastSuddenMotionAt >= 4500
  ) {
    event = 'sudden_motion';
    next.lastSuddenMotionAt = now;
  }

  // 5. Sustained Lively Multi-Zone Movement (user dancing/grooving!)
  if (analysis.leftZoneMotion >= 0.28 && analysis.rightZoneMotion >= 0.28) {
    next.bigMotionFrames = Math.min(10, tracker.bigMotionFrames + 1);
    if (
      event === 'none' &&
      next.bigMotionFrames >= 4 &&
      now - tracker.lastBigMovementAt >= 6500
    ) {
      event = 'big_movement';
      next.lastBigMovementAt = now;
      next.bigMotionFrames = 0;
    }
  } else {
    next.bigMotionFrames = Math.max(0, tracker.bigMotionFrames - 1);
  }

  // 6. Face presence & expression lifecycle
  if (analysis.faceDetected) {
    if (!tracker.faceWasPresent) {
      next.facePresentSince = now;
      next.faceAbsentSince = 0;
      if (event === 'none' && now - tracker.lastGreetingAt >= 5000) {
        event = 'face_appeared';
        next.lastGreetingAt = now;
      }
    }

    // Track sustained facial expressions (happy, angry, general/neutral)
    if (expression === 'happy') {
      next.happyFrames = Math.min(12, tracker.happyFrames + 1);
      next.angryFrames = 0;
      next.neutralFrames = 0;
      if (event === 'none' && next.happyFrames >= 4 && now - tracker.lastHappyFaceAt >= 4800) {
        event = 'happy_face';
        next.lastHappyFaceAt = now;
        next.happyFrames = 0;
      }
    } else if (expression === 'angry') {
      next.angryFrames = Math.min(12, tracker.angryFrames + 1);
      next.happyFrames = 0;
      next.neutralFrames = 0;
      if (event === 'none' && next.angryFrames >= 4 && now - tracker.lastAngryFaceAt >= 5200) {
        event = 'angry_face';
        next.lastAngryFaceAt = now;
        next.angryFrames = 0;
      }
    } else {
      next.happyFrames = Math.max(0, tracker.happyFrames - 1);
      next.angryFrames = Math.max(0, tracker.angryFrames - 1);
      next.neutralFrames = Math.min(20, tracker.neutralFrames + 1);
    }

    // Close-up lean in
    if (event === 'none' && analysis.isCloseUp && now - tracker.lastCloseUpAt >= 5000) {
      event = 'close_up';
      next.lastCloseUpAt = now;
    }

    // Side peek from far left or right edge
    if (
      event === 'none' &&
      Math.abs(analysis.faceX) >= 0.56 &&
      now - tracker.lastSidePeekAt >= 5500
    ) {
      event = 'side_peek';
      next.lastSidePeekAt = now;
    }

    // Steady centered eye contact -> playful staring contest shy wink!
    if (Math.abs(analysis.faceX) < 0.24 && !analysis.isCloseUp && analysis.motionScore < 0.2) {
      if (next.steadyCenterSince === 0) {
        next.steadyCenterSince = now;
      } else if (
        event === 'none' &&
        now - next.steadyCenterSince >= 5500 &&
        now - tracker.lastStaringAt >= 12000
      ) {
        event = 'staring_contest';
        next.lastStaringAt = now;
        next.steadyCenterSince = now;
      }
    } else {
      next.steadyCenterSince = 0;
    }
  } else {
    next.steadyCenterSince = 0;
    next.happyFrames = 0;
    next.angryFrames = 0;
    next.neutralFrames = 0;
    if (tracker.faceWasPresent) {
      next.faceAbsentSince = now;
    }
    // User stepped away after being seen for at least 1.2s
    if (
      event === 'none' &&
      !isDarkNow &&
      next.faceAbsentSince > 0 &&
      next.facePresentSince > 0 &&
      next.faceAbsentSince - next.facePresentSince >= 1200 &&
      now - next.faceAbsentSince >= 1700 &&
      now - tracker.lastFaceLeftAt >= 7000
    ) {
      event = 'face_left';
      next.lastFaceLeftAt = now;
      next.facePresentSince = 0;
    }
  }

  next.faceWasPresent = analysis.faceDetected;
  next.prevAvgLuma = analysis.avgLuma;
  next.prevMotionScore = analysis.motionScore;

  // Responsive, wide-range gaze & head tracking
  const gaze: GazeVector | null = analysis.faceDetected
    ? {
        x: Math.max(-0.95, Math.min(0.95, analysis.faceX * 1.05)),
        y: Math.max(-0.75, Math.min(0.75, analysis.faceY * 0.9)),
      }
    : analysis.motionScore >= 0.14
      ? { x: analysis.motionCentroidX * 0.75, y: 0 }
      : null;

  return {
    gaze,
    event,
    waveSide,
    expression,
    sceneSummary: analysis.sceneSummary,
    nextTracker: next,
  };
}
