import { create } from 'zustand';
import type { AnalyticsPoint, SystemMetrics } from '@/types/schemas';
import { RingBuffer } from '@/utils/ringBuffer';

export interface ActivitySeriesPoint {
  timestamp: string;
  people: number;
  objects: number;
  crowd: number | null;
  anomalies: number;
}

export interface SystemSeriesPoint {
  timestamp: string;
  backendFps: number | null;
  latencyMs: number | null;
  cpuPercent: number | null;
  ramPercent: number | null;
  renderFps: number | null;
}

const activityBuffer = new RingBuffer<ActivitySeriesPoint>(1000);
const systemBuffer = new RingBuffer<SystemSeriesPoint>(1000);

export interface MetricsState {
  latestMetrics: SystemMetrics | null;
  lastUpdatedAt: string | null;
  activitySeries: ActivitySeriesPoint[];
  systemSeries: SystemSeriesPoint[];
  backendAnalytics: AnalyticsPoint[];
  analyticsLoading: boolean;
  analyticsError: string | null;

  pushSystemMetrics: (metrics: SystemMetrics, renderFps: number | null) => void;
  pushActivityPoint: (point: ActivitySeriesPoint) => void;
  setBackendAnalytics: (points: AnalyticsPoint[]) => void;
  setAnalyticsLoading: (loading: boolean) => void;
  setAnalyticsError: (error: string | null) => void;
  clearSeries: () => void;
}

export const useMetricsStore = create<MetricsState>((set) => ({
  latestMetrics: null,
  lastUpdatedAt: null,
  activitySeries: [],
  systemSeries: [],
  backendAnalytics: [],
  analyticsLoading: false,
  analyticsError: null,

  pushSystemMetrics: (metrics, renderFps) => {
    const nextSystem = systemBuffer.push({
      timestamp: metrics.timestamp,
      backendFps: metrics.backend_fps ?? null,
      latencyMs: metrics.avg_latency_ms ?? null,
      cpuPercent: metrics.cpu_percent ?? null,
      ramPercent: metrics.ram_percent ?? null,
      renderFps,
    });
    set({
      latestMetrics: metrics,
      lastUpdatedAt: new Date().toISOString(),
      systemSeries: nextSystem,
    });
  },

  pushActivityPoint: (point) => {
    const nextActivity = activityBuffer.push(point);
    set({ activitySeries: nextActivity });
  },

  setBackendAnalytics: (points) =>
    set({ backendAnalytics: points.slice(-1000), analyticsError: null }),

  setAnalyticsLoading: (analyticsLoading) => set({ analyticsLoading }),
  setAnalyticsError: (analyticsError) => set({ analyticsError }),

  clearSeries: () => {
    activityBuffer.clear();
    systemBuffer.clear();
    set({
      latestMetrics: null,
      lastUpdatedAt: null,
      activitySeries: [],
      systemSeries: [],
      backendAnalytics: [],
    });
  },
}));
