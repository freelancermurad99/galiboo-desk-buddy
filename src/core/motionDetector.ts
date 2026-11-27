import type { GazeVector } from './stateMachine';

export interface AccelVector {
  x: number | null;
  y: number | null;
  z: number | null;
}

export interface MotionSample {
  linearAccel?: AccelVector | null;
  accelWithGravity?: AccelVector | null;
  timestamp: number;
}

export interface MotionDetectorConfig {
  sensitivity: number; // 1 (low) to 10 (high)
  cooldownMs: number;
  windowMs: number;
}

export interface MotionFilterState {
  gravityX: number;
  gravityY: number;
  gravityZ: number;
  initialized: boolean;
  lastPeakAt: number;
  lastTriggeredAt: number;
}

export interface MotionDetectionResult {
  triggered: boolean;
  magnitude: number;
  threshold: number;
  intensity: number; // normalized 0..1 when triggered
  directionX: number; // -1 or 1
  nextState: MotionFilterState;
}

const GRAVITY_ALPHA = 0.8;

export function sensitivityToThreshold(sensitivity: number): number {
  const clamped = Math.max(1, Math.min(10, Number.isFinite(sensitivity) ? sensitivity : 5));
  // 1 -> 24.0 m/s^2 (firm shake), 5 -> ~16.7 m/s^2 (balanced), 10 -> 7.5 m/s^2 (very responsive)
  return Number((24 - ((clamped - 1) / 9) * 16.5).toFixed(2));
}

export function createMotionFilterState(): MotionFilterState {
  return {
    gravityX: 0,
    gravityY: 0,
    gravityZ: 9.81,
    initialized: false,
    lastPeakAt: -Infinity,
    lastTriggeredAt: -Infinity,
  };
}

function hasValidVector(vec?: AccelVector | null): vec is { x: number; y: number; z: number } {
  return (
    vec !== null &&
    vec !== undefined &&
    typeof vec.x === 'number' &&
    typeof vec.y === 'number' &&
    typeof vec.z === 'number' &&
    Number.isFinite(vec.x) &&
    Number.isFinite(vec.y) &&
    Number.isFinite(vec.z)
  );
}

export function processMotionSample(
  state: MotionFilterState,
  sample: MotionSample,
  config: MotionDetectorConfig
): MotionDetectionResult {
  const threshold = sensitivityToThreshold(config.sensitivity);
  let lx = 0;
  let ly = 0;
  let lz = 0;

  let nextGravityX = state.gravityX;
  let nextGravityY = state.gravityY;
  let nextGravityZ = state.gravityZ;
  let initialized = state.initialized;

  if (hasValidVector(sample.linearAccel)) {
    lx = sample.linearAccel.x;
    ly = sample.linearAccel.y;
    lz = sample.linearAccel.z;
    initialized = true;
  } else if (hasValidVector(sample.accelWithGravity)) {
    const gx = sample.accelWithGravity.x;
    const gy = sample.accelWithGravity.y;
    const gz = sample.accelWithGravity.z;

    if (!initialized) {
      nextGravityX = gx;
      nextGravityY = gy;
      nextGravityZ = gz;
      initialized = true;
    } else {
      nextGravityX = GRAVITY_ALPHA * state.gravityX + (1 - GRAVITY_ALPHA) * gx;
      nextGravityY = GRAVITY_ALPHA * state.gravityY + (1 - GRAVITY_ALPHA) * gy;
      nextGravityZ = GRAVITY_ALPHA * state.gravityZ + (1 - GRAVITY_ALPHA) * gz;
      lx = gx - nextGravityX;
      ly = gy - nextGravityY;
      lz = gz - nextGravityZ;
    }
  } else {
    return {
      triggered: false,
      magnitude: 0,
      threshold,
      intensity: 0,
      directionX: 1,
      nextState: state,
    };
  }

  const magnitude = Math.sqrt(lx * lx + ly * ly + lz * lz);
  const inCooldown = sample.timestamp - state.lastTriggeredAt < config.cooldownMs;

  if (inCooldown || magnitude < threshold) {
    return {
      triggered: false,
      magnitude,
      threshold,
      intensity: 0,
      directionX: lx < 0 ? -1 : 1,
      nextState: {
        ...state,
        gravityX: nextGravityX,
        gravityY: nextGravityY,
        gravityZ: nextGravityZ,
        initialized,
      },
    };
  }

  const isStrongSingleImpulse = magnitude >= threshold * 1.45;
  const isConfirmedDoublePeak = sample.timestamp - state.lastPeakAt <= config.windowMs;

  if (isStrongSingleImpulse || isConfirmedDoublePeak) {
    const normalizedIntensity = Math.max(
      0.35,
      Math.min(1, (magnitude - threshold) / (threshold * 1.1) + 0.4)
    );
    return {
      triggered: true,
      magnitude,
      threshold,
      intensity: Number(normalizedIntensity.toFixed(3)),
      directionX: lx < -0.5 ? -1 : lx > 0.5 ? 1 : sample.timestamp % 2 === 0 ? 1 : -1,
      nextState: {
        gravityX: nextGravityX,
        gravityY: nextGravityY,
        gravityZ: nextGravityZ,
        initialized,
        lastPeakAt: -Infinity,
        lastTriggeredAt: sample.timestamp,
      },
    };
  }

  return {
    triggered: false,
    magnitude,
    threshold,
    intensity: 0,
    directionX: lx < 0 ? -1 : 1,
    nextState: {
      gravityX: nextGravityX,
      gravityY: nextGravityY,
      gravityZ: nextGravityZ,
      initialized,
      lastPeakAt: sample.timestamp,
      lastTriggeredAt: state.lastTriggeredAt,
    },
  };
}

export function computeTiltGaze(
  gamma: number | null,
  beta: number | null
): GazeVector {
  if (
    gamma === null ||
    beta === null ||
    !Number.isFinite(gamma) ||
    !Number.isFinite(beta)
  ) {
    return { x: 0, y: 0 };
  }

  // Neutral handheld tilt is roughly beta ~ 45deg, gamma ~ 0deg
  const normalizedX = Math.max(-0.65, Math.min(0.65, gamma / 35));
  const normalizedY = Math.max(-0.5, Math.min(0.5, (beta - 45) / 40));

  return {
    x: Number(normalizedX.toFixed(3)),
    y: Number(normalizedY.toFixed(3)),
  };
}
