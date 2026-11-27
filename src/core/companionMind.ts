import type { RoboState } from './stateMachine';
import type { VisionEventKind } from './visionEngine';

export type MoodTone = 'calm' | 'joy' | 'curious' | 'alert' | 'cozy' | 'love' | 'star' | 'clock';

export interface CompanionMindSnapshot {
  moodLabel: string;
  moodTone: MoodTone;
  seeing: string;
  thinking: string;
}

export interface CompanionMindInput {
  state: RoboState;
  cameraActive: boolean;
  cameraSceneSummary: string | null;
  lastVisionEvent: VisionEventKind;
  micActive: boolean;
  lastHeardWord: string | null;
  lastTriggerSource: string | null;
  recognizedPerson?: string | null;
  greetingBanner?: string | null;
  sequenceId: number;
}

function pickThought(options: string[], seed: number): string {
  if (options.length === 0) return '';
  return options[Math.abs(seed) % options.length];
}

/**
 * Pure deterministic evaluator that maps Galiboo's active state + live camera/mic perceptions
 * into short, scannable Mood, Seeing, and Thought lines for the OLED status strip.
 */
export function computeCompanionMind(input: CompanionMindInput): CompanionMindSnapshot {
  const {
    state,
    cameraActive,
    cameraSceneSummary,
    lastVisionEvent,
    micActive,
    lastHeardWord,
    lastTriggerSource,
    recognizedPerson,
    greetingBanner,
    sequenceId,
  } = input;

  // Short, crisp "Seeing" label
  let seeing: string;
  if (state === 'clock') {
    seeing = 'Visor clock';
  } else if (state === 'startled' || state === 'falling' || state === 'recovering') {
    seeing = 'Shake detected';
  } else if (state === 'galiboo_special') {
    seeing = lastHeardWord ? `Heard "${lastHeardWord}"` : 'Called Galiboo!';
  } else if (state === 'dazzled') {
    seeing = 'Sudden bright light';
  } else if (state === 'cozy') {
    seeing = 'Dark room';
  } else if (state === 'angry') {
    seeing = 'Angry face';
  } else if (state === 'searching') {
    seeing = 'Scanning room';
  } else if (state === 'waving' && lastVisionEvent === 'wave_detected') {
    seeing = 'Hand wave!';
  } else if (state === 'affectionate' && lastTriggerSource === 'pet') {
    seeing = 'Head rubs';
  } else if (state === 'affectionate' && lastVisionEvent === 'close_up') {
    seeing = 'Super close';
  } else if (state === 'shy' && lastVisionEvent === 'staring_contest') {
    seeing = 'Eye contact';
  } else if (recognizedPerson && cameraActive) {
    seeing = `Seeing ${recognizedPerson}`;
  } else if (cameraActive && cameraSceneSummary) {
    seeing = cameraSceneSummary;
  } else if (micActive && lastHeardWord) {
    seeing = `Heard "${lastHeardWord}"`;
  } else if (micActive) {
    seeing = 'Listening...';
  } else if (lastTriggerSource) {
    seeing = lastTriggerSource;
  } else {
    seeing = 'OLED standby';
  }

  // If a personal greeting banner is active (e.g. "Hi Galib! How are you?"), surface it immediately
  if (greetingBanner && state !== 'clock' && state !== 'falling' && state !== 'recovering') {
    return {
      moodLabel: recognizedPerson ? `Hi ${recognizedPerson}!` : 'Hello!',
      moodTone: 'joy',
      seeing,
      thinking: greetingBanner,
    };
  }

  switch (state) {
    case 'clock':
      return {
        moodLabel: 'Desk Clock',
        moodTone: 'clock',
        seeing,
        thinking: 'Tap or wave to wake.',
      };
    case 'galiboo_special':
      return {
        moodLabel: 'Starstruck',
        moodTone: 'star',
        seeing,
        thinking: pickThought(
          ['You called me!', 'Galiboo ready!', 'Best moment!'],
          sequenceId
        ),
      };
    case 'angry':
      return {
        moodLabel: 'Whoa, Angry!',
        moodTone: 'alert',
        seeing,
        thinking: pickThought(
          ['Whoa, chill out!', 'Why so angry?', 'Deep breath!'],
          sequenceId
        ),
      };
    case 'dazzled':
      return {
        moodLabel: 'Dazzled',
        moodTone: 'alert',
        seeing,
        thinking: 'Too bright!',
      };
    case 'cozy':
      return {
        moodLabel: 'Cozy Night',
        moodTone: 'cozy',
        seeing,
        thinking: 'Dark & cozy!',
      };
    case 'searching':
      return {
        moodLabel: 'Searching',
        moodTone: 'curious',
        seeing,
        thinking: 'Where did you go?',
      };
    case 'shy':
      return {
        moodLabel: 'Shy',
        moodTone: 'love',
        seeing,
        thinking: 'Hehe, blushing!',
      };
    case 'waving':
      return {
        moodLabel: 'Waving',
        moodTone: 'joy',
        seeing,
        thinking: 'Hi! Waving back!',
      };
    case 'dancing':
      return {
        moodLabel: 'Grooving',
        moodTone: 'joy',
        seeing,
        thinking: 'Dance time!',
      };
    case 'affectionate':
      return {
        moodLabel: 'Adoring',
        moodTone: 'love',
        seeing,
        thinking: 'Love this!',
      };
    case 'happy':
      return {
        moodLabel: 'Happy',
        moodTone: 'joy',
        seeing,
        thinking:
          lastVisionEvent === 'happy_face'
            ? 'Love that smile!'
            : pickThought(['Feeling bright!', 'So happy!', 'All smiles!'], sequenceId),
      };
    case 'playful':
      return {
        moodLabel: 'Giggling',
        moodTone: 'joy',
        seeing,
        thinking: 'Hehe, tickles!',
      };
    case 'surprised':
      return {
        moodLabel: 'Surprised',
        moodTone: 'alert',
        seeing,
        thinking: 'Whoa! Fast!',
      };
    case 'startled':
      return {
        moodLabel: 'Whoa!',
        moodTone: 'alert',
        seeing,
        thinking: 'Losing balance!',
      };
    case 'falling':
      return {
        moodLabel: 'Tumbling!',
        moodTone: 'alert',
        seeing,
        thinking: 'Watch out!',
      };
    case 'recovering':
      return {
        moodLabel: 'Getting Up',
        moodTone: 'curious',
        seeing,
        thinking: 'Pushing back up...',
      };
    case 'listening':
      return {
        moodLabel: 'Listening',
        moodTone: 'curious',
        seeing,
        thinking: 'Say "Galiboo"!',
      };
    case 'curious':
      return {
        moodLabel: 'Curious',
        moodTone: 'curious',
        seeing,
        thinking: 'Ooh, looking!',
      };
    case 'sleepy':
      return {
        moodLabel: 'Sleepy',
        moodTone: 'cozy',
        seeing,
        thinking: 'Zzz... sleepy.',
      };
    case 'blink':
    case 'idle':
    default:
      return {
        moodLabel: cameraActive ? 'Watching' : 'Relaxed',
        moodTone: 'calm',
        seeing,
        thinking: cameraActive
          ? recognizedPerson
            ? `Hanging with ${recognizedPerson}`
            : 'Following your eyes'
          : 'Ready to play!',
      };
  }
}
