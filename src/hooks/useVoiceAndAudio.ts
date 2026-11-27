import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createAudioActivityState,
  evaluateAudioRms,
  matchVoiceCommand,
  type AudioEventResult,
  type VoiceCommandKind,
} from '../core/voiceCommands';

export type MicStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'unsupported';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface UseVoiceAndAudioOptions {
  enabled: boolean;
  paused: boolean;
  onVoiceCommand: (command: Exclude<VoiceCommandKind, 'none'>, phrase: string) => void;
  onAudioEvent: (event: Exclude<AudioEventResult['event'], 'none'>) => void;
}

export function useVoiceAndAudio({
  enabled,
  paused,
  onVoiceCommand,
  onAudioEvent,
}: UseVoiceAndAudioOptions) {
  const [micSupported] = useState<boolean>(() => {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function')
    );
  });

  const [speechSupported] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  });

  const [status, setStatus] = useState<MicStatus>(() => (micSupported ? 'idle' : 'unsupported'));
  const [audioLevel, setAudioLevel] = useState(0);
  const [lastHeardWord, setLastHeardWord] = useState<string | null>(null);

  const onVoiceRef = useRef(onVoiceCommand);
  const onAudioRef = useRef(onAudioEvent);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const intervalRef = useRef<number | null>(null);
  const activityRef = useRef(createAudioActivityState());
  const lastCommandAtRef = useRef(0);
  const shouldKeepListeningRef = useRef(false);
  const lastEmittedLevelRef = useRef(0);

  useEffect(() => {
    onVoiceRef.current = onVoiceCommand;
    onAudioRef.current = onAudioEvent;
  }, [onVoiceCommand, onAudioEvent]);

  const stopMic = useCallback(() => {
    shouldKeepListeningRef.current = false;

    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore stop error
      }
      recognitionRef.current = null;
    }

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }

    setAudioLevel(0);
  }, []);

  const startMic = useCallback(async (): Promise<MicStatus> => {
    if (!micSupported) {
      setStatus('unsupported');
      return 'unsupported';
    }

    stopMic();
    setStatus('requesting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      streamRef.current = stream;
      shouldKeepListeningRef.current = true;
      activityRef.current = createAudioActivityState();

      // 1. Acoustic RMS & Rhythm / Clap Analyzer
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const timeData = new Uint8Array(analyser.fftSize);
        intervalRef.current = window.setInterval(() => {
          if (document.hidden || !shouldKeepListeningRef.current) return;
          analyser.getByteTimeDomainData(timeData);

          let sumSq = 0;
          for (let i = 0; i < timeData.length; i++) {
            const centered = (timeData[i] - 128) / 128;
            sumSq += centered * centered;
          }
          const rms = Math.sqrt(sumSq / timeData.length);
          const result = evaluateAudioRms(activityRef.current, rms, performance.now());
          activityRef.current = result.nextState;
          const roundedLevel = Number(result.level.toFixed(2));
          if (Math.abs(roundedLevel - lastEmittedLevelRef.current) >= 0.06) {
            lastEmittedLevelRef.current = roundedLevel;
            setAudioLevel(roundedLevel);
          }

          if (result.event !== 'none') {
            onAudioRef.current(result.event);
          }
        }, 90);
      }

      // 2. Wake-Word & Voice Command Recognition ("Galiboo", "Dance", "Sleep", "Love you", etc.)
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;

      if (RecognitionCtor) {
        const recognition = new RecognitionCtor();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onresult = (event) => {
          let recentTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            recentTranscript += ' ' + (event.results[i][0]?.transcript ?? '');
          }
          const match = matchVoiceCommand(recentTranscript);
          if (match.command !== 'none' && match.matchedPhrase) {
            const now = performance.now();
            // Prevent firing multiple times from interim + final updates of the same utterance
            if (now - lastCommandAtRef.current >= 1900) {
              lastCommandAtRef.current = now;
              setLastHeardWord(match.matchedPhrase);
              onVoiceRef.current(match.command, match.matchedPhrase);
            }
          }
        };

        recognition.onerror = () => {
          // Non-fatal: audio level detection still works even if speech recognition pauses
        };

        recognition.onend = () => {
          if (shouldKeepListeningRef.current && !document.hidden) {
            window.setTimeout(() => {
              if (shouldKeepListeningRef.current && recognitionRef.current) {
                try {
                  recognitionRef.current.start();
                } catch {
                  // Already started or blocked
                }
              }
            }, 350);
          }
        };

        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          // Ignore speech start errors cleanly
        }
      }

      setStatus('active');
      return 'active';
    } catch {
      stopMic();
      setStatus('denied');
      return 'denied';
    }
  }, [micSupported, stopMic]);

  const prevEnabledRef = useRef(enabled);

  useEffect(() => {
    const wasEnabled = prevEnabledRef.current;
    prevEnabledRef.current = enabled;

    if (paused) {
      stopMic();
      if (status === 'active') {
        setStatus('idle');
      }
      return;
    }

    if (!enabled) {
      if (wasEnabled || status === 'active') {
        stopMic();
        if (status === 'active') {
          setStatus('idle');
        }
      }
      return;
    }

    if (status === 'idle') {
      startMic();
    }
  }, [enabled, paused, status, startMic, stopMic]);

  useEffect(() => {
    return () => stopMic();
  }, [stopMic]);

  return {
    micSupported,
    speechSupported,
    status,
    audioLevel,
    lastHeardWord,
    requestMic: startMic,
    stopMic,
  };
}
