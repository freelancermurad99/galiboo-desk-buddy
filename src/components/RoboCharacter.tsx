import React from 'react';
import type { PhysicsPose } from '../core/physics';
import { ACCENT_PALETTES, type AccentTheme, type DisplayMode } from '../core/settings';
import type { GazeVector, RoboState } from '../core/stateMachine';
import type { WaveSide } from '../core/visionEngine';

export type RoboTouchZone = 'head' | 'eyes' | 'body' | 'antenna';

export interface ClockDisplayData {
  hours: string;
  minutes: string;
  seconds: number;
  period: string;
  dateLabel: string;
}

export interface RpsVisorOverlay {
  phase: 'countdown' | 'reveal';
  countdown: number;
  roboEmoji: string;
  userEmoji: string;
  label: string;
}

interface RoboCharacterProps {
  state: RoboState;
  displayMode: DisplayMode;
  accentTheme: AccentTheme;
  scale: number;
  gaze: GazeVector;
  headRoll?: number;
  waveSide?: WaveSide;
  fireflyActive?: boolean;
  rpsOverlay?: RpsVisorOverlay | null;
  focusTimeLabel?: string | null;
  antennaTwitch: boolean;
  physicsPose: PhysicsPose;
  pixelDrift: { x: number; y: number };
  audioLevel: number;
  micActive: boolean;
  clockTime: ClockDisplayData;
  paused: boolean;
  reducedMotion: boolean;
  onZonePointerDown: (zone: RoboTouchZone, e: React.PointerEvent<SVGElement>) => void;
  onZonePointerMove: (zone: RoboTouchZone, e: React.PointerEvent<SVGElement>) => void;
  onZonePointerUp: (zone: RoboTouchZone, e: React.PointerEvent<SVGElement>) => void;
  onZonePointerCancel: () => void;
  onKeyboardActivate: () => void;
}

function getMouthPath(state: RoboState, subPhase: PhysicsPose['subPhase']): string {
  if (state === 'recovering' && subPhase === 'pushup') {
    // Little focused effort mouth while pushing back up
    return 'M 131 159 Q 140 156 149 159';
  }
  switch (state) {
    case 'galiboo_special':
    case 'proud':
      return 'M 119 152 Q 140 175 161 152';
    case 'happy':
    case 'waving':
    case 'winking':
      return 'M 122 154 Q 140 171 158 154';
    case 'dancing':
    case 'playful':
      return 'M 124 155 Q 134 166 142 156 Q 150 166 158 154';
    case 'affectionate':
    case 'shy':
      return 'M 127 156 Q 140 167 153 156';
    case 'kiss':
      return 'M 135 156 Q 140 152 145 156 Q 140 161 135 156';
    case 'yawning':
      return 'M 131 157 A 9 11 0 1 0 149 157 A 9 11 0 1 0 131 157';
    case 'sneezing':
      return 'M 129 159 Q 135 153 140 159 Q 145 153 151 159';
    case 'listening':
    case 'curious':
    case 'searching':
      return 'M 131 158 Q 141 154 150 159';
    case 'surprised':
      return 'M 134 157 A 6 7 0 1 0 146 157 A 6 7 0 1 0 134 157';
    case 'angry':
    case 'pouting':
      return 'M 124 162 Q 140 151 156 162';
    case 'dazzled':
    case 'startled':
    case 'falling':
      return 'M 126 160 Q 133 152 140 160 Q 147 167 154 158';
    case 'recovering':
      return 'M 130 159 Q 140 155 150 160';
    case 'cozy':
    case 'sleepy':
      return 'M 133 159 Q 140 163 147 159';
    case 'blink':
    case 'clock':
    case 'idle':
    default:
      return 'M 128 156 Q 140 165 152 156';
  }
}

export const RoboCharacter: React.FC<RoboCharacterProps> = ({
  state,
  displayMode,
  accentTheme,
  scale,
  gaze,
  headRoll = 0,
  waveSide = 'right',
  fireflyActive = false,
  rpsOverlay = null,
  focusTimeLabel = null,
  antennaTwitch,
  physicsPose,
  pixelDrift,
  audioLevel,
  micActive,
  clockTime,
  paused,
  reducedMotion,
  onZonePointerDown,
  onZonePointerMove,
  onZonePointerUp,
  onZonePointerCancel,
  onKeyboardActivate,
}) => {
  const palette = ACCENT_PALETTES[accentTheme] ?? ACCENT_PALETTES.cyan;
  const isMinimal = displayMode === 'minimal';
  const isPhysicsActive = !physicsPose.done;
  const isSpecial = state === 'galiboo_special' || state === 'proud';
  const isClock = state === 'clock';

  // Silky-smooth eye & head tracking (locked centered in Visor Clock / RPS mode)
  const eyeOffsetX = isClock || rpsOverlay ? 0 : gaze.x * (reducedMotion ? 4 : 11);
  const eyeOffsetY = isClock || rpsOverlay ? 0 : gaze.y * (reducedMotion ? 3 : 7);
  const headShiftX = isClock || reducedMotion || isPhysicsActive ? 0 : gaze.x * 3.5;
  const headShiftY = isClock || reducedMotion || isPhysicsActive ? 0 : gaze.y * 2;

  // Head tilt glides smoothly with user's 3D head roll & gaze
  let headTilt = 0;
  if (isPhysicsActive) {
    headTilt = physicsPose.headLag;
  } else if (!reducedMotion && !isClock) {
    if (Math.abs(headRoll) > 3.5) headTilt = Math.max(-16, Math.min(16, headRoll * 0.72));
    else if (state === 'curious' || state === 'listening') headTilt = gaze.x * 9 || (gaze.x >= 0 ? 7 : -7);
    else if (state === 'sleepy' || state === 'cozy' || state === 'yawning') headTilt = -4;
    else if (state === 'affectionate' || state === 'shy' || state === 'kiss') headTilt = 4 + gaze.x * 4;
    else if (state === 'waving') headTilt = waveSide === 'left' ? 5 : -5;
    else if (state === 'pouting') headTilt = -8;
    else if (state === 'sneezing') headTilt = 9;
    else if (state === 'dazzled') headTilt = -6;
    else if (state === 'angry') headTilt = gaze.x * 5;
    else headTilt = gaze.x * 8;
  }

  // Container animation class (paused while physics loop drives exact coordinates)
  let animClass = 'robo-anim-idle';
  if (isPhysicsActive) {
    animClass = '';
  } else if (state === 'galiboo_special') {
    animClass = 'robo-anim-galiboo';
  } else if (state === 'dancing') {
    animClass = 'robo-anim-dance';
  } else if (state === 'waving') {
    animClass = 'robo-anim-wave';
  } else if (state === 'searching') {
    animClass = 'robo-anim-searching';
  } else if (state === 'dazzled') {
    animClass = 'robo-anim-dazzled';
  } else if (state === 'cozy') {
    animClass = 'robo-anim-cozy';
  } else if (state === 'shy') {
    animClass = 'robo-anim-shy';
  } else if (state === 'sleepy') {
    animClass = 'robo-anim-sleepy';
  } else if (state === 'happy') {
    animClass = 'robo-anim-happy';
  } else if (state === 'playful') {
    animClass = 'robo-anim-playful';
  } else if (state === 'affectionate') {
    animClass = 'robo-anim-affectionate';
  } else if (state === 'surprised') {
    animClass = 'robo-anim-surprised';
  }

  // Dynamic antenna rotation (ticks softly like a desk pendulum in Visor Clock mode!)
  let antennaAngle = physicsPose.antennaAngle;
  if (!isPhysicsActive) {
    if (isClock) antennaAngle = reducedMotion ? 0 : clockTime.seconds % 2 === 0 ? -7 : 7;
    else if (state === 'sleepy' || state === 'cozy') antennaAngle = -14;
    else if (state === 'curious' || state === 'listening' || state === 'searching')
      antennaAngle = gaze.x >= 0 ? 12 : -12;
    else if (state === 'surprised' || state === 'dazzled') antennaAngle = 11;
  }
  const shouldWagAntenna =
    !isPhysicsActive &&
    !isClock &&
    (state === 'happy' ||
      state === 'playful' ||
      state === 'galiboo_special' ||
      state === 'dancing' ||
      state === 'waving' ||
      antennaTwitch);

  // Articulated arm transforms (driven directly by physics during fall & floor push-up recovery!)
  let leftArmTransform = 'rotate(0deg)';
  let rightArmTransform = 'rotate(0deg)';
  if (isPhysicsActive) {
    leftArmTransform = `rotate(${physicsPose.armLeftAngle.toFixed(1)}deg)`;
    rightArmTransform = `rotate(${physicsPose.armRightAngle.toFixed(1)}deg)`;
  } else if (state === 'galiboo_special') {
    leftArmTransform = 'rotate(132deg) translateY(-10px)';
    rightArmTransform = 'rotate(-132deg) translateY(-10px)';
  } else if (state === 'dazzled') {
    // Shielding visor from sudden bright light
    leftArmTransform = 'rotate(24deg)';
    rightArmTransform = 'rotate(-138deg) translate(-8px, -16px)';
  } else if (state === 'happy') {
    leftArmTransform = 'rotate(38deg) translateY(-8px)';
    rightArmTransform = 'rotate(-38deg) translateY(-8px)';
  } else if (state === 'affectionate' || state === 'shy') {
    leftArmTransform = 'rotate(-20deg) translateX(4px)';
    rightArmTransform = 'rotate(20deg) translateX(-4px)';
  } else if (state === 'curious' || state === 'listening' || state === 'searching') {
    leftArmTransform = 'rotate(14deg)';
    rightArmTransform = 'rotate(-10deg)';
  }

  // Feet physics kick/tuck during tumble and push-up
  const leftFootTransform = isPhysicsActive
    ? `rotate(${physicsPose.feetKick.toFixed(1)}deg)`
    : state === 'dancing'
      ? 'translateY(-3px) rotate(-6deg)'
      : 'rotate(0deg)';
  const rightFootTransform = isPhysicsActive
    ? `rotate(${(-physicsPose.feetKick).toFixed(1)}deg)`
    : state === 'dancing'
      ? 'translateY(-3px) rotate(6deg)'
      : 'rotate(0deg)';

  const showBlush =
    !isClock &&
    (state === 'happy' ||
      state === 'affectionate' ||
      state === 'shy' ||
      state === 'playful' ||
      state === 'galiboo_special' ||
      state === 'waving');
  const mouthPath = getMouthPath(state, physicsPose.subPhase);
  const mouthFill = state === 'surprised' ? palette.primary : 'none';

  // Physics wrapper transform (GPU accelerated translate3d + rotate + squash/stretch + subtle burn-in drift)
  const totalX = physicsPose.x + (isPhysicsActive ? 0 : pixelDrift.x);
  const totalY = physicsPose.y + (isPhysicsActive ? 0 : pixelDrift.y);
  const physicsTransform = `translate3d(${totalX.toFixed(1)}px, ${totalY.toFixed(1)}px, 0) rotate(${physicsPose.rotate.toFixed(1)}deg) scale(${physicsPose.scaleX.toFixed(3)}, ${physicsPose.scaleY.toFixed(3)})`;

  // Floor reflection tracks horizontal tumble and intensifies on impact
  const shadowScaleX = Math.max(0.65, Math.min(1.45, 1 + physicsPose.y / 115));
  const shadowOpacity = isMinimal
    ? 0
    : isSpecial
      ? 0.34
      : Math.max(0.08, Math.min(0.32, 0.14 + physicsPose.y / 240));

  const renderEyes = () => {
    const eyeFill = state === 'affectionate' ? palette.bright : palette.primary;

    // Special Galiboo Signature Starlight Eyes ✦ ✦
    if (state === 'galiboo_special') {
      return (
        <g className="robo-star-pulse">
          <path
            d="M 103 102 L 109 117 L 124 123 L 109 129 L 103 144 L 97 129 L 82 123 L 97 117 Z"
            fill={palette.bright}
          />
          <circle cx="103" cy="123" r="5" fill="#FDE68A" />
          <path
            d="M 177 102 L 183 117 L 198 123 L 183 129 L 177 144 L 171 129 L 156 123 L 171 117 Z"
            fill={palette.bright}
          />
          <circle cx="177" cy="123" r="5" fill="#FDE68A" />
        </g>
      );
    }

    if (state === 'blink') {
      return (
        <>
          <path
            d="M 88 124 Q 103 128 118 124"
            fill="none"
            stroke={eyeFill}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M 162 124 Q 177 128 192 124"
            fill="none"
            stroke={eyeFill}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        </>
      );
    }

    if (state === 'happy' || state === 'waving') {
      return (
        <>
          <path
            d="M 88 129 Q 103 111 118 129"
            fill="none"
            stroke={palette.bright}
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <path
            d="M 162 129 Q 177 111 192 129"
            fill="none"
            stroke={palette.bright}
            strokeWidth="6.5"
            strokeLinecap="round"
          />
        </>
      );
    }

    if (state === 'playful' || state === 'dancing') {
      return (
        <>
          <path
            d="M 91 115 L 114 125 L 91 135"
            fill="none"
            stroke={palette.primary}
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 189 115 L 166 125 L 189 135"
            fill="none"
            stroke={palette.primary}
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    }

    if (state === 'affectionate') {
      return (
        <>
          <path
            d="M 103 136 C 103 136 86 125 86 116 C 86 110 91 107 96 109 C 99 110 102 113 103 116 C 104 113 107 110 110 109 C 115 107 120 110 120 116 C 120 125 103 136 103 136 Z"
            fill={palette.cheek}
          />
          <path
            d="M 177 136 C 177 136 160 125 160 116 C 160 110 165 107 170 109 C 173 110 176 113 177 116 C 178 113 181 110 184 109 C 189 107 194 110 194 116 C 194 125 177 136 177 136 Z"
            fill={palette.cheek}
          />
        </>
      );
    }

    if (state === 'surprised') {
      return (
        <>
          <circle cx="103" cy="123" r="17" fill="none" stroke={palette.bright} strokeWidth="5.5" />
          <circle cx="103" cy="123" r="6" fill={palette.bright} />
          <circle cx="177" cy="123" r="17" fill="none" stroke={palette.bright} strokeWidth="5.5" />
          <circle cx="177" cy="123" r="6" fill={palette.bright} />
        </>
      );
    }

    // Startled / Falling: impact squint on floor contact, wide startled rings in air
    if (state === 'startled' || state === 'falling') {
      if (physicsPose.subPhase === 'impact') {
        return (
          <>
            <path
              d="M 90 115 L 114 124 L 90 133"
              fill="none"
              stroke={palette.bright}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 190 115 L 166 124 L 190 133"
              fill="none"
              stroke={palette.bright}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      }
      return (
        <>
          <circle cx="103" cy="123" r="18" fill="none" stroke={palette.primary} strokeWidth="5" />
          <circle cx="103" cy="121" r="4.5" fill={palette.bright} />
          <circle cx="177" cy="123" r="18" fill="none" stroke={palette.primary} strokeWidth="5" />
          <circle cx="177" cy="125" r="4.5" fill={palette.bright} />
        </>
      );
    }

    // Recovering: dizzy swirl while resting on floor -> determined focus during push-up -> relieved blink on shake-off
    if (state === 'recovering') {
      if (physicsPose.subPhase === 'pushup') {
        return (
          <>
            <rect x="89" y="117" width="28" height="16" rx="8" fill={palette.primary} />
            <rect x="163" y="117" width="28" height="16" rx="8" fill={palette.primary} />
          </>
        );
      }
      return (
        <>
          <circle
            cx="103"
            cy="124"
            r="13"
            fill="none"
            stroke={palette.primary}
            strokeWidth="4.5"
            strokeDasharray="16 6"
          />
          <circle cx="103" cy="124" r="3.5" fill={palette.bright} />
          <path
            d="M 164 125 Q 177 118 190 125"
            fill="none"
            stroke={palette.primary}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        </>
      );
    }

    if (state === 'angry' || state === 'pouting') {
      return (
        <>
          <path
            d="M 86 112 L 118 122"
            fill="none"
            stroke="#FB7185"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <rect x="91" y="122" width="24" height="18" rx="9" fill="#FBBF24" />
          <circle cx="103" cy="129" r="3.5" fill="#FFFFFF" />
          <path
            d="M 194 112 L 162 122"
            fill="none"
            stroke="#FB7185"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <rect x="165" y="122" width="24" height="18" rx="9" fill="#FBBF24" />
          <circle cx="177" cy="129" r="3.5" fill="#FFFFFF" />
        </>
      );
    }

    if (state === 'proud') {
      return (
        <g className="robo-star-pulse">
          <path d="M 87 128 Q 103 108 119 128" fill="none" stroke="#FDE68A" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M 161 128 Q 177 108 193 128" fill="none" stroke="#FDE68A" strokeWidth="6.5" strokeLinecap="round" />
        </g>
      );
    }

    if (state === 'winking') {
      return (
        <>
          <rect x="89" y="108" width="28" height="32" rx="14" fill={palette.primary} />
          <circle cx="97" cy="117" r="4.5" fill={palette.bright} />
          <path d="M 162 125 Q 177 112 192 125" fill="none" stroke={palette.bright} strokeWidth="6.5" strokeLinecap="round" />
        </>
      );
    }

    if (state === 'kiss') {
      return (
        <>
          <path d="M 88 127 Q 103 113 118 127" fill="none" stroke={palette.cheek} strokeWidth="6" strokeLinecap="round" />
          <path d="M 162 127 Q 177 113 192 127" fill="none" stroke={palette.cheek} strokeWidth="6" strokeLinecap="round" />
        </>
      );
    }

    if (state === 'sneezing') {
      return (
        <>
          <path d="M 89 114 L 115 124 L 89 134" fill="none" stroke={palette.bright} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 191 114 L 165 124 L 191 134" fill="none" stroke={palette.bright} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    }

    if (state === 'yawning') {
      return (
        <>
          <path d="M 88 124 Q 103 132 118 124" fill="none" stroke={palette.primary} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M 162 124 Q 177 132 192 124" fill="none" stroke={palette.primary} strokeWidth="5.5" strokeLinecap="round" />
        </>
      );
    }

    if (state === 'dazzled') {
      return (
        <>
          <path
            d="M 88 114 L 116 124 L 88 134"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 192 114 L 164 124 L 192 134"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    }

    if (state === 'shy') {
      return (
        <>
          {/* Left eye bright & bashful, right eye playful wink! */}
          <rect x="89" y="108" width="28" height="32" rx="14" fill={eyeFill} />
          <circle cx="97" cy="117" r="4.5" fill={palette.bright} />
          <circle cx="108" cy="131" r="2.2" fill={palette.bright} opacity="0.65" />
          <path
            d="M 190 116 L 166 125 L 190 134"
            fill="none"
            stroke={palette.bright}
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    }

    if (state === 'cozy') {
      return (
        <>
          <path
            d="M 87 125 Q 103 135 119 125"
            fill="none"
            stroke={palette.primary}
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M 161 125 Q 177 135 193 125"
            fill="none"
            stroke={palette.primary}
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.9"
          />
        </>
      );
    }

    if (state === 'sleepy') {
      return (
        <>
          <rect x="89" y="122" width="28" height="14" rx="7" fill={palette.primary} opacity="0.82" />
          <rect x="163" y="122" width="28" height="14" rx="7" fill={palette.primary} opacity="0.82" />
          <line x1="86" y1="122" x2="120" y2="122" stroke="#020617" strokeWidth="5" />
          <line x1="160" y1="122" x2="194" y2="122" stroke="#020617" strokeWidth="5" />
        </>
      );
    }

    // Idle, Curious, Searching & Listening eyes (attentive lively gleam)
    const isInquisitive =
      state === 'curious' || state === 'listening' || state === 'searching';
    const leftHeight = isInquisitive ? 39 : 34;
    const rightHeight = state === 'curious' ? 30 : isInquisitive ? 39 : 34;
    const leftY = 123 - leftHeight / 2;
    const rightY = 123 - rightHeight / 2;

    return (
      <>
        <rect x="89" y={leftY} width="28" height={leftHeight} rx="14" fill={eyeFill} />
        <circle cx="97" cy={leftY + 10} r="4.5" fill={palette.bright} />
        <circle cx="108" cy={leftY + leftHeight - 9} r="2.2" fill={palette.bright} opacity="0.65" />

        <rect x="163" y={rightY} width="28" height={rightHeight} rx="14" fill={eyeFill} />
        <circle cx="171" cy={rightY + 10} r="4.5" fill={palette.bright} />
        <circle cx="182" cy={rightY + rightHeight - 9} r="2.2" fill={palette.bright} opacity="0.65" />
      </>
    );
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-center select-none touch-none outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-8 focus-visible:ring-offset-black rounded-full ${
        paused ? 'robo-paused' : ''
      }`}
      style={{
        transform: `scale(${scale})`,
        transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      role="button"
      tabIndex={0}
      aria-label={`Robo companion, currently ${state}, in ${
        isMinimal ? 'minimal face' : 'full robo'
      } mode. Press Enter or Space to interact.`}
      data-testid="robo-character"
      data-robo-state={state}
      data-display-mode={displayMode}
      data-accent-theme={accentTheme}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onKeyboardActivate();
        }
      }}
    >
      {/* Physics motion wrapper */}
      <div
        style={{
          transform: physicsTransform,
          willChange: isPhysicsActive ? 'transform' : 'auto',
        }}
      >
        {/* Ambient / emotional animation wrapper */}
        <div className={animClass}>
          <svg
            viewBox="0 0 280 340"
            className="w-[min(74vw,290px)] sm:w-[min(46vw,310px)] h-auto overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="roboShellGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="48%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#090D16" />
              </linearGradient>

              <linearGradient id="roboBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#162032" />
                <stop offset="100%" stopColor="#080C14" />
              </linearGradient>

              <linearGradient id="roboVisorGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#030712" />
                <stop offset="100%" stopColor="#000000" />
              </linearGradient>

              <radialGradient id="roboFloorGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={palette.primary} stopOpacity="0.48" />
                <stop offset="70%" stopColor={palette.primary} stopOpacity="0.1" />
                <stop offset="100%" stopColor={palette.primary} stopOpacity="0" />
              </radialGradient>

              <radialGradient id="roboOrbGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={palette.bright} />
                <stop offset="55%" stopColor={palette.primary} />
                <stop offset="100%" stopColor={palette.deep} />
              </radialGradient>
            </defs>

            {/* Subtle OLED grounding reflection */}
            <ellipse
              cx="140"
              cy="322"
              rx={54 * shadowScaleX}
              ry="9"
              fill="url(#roboFloorGlow)"
              style={{
                opacity: shadowOpacity,
                transition: 'opacity 320ms ease',
              }}
            />

            {/* FULL ROBO CHASSIS (smoothly hidden in Minimal Face Mode) */}
            <g
              style={{
                opacity: isMinimal ? 0 : 1,
                pointerEvents: isMinimal ? 'none' : 'auto',
                transition: 'opacity 320ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {/* Hovering Feet with independent physics kick */}
              <g data-part="feet">
                <g
                  style={{
                    transformOrigin: '112px 282px',
                    transform: leftFootTransform,
                    transition: isPhysicsActive ? 'none' : 'transform 240ms ease',
                  }}
                >
                  <rect
                    x="96"
                    y="278"
                    width="32"
                    height="18"
                    rx="9"
                    fill="url(#roboBodyGrad)"
                    stroke="#243248"
                    strokeWidth="1.5"
                  />
                  <line
                    x1="104"
                    y1="292"
                    x2="120"
                    y2="292"
                    stroke={palette.primary}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    opacity="0.72"
                  />
                </g>

                <g
                  style={{
                    transformOrigin: '168px 282px',
                    transform: rightFootTransform,
                    transition: isPhysicsActive ? 'none' : 'transform 240ms ease',
                  }}
                >
                  <rect
                    x="152"
                    y="278"
                    width="32"
                    height="18"
                    rx="9"
                    fill="url(#roboBodyGrad)"
                    stroke="#243248"
                    strokeWidth="1.5"
                  />
                  <line
                    x1="160"
                    y1="292"
                    x2="176"
                    y2="292"
                    stroke={palette.primary}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    opacity="0.72"
                  />
                </g>
              </g>

              {/* Left Arm (mirrors left-hand or two-hand gestures smoothly!) */}
              <g
                data-part="arm-left"
                className={
                  !isPhysicsActive
                    ? state === 'waving' && (waveSide === 'left' || waveSide === 'both')
                      ? 'robo-arm-greet-left'
                      : state === 'playful' || state === 'dancing'
                        ? 'robo-arm-left-wave'
                        : ''
                    : ''
                }
                style={{
                  transformOrigin: '80px 218px',
                  transform: leftArmTransform,
                  transition: isPhysicsActive
                    ? 'none'
                    : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <rect
                  x="56"
                  y="206"
                  width="22"
                  height="48"
                  rx="11"
                  fill="url(#roboBodyGrad)"
                  stroke="#243248"
                  strokeWidth="1.5"
                />
                <circle cx="67" cy="242" r="3" fill={palette.primary} opacity="0.6" />
              </g>

              {/* Right Arm (mirrors right-hand or two-hand gestures smoothly!) */}
              <g
                data-part="arm-right"
                className={
                  !isPhysicsActive
                    ? state === 'waving' && waveSide !== 'left'
                      ? 'robo-arm-greet'
                      : state === 'playful' || state === 'dancing'
                        ? 'robo-arm-right-wave'
                        : ''
                    : ''
                }
                style={{
                  transformOrigin: '200px 218px',
                  transform: rightArmTransform,
                  transition: isPhysicsActive
                    ? 'none'
                    : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <rect
                  x="202"
                  y="206"
                  width="22"
                  height="48"
                  rx="11"
                  fill="url(#roboBodyGrad)"
                  stroke="#243248"
                  strokeWidth="1.5"
                />
                <circle cx="213" cy="242" r="3" fill={palette.primary} opacity="0.6" />
              </g>

              {/* Compact Rounded Body (interactive zone: body) */}
              <g
                data-part="body"
                data-zone="body"
                className="cursor-pointer"
                onPointerDown={(e) => onZonePointerDown('body', e)}
                onPointerMove={(e) => onZonePointerMove('body', e)}
                onPointerUp={(e) => onZonePointerUp('body', e)}
                onPointerCancel={onZonePointerCancel}
              >
                <rect x="116" y="186" width="48" height="16" rx="8" fill="#070B12" />
                <rect
                  x="86"
                  y="196"
                  width="108"
                  height="78"
                  rx="36"
                  fill="url(#roboBodyGrad)"
                  stroke="#273549"
                  strokeWidth="1.75"
                />
                <rect
                  x="116"
                  y="218"
                  width="48"
                  height="26"
                  rx="13"
                  fill="#030712"
                  stroke="#1E293B"
                  strokeWidth="1.25"
                />
                {/* Sleek Chest OLED Music Equalizer (keeps Robo's face & mouth 100% clean!) */}
                {state === 'dancing' || (micActive && audioLevel > 0.16) ? (
                  <g data-part="chest-eq-bars">
                    {[0, 1, 2, 3, 4].map((idx) => {
                      const barH = Math.max(
                        4,
                        Math.min(16, 5 + ((idx * 4 + Math.round(audioLevel * 28)) % 12))
                      );
                      return (
                        <rect
                          key={idx}
                          x={124 + idx * 7}
                          y={239 - barH}
                          width="4"
                          height={barH}
                          rx="2"
                          fill={idx % 2 === 0 ? palette.primary : palette.bright}
                          style={{ transition: 'height 140ms ease, y 140ms ease' }}
                        />
                      );
                    })}
                  </g>
                ) : (
                  <circle
                    cx="140"
                    cy="231"
                    r={isSpecial ? 7.5 : state === 'affectionate' || state === 'happy' ? 6.5 : 5}
                    fill={isSpecial ? '#FDE68A' : state === 'affectionate' ? palette.bright : palette.primary}
                    opacity={state === 'sleepy' ? 0.38 : 0.92}
                    style={{ transition: 'all 260ms ease' }}
                  />
                )}
              </g>
            </g>

            {/* HEAD + ANTENNA + FACE ASSEMBLY */}
            <g
              data-part="head-assembly"
              style={{
                transformOrigin: '140px 132px',
                transform: isMinimal
                  ? `translate3d(${headShiftX.toFixed(1)}px, ${(38 + headShiftY).toFixed(1)}px, 0) scale(1.26) rotate(${headTilt.toFixed(1)}deg)`
                  : `translate3d(${headShiftX.toFixed(1)}px, ${headShiftY.toFixed(1)}px, 0) rotate(${headTilt.toFixed(1)}deg)`,
                transition: isPhysicsActive
                  ? 'none'
                  : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* Expanding OLED Beacon Signal Rings (Galiboo Wake-Word Celebration or Mic Listening) */}
              {(isSpecial || state === 'listening' || (micActive && audioLevel > 0.22)) && (
                <g data-part="signal-rings" pointerEvents="none">
                  <circle
                    cx="140"
                    cy={isMinimal ? '128' : '30'}
                    r={isMinimal ? '44' : '16'}
                    fill="none"
                    stroke={isSpecial ? '#FDE68A' : palette.primary}
                    strokeWidth="2"
                    className="robo-beacon-ring"
                  />
                  {isSpecial && (
                    <circle
                      cx="140"
                      cy={isMinimal ? '128' : '30'}
                      r={isMinimal ? '44' : '16'}
                      fill="none"
                      stroke={palette.primary}
                      strokeWidth="1.75"
                      className="robo-beacon-ring-delayed"
                    />
                  )}
                </g>
              )}

              {/* Antenna + Head Shell (hidden smoothly in Minimal Face Mode) */}
              <g
                style={{
                  opacity: isMinimal ? 0 : 1,
                  pointerEvents: isMinimal ? 'none' : 'auto',
                  transition: 'opacity 300ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                {/* Springy Antenna */}
                <g
                  data-part="antenna"
                  data-zone="antenna"
                  className={`cursor-pointer ${shouldWagAntenna ? 'robo-antenna-wag' : ''}`}
                  style={{
                    transformOrigin: '140px 66px',
                    transform: `rotate(${antennaAngle.toFixed(1)}deg)`,
                    transition: isPhysicsActive
                      ? 'none'
                      : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  onPointerDown={(e) => onZonePointerDown('antenna', e)}
                  onPointerMove={(e) => onZonePointerMove('antenna', e)}
                  onPointerUp={(e) => onZonePointerUp('antenna', e)}
                  onPointerCancel={onZonePointerCancel}
                >
                  <circle cx="140" cy="40" r="24" fill="transparent" />
                  <path
                    d="M 140 68 L 140 38"
                    stroke="#334155"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                  />
                  <rect x="131" y="61" width="18" height="8" rx="4" fill="#1E293B" />
                  <circle
                    cx="140"
                    cy="30"
                    r={isSpecial ? 12.5 : 10.5}
                    fill={isSpecial ? '#FDE68A' : 'url(#roboOrbGlow)'}
                  />
                  <circle cx="137" cy="27" r="3" fill="#FFFFFF" opacity="0.88" />
                </g>

                {/* Ear Accent Pods */}
                <rect
                  x="38"
                  y="112"
                  width="16"
                  height="40"
                  rx="8"
                  fill="#0F172A"
                  stroke="#273549"
                  strokeWidth="1.5"
                />
                <line
                  x1="44"
                  y1="124"
                  x2="44"
                  y2="140"
                  stroke={palette.primary}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                <rect
                  x="226"
                  y="112"
                  width="16"
                  height="40"
                  rx="8"
                  fill="#0F172A"
                  stroke="#273549"
                  strokeWidth="1.5"
                />
                <line
                  x1="236"
                  y1="124"
                  x2="236"
                  y2="140"
                  stroke={palette.primary}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  opacity="0.7"
                />

                {/* Rounded Robot Helmet Head (interactive zone: head) */}
                <g
                  data-part="head"
                  data-zone="head"
                  className="cursor-pointer"
                  onPointerDown={(e) => onZonePointerDown('head', e)}
                  onPointerMove={(e) => onZonePointerMove('head', e)}
                  onPointerUp={(e) => onZonePointerUp('head', e)}
                  onPointerCancel={onZonePointerCancel}
                >
                  <rect
                    x="48"
                    y="66"
                    width="184"
                    height="130"
                    rx="48"
                    fill="url(#roboShellGrad)"
                    stroke={isSpecial ? palette.primary : '#2B3B52'}
                    strokeWidth={isSpecial ? 2.4 : 2}
                    style={{ transition: 'stroke 300ms ease' }}
                  />
                  <path
                    d="M 88 73 Q 140 69 192 73"
                    fill="none"
                    stroke="#64748B"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    opacity="0.35"
                  />
                  <rect
                    x="64"
                    y="84"
                    width="152"
                    height="96"
                    rx="34"
                    fill="url(#roboVisorGrad)"
                    stroke="#1E293B"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M 86 92 Q 116 88 144 90"
                    fill="none"
                    stroke={palette.bright}
                    strokeWidth="2"
                    strokeLinecap="round"
                    opacity="0.08"
                  />
                </g>
              </g>

              {/* SHARED EXPRESSIVE OLED FACE OR LIVE VISOR CLOCK (Visible in BOTH Full Robo & Minimal Face Modes) */}
              <g
                data-part="face"
                style={{
                  transform: `translate3d(${eyeOffsetX.toFixed(1)}px, ${eyeOffsetY.toFixed(1)}px, 0)`,
                  transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {isMinimal && (
                  <rect
                    x="62"
                    y="82"
                    width="156"
                    height="104"
                    rx="36"
                    fill="transparent"
                    className="cursor-pointer"
                    data-zone="head"
                    onPointerDown={(e) => onZonePointerDown('head', e)}
                    onPointerMove={(e) => onZonePointerMove('head', e)}
                    onPointerUp={(e) => onZonePointerUp('head', e)}
                    onPointerCancel={onZonePointerCancel}
                  />
                )}

                {rpsOverlay ? (
                  /* ROCK-PAPER-SCISSORS MINI-GAME VISOR */
                  <g data-part="rps-visor">
                    <rect x="68" y="88" width="144" height="88" rx="28" fill="transparent" />
                    {rpsOverlay.phase === 'countdown' ? (
                      <>
                        <text
                          x="140"
                          y="138"
                          textAnchor="middle"
                          fontSize="40"
                          fontWeight="800"
                          fill="#FDE68A"
                        >
                          {rpsOverlay.countdown}
                        </text>
                        <text
                          x="140"
                          y="162"
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill={palette.primary}
                        >
                          SHOW ✊ ✋ ✌️
                        </text>
                      </>
                    ) : (
                      <>
                        <text x="140" y="135" textAnchor="middle" fontSize="28">
                          {rpsOverlay.roboEmoji} vs {rpsOverlay.userEmoji}
                        </text>
                        <text
                          x="140"
                          y="161"
                          textAnchor="middle"
                          fontSize="12"
                          fontWeight="700"
                          fill="#FDE68A"
                        >
                          {rpsOverlay.label}
                        </text>
                      </>
                    )}
                  </g>
                ) : isClock ? (
                  /* LIVE OLED VISOR DESK CLOCK */
                  <g
                    data-part="visor-clock"
                    data-testid="visor-clock"
                    className="cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onZonePointerDown('head', e);
                    }}
                    onPointerMove={(e) => {
                      e.stopPropagation();
                      onZonePointerMove('head', e);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      onZonePointerUp('head', e);
                    }}
                    onPointerCancel={onZonePointerCancel}
                  >
                    <rect x="68" y="88" width="144" height="88" rx="28" fill="transparent" />

                    {/* Cute tiny sleepy-peeking micro-brows at top of visor so Robo stays alive */}
                    <path
                      d="M 100 100 Q 108 96 116 100"
                      fill="none"
                      stroke={palette.primary}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      opacity="0.55"
                    />
                    <path
                      d="M 164 100 Q 172 96 180 100"
                      fill="none"
                      stroke={palette.primary}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      opacity="0.55"
                    />

                    {/* Crisp Glowing OLED Digital Time */}
                    <text
                      x="140"
                      y="141"
                      textAnchor="middle"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
                      fontSize="36"
                      fontWeight="700"
                      letterSpacing="-1"
                      fill={palette.bright}
                    >
                      <tspan>{clockTime.hours}</tspan>
                      <tspan className="robo-clock-colon" fill={palette.primary}>
                        :
                      </tspan>
                      <tspan>{clockTime.minutes}</tspan>
                    </text>

                    {/* AM/PM + Day Date */}
                    <text
                      x="140"
                      y="159"
                      textAnchor="middle"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
                      fontSize="10.5"
                      fontWeight="600"
                      letterSpacing="1.2"
                      fill={palette.primary}
                      opacity="0.88"
                    >
                      {clockTime.period ? `${clockTime.period} · ${clockTime.dateLabel}` : clockTime.dateLabel}
                    </text>

                    {/* Sleek OLED Seconds Progress Track */}
                    <rect
                      x="94"
                      y="167"
                      width="92"
                      height="3"
                      rx="1.5"
                      fill={palette.primary}
                      opacity="0.18"
                    />
                    <rect
                      x="94"
                      y="167"
                      width={Math.max(4, (clockTime.seconds / 59) * 92)}
                      height="3"
                      rx="1.5"
                      fill={palette.primary}
                      opacity="0.85"
                      style={{ transition: 'width 300ms linear' }}
                    />
                  </g>
                ) : (
                  <>
                    {/* Eyes Group (unified eye-band hit target) */}
                    <g
                      data-part="eyes"
                      data-zone="eyes"
                      className="cursor-pointer"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onZonePointerDown('eyes', e);
                      }}
                      onPointerMove={(e) => {
                        e.stopPropagation();
                        onZonePointerMove('eyes', e);
                      }}
                      onPointerUp={(e) => {
                        e.stopPropagation();
                        onZonePointerUp('eyes', e);
                      }}
                      onPointerCancel={onZonePointerCancel}
                    >
                      <rect x="80" y="100" width="120" height="46" rx="16" fill="transparent" />
                      {renderEyes()}
                    </g>

                    {/* Soft Cheek Accents */}
                    <g
                      data-part="cheeks"
                      style={{
                        opacity: showBlush ? 0.65 : isMinimal ? 0.24 : 0.1,
                        transition: 'opacity 280ms ease',
                      }}
                    >
                      <ellipse
                        cx="82"
                        cy="144"
                        rx="9"
                        ry="4.5"
                        fill={
                          state === 'affectionate' || state === 'shy' || isSpecial
                            ? palette.cheek
                            : palette.primary
                        }
                      />
                      <ellipse
                        cx="198"
                        cy="144"
                        rx="9"
                        ry="4.5"
                        fill={
                          state === 'affectionate' || state === 'shy' || isSpecial
                            ? palette.cheek
                            : palette.primary
                        }
                      />
                    </g>

                    {/* Expressive Mouth */}
                    <g data-part="mouth">
                      <path
                        d={mouthPath}
                        fill={state === 'yawning' ? '#0F172A' : mouthFill}
                        stroke={isSpecial ? '#FDE68A' : state === 'kiss' ? palette.cheek : palette.primary}
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>


                  </>
                )}
              </g>

              {/* OLED Visual FX: Anger Vein 💢, Sweat Drop 💧, Kiss Hearts, Firefly */}
              {(state === 'angry' || state === 'pouting') && (
                <g data-part="anger-vein" className="robo-star-pulse" pointerEvents="none">
                  <text x="212" y="76" fontSize="20">💢</text>
                </g>
              )}

              {(state === 'surprised' || state === 'startled') && (
                <g data-part="sweat-drop" className="robo-float-glyph" pointerEvents="none">
                  <text x="214" y="82" fontSize="18">💧</text>
                </g>
              )}

              {state === 'kiss' && (
                <g data-part="kiss-hearts" className="robo-float-glyph" pointerEvents="none">
                  <text x="208" y="78" fontSize="18" fill={palette.cheek}>♥</text>
                  <text x="54" y="74" fontSize="14" fill="#FDE68A">♥</text>
                </g>
              )}

              {fireflyActive && (
                <g data-part="oled-firefly" className="robo-float-glyph" pointerEvents="none">
                  <circle cx={140 + gaze.x * 78} cy={62 + gaze.y * 28} r="9" fill="#FDE68A" opacity="0.22" />
                  <circle cx={140 + gaze.x * 78} cy={62 + gaze.y * 28} r="3.5" fill="#FEF08A" />
                </g>
              )}

              {/* Floating Expressive OLED Glyphs */}
              {(state === 'galiboo_special' || state === 'proud') && (
                <g data-part="galiboo-stars" className="robo-float-glyph" pointerEvents="none">
                  <path
                    d="M 56 66 L 59 73 L 66 76 L 59 79 L 56 86 L 53 79 L 46 76 L 53 73 Z"
                    fill="#FDE68A"
                  />
                  <path
                    d="M 224 58 L 227 66 L 235 69 L 227 72 L 224 80 L 221 72 L 213 69 L 221 66 Z"
                    fill={palette.bright}
                  />
                  <circle cx="72" cy="46" r="3" fill={palette.primary} />
                  <circle cx="206" cy="44" r="2.5" fill="#FDE68A" />
                </g>
              )}

              {(state === 'affectionate' || state === 'shy') && (
                <g data-part="love-hearts" className="robo-float-glyph" pointerEvents="none">
                  <path
                    d="M 218 82 C 218 82 208 75 208 69 C 208 65 211 63 214 64 C 216 65 217 67 218 69 C 219 67 220 65 222 64 C 225 63 228 65 228 69 C 228 75 218 82 218 82 Z"
                    fill={palette.cheek}
                  />
                </g>
              )}

              {state === 'dancing' && (
                <g
                  data-part="music-notes"
                  className="robo-float-glyph"
                  fill={palette.bright}
                  fontSize="18"
                  fontWeight="600"
                  pointerEvents="none"
                >
                  <text x="52" y="74">♪</text>
                  <text x="218" y="66" fontSize="15" fill={palette.primary}>♫</text>
                </g>
              )}

              {state === 'dazzled' && (
                <g
                  data-part="dazzled-rays"
                  className="robo-star-pulse"
                  stroke="#FDE68A"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  pointerEvents="none"
                >
                  <line x1="56" y1="62" x2="66" y2="70" />
                  <line x1="66" y1="50" x2="72" y2="61" />
                  <line x1="224" y1="62" x2="214" y2="70" />
                  <line x1="214" y1="50" x2="208" y2="61" />
                </g>
              )}

              {state === 'cozy' && (
                <g
                  data-part="cozy-moon"
                  className="robo-float-glyph"
                  fill="#FDE68A"
                  fontSize="18"
                  pointerEvents="none"
                >
                  <text x="208" y="80">☾</text>
                  <circle cx="198" cy="64" r="2" fill={palette.bright} opacity="0.8" />
                </g>
              )}

              {state === 'searching' && (
                <g
                  data-part="searching-cue"
                  className="robo-float-glyph"
                  fill={palette.bright}
                  fontSize="20"
                  fontWeight="700"
                  pointerEvents="none"
                >
                  <text x="212" y="82">?</text>
                </g>
              )}

              {state === 'sleepy' && (
                <g
                  data-part="sleepy-cue"
                  className="robo-float-glyph"
                  fill={palette.primary}
                  opacity="0.75"
                  fontSize="16"
                  fontWeight="600"
                  pointerEvents="none"
                >
                  <text x="206" y="88">z</text>
                  <text x="219" y="72" fontSize="12" opacity="0.65">z</text>
                </g>
              )}
            </g>
          </svg>
        </div>
      </div>

      {/* Focus Buddy Timer or Galiboo Signature Whisper */}
      <div
        aria-hidden="true"
        className={`pointer-events-none mt-2 text-xs font-medium tracking-wide transition-opacity duration-300 ${
          focusTimeLabel || isSpecial ? 'opacity-95' : 'opacity-0'
        }`}
        style={{ color: focusTimeLabel ? '#FDE68A' : palette.bright }}
      >
        {focusTimeLabel ? `⏱ Focus ${focusTimeLabel}` : 'Galiboo ✦'}
      </div>
    </div>
  );
};
