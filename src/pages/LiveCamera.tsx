import { useCallback, useEffect, useRef } from 'react';
import {
  Activity,
  Camera,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Square,
  Wifi,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { VideoWorkspace } from '@/components/monitoring/VideoWorkspace';
import { StreamFactsPanel } from '@/components/monitoring/StreamFactsPanel';
import { VideoUploadPanel } from '@/components/monitoring/VideoUploadPanel';
import { useCamera } from '@/hooks/useCamera';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useFrameStreamer } from '@/hooks/useFrameStreamer';
import { useCameraStore } from '@/store/useCameraStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useDetectionStore } from '@/store/useDetectionStore';
import { useMetricsStore } from '@/store/useMetricsStore';
import { useAlertStore } from '@/store/useAlertStore';
import {
  useSettingsStore,
  type FrameWidthOption,
  type PreferredResolution,
} from '@/store/useSettingsStore';
import {
  startBackendAnalysisSession,
  stopBackendAnalysisSession,
} from '@/services/cameraService';
import { FrameResultSchema } from '@/types/schemas';

export function LiveCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastAckedFrameRef = useRef<{ frameId: number | null; sentAtMs: number | null }>({
    frameId: null,
    sentAtMs: null,
  });
  const notifyFrameResultRef = useRef<(frameId: number) => void>(() => {});
  const crowdBreachRef = useRef(false);

  const { startCamera, stopCamera, pauseCamera, resumeCamera } = useCamera(videoRef);

  const cameraStatus = useCameraStore((s) => s.status);
  const devices = useCameraStore((s) => s.devices);
  const labelsAvailable = useCameraStore((s) => s.labelsAvailable);
  const streamFacts = useCameraStore((s) => s.streamFacts);
  const cameraError = useCameraStore((s) => s.error);
  const analysisStatus = useCameraStore((s) => s.analysisStatus);
  const analysisError = useCameraStore((s) => s.analysisError);
  const setAnalysisStatus = useCameraStore((s) => s.setAnalysisStatus);
  const resetStreamingCounters = useCameraStore((s) => s.resetStreamingCounters);

  const healthStatus = useConnectionStore((s) => s.healthStatus);
  const wsVideoState = useConnectionStore((s) => s.wsStates.video);
  const wsVideoError = useConnectionStore((s) => s.wsErrors.video);
  const setWsRtt = useConnectionStore((s) => s.setWsRtt);
  const recordInvalidPayload = useConnectionStore((s) => s.recordInvalidPayload);

  const ingestFrameResult = useDetectionStore((s) => s.ingestFrameResult);
  const clearDetections = useDetectionStore((s) => s.clearDetections);
  const pushActivityPoint = useMetricsStore((s) => s.pushActivityPoint);
  const pushNotification = useAlertStore((s) => s.pushNotification);

  const selectedDeviceId = useSettingsStore((s) => s.selectedDeviceId);
  const setSelectedDeviceId = useSettingsStore((s) => s.setSelectedDeviceId);
  const preferredResolution = useSettingsStore((s) => s.preferredResolution);
  const setPreferredResolution = useSettingsStore((s) => s.setPreferredResolution);
  const frameWidth = useSettingsStore((s) => s.frameWidth);
  const sendFps = useSettingsStore((s) => s.sendFps);
  const updateAiSettings = useSettingsStore((s) => s.updateAiSettings);

  const handleVideoWsMessage = useCallback(
    (raw: unknown) => {
      const parsed = FrameResultSchema.safeParse(raw);
      if (!parsed.success) {
        recordInvalidPayload(
          '/ws/video',
          parsed.error.issues.map((i) => i.message).join('; ')
        );
        return;
      }

      const result = parsed.data;
      notifyFrameResultRef.current(result.frame_id);

      if (lastAckedFrameRef.current.sentAtMs !== null) {
        const rtt = Math.round(performance.now() - lastAckedFrameRef.current.sentAtMs);
        setWsRtt('video', rtt);
      }

      ingestFrameResult(result);

      const peopleCount = result.detections.filter((d) => d.category === 'person').length;
      const objectCount = result.detections.filter((d) => d.category === 'object').length;

      pushActivityPoint({
        timestamp: result.processed_at,
        people: peopleCount,
        objects: objectCount,
        crowd: result.crowd_count ?? null,
        anomalies: 0,
      });

      const crowdThreshold = useSettingsStore.getState().crowdThreshold;
      const notificationsEnabled = useSettingsStore.getState().notificationsEnabled;
      const observedCrowd = result.crowd_count;
      if (observedCrowd !== undefined && observedCrowd > crowdThreshold) {
        if (!crowdBreachRef.current && notificationsEnabled) {
          crowdBreachRef.current = true;
          pushNotification({
            title: 'Crowd threshold exceeded',
            message: `Detected crowd count ${observedCrowd} exceeds threshold (${crowdThreshold}).`,
            severity: 'high',
            timestamp: result.processed_at,
          });
        }
      } else {
        crowdBreachRef.current = false;
      }
    },
    [ingestFrameResult, pushActivityPoint, pushNotification, recordInvalidPayload, setWsRtt]
  );

  const wsEnabled =
    healthStatus === 'connected' &&
    (analysisStatus === 'active' || cameraStatus === 'active' || cameraStatus === 'paused');

  const { reconnect, sendJson, sendBinary } = useWebSocket({
    channel: 'video',
    path: '/ws/video',
    enabled: wsEnabled,
    onMessage: handleVideoWsMessage,
  });

  const { notifyFrameResult } = useFrameStreamer({
    videoRef,
    analysisActive: analysisStatus === 'active',
    sendJson,
    sendBinary,
    lastAckedFrameRef,
  });

  notifyFrameResultRef.current = notifyFrameResult;

  useEffect(() => {
    return () => {
      setAnalysisStatus('idle', null, null);
      clearDetections();
    };
  }, [clearDetections, setAnalysisStatus]);

  const handleStartAnalysis = async () => {
    setAnalysisStatus('starting', null, null);
    resetStreamingCounters();
    try {
      const resp = await startBackendAnalysisSession({
        source: 'browser_webcam',
        device_label: streamFacts?.label ?? null,
        frame_width: frameWidth,
        send_fps: sendFps,
      });
      setAnalysisStatus('active', resp.session_id ?? null, null);
    } catch (err) {
      setAnalysisStatus(
        'error',
        null,
        err instanceof Error ? err.message : 'Failed to start backend analysis session.'
      );
    }
  };

  const handleStopAnalysis = async () => {
    setAnalysisStatus('stopping', null, null);
    try {
      await stopBackendAnalysisSession();
      setAnalysisStatus('idle', null, null);
    } catch (err) {
      setAnalysisStatus(
        'idle',
        null,
        err instanceof Error ? err.message : 'Failed to notify backend on stop.'
      );
    }
  };

  const handleStopCamera = () => {
    if (analysisStatus === 'active') {
      void handleStopAnalysis();
    }
    stopCamera();
    clearDetections();
  };

  const isCameraLive = cameraStatus === 'active' || cameraStatus === 'paused';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Live Camera & Frame Streaming"
        description="Browser-owned webcam capture, JPEG frame streaming over /ws/video, and live AI detection overlay."
        badge={
          <StatusBadge
            tone={wsVideoState === 'open' ? 'ok' : wsVideoState === 'error' ? 'danger' : 'neutral'}
            label={`WS /ws/video: ${wsVideoState}`}
          />
        }
        actions={
          <>
            {cameraStatus === 'off' || cameraStatus === 'error' ? (
              <Button
                type="button"
                onClick={() => void startCamera()}
                disabled={false}
              >
                <Camera className="h-4 w-4" />
                Start Camera
              </Button>
            ) : (
              <>
                {cameraStatus === 'active' ? (
                  <Button type="button" variant="secondary" onClick={pauseCamera}>
                    <Pause className="h-4 w-4" />
                    Pause
                  </Button>
                ) : cameraStatus === 'paused' ? (
                  <Button type="button" variant="secondary" onClick={() => void resumeCamera()}>
                    <Play className="h-4 w-4" />
                    Resume
                  </Button>
                ) : null}

                <Button type="button" variant="destructive" onClick={handleStopCamera}>
                  <Square className="h-4 w-4" />
                  Stop Camera
                </Button>
              </>
            )}

            {analysisStatus !== 'active' ? (
              <ActionTooltipButton
                type="button"
                variant="default"
                disabled={
                  !isCameraLive ||
                  healthStatus !== 'connected' ||
                  analysisStatus === 'starting'
                }
                disabledReason={
                  healthStatus !== 'connected'
                    ? 'Backend /api/health must be reachable before starting AI analysis'
                    : !isCameraLive
                      ? 'Start the browser camera first'
                      : 'Starting analysis session'
                }
                onClick={() => void handleStartAnalysis()}
              >
                {analysisStatus === 'starting' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Activity className="h-4 w-4" />
                )}
                Start AI Analysis
              </ActionTooltipButton>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleStopAnalysis()}
              >
                <Square className="h-4 w-4" />
                Stop AI Analysis
              </Button>
            )}

            {wsEnabled && wsVideoState !== 'open' && (
              <Button type="button" variant="outline" onClick={reconnect}>
                <Wifi className="h-4 w-4" />
                Reconnect WS
              </Button>
            )}
          </>
        }
      />

      {cameraError && (
        <ErrorState
          title={`Camera Error (${cameraError.code})`}
          message={cameraError.message}
          onRetry={() => void startCamera()}
          retryLabel="Retry Camera"
        />
      )}

      {analysisError && (
        <ErrorState
          title="Backend Analysis Session Error"
          message={analysisError}
        />
      )}

      {wsVideoError && wsEnabled && (
        <ErrorState
          title="Video WebSocket (/ws/video)"
          message={wsVideoError}
          onRetry={reconnect}
          retryLabel="Reconnect"
        />
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <VideoWorkspace
            videoRef={videoRef}
            canvasRef={canvasRef}
            containerRef={containerRef}
          />

          <Card>
            <CardHeader className="py-3">
              <CardTitle>Camera &amp; Stream Controls</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <label htmlFor="cam-device" className="text-xs font-medium text-secondary">
                  Camera Device
                </label>
                <Select
                  id="cam-device"
                  value={selectedDeviceId ?? ''}
                  onChange={(e) => setSelectedDeviceId(e.target.value || null)}
                >
                  <option value="">Default browser camera</option>
                  {devices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </Select>
                {devices.length > 0 && !labelsAvailable && (
                  <p className="text-[11px] text-muted">
                    Device labels appear after camera permission is granted.
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="cam-res" className="text-xs font-medium text-secondary">
                  Resolution Preference
                </label>
                <Select
                  id="cam-res"
                  value={preferredResolution}
                  onChange={(e) =>
                    setPreferredResolution(e.target.value as PreferredResolution)
                  }
                >
                  <option value="640x480">640 × 480 (VGA)</option>
                  <option value="1280x720">1280 × 720 (HD)</option>
                  <option value="1920x1080">1920 × 1080 (Full HD)</option>
                </Select>
              </div>

              <div className="space-y-1">
                <label htmlFor="stream-width" className="text-xs font-medium text-secondary">
                  Stream Frame Width
                </label>
                <Select
                  id="stream-width"
                  value={String(frameWidth)}
                  onChange={(e) =>
                    updateAiSettings({
                      frameWidth: Number(e.target.value) as FrameWidthOption,
                    })
                  }
                >
                  <option value="320">320 px (Low CPU)</option>
                  <option value="480">480 px</option>
                  <option value="640">640 px (Default)</option>
                  <option value="960">960 px (High Detail)</option>
                </Select>
              </div>

              <div className="space-y-1">
                <label htmlFor="stream-fps" className="text-xs font-medium text-secondary">
                  Max Send FPS (1 in-flight)
                </label>
                <Select
                  id="stream-fps"
                  value={String(sendFps)}
                  onChange={(e) =>
                    updateAiSettings({ sendFps: Number(e.target.value) })
                  }
                >
                  <option value="5">5 fps</option>
                  <option value="10">10 fps (Default)</option>
                  <option value="15">15 fps</option>
                  <option value="20">20 fps</option>
                </Select>
              </div>
            </CardContent>
          </Card>

          <VideoUploadPanel />
        </div>

        <div className="space-y-4">
          <StreamFactsPanel />

          <Card>
            <CardHeader className="py-3 flex flex-row items-center justify-between">
              <CardTitle>Session Checklist</CardTitle>
              {isCameraLive && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void startCamera()}
                  title="Re-apply camera device or resolution"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Re-open
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-secondary">
              <p>
                1. Browser owns the webcam. Click <strong>Start Camera</strong> to grant permission.
              </p>
              <p>
                2. Ensure FastAPI backend is running and <code className="font-mono">/api/health</code> reports connected.
              </p>
              <p>
                3. Click <strong>Start AI Analysis</strong> to invoke <code className="font-mono">POST /api/camera/start</code> and stream JPEG frames over <code className="font-mono">/ws/video</code>.
              </p>
              <p className="text-muted">
                Max 1 frame in flight with 1s timeout keeps CPU low on integrated graphics.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
