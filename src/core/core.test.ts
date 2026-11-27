import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCompanionMind } from './companionMind';
import {
  classifyBlendshapes,
  classifyHandGestures,
  extractHeadPoseFromMatrix,
} from './mediapipeVision';
import {
  evaluateRpsOutcome,
  formatFocusCountdown,
  gestureToRpsMove,
  pickAutonomousPetAction,
} from './petBehaviors';
import {
  extractFaceDescriptor,
  loadFaceProfiles,
  matchFaceProfile,
  removeFaceProfile,
  upsertFaceProfile,
} from './faceProfiles';
import {
  advanceState,
  createInitialMachine,
  pickNextIdleBehavior,
  requestTransition,
  shouldBecomeSleepy,
  shouldEnterClockMode,
} from './stateMachine';
import {
  computeTiltGaze,
  createMotionFilterState,
  processMotionSample,
  sensitivityToThreshold,
} from './motionDetector';
import {
  computeSafeBounds,
  evaluateShakePhysics,
  SHAKE_TIMING,
} from './physics';
import {
  DEFAULT_SETTINGS,
  getBondLevelLabel,
  loadSettings,
  resetSettings,
  sanitizeSettings,
  saveSettings,
  type StorageLike,
} from './settings';
import {
  analyzeVisionFrame,
  createWaveTrackerState,
  evaluateVisionInteraction,
  isSkinTonePixel,
  type VisionFrameAnalysis,
} from './visionEngine';
import {
  createAudioActivityState,
  evaluateAudioRms,
  matchVoiceCommand,
} from './voiceCommands';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function makeFrameAnalysis(overrides: Partial<VisionFrameAnalysis> = {}): VisionFrameAnalysis {
  return {
    faceDetected: true,
    faceX: 0,
    faceY: 0,
    faceCoverage: 0.12,
    faceZone: 'center',
    isCloseUp: false,
    motionScore: 0.05,
    leftZoneMotion: 0.04,
    rightZoneMotion: 0.04,
    motionCentroidX: 0,
    avgLuma: 120,
    lighting: 'normal',
    warmth: 'neutral',
    sceneSummary: 'Seeing you centered · Clear view',
    ...overrides,
  };
}

test('stateMachine enforces priority and supports galiboo_special, clock, dazzled, cozy, shy, searching', () => {
  const m0 = createInitialMachine(1000);
  const r1 = requestTransition(m0, 'happy', 1000, { isUserInteraction: true });
  assert.equal(r1.accepted, true);
  assert.equal(r1.snapshot.state, 'happy');

  // Blink (priority 2) cannot interrupt happy (priority 4)
  const r2 = requestTransition(r1.snapshot, 'blink', 1200);
  assert.equal(r2.accepted, false);
  assert.equal(r2.reason, 'lower_priority');

  // Dazzled (priority 5) can interrupt happy (priority 4)
  const rDazzled = requestTransition(r1.snapshot, 'dazzled', 1220, { isUserInteraction: true });
  assert.equal(rDazzled.accepted, true);
  assert.equal(rDazzled.snapshot.state, 'dazzled');

  // Galiboo special (priority 6) can interrupt dazzled (priority 5)
  const rSpecial = requestTransition(rDazzled.snapshot, 'galiboo_special', 1250, { isUserInteraction: true });
  assert.equal(rSpecial.accepted, true);
  assert.equal(rSpecial.snapshot.state, 'galiboo_special');

  // Startled (priority 7) can interrupt galiboo_special
  const r3 = requestTransition(rSpecial.snapshot, 'startled', 1300, { isUserInteraction: true });
  assert.equal(r3.accepted, true);
  assert.equal(r3.snapshot.state, 'startled');

  // Uninterruptible fall chain blocks even galiboo_special
  const r4 = requestTransition(r3.snapshot, 'galiboo_special', 1400, { isUserInteraction: true });
  assert.equal(r4.accepted, false);
  assert.equal(r4.reason, 'uninterruptible');
});

test('stateMachine chains natural startled -> falling -> recovering -> idle timings', () => {
  const m0 = createInitialMachine(0);
  const startled = requestTransition(m0, 'startled', 100).snapshot;
  assert.equal(startled.state, 'startled');
  assert.equal(advanceState(startled, 350).state, 'startled');

  const falling = advanceState(startled, 100 + 320);
  assert.equal(falling.state, 'falling');

  const recovering = advanceState(falling, 100 + 320 + 1300);
  assert.equal(recovering.state, 'recovering');

  const backIdle = advanceState(recovering, 100 + 320 + 1300 + 1430);
  assert.equal(backIdle.state, 'idle');
  assert.equal(backIdle.expiresAt, null);
});

test('stateMachine enters clock mode after idle timeout and wakes immediately on interaction', () => {
  const m0 = createInitialMachine(0);
  assert.equal(shouldEnterClockMode(m0, 19_999, 20_000), false);
  assert.equal(shouldEnterClockMode(m0, 20_000, 20_000), true);
  assert.equal(shouldEnterClockMode(m0, 60_000, 0), false);

  const inClock = requestTransition(m0, 'clock', 20_000).snapshot;
  assert.equal(inClock.state, 'clock');

  // User interaction immediately wakes from clock mode
  const awake = requestTransition(inClock, 'happy', 25_000, { isUserInteraction: true });
  assert.equal(awake.accepted, true);
  assert.equal(awake.snapshot.state, 'happy');

  assert.equal(shouldBecomeSleepy(m0, 44_999), false);
  assert.equal(shouldBecomeSleepy(m0, 45_000), true);

  const plan = pickNextIdleBehavior(() => 0.5);
  assert.equal(plan.kind, 'glance');
  assert.ok(plan.nextDelayMs >= 2000);
});

test('motionDetector maps sensitivity inversely and gravity-filters stationary devices', () => {
  assert.ok(sensitivityToThreshold(1) > sensitivityToThreshold(5));
  assert.ok(sensitivityToThreshold(5) > sensitivityToThreshold(10));

  const config = { sensitivity: 5, cooldownMs: 2600, windowMs: 240 };
  const filter = createMotionFilterState();

  const peak1 = processMotionSample(
    filter,
    { linearAccel: { x: 18, y: 2, z: 1 }, timestamp: 1100 },
    config
  );
  assert.equal(peak1.triggered, false);

  const peak2 = processMotionSample(
    peak1.nextState,
    { linearAccel: { x: -19, y: 1, z: 1 }, timestamp: 1220 },
    config
  );
  assert.equal(peak2.triggered, true);
  assert.equal(peak2.directionX, -1);

  const duringCooldown = processMotionSample(
    peak2.nextState,
    { linearAccel: { x: 35, y: 10, z: 5 }, timestamp: 2000 },
    config
  );
  assert.equal(duringCooldown.triggered, false);

  const extremeTilt = computeTiltGaze(90, 120);
  assert.ok(extremeTilt.x <= 0.65 && extremeTilt.x >= -0.65);
});

test('physics produces organic 60deg+ side tumble, floor push-up recovery, and bounded coordinates', () => {
  const bounds = computeSafeBounds(390, 844, 1.0);
  let maxAbsRotate = 0;
  let sawPushup = false;
  let sawShakeoff = false;

  for (let t = 0; t <= SHAKE_TIMING.recoveringEndMs + 100; t += 40) {
    const pose = evaluateShakePhysics(t, 1, 0.85, bounds, false);
    assert.ok(Math.abs(pose.x) <= bounds.maxShiftX + 0.001, `x out of bounds at ${t}ms`);
    assert.ok(
      pose.y >= -bounds.maxRiseY - 0.001 && pose.y <= bounds.maxDropY + 0.001,
      `y out of bounds at ${t}ms`
    );
    maxAbsRotate = Math.max(maxAbsRotate, Math.abs(pose.rotate));
    if (pose.subPhase === 'pushup') sawPushup = true;
    if (pose.subPhase === 'shakeoff') sawShakeoff = true;
  }

  assert.ok(maxAbsRotate > 60, `Expected natural side-tumble > 60deg, got ${maxAbsRotate}`);
  assert.equal(sawPushup, true);
  assert.equal(sawShakeoff, true);

  const settled = evaluateShakePhysics(SHAKE_TIMING.recoveringEndMs, 1, 0.85, bounds);
  assert.equal(settled.phase, 'idle');
  assert.equal(settled.done, true);
  assert.equal(settled.rotate, 0);
  assert.equal(settled.armLeftAngle, 0);
});

test('visionEngine detects face centroid, waves, dark_room, bright_flash, sudden_motion, big_movement, staring_contest, side_peek, and face_left', () => {
  assert.equal(isSkinTonePixel(210, 150, 120), true);
  assert.equal(isSkinTonePixel(10, 15, 25), false);

  // Build synthetic 16x12 frame with warm background + skin-toned patch on right side
  const w = 16;
  const h = 12;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = 95;
    rgba[i * 4 + 1] = 85;
    rgba[i * 4 + 2] = 70;
    rgba[i * 4 + 3] = 255;
  }
  for (let y = 2; y < 8; y++) {
    for (let x = 10; x < 15; x++) {
      const off = (y * w + x) * 4;
      rgba[off] = 215;
      rgba[off + 1] = 158;
      rgba[off + 2] = 128;
      rgba[off + 3] = 255;
    }
  }

  const { analysis } = analyzeVisionFrame(rgba, w, h, null);
  assert.equal(analysis.faceDetected, true);
  assert.ok(analysis.faceX < 0);
  assert.equal(analysis.lighting, 'normal');

  // 1. Face appeared
  let tracker = createWaveTrackerState();
  const firstSeen = evaluateVisionInteraction(tracker, makeFrameAnalysis(), 10_000);
  assert.equal(firstSeen.event, 'face_appeared');
  tracker = firstSeen.nextTracker;

  // 2. Dark room (lights off / lens covered)
  const darkStep = evaluateVisionInteraction(
    tracker,
    makeFrameAnalysis({ faceDetected: false, avgLuma: 14, lighting: 'dark' }),
    10_500
  );
  assert.equal(darkStep.event, 'dark_room');
  tracker = darkStep.nextTracker;

  // 3. Sudden bright flash
  const flashStep = evaluateVisionInteraction(
    tracker,
    makeFrameAnalysis({ avgLuma: 225, lighting: 'bright' }),
    11_000
  );
  assert.equal(flashStep.event, 'bright_flash');
  tracker = flashStep.nextTracker;

  // 4. Hand-wave oscillation
  const waveLeft = makeFrameAnalysis({ motionScore: 0.35, motionCentroidX: -0.5 });
  const waveRight = makeFrameAnalysis({ motionScore: 0.35, motionCentroidX: 0.5 });
  const w1 = evaluateVisionInteraction(tracker, waveLeft, 11_500);
  const w2 = evaluateVisionInteraction(w1.nextTracker, waveRight, 11_750);
  const w3 = evaluateVisionInteraction(w2.nextTracker, waveLeft, 12_000);
  assert.equal(w3.event, 'wave_detected');
  tracker = w3.nextTracker;

  // 5. Sudden motion burst after calm frame
  const calm = evaluateVisionInteraction(tracker, makeFrameAnalysis({ motionScore: 0.04 }), 13_000);
  const burst = evaluateVisionInteraction(calm.nextTracker, makeFrameAnalysis({ motionScore: 0.82 }), 13_200);
  assert.equal(burst.event, 'sudden_motion');
  tracker = burst.nextTracker;

  // 6. Big lively multi-zone movement (dancing user)
  let bigEvent = 'none';
  for (let i = 0; i < 5; i++) {
    const step = evaluateVisionInteraction(
      tracker,
      makeFrameAnalysis({ leftZoneMotion: 0.45, rightZoneMotion: 0.45, motionScore: 0.5 }),
      14_000 + i * 150
    );
    tracker = step.nextTracker;
    if (step.event === 'big_movement') bigEvent = step.event;
  }
  assert.equal(bigEvent, 'big_movement');

  // 7. Side peek from far edge
  const peek = evaluateVisionInteraction(
    tracker,
    makeFrameAnalysis({ faceX: 0.72, faceZone: 'right', motionScore: 0.05 }),
    15_500
  );
  assert.equal(peek.event, 'side_peek');
  tracker = peek.nextTracker;

  // 8. Steady center eye contact -> staring_contest
  const scStart = evaluateVisionInteraction(tracker, makeFrameAnalysis({ faceX: 0.05, motionScore: 0.03 }), 20_000);
  const scEnd = evaluateVisionInteraction(scStart.nextTracker, makeFrameAnalysis({ faceX: 0.04, motionScore: 0.03 }), 26_000);
  assert.equal(scEnd.event, 'staring_contest');
  tracker = scEnd.nextTracker;

  // 9. User leaves frame -> face_left searching
  const gone1 = evaluateVisionInteraction(tracker, makeFrameAnalysis({ faceDetected: false, faceZone: 'none' }), 27_000);
  const gone2 = evaluateVisionInteraction(gone1.nextTracker, makeFrameAnalysis({ faceDetected: false, faceZone: 'none' }), 29_000);
  assert.equal(gone2.event, 'face_left');
});

test('companionMind reports clear Mood, Seeing, and Thinking across states', () => {
  const clockMind = computeCompanionMind({
    state: 'clock',
    cameraActive: false,
    cameraSceneSummary: null,
    lastVisionEvent: 'none',
    micActive: false,
    lastHeardWord: null,
    lastTriggerSource: null,
    sequenceId: 1,
  });
  assert.equal(clockMind.moodLabel, 'Desk Clock');
  assert.ok(clockMind.seeing.includes('clock'));
  assert.ok(clockMind.thinking.length > 5);

  const dazzledMind = computeCompanionMind({
    state: 'dazzled',
    cameraActive: true,
    cameraSceneSummary: 'Very bright light',
    lastVisionEvent: 'bright_flash',
    micActive: false,
    lastHeardWord: null,
    lastTriggerSource: null,
    sequenceId: 2,
  });
  assert.equal(dazzledMind.moodLabel, 'Dazzled');
  assert.equal(dazzledMind.seeing, 'Sudden bright light');

  const cozyMind = computeCompanionMind({
    state: 'cozy',
    cameraActive: true,
    cameraSceneSummary: 'Dark room / lens covered',
    lastVisionEvent: 'dark_room',
    micActive: false,
    lastHeardWord: null,
    lastTriggerSource: null,
    sequenceId: 3,
  });
  assert.equal(cozyMind.moodLabel, 'Cozy Night');
  assert.ok(cozyMind.thinking.toLowerCase().includes('cozy') || cozyMind.thinking.toLowerCase().includes('dark') || cozyMind.thinking.toLowerCase().includes('comfy'));
});

test('voiceCommands matches Galiboo wake-word variants, Bangla commands, claps, and music beats', () => {
  assert.equal(matchVoiceCommand('Hey Galiboo!').command, 'galiboo');
  assert.equal(matchVoiceCommand('gali boo come here').command, 'galiboo');
  assert.equal(matchVoiceCommand('galibu').command, 'galiboo');
  assert.equal(matchVoiceCommand('গ্যালিবু কেমন আছো').command, 'galiboo');
  assert.equal(matchVoiceCommand('গালিবু').command, 'galiboo');
  assert.equal(matchVoiceCommand('dance for me').command, 'dance');
  assert.equal(matchVoiceCommand('nacho robo').command, 'galiboo');
  assert.equal(matchVoiceCommand('nacho please').command, 'dance');
  assert.equal(matchVoiceCommand('ghumao ekhon').command, 'sleep');
  assert.equal(matchVoiceCommand('i love you').command, 'love');
  assert.equal(matchVoiceCommand('pore jao').command, 'shake');
  assert.equal(matchVoiceCommand('just random weather talk').command, 'none');

  let audio = createAudioActivityState();
  const quiet = evaluateAudioRms(audio, 0.015, 1000);
  assert.equal(quiet.event, 'none');
  audio = quiet.nextState;

  const clap = evaluateAudioRms(audio, 0.28, 1200);
  assert.equal(clap.event, 'clap');

  let rhythm = createAudioActivityState();
  let grooveSeen = false;
  for (let i = 0; i < 5; i++) {
    const step = evaluateAudioRms(rhythm, 0.09, 5000 + i * 420);
    rhythm = step.nextState;
    if (step.event === 'music_groove') grooveSeen = true;
  }
  assert.equal(grooveSeen, true);
});

test('settings persists accentTheme, status HUD, clockIdleSeconds, clock24Hour, camera/mic flags, and resets cleanly', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadSettings(storage), DEFAULT_SETTINGS);

  const custom = sanitizeSettings({
    displayMode: 'minimal',
    accentTheme: 'amber',
    scale: 1.2,
    cameraEnabled: true,
    micEnabled: true,
    showStatusHud: false,
    clockIdleSeconds: 15,
    clock24Hour: true,
    bondPoints: 25,
  });
  assert.equal(custom.accentTheme, 'amber');
  assert.equal(custom.showStatusHud, false);
  assert.equal(custom.clockIdleSeconds, 15);
  assert.equal(custom.clock24Hour, true);
  assert.equal(getBondLevelLabel(custom.bondPoints), 'Playful Buddy');

  saveSettings(custom, storage);
  assert.deepEqual(loadSettings(storage), custom);

  const reset = resetSettings(storage);
  assert.deepEqual(reset, DEFAULT_SETTINGS);
});

test('faceProfiles extracts descriptors, persists profiles, and matches recognized people locally', () => {
  const storage = createMemoryStorage();
  const w = 16;
  const h = 16;
  const rgbaA = new Uint8ClampedArray(w * h * 4);
  const rgbaB = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const off = (y * w + x) * 4;
      rgbaA[off] = 140 + x * 5;
      rgbaA[off + 1] = 110 + y * 4;
      rgbaA[off + 2] = 90;
      rgbaA[off + 3] = 255;

      rgbaB[off] = 220 - y * 6;
      rgbaB[off + 1] = 90 + x * 2;
      rgbaB[off + 2] = 160;
      rgbaB[off + 3] = 255;
    }
  }

  const box = { x: 2, y: 2, w: 12, h: 12 };
  const descA = extractFaceDescriptor(rgbaA, w, h, box);
  const descB = extractFaceDescriptor(rgbaB, w, h, box);
  assert.ok(descA && descA.length === 80);
  assert.ok(descB && descB.length === 80);

  let profiles = upsertFaceProfile([], 'Galib', descA, storage);
  profiles = upsertFaceProfile(profiles, 'Murad', descB, storage);
  assert.equal(loadFaceProfiles(storage).length, 2);

  const matchA = matchFaceProfile(descA, profiles);
  assert.equal(matchA.profile?.name, 'Galib');
  assert.ok(matchA.similarity > 0.99);

  const matchB = matchFaceProfile(descB, profiles);
  assert.equal(matchB.profile?.name, 'Murad');

  const afterRemove = removeFaceProfile(profiles, profiles[0].id, storage);
  assert.equal(afterRemove.length, 1);

  const greetingMind = computeCompanionMind({
    state: 'waving',
    cameraActive: true,
    cameraSceneSummary: 'Seeing you (center)',
    lastVisionEvent: 'face_appeared',
    micActive: true,
    lastHeardWord: null,
    lastTriggerSource: 'Seeing Galib',
    recognizedPerson: 'Galib',
    greetingBanner: 'Hi Galib! How are you?',
    sequenceId: 4,
  });
  assert.equal(greetingMind.thinking, 'Hi Galib! How are you?');
  assert.equal(greetingMind.moodLabel, 'Hi Galib!');
});

test('mediapipeVision classifies blendshapes, 3D head pose, and mirrored left/right hand gestures', () => {
  assert.equal(
    classifyBlendshapes([
      { categoryName: 'mouthSmileLeft', score: 0.72 },
      { categoryName: 'mouthSmileRight', score: 0.68 },
    ]),
    'happy'
  );
  assert.equal(
    classifyBlendshapes([
      { categoryName: 'browDownLeft', score: 0.55 },
      { categoryName: 'browDownRight', score: 0.52 },
    ]),
    'angry'
  );
  assert.equal(
    classifyBlendshapes([
      { categoryName: 'eyeBlinkLeft', score: 0.78 },
      { categoryName: 'eyeBlinkRight', score: 0.08 },
    ]),
    'wink'
  );
  assert.equal(
    classifyBlendshapes([{ categoryName: 'mouthPucker', score: 0.71 }]),
    'kiss'
  );

  const identityMatrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const pose = extractHeadPoseFromMatrix(identityMatrix);
  assert.equal(pose.yaw, 0);
  assert.equal(pose.pitch, 0);
  assert.equal(pose.roll, 0);

  const hand = classifyHandGestures({
    gestures: [[{ categoryName: 'Thumb_Up', score: 0.91 }]],
    handednesses: [[{ categoryName: 'Right', score: 0.95 }]],
    landmarks: [
      Array.from({ length: 21 }, (_, idx) => ({
        x: idx === 8 ? 0.25 : 0.7,
        y: idx === 8 ? 0.3 : 0.6,
        z: 0,
      })),
    ],
  });
  assert.equal(hand.gesture, 'thumb_up');
  assert.equal(hand.handSide, 'left');
  assert.equal(hand.handsCount, 1);
});

test('petBehaviors evaluates Rock-Paper-Scissors, focus timer formatting, and spontaneous actions', () => {
  assert.equal(gestureToRpsMove('closed_fist'), 'rock');
  assert.equal(gestureToRpsMove('open_palm'), 'paper');
  assert.equal(gestureToRpsMove('victory'), 'scissors');
  assert.equal(evaluateRpsOutcome('rock', 'scissors'), 'win');
  assert.equal(evaluateRpsOutcome('rock', 'paper'), 'lose');
  assert.equal(evaluateRpsOutcome('paper', 'paper'), 'draw');
  assert.equal(formatFocusCountdown(125), '02:05');
  assert.equal(pickAutonomousPetAction(() => 0.1), 'firefly');
  assert.equal(pickAutonomousPetAction(() => 0.5), 'sneeze');
  assert.equal(pickAutonomousPetAction(() => 0.8), 'yawn');
});
