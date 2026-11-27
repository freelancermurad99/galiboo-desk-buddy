import type { HandGestureKind } from './mediapipeVision';

export type RpsMove = 'rock' | 'paper' | 'scissors';
export type RpsOutcome = 'win' | 'lose' | 'draw';

export interface RpsRoundState {
  phase: 'idle' | 'countdown' | 'reveal';
  countdown: number; // 3, 2, 1
  roboMove: RpsMove | null;
  userMove: RpsMove | null;
  outcome: RpsOutcome | null;
  userScore: number;
  roboScore: number;
}

export const INITIAL_RPS_STATE: RpsRoundState = {
  phase: 'idle',
  countdown: 3,
  roboMove: null,
  userMove: null,
  outcome: null,
  userScore: 0,
  roboScore: 0,
};

export function gestureToRpsMove(gesture: HandGestureKind): RpsMove | null {
  switch (gesture) {
    case 'closed_fist':
      return 'rock';
    case 'open_palm':
      return 'paper';
    case 'victory':
      return 'scissors';
    default:
      return null;
  }
}

export function pickRoboRpsMove(random: () => number = Math.random): RpsMove {
  const moves: RpsMove[] = ['rock', 'paper', 'scissors'];
  return moves[Math.floor(random() * moves.length) % moves.length];
}

export function evaluateRpsOutcome(userMove: RpsMove, roboMove: RpsMove): RpsOutcome {
  if (userMove === roboMove) return 'draw';
  if (
    (userMove === 'rock' && roboMove === 'scissors') ||
    (userMove === 'paper' && roboMove === 'rock') ||
    (userMove === 'scissors' && roboMove === 'paper')
  ) {
    return 'win';
  }
  return 'lose';
}

export function rpsMoveEmoji(move: RpsMove | null): string {
  if (move === 'rock') return '✊';
  if (move === 'paper') return '✋';
  if (move === 'scissors') return '✌️';
  return '?';
}

export type AutonomousPetAction = 'sneeze' | 'yawn' | 'firefly' | 'none';

/**
 * Picks spontaneous Eilik/EMO-style desk pet micro-behaviors when Robo is relaxing.
 */
export function pickAutonomousPetAction(random: () => number = Math.random): AutonomousPetAction {
  const roll = random();
  if (roll < 0.34) return 'firefly';
  if (roll < 0.64) return 'sneeze';
  if (roll < 0.92) return 'yawn';
  return 'none';
}

export function formatFocusCountdown(secondsRemaining: number): string {
  const clamped = Math.max(0, Math.floor(secondsRemaining));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
