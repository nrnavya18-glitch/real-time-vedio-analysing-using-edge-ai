import { useCallback, useEffect, useState } from 'react';
import { Maximize2, Minimize2, VideoOff } from 'lucide-react';
import { useOverlayRenderer, type ZoneDraftPreview } from '@/hooks/useOverlayRenderer';
import { useCameraStore } from '@/store/useCameraStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useDetectionStore } from '@/store/useDetectionStore';
import { useSettingsStore, type OverlayPreferences } from '@/store/useSettingsStore';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/common/StatusBadge';
import { clamp01, getRenderedVideoRect } from '@/utils/geometry';
import type { NormalizedPoint } from '@/types/schemas';

interface VideoWorkspaceProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  containerRef: React.RefObject<HTMLDivElement>;
  draftPolygonRef?: React.MutableRefObject<ZoneDraftPreview | null>;
  drawingMode?: boolean;
  onCanvasClickNormalized?: (pt: NormalizedPoint) => void;
  onCanvasMoveNormalized?: (pt: NormalizedPoint | null) => void;
  editableVertices?: {
    zoneId: string;
    points: NormalizedPoint[];
    onDragVertex: (vertexIndex: number, pt: NormalizedPoint) => void;
  } | null;
}

const OVERLAY_TOGGLES: { key: keyof OverlayPreferences; label: string }[] = [
  { key: 'boxes', label: 'Boxes' },
  { key: 'labels', label: 'Labels' },
  { key: 'ids', label: 'IDs' },
  { key: 'trails', label: 'Trails' },
  { key: 'zones', label: 'Zones' },
];

export function VideoWorkspace({
  videoRef,
  canvasRef,
  containerRef,
  draftPolygonRef,
  drawingMode = false,
  onCanvasClickNormalized,
  onCanvasMoveNormalized,
  editableVertices,
}: VideoWorkspaceProps) {
  const cameraStatus = useCameraStore((s) => s.status);
  const healthStatus = useConnectionStore((s) => s.healthStatus);
  const aiActive = useDetectionStore((s) => s.aiActive);
  const overlay = useSettingsStore((s) => s.overlay);
  const setOverlayPref = useSettingsStore((s) => s.setOverlayPref);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [draggingVertexIdx, setDraggingVertexIdx] = useState<number | null>(null);

  useOverlayRenderer({
    canvasRef,
    videoRef,
    containerRef,
    draftPolygonRef,
  });

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [containerRef]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by browser policy
    }
  }, [containerRef]);

  const toNormalizedPoint = useCallback(
    (clientX: number, clientY: number): NormalizedPoint | null => {
      const container = containerRef.current;
      const video = videoRef.current;
      if (!container) return null;
      const rect = container.getBoundingClientRect();
      const videoW = video?.videoWidth || rect.width;
      const videoH = video?.videoHeight || rect.height;
      const contentRect = getRenderedVideoRect(rect.width, rect.height, videoW, videoH);
      if (contentRect.width <= 0 || contentRect.height <= 0) return null;

      const x = clamp01((clientX - rect.left - contentRect.x) / contentRect.width);
      const y = clamp01((clientY - rect.top - contentRect.y) / contentRect.height);
      return { x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) };
    },
    [containerRef, videoRef]
  );

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawingMode || !onCanvasClickNormalized) return;
    const pt = toNormalizedPoint(e.clientX, e.clientY);
    if (pt) onCanvasClickNormalized(pt);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toNormalizedPoint(e.clientX, e.clientY);
    if (draggingVertexIdx !== null && editableVertices && pt) {
      editableVertices.onDragVertex(draggingVertexIdx, pt);
      return;
    }
    if (drawingMode && onCanvasMoveNormalized) {
      onCanvasMoveNormalized(pt);
    }
  };

  const handleMouseUp = () => {
    if (draggingVertexIdx !== null) {
      setDraggingVertexIdx(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-muted mr-1">Overlay:</span>
          {OVERLAY_TOGGLES.map((item) => {
            const active = overlay[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setOverlayPref(item.key, !active)}
                aria-pressed={active}
                className={`rounded-sm border px-2 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-accent/40 bg-accent/15 text-foreground'
                    : 'border-border bg-elevated text-muted hover:text-foreground'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" />
              Exit Fullscreen
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" />
              Fullscreen
            </>
          )}
        </Button>
      </div>

      <div
        ref={containerRef}
        onMouseUp={handleMouseUp}
        className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-black"
      >
        <video
          ref={videoRef}
          playsInline
          muted
          className="h-full w-full object-contain"
        />

        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMouseMove}
          onMouseLeave={() => {
            onCanvasMoveNormalized?.(null);
            setDraggingVertexIdx(null);
          }}
          className={`absolute inset-0 h-full w-full ${
            drawingMode ? 'cursor-crosshair' : 'pointer-events-none'
          }`}
        />

        {editableVertices && (
          <div className="pointer-events-none absolute inset-0">
            {editableVertices.points.map((pt, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Zone vertex ${idx + 1}`}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setDraggingVertexIdx(idx);
                }}
                style={{
                  left: `${pt.x * 100}%`,
                  top: `${pt.y * 100}%`,
                }}
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full border-2 border-white bg-accent-cyan cursor-grab active:cursor-grabbing"
              />
            ))}
          </div>
        )}

        {cameraStatus === 'off' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-canvas/90 p-6 text-center">
            <VideoOff className="mb-2 h-8 w-8 text-muted" />
            <p className="text-sm font-medium text-foreground">Camera is off</p>
            <p className="mt-1 max-w-sm text-xs text-muted">
              Click &ldquo;Start Camera&rdquo; to request browser webcam access. The browser owns the camera stream.
            </p>
          </div>
        )}

        {cameraStatus === 'paused' && (
          <div className="pointer-events-none absolute left-3 top-3">
            <StatusBadge tone="warn" label="Preview & Frame Sending Paused" />
          </div>
        )}

        {cameraStatus === 'active' && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-strong bg-surface/90 px-3 py-1.5 text-xs backdrop-blur-xs">
            <span className="text-secondary">
              {healthStatus === 'connected'
                ? aiActive
                  ? 'Webcam preview active. Receiving live backend FrameResult detections.'
                  : 'Webcam preview active. Start Analysis to stream frames to connected backend.'
                : 'Webcam preview active. AI detection requires a connected backend.'}
            </span>
            <StatusBadge
              tone={aiActive ? 'ok' : healthStatus === 'connected' ? 'info' : 'warn'}
              label={aiActive ? 'AI Detections Live' : 'No AI Output'}
            />
          </div>
        )}
      </div>
    </div>
  );
}
