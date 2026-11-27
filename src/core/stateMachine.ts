export type RoboState =
  | 'idle'
  | 'clock'
  | 'blink'
  | 'curious'
  | 'listening'
  | 'searching'
  | 'cozy'
  | 'shy'
  | 'happy'
  | 'angry'
  | 'pouting'
  | 'proud'
  | 'winking'
  | 'kiss'
  | 'sneezing'
  | 'yawning'
  | 'waving'
  | 'dancing'
  | 'playful'
  | 'affectionate'
  | 'surprised'
  | 'dazzled'
  | 'galiboo_special'
  | 'startled'
  | 'falling'
  | 'recovering'
  | 'sleepy';

export interface GazeVector {
  x: number; // -1 (left) to 1 (right)
  y: number; // -1 (up) to 1 (down)
}

export interface StateDefinition {
  priority: number;
  durationMs: number | null;
  cooldownMs: number;
  nextState: RoboState;
  uninterruptible?: boolean;
}

export const STATE_DEFINITIONS: Record<RoboState, StateDefinition> = {
  idle: {
    priority: 0,
    durationMs: null,
    cooldownMs: 0,
    nextState: 'idle',
  },
  clock: {
    priority: 1,
    durationMs: null,
    cooldownMs: 0,
    nextState: 'clock',
  },
  sleepy: {
    priority: 1,
    durationMs: null,
    cooldownMs: 0,
    nextState: 'sleepy',
  },
  blink: {
    priority: 2,
    durationMs: 185,
    cooldownMs: 400,
    nextState: 'idle',
  },
  listening: {
    priority: 3,
    durationMs: 1900,
    cooldownMs: 350,
    nextState: 'idle',
  },
  curious: {
    priority: 3,
    durationMs: 1700,
    cooldownMs: 350,
    nextState: 'idle',
  },
  searching: {
    priority: 3,
    durationMs: 2600,
    cooldownMs: 4000,
    nextState: 'idle',
  },
  cozy: {
    priority: 4,
    durationMs: 3400,
    cooldownMs: 4500,
    nextState: 'idle',
  },
  shy: {
    priority: 4,
    durationMs: 2200,
    cooldownMs: 3200,
    nextState: 'idle',
  },
  happy: {
    priority: 4,
    durationMs: 1650,
    cooldownMs: 420,
    nextState: 'idle',
  },
  angry: {
    priority: 5,
    durationMs: 2100,
    cooldownMs: 1200,
    nextState: 'idle',
  },
  pouting: {
    priority: 5,
    durationMs: 2600,
    cooldownMs: 1500,
    nextState: 'idle',
  },
  proud: {
    priority: 5,
    durationMs: 2400,
    cooldownMs: 900,
    nextState: 'idle',
  },
  winking: {
    priority: 4,
    durationMs: 1400,
    cooldownMs: 900,
    nextState: 'idle',
  },
  kiss: {
    priority: 5,
    durationMs: 2200,
    cooldownMs: 1100,
    nextState: 'idle',
  },
  sneezing: {
    priority: 3,
    durationMs: 1700,
    cooldownMs: 5000,
    nextState: 'idle',
  },
  yawning: {
    priority: 3,
    durationMs: 2400,
    cooldownMs: 6000,
    nextState: 'idle',
  },
  playful: {
    priority: 4,
    durationMs: 1650,
    cooldownMs: 450,
    nextState: 'idle',
  },
  waving: {
    priority: 5,
    durationMs: 2100,
    cooldownMs: 1200,
    nextState: 'idle',
  },
  dancing: {
    priority: 5,
    durationMs: 3200,
    cooldownMs: 800,
    nextState: 'idle',
  },
  surprised: {
    priority: 5,
    durationMs: 1150,
    cooldownMs: 350,
    nextState: 'idle',
  },
  dazzled: {
    priority: 5,
    durationMs: 1850,
    cooldownMs: 4000,
    nextState: 'idle',
  },
  affectionate: {
    priority: 5,
    durationMs: 2200,
    cooldownMs: 500,
    nextState: 'idle',
  },
  galiboo_special: {
    priority: 6,
    durationMs: 3100,
    cooldownMs: 1400,
    nextState: 'idle',
  },
  startled: {
    priority: 7,
    durationMs: 320,
    cooldownMs: 3200,
    nextState: 'falling',
    uninterruptible: true,
  },
  falling: {
    priority: 8,
    durationMs: 1300,
    cooldownMs: 0,
    nextState: 'recovering',
    uninterruptible: true,
  },
  recovering: {
    priority: 7,
    durationMs: 1430,
    cooldownMs: 0,
    nextState: 'idle',
    uninterruptible: true,
  },
};

export interface StateMachineSnapshot {
  state: RoboState;
  enteredAt: number;
  expiresAt: number | null;
  lastInteractionAt: number;
  cooldownUntil: Partial<Record<RoboState, number>>;
  gaze: GazeVector;
  antennaTwitch: boolean;
  sequenceId: number;
}

export interface TransitionResult {
  accepted: boolean;
  reason?: 'uninterruptible' | 'lower_priority' | 'cooldown';
  snapshot: StateMachineSnapshot;
}

export function clampGaze(gaze: GazeVector): GazeVector {
  return {
    x: Math.max(-1, Math.min(1, Number.isFinite(gaze.x) ? gaze.x : 0)),
    y: Math.max(-1, Math.min(1, Number.isFinite(gaze.y) ? gaze.y : 0)),
  };
}

export function createInitialMachine(now = 0): StateMachineSnapshot {
  return {
    state: 'idle',
    enteredAt: now,
    expiresAt: null,
    lastInteractionAt: now,
    cooldownUntil: {},
    gaze: { x: 0, y: 0 },
    antennaTwitch: false,
    sequenceId: 0,
  };
}

export function canTransition(
  current: StateMachineSnapshot,
  target: RoboState,
  now: number,
  options?: { force?: boolean; isUserInteraction?: boolean }
): { allowed: boolean; reason?: 'uninterruptible' | 'lower_priority' | 'cooldown' } {
  if (options?.force) {
    return { allowed: true };
  }

  const currentDef = STATE_DEFINITIONS[current.state];
  const targetDef = STATE_DEFINITIONS[target];

  if (currentDef.uninterruptible) {
    return { allowed: false, reason: 'uninterruptible' };
  }

  const cooldownExpiry = current.cooldownUntil[target] ?? 0;
  if (now < cooldownExpiry) {
    return { allowed: false, reason: 'cooldown' };
  }

  if ((current.state === 'sleepy' || current.state === 'clock') && options?.isUserInteraction) {
    return { allowed: true };
  }

  if (targetDef.priority < currentDef.priority) {
    return { allowed: false, reason: 'lower_priority' };
  }

  return { allowed: true };
}

export function requestTransition(
  current: StateMachineSnapshot,
  target: RoboState,
  now: number,
  options?: {
    force?: boolean;
    isUserInteraction?: boolean;
    gaze?: GazeVector;
    antennaTwitch?: boolean;
  }
): TransitionResult {
  const check = canTransition(current, target, now, options);
  if (!check.allowed) {
    return {
      accepted: false,
      reason: check.reason,
      snapshot: current,
    };
  }

  const targetDef = STATE_DEFINITIONS[target];
  const nextCooldowns: Partial<Record<RoboState, number>> = {
    ...current.cooldownUntil,
  };
  if (targetDef.cooldownMs > 0) {
    nextCooldowns[target] = now + targetDef.cooldownMs;
  }

  return {
    accepted: true,
    snapshot: {
      state: target,
      enteredAt: now,
      expiresAt: targetDef.durationMs !== null ? now + targetDef.durationMs : null,
      lastInteractionAt: options?.isUserInteraction ? now : current.lastInteractionAt,
      cooldownUntil: nextCooldowns,
      gaze: options?.gaze
        ? clampGaze(options.gaze)
        : target === 'idle' || target === 'clock'
          ? { x: 0, y: 0 }
          : current.gaze,
      antennaTwitch: Boolean(options?.antennaTwitch),
      sequenceId: current.sequenceId + 1,
    },
  };
}

export function advanceState(
  current: StateMachineSnapshot,
  now: number
): StateMachineSnapshot {
  if (current.expiresAt === null || now < current.expiresAt) {
    return current;
  }

  const nextState = STATE_DEFINITIONS[current.state].nextState;
  const nextDef = STATE_DEFINITIONS[nextState];

  return {
    ...current,
    state: nextState,
    enteredAt: now,
    expiresAt: nextDef.durationMs !== null ? now + nextDef.durationMs : null,
    gaze: nextState === 'idle' ? { x: 0, y: 0 } : current.gaze,
    antennaTwitch: false,
    sequenceId: current.sequenceId + 1,
  };
}

export function shouldEnterClockMode(
  current: StateMachineSnapshot,
  now: number,
  clockIdleMs: number
): boolean {
  if (clockIdleMs <= 0) return false;
  return (
    (current.state === 'idle' || current.state === 'sleepy') &&
    now - current.lastInteractionAt >= clockIdleMs
  );
}

export function shouldBecomeSleepy(
  current: StateMachineSnapshot,
  now: number,
  inactivityMs = 45_000
): boolean {
  return current.state === 'idle' && now - current.lastInteractionAt >= inactivityMs;
}

export interface IdleBehaviorPlan {
  kind: 'blink' | 'glance' | 'curious' | 'antenna' | 'center';
  gaze?: GazeVector;
  nextDelayMs: number;
}

export function pickNextIdleBehavior(random: () => number = Math.random): IdleBehaviorPlan {
  const roll = random();
  const nextDelayMs = Math.round(2400 + random() * 3200);

  if (roll < 0.42) {
    return { kind: 'blink', nextDelayMs };
  }
  if (roll < 0.74) {
    const directions: GazeVector[] = [
      { x: -0.75, y: 0 },
      { x: 0.75, y: 0 },
      { x: 0, y: -0.55 },
      { x: 0, y: 0.45 },
      { x: -0.55, y: -0.35 },
      { x: 0.55, y: -0.35 },
    ];
    const index = Math.floor(random() * directions.length) % directions.length;
    return {
      kind: 'glance',
      gaze: directions[index],
      nextDelayMs: Math.round(2000 + random() * 2400),
    };
  }
  if (roll < 0.87) {
    return {
      kind: 'curious',
      gaze: { x: random() > 0.5 ? 0.65 : -0.65, y: -0.2 },
      nextDelayMs: Math.round(3200 + random() * 2600),
    };
  }
  if (roll < 0.95) {
    return { kind: 'antenna', nextDelayMs };
  }
  return { kind: 'center', gaze: { x: 0, y: 0 }, nextDelayMs };
}
