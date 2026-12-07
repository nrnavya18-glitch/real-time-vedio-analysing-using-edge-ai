import { useEffect } from 'react';
import { latestFrameResultRef } from '@/store/useDetectionStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useZoneStore } from '@/store/useZoneStore';
import { getRenderedVideoRect, scaleBBoxToRect } from '@/utils/geometry';
import type { NormalizedPoint } from '@/types/schemas';

const STALE_OVERLAY_MS = 1000;

export interface ZoneDraftPreview {
  points: NormalizedPoint[];
  cursorPoint?: NormalizedPoint | null;
}

interface OverlayRendererOptions {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  videoRef: React.RefObject<HTMLVideoElement>;
  containerRef: React.RefObject<HTMLDivElement>;
  draftPolygonRef?: React.MutableRefObject<ZoneDraftPreview | null>;
}

export function useOverlayRenderer({
  canvasRef,
  videoRef,
  containerRef,
  draftPolygonRef,
}: OverlayRendererOptions) {
  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      const video = videoRef.current;

      if (canvas && container) {
        const rect = container.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const targetW = Math.max(1, Math.round(rect.width * dpr));
        const targetH = Math.max(1, Math.round(rect.height * dpr));

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, rect.width, rect.height);

          const videoW = video?.videoWidth || rect.width;
          const videoH = video?.videoHeight || rect.height;
          const contentRect = getRenderedVideoRect(rect.width, rect.height, videoW, videoH);

          const overlayPrefs = useSettingsStore.getState().overlay;
          const zones = useZoneStore.getState().zones;

          // Draw saved/draft restricted zones normalized 0..1
          if (overlayPrefs.zones && zones.length > 0) {
            for (const zone of zones) {
              if (zone.polygon.length < 3) continue;
              ctx.save();
              ctx.beginPath();
              zone.polygon.forEach((pt, idx) => {
                const px = contentRect.x + pt.x * contentRect.width;
                const py = contentRect.y + pt.y * contentRect.height;
                if (idx === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              });
              ctx.closePath();
              ctx.fillStyle = zone.active
                ? 'rgba(239, 68, 68, 0.14)'
                : 'rgba(148, 163, 184, 0.12)';
              ctx.strokeStyle = zone.active ? '#ef4444' : '#94a3b8';
              ctx.lineWidth = 1.75;
              ctx.fill();
              ctx.stroke();

              const anchor = zone.polygon[0];
              const lx = contentRect.x + anchor.x * contentRect.width + 6;
              const ly = contentRect.y + anchor.y * contentRect.height + 14;
              ctx.font = '600 11px Inter, sans-serif';
              ctx.fillStyle = '#f8fafc';
              ctx.fillText(zone.name, lx, ly);
              ctx.restore();
            }
          }

          // Draw active in-progress polygon draft if present
          const draft = draftPolygonRef?.current;
          if (draft && draft.points.length > 0) {
            ctx.save();
            ctx.beginPath();
            draft.points.forEach((pt, idx) => {
              const px = contentRect.x + pt.x * contentRect.width;
              const py = contentRect.y + pt.y * contentRect.height;
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            if (draft.cursorPoint) {
              ctx.lineTo(
                contentRect.x + draft.cursorPoint.x * contentRect.width,
                contentRect.y + draft.cursorPoint.y * contentRect.height
              );
            }
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.stroke();

            draft.points.forEach((pt) => {
              const px = contentRect.x + pt.x * contentRect.width;
              const py = contentRect.y + pt.y * contentRect.height;
              ctx.beginPath();
              ctx.arc(px, py, 4, 0, Math.PI * 2);
              ctx.fillStyle = '#38bdf8';
              ctx.fill();
            });
            ctx.restore();
          }

          // Draw fresh detections & tracks ONLY if a FrameResult arrived within last 1s
          const { result, receivedAtMs } = latestFrameResultRef;
          const isFresh =
            result !== null &&
            receivedAtMs !== null &&
            Date.now() - receivedAtMs <= STALE_OVERLAY_MS;

          if (isFresh && result) {
            // Trails
            if (overlayPrefs.trails && result.tracks) {
              for (const track of result.tracks) {
                if (track.trail.length < 2) continue;
                ctx.save();
                ctx.beginPath();
                track.trail.forEach((pt, idx) => {
                  const sx = contentRect.x + (pt.x / result.frame_width) * contentRect.width;
                  const sy = contentRect.y + (pt.y / result.frame_height) * contentRect.height;
                  if (idx === 0) ctx.moveTo(sx, sy);
                  else ctx.lineTo(sx, sy);
                });
                ctx.strokeStyle = '#06b6d4';
                ctx.lineWidth = 1.75;
                ctx.stroke();
                ctx.restore();
              }
            }

            // Detection boxes
            if (overlayPrefs.boxes) {
              for (const det of result.detections) {
                const scaled = scaleBBoxToRect(
                  det.bbox,
                  result.frame_width,
                  result.frame_height,
                  contentRect
                );
                const isPerson = det.category === 'person';
                const strokeColor = isPerson ? '#3b82f6' : '#8b5cf6';

                ctx.save();
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 2;
                ctx.strokeRect(scaled.x, scaled.y, scaled.w, scaled.h);

                if (overlayPrefs.labels || overlayPrefs.ids) {
                  const parts: string[] = [];
                  if (overlayPrefs.labels) {
                    parts.push(`${det.label} ${Math.round(det.confidence * 100)}%`);
                  }
                  if (overlayPrefs.ids && det.track_id !== null && det.track_id !== undefined) {
                    parts.push(`#${det.track_id}`);
                  }
                  if (parts.length > 0) {
                    const text = parts.join(' ');
                    ctx.font = '600 11px Inter, sans-serif';
                    const textW = ctx.measureText(text).width + 10;
                    const labelY = Math.max(0, scaled.y - 20);
                    ctx.fillStyle = strokeColor;
                    ctx.fillRect(scaled.x, labelY, textW, 18);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillText(text, scaled.x + 5, labelY + 13);
                  }
                }
                ctx.restore();
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [canvasRef, containerRef, draftPolygonRef, videoRef]);
}
