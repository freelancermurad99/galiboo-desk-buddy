export interface PhysicsBounds {
  maxShiftX: number;
  maxDropY: number;
  maxRiseY: number;
}

export interface PhysicsPose {
  phase: 'startled' | 'falling' | 'recovering' | 'idle';
  subPhase: 'idle' | 'jolt' | 'tumble' | 'impact' | 'resting' | 'pushup' | 'shakeoff';
  x: number;
  y: number;
  rotate: number;
  scaleX: number;
  scaleY: number;
  antennaAngle: number;
  headLag: number; // Secondary inertial head lag angle in degrees
  armLeftAngle: number; // Articulated left arm physics override
  armRightAngle: number; // Articulated right arm physics override
  feetKick: number; // Little feet kick/tuck angle
  done: boolean;
}

export const SHAKE_TIMING = {
  startledEndMs: 320,
  fallingEndMs: 1620, // 1300ms organic fall + 2 bounces + side-rock settle
  recoveringEndMs: 3050, // 1430ms dizzy pause -> floor arm push-up -> hop upright -> dust-off shake
} as const;

export const NEUTRAL_POSE: PhysicsPose = {
  phase: 'idle',
  subPhase: 'idle',
  x: 0,
  y: 0,
  rotate: 0,
  scaleX: 1,
  scaleY: 1,
  antennaAngle: 0,
  headLag: 0,
  armLeftAngle: 0,
  armRightAngle: 0,
  feetKick: 0,
  done: true,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

function easeInOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function easeInCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x;
}

export function computeSafeBounds(
  viewportWidth: number,
  viewportHeight: number,
  scale: number
): PhysicsBounds {
  const safeW = Math.max(280, viewportWidth);
  const safeH = Math.max(420, viewportHeight);
  const effectiveScale = clamp(scale, 0.6, 1.4);

  // Account for Robo's rotated antenna span (~152/280 of rendered width) so 75deg side tumbles never clip mobile edges
  const baseWidth = safeW < 640 ? Math.min(safeW * 0.74, 290) : Math.min(safeW * 0.46, 310);
  const rotatedAntennaRadius = baseWidth * (152 / 280) * effectiveScale;
  const edgeSafeShiftX = Math.max(10, safeW * 0.5 - rotatedAntennaRadius - 12);

  const maxShiftX = clamp(
    Math.min((safeW * 0.16) / Math.max(0.85, effectiveScale), edgeSafeShiftX),
    10,
    84
  );
  const maxDropY = clamp((safeH * 0.16) / Math.max(0.85, effectiveScale), 34, 118);
  const maxRiseY = clamp(safeH * 0.065, 18, 40);

  return { maxShiftX, maxDropY, maxRiseY };
}

export function evaluateShakePhysics(
  elapsedMs: number,
  directionX: number,
  intensity: number,
  bounds: PhysicsBounds,
  reducedMotion = false
): PhysicsPose {
  const dir = directionX < 0 ? -1 : 1;
  const clampedIntensity = clamp(intensity, 0.35, 1);

  if (elapsedMs < 0) {
    return { ...NEUTRAL_POSE, phase: 'startled', subPhase: 'jolt', done: false };
  }

  if (elapsedMs >= SHAKE_TIMING.recoveringEndMs) {
    return NEUTRAL_POSE;
  }

  // Respect prefers-reduced-motion with a gentle low-displacement wobble
  if (reducedMotion) {
    if (elapsedMs < SHAKE_TIMING.startledEndMs) {
      const p = elapsedMs / SHAKE_TIMING.startledEndMs;
      return {
        ...NEUTRAL_POSE,
        phase: 'startled',
        subPhase: 'jolt',
        x: dir * Math.sin(p * Math.PI * 2) * 5,
        y: -Math.sin(p * Math.PI) * 5,
        rotate: dir * Math.sin(p * Math.PI) * 5,
        antennaAngle: dir * Math.sin(p * Math.PI * 3) * 10,
        done: false,
      };
    }
    if (elapsedMs < SHAKE_TIMING.fallingEndMs) {
      const p =
        (elapsedMs - SHAKE_TIMING.startledEndMs) /
        (SHAKE_TIMING.fallingEndMs - SHAKE_TIMING.startledEndMs);
      const decay = 1 - p;
      return {
        ...NEUTRAL_POSE,
        phase: 'falling',
        subPhase: 'tumble',
        x: dir * Math.sin(p * Math.PI * 3) * 7 * decay,
        y: Math.sin(p * Math.PI) * 8,
        rotate: dir * Math.sin(p * Math.PI * 2) * 6 * decay,
        antennaAngle: dir * Math.sin(p * Math.PI * 4) * 12 * decay,
        done: false,
      };
    }
    const p =
      (elapsedMs - SHAKE_TIMING.fallingEndMs) /
      (SHAKE_TIMING.recoveringEndMs - SHAKE_TIMING.fallingEndMs);
    return {
      ...NEUTRAL_POSE,
      phase: 'recovering',
      subPhase: 'shakeoff',
      y: (1 - easeOutCubic(p)) * 4,
      antennaAngle: dir * Math.sin(p * Math.PI * 2) * 6 * (1 - p),
      done: false,
    };
  }

  const targetShiftX = bounds.maxShiftX * (0.68 + 0.32 * clampedIntensity);
  const floorY = bounds.maxDropY * (0.78 + 0.22 * clampedIntensity);
  // Natural full side-tumble onto rounded helmet (~62deg to ~78deg)
  const tumbleAngle = dir * (62 + 16 * clampedIntensity);

  // =========================================================================
  // PHASE 1: STARTLED ANTICIPATION & LOSS OF BALANCE (0 .. 320ms)
  // =========================================================================
  if (elapsedMs < SHAKE_TIMING.startledEndMs) {
    const p = elapsedMs / SHAKE_TIMING.startledEndMs;
    const hopArc = Math.sin(p * Math.PI);
    // Micro-anticipation lean opposite, then pitch toward fall direction
    const lean = p < 0.35 ? -dir * 10 * (p / 0.35) : dir * (-10 + 26 * ((p - 0.35) / 0.65));
    const tremor = Math.sin(p * Math.PI * 7) * 2.5;

    return {
      phase: 'startled',
      subPhase: 'jolt',
      x: clamp(dir * targetShiftX * 0.16 * p + tremor, -bounds.maxShiftX, bounds.maxShiftX),
      y: clamp(-hopArc * Math.min(bounds.maxRiseY, 24 * clampedIntensity), -bounds.maxRiseY, bounds.maxDropY),
      rotate: lean,
      scaleX: 1 - 0.07 * hopArc,
      scaleY: 1 + 0.08 * hopArc,
      antennaAngle: -dir * 24 * hopArc + Math.sin(p * Math.PI * 6) * 16,
      headLag: -lean * 0.35,
      armLeftAngle: 52 * hopArc + Math.sin(p * Math.PI * 5) * 14,
      armRightAngle: -52 * hopArc - Math.sin(p * Math.PI * 5) * 14,
      feetKick: Math.sin(p * Math.PI * 4) * 14,
      done: false,
    };
  }

  // =========================================================================
  // PHASE 2: NATURAL GRAVITY TUMBLE, FLOOR SQUASH, BOUNCE & SIDE ROCK (320 .. 1620ms)
  // =========================================================================
  if (elapsedMs < SHAKE_TIMING.fallingEndMs) {
    const fallDur = SHAKE_TIMING.fallingEndMs - SHAKE_TIMING.startledEndMs; // 1300ms
    const p = (elapsedMs - SHAKE_TIMING.startledEndMs) / fallDur;

    let y = 0;
    let scaleX = 1;
    let scaleY = 1;
    let subPhase: PhysicsPose['subPhase'] = 'tumble';
    let impactFactor = 0;

    if (p < 0.36) {
      // Accelerating gravity drop with airborne stretch
      const fp = p / 0.36;
      y = floorY * easeInCubic(fp);
      const stretch = Math.sin(fp * Math.PI) * 0.06;
      scaleX = 1 - stretch;
      scaleY = 1 + stretch;
    } else if (p < 0.62) {
      // Primary floor impact squash -> elastic first bounce
      const bp = (p - 0.36) / 0.26;
      subPhase = bp < 0.28 ? 'impact' : 'tumble';
      const bounceH = floorY * 0.34;
      y = floorY - Math.sin(bp * Math.PI) * bounceH;
      if (bp < 0.28) {
        impactFactor = Math.sin((bp / 0.28) * Math.PI);
        scaleX = 1 + 0.16 * impactFactor;
        scaleY = 1 - 0.15 * impactFactor;
      }
    } else if (p < 0.82) {
      // Secondary softer bounce
      const bp = (p - 0.62) / 0.20;
      subPhase = bp < 0.3 ? 'impact' : 'tumble';
      const bounceH = floorY * 0.12;
      y = floorY - Math.sin(bp * Math.PI) * bounceH;
      if (bp < 0.3) {
        impactFactor = Math.sin((bp / 0.3) * Math.PI);
        scaleX = 1 + 0.09 * impactFactor;
        scaleY = 1 - 0.08 * impactFactor;
      }
    } else {
      // Settles on side with tiny gentle rocking wobble on curved helmet
      subPhase = 'resting';
      y = floorY;
    }

    // Horizontal momentum decelerates naturally due to floor friction
    const slideX = dir * targetShiftX * (0.16 + 0.84 * easeOutCubic(Math.min(1, p * 1.18)));

    // Rotation accelerates into side-tumble and rocks gently on landing
    let rotate: number;
    if (p < 0.42) {
      rotate = dir * 16 + (tumbleAngle - dir * 16) * easeOutCubic(p / 0.42);
    } else {
      const rockP = (p - 0.42) / 0.58;
      const dampedRock = Math.exp(-3.4 * rockP) * Math.sin(rockP * Math.PI * 3.2) * 11 * dir;
      rotate = tumbleAngle + dampedRock;
    }

    // Arms flail outward mid-air, then splay against floor on landing
    const armFlail = p < 0.62 ? Math.sin(p * Math.PI * 6) * 22 : 0;
    const armLeftAngle = dir > 0 ? 58 + armFlail : -38 + armFlail;
    const armRightAngle = dir > 0 ? 38 - armFlail : -58 - armFlail;

    return {
      phase: 'falling',
      subPhase,
      x: clamp(slideX, -bounds.maxShiftX, bounds.maxShiftX),
      y: clamp(y, -bounds.maxRiseY, bounds.maxDropY),
      rotate,
      scaleX,
      scaleY,
      antennaAngle: -dir * 34 * (1 - p * 0.25) + Math.sin(p * Math.PI * 8) * 14 * (1 - p * 0.7),
      headLag: -dir * (10 * (1 - p)) + impactFactor * dir * 8,
      armLeftAngle,
      armRightAngle,
      feetKick: Math.sin(p * Math.PI * 7) * 18 * (1 - p * 0.45),
      done: false,
    };
  }

  // =========================================================================
  // PHASE 3: NATURAL GETTING-UP SEQUENCE (1620 .. 3050ms)
  //   0.00..0.22: Brief dizzy pause & tiny rock to gather momentum
  //   0.22..0.68: Lower arm braces against floor, effortful push-up + mini hop upright
  //   0.68..1.00: Lands upright, cute puppy-style dust-off head/antenna shake & settle
  // =========================================================================
  const recDur = SHAKE_TIMING.recoveringEndMs - SHAKE_TIMING.fallingEndMs; // 1430ms
  const p = (elapsedMs - SHAKE_TIMING.fallingEndMs) / recDur;

  if (p < 0.22) {
    // Dizzy pause on floor + slight counter-rock anticipation before pushing up
    const rp = p / 0.22;
    const rockBack = Math.sin(rp * Math.PI) * 6 * dir;
    return {
      phase: 'recovering',
      subPhase: 'resting',
      x: clamp(dir * targetShiftX, -bounds.maxShiftX, bounds.maxShiftX),
      y: clamp(floorY, -bounds.maxRiseY, bounds.maxDropY),
      rotate: tumbleAngle + rockBack,
      scaleX: 1 + Math.sin(rp * Math.PI) * 0.03,
      scaleY: 1 - Math.sin(rp * Math.PI) * 0.03,
      antennaAngle: -dir * 24 + Math.sin(rp * Math.PI * 2) * 8,
      headLag: dir * 4 * Math.sin(rp * Math.PI),
      // Lower arm starts bracing downward against floor
      armLeftAngle: dir > 0 ? 35 : -68 * rp - 38 * (1 - rp),
      armRightAngle: dir > 0 ? 68 * rp + 38 * (1 - rp) : -35,
      feetKick: Math.sin(rp * Math.PI * 3) * 10,
      done: false,
    };
  }

  if (p < 0.68) {
    // Effortful push-up: arms brace floor, torso swings upright, gentle lift-off hop
    const up = (p - 0.22) / 0.46;
    const smoothUp = easeInOutQuad(up);
    const effortHop = Math.sin(up * Math.PI) * 16;

    // Slight overshoot past 0deg (~ -6deg) for organic momentum
    const overshoot = Math.sin(up * Math.PI) * -dir * 5;
    const rotate = tumbleAngle * (1 - smoothUp) + overshoot;

    const x = dir * targetShiftX * (1 - easeOutCubic(up));
    const y = floorY * (1 - smoothUp) - effortHop;

    // Push-off squash early, buoyant lift stretch mid-hop
    const squashWave = Math.sin(up * Math.PI * 2) * 0.05;
    const scaleX = 1 - squashWave;
    const scaleY = 1 + squashWave;

    // Lower arm pushes firmly, then both arms swing back to neutral
    const pushRelease = 1 - smoothUp;
    const armLeftAngle = dir > 0 ? 30 * pushRelease : -76 * Math.sin(up * Math.PI) * 0.8;
    const armRightAngle = dir > 0 ? 76 * Math.sin(up * Math.PI) * 0.8 : -30 * pushRelease;

    return {
      phase: 'recovering',
      subPhase: 'pushup',
      x: clamp(x, -bounds.maxShiftX, bounds.maxShiftX),
      y: clamp(y, -bounds.maxRiseY, bounds.maxDropY),
      rotate,
      scaleX,
      scaleY,
      antennaAngle: dir * 22 * Math.sin(up * Math.PI),
      headLag: dir * 10 * Math.sin(up * Math.PI),
      armLeftAngle,
      armRightAngle,
      feetKick: -10 * Math.sin(up * Math.PI),
      done: false,
    };
  }

  // Final 32%: Land softly at center and do a cute dust-off head/antenna shake
  const sp = (p - 0.68) / 0.32;
  const decay = 1 - sp;
  const landingSettleY = Math.sin(sp * Math.PI) * 5 * decay;
  const dustShake = Math.sin(sp * Math.PI * 4) * 7 * decay;

  return {
    phase: 'recovering',
    subPhase: 'shakeoff',
    x: 0,
    y: clamp(landingSettleY, -bounds.maxRiseY, bounds.maxDropY),
    rotate: dustShake * 0.45,
    scaleX: 1 + Math.sin(sp * Math.PI) * 0.035 * decay,
    scaleY: 1 - Math.sin(sp * Math.PI) * 0.035 * decay,
    antennaAngle: Math.sin(sp * Math.PI * 5) * 26 * decay,
    headLag: dustShake * 1.1,
    armLeftAngle: Math.sin(sp * Math.PI * 4) * 14 * decay,
    armRightAngle: -Math.sin(sp * Math.PI * 4) * 14 * decay,
    feetKick: 0,
    done: false,
  };
}
