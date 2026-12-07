import { create } from 'zustand';
import type { Detection, FrameResult, Heatmap, Track } from '@/types/schemas';

/**
 * High-frequency mutable ref read directly by the 60fps requestAnimationFrame
 * overlay renderer so we never store video frames or high-rate pixel buffers in React state.
 */
export const latestFrameResultRef: {
  result: FrameResult | null;
  receivedAtMs: number | null;
} = {
  result: null,
  receivedAtMs: null,
};

export interface LiveHeatPoint {
  x: number;
  y: number;
  timestamp: string;
}

export interface DetectionState {
  lastReceivedAtIso: string | null;
  lastReceivedAtMs: number | null;
  lastFrameId: number | null;
  lastInferenceMs: number | null;
  frameWidth: number | null;
  frameHeight: number | null;
  detections: Detection[];
  tracks: Track[];
  trackHistory: Track[];
  crowdCount: number | null;
  aiActive: boolean;

  liveHeatmapPoints: LiveHeatPoint[];
  backendHeatmap: Heatmap | null;

  ingestFrameResult: (result: FrameResult) => void;
  setHistoricalDetections: (detections: Detection[]) => void;
  setBackendHeatmap: (heatmap: Heatmap | null) => void;
  clearLiveHeatmap: () => void;
  refreshAiActiveStatus: (nowMs?: number) => void;
  clearDetections: () => void;
}

const MAX_TRACK_HISTORY = 200;
const MAX_HEATMAP_POINTS = 2000;

export const useDetectionStore = create<DetectionState>((set) => ({
  lastReceivedAtIso: null,
  lastReceivedAtMs: null,
  lastFrameId: null,
  lastInferenceMs: null,
  frameWidth: null,
  frameHeight: null,
  detections: [],
  tracks: [],
  trackHistory: [],
  crowdCount: null,
  aiActive: false,

  liveHeatmapPoints: [],
  backendHeatmap: null,

  ingestFrameResult: (result) => {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    latestFrameResultRef.result = result;
    latestFrameResultRef.receivedAtMs = nowMs;

    set((state) => {
      const incomingTracks = result.tracks ?? [];
      const historyMap = new Map<number, Track>();
      for (const existing of state.trackHistory) {
        historyMap.set(existing.track_id, existing);
      }
      for (const trk of incomingTracks) {
        historyMap.set(trk.track_id, trk);
      }
      const nextHistory = Array.from(historyMap.values()).slice(-MAX_TRACK_HISTORY);

      const newHeatPoints: LiveHeatPoint[] = [];
      for (const trk of incomingTracks) {
        if (result.frame_width > 0 && result.frame_height > 0) {
          const cx = (trk.bbox.x + trk.bbox.w / 2) / result.frame_width;
          const cy = (trk.bbox.y + trk.bbox.h) / result.frame_height;
          if (cx >= 0 && cx <= 1 && cy >= 0 && cy <= 1) {
            newHeatPoints.push({ x: cx, y: cy, timestamp: result.processed_at });
          }
        }
      }
      const nextHeatPoints =
        newHeatPoints.length > 0
          ? [...state.liveHeatmapPoints, ...newHeatPoints].slice(-MAX_HEATMAP_POINTS)
          : state.liveHeatmapPoints;

      return {
        lastReceivedAtIso: nowIso,
        lastReceivedAtMs: nowMs,
        lastFrameId: result.frame_id,
        lastInferenceMs: result.inference_ms ?? null,
        frameWidth: result.frame_width,
        frameHeight: result.frame_height,
        detections: result.detections,
        tracks: incomingTracks,
        trackHistory: nextHistory,
        crowdCount: result.crowd_count ?? null,
        aiActive: true,
        liveHeatmapPoints: nextHeatPoints,
      };
    });
  },

  setHistoricalDetections: (detections) => set({ detections }),

  setBackendHeatmap: (backendHeatmap) => set({ backendHeatmap }),

  clearLiveHeatmap: () => set({ liveHeatmapPoints: [] }),

  refreshAiActiveStatus: (nowMs = Date.now()) =>
    set((state) => {
      const active =
        state.lastReceivedAtMs !== null && nowMs - state.lastReceivedAtMs <= 3000;
      if (active === state.aiActive) return state;
      return { aiActive: active };
    }),

  clearDetections: () => {
    latestFrameResultRef.result = null;
    latestFrameResultRef.receivedAtMs = null;
    set({
      lastReceivedAtIso: null,
      lastReceivedAtMs: null,
      lastFrameId: null,
      lastInferenceMs: null,
      frameWidth: null,
      frameHeight: null,
      detections: [],
      tracks: [],
      crowdCount: null,
      aiActive: false,
    });
  },
}));
