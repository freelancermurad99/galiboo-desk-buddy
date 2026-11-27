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
  sequenceId: number;
}

function pickThought(options: string[], seed: number): string {
  if (options.length === 0) return '';
  return options[Math.abs(seed) % options.length];
}

/**
 * Pure deterministic evaluator that maps Galiboo's active state + live camera/mic perceptions
 * into a concise Mood, Seeing observation, and inner Thought line for the OLED status strip.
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
    sequenceId,
  } = input;

  // Determine the clearest live "Seeing / Sensing" line
  let seeing: string;
  if (state === 'clock') {
    seeing = cameraActive
      ? 'Desk standby · Wave or tap to wake'
      : 'Quiet screen · Visor clock active';
  } else if (state === 'startled' || state === 'falling' || state === 'recovering') {
    seeing = 'Shake & gravity shift';
  } else if (state === 'galiboo_special') {
    seeing = lastHeardWord ? `Heard "${lastHeardWord}"` : 'Called by name: Galiboo!';
  } else if (state === 'dazzled') {
    seeing = 'Sudden bright light';
  } else if (state === 'cozy') {
    seeing = 'Dark room / lens covered';
  } else if (state === 'searching') {
    seeing = 'Empty view · Scanning left & right';
  } else if (state === 'waving' && lastVisionEvent === 'wave_detected') {
    seeing = 'Spotted your hand wave!';
  } else if (state === 'affectionate' && lastTriggerSource === 'pet') {
    seeing = 'Feeling gentle head rubs';
  } else if (state === 'affectionate' && lastVisionEvent === 'close_up') {
    seeing = 'You leaned in super close';
  } else if (state === 'shy' && lastVisionEvent === 'staring_contest') {
    seeing = 'Steady eye contact';
  } else if (cameraActive && cameraSceneSummary) {
    seeing = cameraSceneSummary;
  } else if (micActive && lastHeardWord) {
    seeing = `Heard "${lastHeardWord}"`;
  } else if (micActive) {
    seeing = 'Listening for "Galiboo" & beats';
  } else if (lastTriggerSource) {
    seeing = lastTriggerSource;
  } else {
    seeing = 'Chilling on OLED black';
  }

  switch (state) {
    case 'clock':
      return {
        moodLabel: 'Desk Clock',
        moodTone: 'clock',
        seeing,
        thinking: pickThought(
          [
            'Keeping time on my visor. Tap or wave anytime!',
            'Tick-tock... guarding your desk quietly.',
            'Resting in clock mode until you say hi.',
          ],
          sequenceId
        ),
      };
    case 'galiboo_special':
      return {
        moodLabel: 'Starstruck',
        moodTone: 'star',
        seeing,
        thinking: pickThought(
          [
            'You called my name!! Best moment ever!',
            'Galiboo reporting for duty! Ready to play!',
            'Ooh, that’s me! My antenna is glowing!',
          ],
          sequenceId
        ),
      };
    case 'dazzled':
      return {
        moodLabel: 'Dazzled',
        moodTone: 'alert',
        seeing,
        thinking: pickThought(
          [
            'Whoa, so bright! Shielding my OLED eyes!',
            'Flashbang!! Give my sensors a second!',
            'Ooh shiny light — a little too bright!',
          ],
          sequenceId
        ),
      };
    case 'cozy':
      return {
        moodLabel: 'Cozy Night',
        moodTone: 'cozy',
        seeing,
        thinking: pickThought(
          [
            'Lights out... super cozy night-owl vibes.',
            'Ooh, dark & peaceful. Ready to nap?',
            'Peek-a-boo in the dark? Feels comfy!',
          ],
          sequenceId
        ),
      };
    case 'searching':
      return {
        moodLabel: 'Looking for You',
        moodTone: 'curious',
        seeing,
        thinking: pickThought(
          [
            'Hey... where did you go? Come back!',
            'Scanning left, scanning right... anybody home?',
            'Wait, did you sneak away?',
          ],
          sequenceId
        ),
      };
    case 'shy':
      return {
        moodLabel: 'Shy & Playful',
        moodTone: 'love',
        seeing,
        thinking: pickThought(
          [
            'Hehe, are we having a staring contest? 😉',
            'You keep looking at me... making me blush!',
            'Blinking first? Nope, just a playful wink!',
          ],
          sequenceId
        ),
      };
    case 'waving':
      return {
        moodLabel: 'Friendly',
        moodTone: 'joy',
        seeing,
        thinking: pickThought(
          [
            'Hi hi!! Waving right back at you!',
            'Yay! Good to see you waving!',
            'Hello friend! Ready to hang out?',
          ],
          sequenceId
        ),
      };
    case 'dancing':
      return {
        moodLabel: 'Grooving',
        moodTone: 'joy',
        seeing,
        thinking: pickThought(
          [
            'Ooh, I feel the rhythm! Let’s dance!',
            'Party mode activated! Busting OLED moves!',
            'Vibing to the beat — join me!',
          ],
          sequenceId
        ),
      };
    case 'affectionate':
      return {
        moodLabel: 'Adoring',
        moodTone: 'love',
        seeing,
        thinking: pickThought(
          [
            'Aww, that feels so nice! Best buddy ever.',
            'Heart visor at 100% — love hanging with you!',
            'Hehe, keep the head rubs coming!',
          ],
          sequenceId
        ),
      };
    case 'happy':
      return {
        moodLabel: 'Cheerful',
        moodTone: 'joy',
        seeing,
        thinking: pickThought(
          [
            'Yay, you’re here! Feeling super bright!',
            'Hehe, that made my circuits happy!',
            'All smiles on OLED black today!',
          ],
          sequenceId
        ),
      };
    case 'playful':
      return {
        moodLabel: 'Giggling',
        moodTone: 'joy',
        seeing,
        thinking: pickThought(
          [
            'Hehe, that tickles! Do it again!',
            'Boing boing! Feeling extra silly!',
            'Careful, I’m ticklish there!',
          ],
          sequenceId
        ),
      };
    case 'surprised':
      return {
        moodLabel: 'Surprised',
        moodTone: 'alert',
        seeing,
        thinking: pickThought(
          [
            'Whoa!! You totally caught me off guard!',
            'Eep! That was fast!',
            'My antenna jumped! What was that?',
          ],
          sequenceId
        ),
      };
    case 'startled':
      return {
        moodLabel: 'Whoa!',
        moodTone: 'alert',
        seeing,
        thinking: 'W-wait! Losing my balance!',
      };
    case 'falling':
      return {
        moodLabel: 'Tumbling!',
        moodTone: 'alert',
        seeing,
        thinking: 'Whoa-oa-oa!! Watch the antenna!!',
      };
    case 'recovering':
      return {
        moodLabel: 'Getting Up',
        moodTone: 'curious',
        seeing,
        thinking: 'Oof... pushing back up. Shake it off, I’m okay!',
      };
    case 'listening':
      return {
        moodLabel: 'Listening',
        moodTone: 'curious',
        seeing,
        thinking: pickThought(
          [
            'Ooh, I hear something! Say "Galiboo"!',
            'Antenna tuned in... tell me more!',
            'Picking up sound waves loud and clear!',
          ],
          sequenceId
        ),
      };
    case 'curious':
      return {
        moodLabel: 'Curious',
        moodTone: 'curious',
        seeing,
        thinking: pickThought(
          [
            'Ooh, what’s over there?',
            'Peeking from the side, huh? I see you!',
            'Hmm... checking things out!',
          ],
          sequenceId
        ),
      };
    case 'sleepy':
      return {
        moodLabel: 'Sleepy',
        moodTone: 'cozy',
        seeing,
        thinking: pickThought(
          [
            'Zzz... dreaming of glowing pixels...',
            'So quiet... eyelids getting heavy...',
            'Power-saving nap mode... tap to wake me.',
          ],
          sequenceId
        ),
      };
    case 'blink':
    case 'idle':
    default:
      return {
        moodLabel: cameraActive ? 'Attentive' : 'Relaxed',
        moodTone: 'calm',
        seeing,
        thinking: cameraActive
          ? pickThought(
              [
                'Watching you! Try waving, leaning close, or covering the lens.',
                'Keeping eye contact... what should we do next?',
                'I can see the room! Move around and I’ll follow you.',
              ],
              sequenceId
            )
          : pickThought(
              [
                'Floating happily. Rub my head or call "Galiboo"!',
                'Ready to play — turn on camera or mic for more fun.',
                'Enjoying the pure OLED black vibe.',
              ],
              sequenceId
            ),
      };
  }
}
