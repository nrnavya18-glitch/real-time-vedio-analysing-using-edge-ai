import { useCallback, useEffect, useRef } from 'react';
import { useCameraStore, type CameraErrorInfo } from '@/store/useCameraStore';
import { useSettingsStore, type PreferredResolution } from '@/store/useSettingsStore';

function parseResolution(res: PreferredResolution): { width: number; height: number } {
  const [w, h] = res.split('x').map(Number);
  return {
    width: Number.isFinite(w) ? w : 1280,
    height: Number.isFinite(h) ? h : 720,
  };
}

function isInsideIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function mapMediaError(error: unknown): CameraErrorInfo {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError': {
        if (isInsideIframe()) {
          return {
            code: 'IframeBlocked',
            message:
              'Camera access is blocked in this embedded preview. Open the app in a new tab or use the published URL.',
          };
        }
        return {
          code: 'NotAllowedError',
          message:
            'Camera permission was denied. Allow camera access in your browser site settings and click Retry.',
        };
      }
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return {
          code: 'NotFoundError',
          message: 'No camera device was found. Connect a webcam and click Retry.',
        };
      case 'NotReadableError':
      case 'TrackStartError':
        return {
          code: 'NotReadableError',
          message:
            'Camera is already in use by another application or browser tab. Close the other application and click Retry.',
        };
      case 'OverconstrainedError':
        return {
          code: 'OverconstrainedError',
          message:
            'The selected camera does not support the requested resolution. Choose a lower resolution or default camera.',
        };
      case 'SecurityError':
        return {
          code: 'SecurityError',
          message:
            'Camera access requires a secure context (HTTPS or localhost).',
        };
      default:
        return {
          code: error.name,
          message: error.message || 'Failed to open camera stream.',
        };
    }
  }

  return {
    code: 'UnknownError',
    message: error instanceof Error ? error.message : 'Unable to access browser camera.',
  };
}

export function useCamera(videoRef: React.RefObject<HTMLVideoElement>) {
  const setStatus = useCameraStore((s) => s.setStatus);
  const setDevices = useCameraStore((s) => s.setDevices);
  const setStreamFacts = useCameraStore((s) => s.setStreamFacts);
  const setRenderFps = useCameraStore((s) => s.setRenderFps);
  const setError = useCameraStore((s) => s.setError);
  const status = useCameraStore((s) => s.status);

  const selectedDeviceId = useSettingsStore((s) => s.selectedDeviceId);
  const preferredResolution = useSettingsStore((s) => s.preferredResolution);

  const streamRef = useRef<MediaStream | null>(null);
  const fpsRafRef = useRef<number | null>(null);
  const fpsCountRef = useRef(0);
  const fpsWindowStartRef = useRef(0);

  const stopFpsLoop = useCallback(() => {
    if (fpsRafRef.current !== null) {
      cancelAnimationFrame(fpsRafRef.current);
      fpsRafRef.current = null;
    }
    fpsCountRef.current = 0;
    setRenderFps(null);
  }, [setRenderFps]);

  const startFpsLoop = useCallback(() => {
    stopFpsLoop();
    fpsWindowStartRef.current = performance.now();
    fpsCountRef.current = 0;
    let lastVideoTime = -1;

    const tick = (now: number) => {
      const video = videoRef.current;
      if (video && !video.paused && video.readyState >= 2) {
        if (video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          fpsCountRef.current += 1;
        }
      }
      const elapsed = now - fpsWindowStartRef.current;
      if (elapsed >= 1000) {
        const measured = Math.round((fpsCountRef.current * 1000) / elapsed);
        setRenderFps(measured);
        fpsCountRef.current = 0;
        fpsWindowStartRef.current = now;
      }
      fpsRafRef.current = requestAnimationFrame(tick);
    };

    fpsRafRef.current = requestAnimationFrame(tick);
  }, [setRenderFps, stopFpsLoop, videoRef]);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = all.filter((d) => d.kind === 'videoinput');
      const labelsAvailable = videoInputs.some((d) => d.label.trim().length > 0);
      const options = videoInputs.map((d, index) => ({
        deviceId: d.deviceId,
        label: d.label.trim() || `Camera ${index + 1} (label hidden until permission granted)`,
      }));
      setDevices(options, labelsAvailable);
    } catch {
      // Enumeration may fail in restricted contexts
    }
  }, [setDevices]);

  const releaseTracks = useCallback(() => {
    stopFpsLoop();
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.onended = null;
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamFacts(null);
  }, [setStreamFacts, stopFpsLoop, videoRef]);

  const stopCamera = useCallback(() => {
    releaseTracks();
    setError(null);
    setStatus('off');
  }, [releaseTracks, setError, setStatus]);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setError({
        code: isInsideIframe() ? 'IframeBlocked' : 'UnsupportedBrowser',
        message: isInsideIframe()
          ? 'Camera access is blocked in this embedded preview. Open the app in a new tab or use the published URL.'
          : 'This browser does not support MediaDevices.getUserMedia().',
      });
      return;
    }

    releaseTracks();
    setError(null);
    setStatus('requesting');

    const { width, height } = parseResolution(preferredResolution);
    const videoConstraints: MediaTrackConstraints = {
      width: { ideal: width },
      height: { ideal: height },
    };
    if (selectedDeviceId) {
      videoConstraints.deviceId = { exact: selectedDeviceId };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });

      streamRef.current = stream;
      const [track] = stream.getVideoTracks();

      if (track) {
        const settings = track.getSettings();
        setStreamFacts({
          width: settings.width ?? null,
          height: settings.height ?? null,
          frameRate: settings.frameRate ? Math.round(settings.frameRate) : null,
          deviceId: settings.deviceId ?? null,
          label: track.label || null,
        });

        track.onended = () => {
          releaseTracks();
          setStatus('error');
          setError({
            code: 'TrackEnded',
            message: 'Camera stream ended unexpectedly (device disconnected or revoked). Click Retry to reconnect.',
          });
        };
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {
          // Autoplay should succeed since triggered from click
        });
      }

      await refreshDevices();
      setStatus('active');
      startFpsLoop();
    } catch (err) {
      releaseTracks();
      setStatus('error');
      setError(mapMediaError(err));
    }
  }, [
    preferredResolution,
    refreshDevices,
    releaseTracks,
    selectedDeviceId,
    setError,
    setStatus,
    setStreamFacts,
    startFpsLoop,
    videoRef,
  ]);

  const pauseCamera = useCallback(() => {
    if (videoRef.current && status === 'active') {
      videoRef.current.pause();
      setStatus('paused');
      setRenderFps(0);
    }
  }, [setRenderFps, setStatus, status, videoRef]);

  const resumeCamera = useCallback(async () => {
    if (videoRef.current && status === 'paused') {
      await videoRef.current.play().catch(() => {});
      setStatus('active');
    }
  }, [setStatus, status, videoRef]);

  useEffect(() => {
    void refreshDevices();

    const handleDeviceChange = () => {
      void refreshDevices();
      const activeStream = streamRef.current;
      if (activeStream) {
        const liveTracks = activeStream
          .getVideoTracks()
          .filter((t) => t.readyState === 'live');
        if (liveTracks.length === 0) {
          releaseTracks();
          setStatus('error');
          setError({
            code: 'DeviceDisconnected',
            message: 'Camera device was unplugged or became unavailable.',
          });
        }
      }
    };

    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
      releaseTracks();
      setStatus('off');
    };
  }, [refreshDevices, releaseTracks, setError, setStatus]);

  return {
    startCamera,
    stopCamera,
    pauseCamera,
    resumeCamera,
    refreshDevices,
  };
}
