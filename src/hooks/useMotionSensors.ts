import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeTiltGaze,
  createMotionFilterState,
  processMotionSample,
} from '../core/motionDetector';
import type { GazeVector } from '../core/stateMachine';

export type MotionPermissionState =
  | 'unsupported'
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'active';

interface DeviceMotionConstructorWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

interface UseMotionSensorsOptions {
  enabled: boolean;
  sensitivity: number;
  paused: boolean;
  onShake: (directionX: number, intensity: number) => void;
  onTiltGaze?: (gaze: GazeVector) => void;
}

export function useMotionSensors({
  enabled,
  sensitivity,
  paused,
  onShake,
  onTiltGaze,
}: UseMotionSensorsOptions) {
  const [supported] = useState<boolean>(() => {
    return typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
  });

  const [requiresPermission] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      return false;
    }
    const ctor = window.DeviceMotionEvent as unknown as DeviceMotionConstructorWithPermission;
    return typeof ctor?.requestPermission === 'function';
  });

  const [permissionState, setPermissionState] = useState<MotionPermissionState>(() => {
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      return 'unsupported';
    }
    const ctor = window.DeviceMotionEvent as unknown as DeviceMotionConstructorWithPermission;
    return typeof ctor?.requestPermission === 'function' ? 'prompt' : 'granted';
  });

  const [hasReceivedSensorData, setHasReceivedSensorData] = useState(false);

  const filterRef = useRef(createMotionFilterState());
  const onShakeRef = useRef(onShake);
  const onTiltGazeRef = useRef(onTiltGaze);
  const sensitivityRef = useRef(sensitivity);
  const lastTiltUpdateRef = useRef(0);

  useEffect(() => {
    onShakeRef.current = onShake;
    onTiltGazeRef.current = onTiltGaze;
    sensitivityRef.current = sensitivity;
  }, [onShake, onTiltGaze, sensitivity]);

  const requestPermission = useCallback(async (): Promise<MotionPermissionState> => {
    if (!supported) {
      setPermissionState('unsupported');
      return 'unsupported';
    }

    const motionCtor = window.DeviceMotionEvent as unknown as DeviceMotionConstructorWithPermission;
    const orientCtor = window.DeviceOrientationEvent as unknown as DeviceMotionConstructorWithPermission;

    try {
      if (typeof motionCtor?.requestPermission === 'function') {
        const result = await motionCtor.requestPermission();
        if (result !== 'granted') {
          setPermissionState('denied');
          return 'denied';
        }
      }
      if (typeof orientCtor?.requestPermission === 'function') {
        await orientCtor.requestPermission().catch(() => {});
      }
      setPermissionState('granted');
      return 'granted';
    } catch {
      setPermissionState('denied');
      return 'denied';
    }
  }, [supported]);

  useEffect(() => {
    if (!supported || !enabled || paused) {
      return;
    }
    if (permissionState !== 'granted' && permissionState !== 'active') {
      return;
    }

    filterRef.current = createMotionFilterState();

    const handleDeviceMotion = (event: DeviceMotionEvent) => {
      const linear = event.acceleration;
      const withGravity = event.accelerationIncludingGravity;
      const hasData =
        (linear && (linear.x !== null || linear.y !== null || linear.z !== null)) ||
        (withGravity &&
          (withGravity.x !== null || withGravity.y !== null || withGravity.z !== null));

      if (!hasData) {
        return;
      }

      setHasReceivedSensorData((prev) => {
        if (!prev) {
          setPermissionState('active');
        }
        return true;
      });

      const result = processMotionSample(
        filterRef.current,
        {
          linearAccel: linear,
          accelWithGravity: withGravity,
          timestamp: performance.now(),
        },
        {
          sensitivity: sensitivityRef.current,
          cooldownMs: 2600,
          windowMs: 240,
        }
      );

      filterRef.current = result.nextState;

      if (result.triggered) {
        onShakeRef.current(result.directionX, result.intensity);
      }
    };

    const handleDeviceOrientation = (event: DeviceOrientationEvent) => {
      if (!onTiltGazeRef.current) {
        return;
      }
      const now = performance.now();
      if (now - lastTiltUpdateRef.current < 120) {
        return;
      }
      if (event.gamma === null || event.beta === null) {
        return;
      }
      lastTiltUpdateRef.current = now;
      onTiltGazeRef.current(computeTiltGaze(event.gamma, event.beta));
    };

    window.addEventListener('devicemotion', handleDeviceMotion);
    window.addEventListener('deviceorientation', handleDeviceOrientation);

    return () => {
      window.removeEventListener('devicemotion', handleDeviceMotion);
      window.removeEventListener('deviceorientation', handleDeviceOrientation);
    };
  }, [supported, enabled, paused, permissionState]);

  return {
    supported,
    requiresPermission,
    permissionState,
    hasReceivedSensorData,
    requestPermission,
  };
}
