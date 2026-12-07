import { useEffect, useRef } from 'react';
import { useCameraStore } from '@/store/useCameraStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useSettingsStore } from '@/store/useSettingsStore';

interface FrameStreamerParams {
  videoRef: React.RefObject<HTMLVideoElement>;
  analysisActive: boolean;
  sendJson: (payload: unknown) => boolean;
  sendBinary: (buffer: ArrayBuffer) => boolean;
  lastAckedFrameRef: React.MutableRefObject<{
    frameId: number | null;
    sentAtMs: number | null;
  }>;
  onAckMatch?: (rttMs: number) => void;
}

const IN_FLIGHT_TIMEOUT_MS = 1000;

export function useFrameStreamer({
  videoRef,
  analysisActive,
  sendJson,
  sendBinary,
  lastAckedFrameRef,
}: FrameStreamerParams) {
  const cameraStatus = useCameraStore((s) => s.status);
  const wsVideoState = useConnectionStore((s) => s.wsStates.video);
  const incrementFramesSent = useCameraStore((s) => s.incrementFramesSent);
  const incrementFrameTimeouts = useCameraStore((s) => s.incrementFrameTimeouts);

  const sendFps = useSettingsStore((s) => s.sendFps);
  const frameWidth = useSettingsStore((s) => s.frameWidth);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nextFrameIdRef = useRef<number>(1);
  const inFlightFrameIdRef = useRef<number | null>(null);
  const inFlightSentAtMsRef = useRef<number>(0);

  useEffect(() => {
    if (!analysisActive || cameraStatus !== 'active' || wsVideoState !== 'open') {
      inFlightFrameIdRef.current = null;
      return;
    }

    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }

    const intervalMs = Math.max(33, Math.round(1000 / Math.max(1, sendFps)));

    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.paused || video.readyState < 2) return;
      if (video.videoWidth <= 0 || video.videoHeight <= 0) return;

      const nowMs = Date.now();
      if (inFlightFrameIdRef.current !== null) {
        if (lastAckedFrameRef.current.frameId === inFlightFrameIdRef.current) {
          inFlightFrameIdRef.current = null;
        } else if (nowMs - inFlightSentAtMsRef.current >= IN_FLIGHT_TIMEOUT_MS) {
          inFlightFrameIdRef.current = null;
          incrementFrameTimeouts();
        } else {
          // Enforce max 1 frame in flight
          return;
        }
      }

      const targetWidth = Math.min(frameWidth, video.videoWidth);
      const scale = targetWidth / video.videoWidth;
      const targetHeight = Math.max(1, Math.round(video.videoHeight * scale));

      const canvas = canvasRef.current!;
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

      const frameId = nextFrameIdRef.current++;
      inFlightFrameIdRef.current = frameId;
      inFlightSentAtMsRef.current = nowMs;

      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            if (inFlightFrameIdRef.current === frameId) {
              inFlightFrameIdRef.current = null;
            }
            return;
          }
          try {
            const buffer = await blob.arrayBuffer();
            const metaSent = sendJson({
              type: 'frame',
              frame_id: frameId,
              captured_at: new Date(nowMs).toISOString(),
              width: targetWidth,
              height: targetHeight,
            });
            if (!metaSent) {
              if (inFlightFrameIdRef.current === frameId) {
                inFlightFrameIdRef.current = null;
              }
              return;
            }
            const binSent = sendBinary(buffer);
            if (binSent) {
              lastAckedFrameRef.current.sentAtMs = performance.now();
              incrementFramesSent();
            } else if (inFlightFrameIdRef.current === frameId) {
              inFlightFrameIdRef.current = null;
            }
          } catch {
            if (inFlightFrameIdRef.current === frameId) {
              inFlightFrameIdRef.current = null;
            }
          }
        },
        'image/jpeg',
        0.7
      );
    }, intervalMs);

    return () => {
      window.clearInterval(timer);
      inFlightFrameIdRef.current = null;
    };
  }, [
    analysisActive,
    cameraStatus,
    frameWidth,
    incrementFramesSent,
    incrementFrameTimeouts,
    lastAckedFrameRef,
    sendBinary,
    sendFps,
    sendJson,
    videoRef,
    wsVideoState,
  ]);

  return {
    notifyFrameResult: (frameId: number) => {
      if (inFlightFrameIdRef.current === frameId) {
        inFlightFrameIdRef.current = null;
      }
      lastAckedFrameRef.current.frameId = frameId;
    },
  };
}
