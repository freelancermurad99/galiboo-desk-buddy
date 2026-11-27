import type { GazeVector } from './stateMachine';

export type LightingLevel = 'dark' | 'dim' | 'normal' | 'bright';
export type SceneWarmth = 'warm' | 'neutral' | 'cool';
export type FaceZone = 'left' | 'center' | 'right' | 'none';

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
  | 'side_peek';

export interface VisionFrameAnalysis {
  faceDetected: boolean;
  faceX: number; // -1 (left) to 1 (right), mirrored naturally for front camera
  faceY: number; // -1 (up) to 1 (down)
  faceCoverage: number; // 0..1 fraction of frame showing face/skin
  faceZone: FaceZone;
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
  prevAvgLuma: number | null;
  prevMotionScore: number;
  bigMotionFrames: number;
  wasDark: boolean;
}

export interface VisionEventOutput {
  gaze: GazeVector | null;
  event: VisionEventKind;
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

export function buildSceneSummary(params: {
  lighting: LightingLevel;
  warmth: SceneWarmth;
  faceDetected: boolean;
  faceZone: FaceZone;
  isCloseUp: boolean;
  motionScore: number;
}): string {
  const { lighting, warmth, faceDetected, faceZone, isCloseUp, motionScore } = params;

  if (lighting === 'dark') {
    return 'Dark room / lens covered';
  }
  if (lighting === 'bright' && !faceDetected) {
    return 'Very bright light';
  }
  if (isCloseUp) {
    return 'You leaned in super close';
  }
  if (motionScore >= 0.68) {
    return 'Fast movement right in front';
  }
  if (faceDetected) {
    const pos =
      faceZone === 'left'
        ? 'on the left'
        : faceZone === 'right'
          ? 'on the right'
          : 'centered';
    const lightTag =
      lighting === 'dim'
        ? 'Dim light'
        : warmth === 'warm'
          ? 'Warm light'
          : warmth === 'cool'
            ? 'Cool light'
            : 'Clear view';
    return `Seeing you ${pos} · ${lightTag}`;
  }
  if (motionScore >= 0.18) {
    return 'Spotting movement nearby';
  }
  if (lighting === 'dim') {
    return 'Quiet dim room · Watching';
  }
  return 'Scanning room · Waiting for you';
}

/**
 * Pure pixel analyzer operating on a small RGBA frame (e.g. 64x48) plus optional previous grayscale frame.
 * Computes face centroid, closeness, zone motion, room brightness, warmth, and scene summary.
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

  const motionScore = pixelCount > 0 ? Math.min(1, motionCount / (pixelCount * 0.2)) : 0;
  const leftZoneMotion = pixelCount > 0 ? Math.min(1, leftMotion / (pixelCount * 0.1)) : 0;
  const rightZoneMotion = pixelCount > 0 ? Math.min(1, rightMotion / (pixelCount * 0.1)) : 0;
  const rawMotionX = motionCount > 0 ? motionSumX / motionCount / width : 0.5;
  const motionCentroidX = motionCount > 0 ? Number(((0.5 - rawMotionX) * 2).toFixed(3)) : 0;
  const isCloseUp = faceDetected && faceCoverage >= 0.3;

  const sceneSummary = buildSceneSummary({
    lighting,
    warmth,
    faceDetected,
    faceZone,
    isCloseUp,
    motionScore,
  });

  return {
    luma,
    analysis: {
      faceDetected,
      faceX: clampedFaceX,
      faceY: clampedFaceY,
      faceCoverage: Number(faceCoverage.toFixed(4)),
      faceZone,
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
 * - bright_flash (sudden light / flash -> dazzled)
 * - dark_room (lights off / lens covered -> cozy)
 * - wave_detected (alternating hand wave -> waving)
 * - sudden_motion (quick startle burst -> surprised)
 * - big_movement (sustained lively two-sided dancing/gesturing -> dancing)
 * - face_appeared (peek-a-boo return -> happy)
 * - face_left (user walked away -> searching)
 * - close_up (leaned very close -> affectionate)
 * - staring_contest (steady eye contact -> shy wink)
 * - side_peek (peeking from far left/right edge -> curious mirror tilt)
 */
export function evaluateVisionInteraction(
  tracker: WaveTrackerState,
  analysis: VisionFrameAnalysis,
  now: number
): VisionEventOutput {
  const next: WaveTrackerState = { ...tracker };
  let event: VisionEventKind = 'none';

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

  // 3. Hand-wave oscillation detection (alternating horizontal motion)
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

    if (next.directionFlips >= 2 && now - next.lastWaveTriggeredAt >= 3800) {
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

  // 6. Face presence lifecycle (appeared, left, close-up, staring contest, side peek)
  if (analysis.faceDetected) {
    if (!tracker.faceWasPresent) {
      next.facePresentSince = now;
      next.faceAbsentSince = 0;
      if (event === 'none' && now - tracker.lastGreetingAt >= 5000) {
        event = 'face_appeared';
        next.lastGreetingAt = now;
      }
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

  const gaze: GazeVector | null = analysis.faceDetected
    ? {
        x: Math.max(-0.85, Math.min(0.85, analysis.faceX * 0.9)),
        y: Math.max(-0.65, Math.min(0.65, analysis.faceY * 0.75)),
      }
    : analysis.motionScore >= 0.14
      ? { x: analysis.motionCentroidX * 0.65, y: 0 }
      : null;

  return {
    gaze,
    event,
    sceneSummary: analysis.sceneSummary,
    nextTracker: next,
  };
}
