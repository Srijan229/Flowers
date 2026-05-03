import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FilesetResolver,
  HandLandmarker,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';

const WASM_BASE =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const MODEL_ASSET =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const MIN_DIST = 0.03;
const MAX_DIST = 0.22;
const SMOOTH_AMOUNT = 0.12;

export type TrackedHand = {
  id: string;
  root: { x: number; y: number };
  pinchMid: { x: number; y: number };
  thumbTip: { x: number; y: number };
  indexTip: { x: number; y: number };
  wrist: { x: number; y: number };
  palm: { x: number; y: number };
  pinch: number;
  mirroredX: number;
};

export type TrackingState = {
  grow: number;
  bloom: number;
  hands: TrackedHand[];
  hasTwoHands: boolean;
  isFallbackMode: boolean;
  cameraLabel: string;
  debugText: string;
  error: string;
  isReady: boolean;
  canSwitchCamera: boolean;
};

type UseHandTrackingResult = TrackingState & {
  videoRef: React.RefObject<HTMLVideoElement>;
  resetTracking: () => void;
  switchCamera: () => Promise<void>;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lerp(current: number, target: number, amount: number) {
  return current + (target - current) * amount;
}

function pinchDistance(landmarks: NormalizedLandmark[]) {
  const thumb = landmarks[4];
  const index = landmarks[8];
  const dx = thumb.x - index.x;
  const dy = thumb.y - index.y;
  const dz = thumb.z - index.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function normalizePinch(distance: number) {
  return clamp((distance - MIN_DIST) / (MAX_DIST - MIN_DIST), 0, 1);
}

function mirroredPoint(landmark: NormalizedLandmark) {
  return {
    x: 1 - landmark.x,
    y: landmark.y,
  };
}

function midpoint(a: NormalizedLandmark, b: NormalizedLandmark) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}

function computeRoot(landmarks: NormalizedLandmark[]) {
  const wrist = landmarks[0];
  const palm = landmarks[9];
  const thumbBase = landmarks[5];
  const pinchBase = midpoint(thumbBase, palm);

  return {
    root: {
      x: 1 - (pinchBase.x * 0.55 + wrist.x * 0.45),
      y: pinchBase.y * 0.55 + wrist.y * 0.45,
    },
    wrist: mirroredPoint(wrist),
    palm: mirroredPoint(palm),
  };
}

export function useHandTracking(): UseHandTrackingResult {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number>(0);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const smoothingRef = useRef({ grow: 0, bloom: 0 });
  const lastDualTargetsRef = useRef({ grow: 0, bloom: 0 });
  const [trackingState, setTrackingState] = useState<TrackingState>({
    grow: 0,
    bloom: 0,
    hands: [],
    hasTwoHands: false,
    isFallbackMode: false,
    cameraLabel: 'Front camera',
    debugText: '',
    error: '',
    isReady: false,
    canSwitchCamera: false,
  });
  const [deviceIds, setDeviceIds] = useState<string[]>([]);
  const [activeDeviceIndex, setActiveDeviceIndex] = useState(0);

  const stopCurrentStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const resetTracking = useCallback(() => {
    smoothingRef.current = { grow: 0, bloom: 0 };
    setTrackingState((current) => ({
      ...current,
      grow: 0,
      bloom: 0,
      hands: [],
      hasTwoHands: false,
      isFallbackMode: false,
      debugText: '',
    }));
  }, []);

  const startCamera = useCallback(
    async (deviceId?: string) => {
      try {
        stopCurrentStream();
        setTrackingState((current) => ({
          ...current,
          error: '',
          isReady: false,
        }));

        const constraints: MediaStreamConstraints = {
          video: deviceId
            ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : {
                facingMode: 'user',
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
          audio: false,
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) {
          return;
        }

        video.srcObject = stream;
        await video.play();

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((device) => device.kind === 'videoinput');
        setDeviceIds(videoInputs.map((device) => device.deviceId));

        const label =
          videoInputs.find((device) => device.deviceId === deviceId)?.label ||
          videoInputs[0]?.label ||
          'Camera';

        setTrackingState((current) => ({
          ...current,
          cameraLabel: label,
          canSwitchCamera: videoInputs.length > 1,
        }));
      } catch (error) {
        const message =
          error instanceof Error && error.name === 'NotAllowedError'
            ? 'Camera access was denied. Please allow webcam access and refresh the page.'
            : 'The camera could not be started on this device.';

        setTrackingState((current) => ({
          ...current,
          error: message,
          isReady: false,
        }));
      }
    },
    [stopCurrentStream],
  );

  const switchCamera = useCallback(async () => {
    if (deviceIds.length < 2) {
      return;
    }

    const nextIndex = (activeDeviceIndex + 1) % deviceIds.length;
    setActiveDeviceIndex(nextIndex);
    resetTracking();
    await startCamera(deviceIds[nextIndex]);
  }, [activeDeviceIndex, deviceIds, resetTracking, startCamera]);

  useEffect(() => {
    let cancelled = false;

    async function setupLandmarker() {
      const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
      if (cancelled) {
        return;
      }

      handLandmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_ASSET,
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    }

    setupLandmarker();
    void startCamera();

    return () => {
      cancelled = true;
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current);
      }
      handLandmarkerRef.current?.close();
      stopCurrentStream();
    };
  }, [startCamera, stopCurrentStream]);

  useEffect(() => {
    const processFrame = () => {
      const video = videoRef.current;
      const handLandmarker = handLandmarkerRef.current;

      if (
        !video ||
        !handLandmarker ||
        video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
      ) {
        frameRef.current = window.requestAnimationFrame(processFrame);
        return;
      }

      if (video.currentTime !== lastVideoTimeRef.current) {
        lastVideoTimeRef.current = video.currentTime;
        const result = handLandmarker.detectForVideo(video, performance.now());
        const hands = (result.landmarks ?? [])
          .map((landmarks, index) => {
            const pinch = normalizePinch(pinchDistance(landmarks));
            const { root, wrist, palm } = computeRoot(landmarks);
            const pinchMid = mirroredPoint(midpoint(landmarks[4], landmarks[8]) as NormalizedLandmark);
            const thumbTip = mirroredPoint(landmarks[4]);
            const indexTip = mirroredPoint(landmarks[8]);

            return {
              id: `${index}-${root.x.toFixed(3)}-${root.y.toFixed(3)}`,
              root,
              wrist,
              palm,
              pinchMid,
              thumbTip,
              indexTip,
              pinch,
              mirroredX: root.x,
            } satisfies TrackedHand;
          })
          .sort((a, b) => a.mirroredX - b.mirroredX);

        let targetGrow = 0;
        let targetBloom = 0;

        if (hands.length >= 2) {
          targetGrow = hands[0].pinch;
          targetBloom = hands[hands.length - 1].pinch;
          lastDualTargetsRef.current = {
            grow: targetGrow,
            bloom: targetBloom,
          };
        } else if (hands.length === 1) {
          // Keep the last two-hand assignment stable if one hand drops out
          // briefly. This avoids bloom snapping back to the single visible hand.
          targetGrow = hands[0].pinch;
          targetBloom = lastDualTargetsRef.current.bloom;
        } else {
          targetGrow = 0;
          targetBloom = lastDualTargetsRef.current.bloom * 0.92;
        }

        // Smooth the normalized pinch distances so the AR overlay feels stable
        // and romantic instead of flickering with every small tracking twitch.
        smoothingRef.current.grow = lerp(
          smoothingRef.current.grow,
          targetGrow,
          SMOOTH_AMOUNT,
        );
        smoothingRef.current.bloom = lerp(
          smoothingRef.current.bloom,
          targetBloom,
          SMOOTH_AMOUNT,
        );

        setTrackingState((current) => ({
          ...current,
          grow: smoothingRef.current.grow,
          bloom: smoothingRef.current.bloom,
          hands,
          hasTwoHands: hands.length >= 2,
          isFallbackMode: hands.length === 1,
          isReady: true,
          debugText: `Grow: ${smoothingRef.current.grow.toFixed(2)}  Bloom: ${smoothingRef.current.bloom.toFixed(2)}`,
        }));
      }

      frameRef.current = window.requestAnimationFrame(processFrame);
    };

    frameRef.current = window.requestAnimationFrame(processFrame);

    return () => {
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current);
      }
    };
  }, []);

  return useMemo(
    () => ({
      ...trackingState,
      videoRef,
      resetTracking,
      switchCamera,
    }),
    [resetTracking, switchCamera, trackingState],
  );
}
