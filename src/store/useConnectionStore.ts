import { create } from 'zustand';
import type {
  EndpointIntegrationEntry,
  EndpointProbeState,
  Health,
  InvalidPayloadRecord,
} from '@/types/schemas';

export type BackendConnectionStatus = 'disconnected' | 'checking' | 'connected' | 'error';
export type WebSocketState = 'closed' | 'connecting' | 'open' | 'error';
export type WsChannel = 'video' | 'analytics' | 'monitoring';

const INITIAL_ENDPOINTS: EndpointIntegrationEntry[] = [
  { key: 'health', method: 'GET', path: '/api/health', description: 'Backend health & capabilities' },
  { key: 'cameras', method: 'GET', path: '/api/cameras', description: 'Registered backend camera sessions' },
  { key: 'camera_start', method: 'POST', path: '/api/camera/start', description: 'Start backend analysis session' },
  { key: 'camera_stop', method: 'POST', path: '/api/camera/stop', description: 'Stop backend analysis session' },
  { key: 'video_upload', method: 'POST', path: '/api/video/upload', description: 'Upload video for offline analysis' },
  { key: 'video_status', method: 'GET', path: '/api/video/{id}/status', description: 'Poll uploaded video analysis status' },
  { key: 'detections', method: 'GET', path: '/api/detections', description: 'Fetch historical detections' },
  { key: 'alerts', method: 'GET', path: '/api/alerts', description: 'Query filtered alerts' },
  { key: 'alert_ack', method: 'POST', path: '/api/alerts/{id}/acknowledge', description: 'Acknowledge alert' },
  { key: 'zones_get', method: 'GET', path: '/api/zones', description: 'List restricted zones' },
  { key: 'zones_post', method: 'POST', path: '/api/restricted-zones', description: 'Create restricted zone' },
  { key: 'zones_put', method: 'PUT', path: '/api/zones/{id}', description: 'Update restricted zone' },
  { key: 'zones_del', method: 'DELETE', path: '/api/zones/{id}', description: 'Delete restricted zone' },
  { key: 'heatmap', method: 'GET', path: '/api/heatmap', description: 'Fetch aggregated movement heatmap' },
  { key: 'analytics', method: 'GET', path: '/api/analytics', description: 'Fetch historical analytics series' },
  { key: 'settings_get', method: 'GET', path: '/api/settings', description: 'Load backend AI & privacy settings' },
  { key: 'settings_put', method: 'PUT', path: '/api/settings', description: 'Persist backend AI & privacy settings' },
  { key: 'ws_video', method: 'WS', path: '/ws/video', description: 'Frame streaming & frame_result channel' },
  { key: 'ws_analytics', method: 'WS', path: '/ws/analytics', description: 'Real-time analytics push channel' },
  { key: 'ws_monitoring', method: 'WS', path: '/ws/monitoring', description: 'System metrics & alerts push channel' },
].map((entry) => ({
  ...entry,
  method: entry.method as EndpointIntegrationEntry['method'],
  probeState: 'Not probed' as EndpointProbeState,
  lastCheckedAt: null,
  lastError: null,
  statusLabel: 'Frontend implemented' as const,
}));

function buildInitialEndpointMap(): Record<string, EndpointIntegrationEntry> {
  const map: Record<string, EndpointIntegrationEntry> = {};
  for (const item of INITIAL_ENDPOINTS) {
    map[item.key] = item;
  }
  return map;
}

export interface ConnectionState {
  healthStatus: BackendConnectionStatus;
  healthData: Health | null;
  capabilities: string[];
  lastHealthCheckAt: string | null;
  healthError: string | null;

  wsStates: Record<WsChannel, WebSocketState>;
  wsErrors: Record<WsChannel, string | null>;
  wsRttMs: Record<WsChannel, number | null>;
  wsReconnectAttempts: Record<WsChannel, number>;

  invalidPayloadCount: number;
  invalidPayloads: InvalidPayloadRecord[];

  endpoints: Record<string, EndpointIntegrationEntry>;

  setHealthChecking: () => void;
  setHealthSuccess: (health: Health) => void;
  setHealthFailure: (errorMessage: string) => void;
  setHealthDisconnected: () => void;

  setWsState: (channel: WsChannel, state: WebSocketState, error?: string | null) => void;
  setWsRtt: (channel: WsChannel, rttMs: number | null) => void;
  setWsReconnectAttempts: (channel: WsChannel, attempts: number) => void;

  recordInvalidPayload: (channel: string, summary: string) => void;
  clearInvalidPayloads: () => void;

  markEndpointProbe: (
    key: string,
    probeState: EndpointProbeState,
    error?: string | null
  ) => void;
  hasCapability: (capability: string) => boolean;
}

export const useConnectionStore = create<ConnectionState>((set, get) => ({
  healthStatus: 'disconnected',
  healthData: null,
  capabilities: [],
  lastHealthCheckAt: null,
  healthError: null,

  wsStates: {
    video: 'closed',
    analytics: 'closed',
    monitoring: 'closed',
  },
  wsErrors: {
    video: null,
    analytics: null,
    monitoring: null,
  },
  wsRttMs: {
    video: null,
    analytics: null,
    monitoring: null,
  },
  wsReconnectAttempts: {
    video: 0,
    analytics: 0,
    monitoring: 0,
  },

  invalidPayloadCount: 0,
  invalidPayloads: [],

  endpoints: buildInitialEndpointMap(),

  setHealthChecking: () =>
    set((state) => ({
      healthStatus: state.healthStatus === 'connected' ? 'connected' : 'checking',
    })),

  setHealthSuccess: (health) =>
    set((state) => {
      const now = new Date().toISOString();
      const updatedEndpoints = { ...state.endpoints };
      updatedEndpoints.health = {
        ...updatedEndpoints.health,
        probeState: 'Reachable',
        lastCheckedAt: now,
        lastError: null,
        statusLabel: 'Verified with real backend',
      };
      return {
        healthStatus: 'connected',
        healthData: health,
        capabilities: health.capabilities,
        lastHealthCheckAt: now,
        healthError: null,
        endpoints: updatedEndpoints,
      };
    }),

  setHealthFailure: (errorMessage) =>
    set((state) => {
      const now = new Date().toISOString();
      const updatedEndpoints = { ...state.endpoints };
      updatedEndpoints.health = {
        ...updatedEndpoints.health,
        probeState: 'Failed',
        lastCheckedAt: now,
        lastError: errorMessage,
        statusLabel: 'Backend integration pending',
      };
      return {
        healthStatus: 'disconnected',
        healthData: null,
        capabilities: [],
        lastHealthCheckAt: now,
        healthError: errorMessage,
        endpoints: updatedEndpoints,
      };
    }),

  setHealthDisconnected: () =>
    set({
      healthStatus: 'disconnected',
      healthData: null,
      capabilities: [],
      healthError: null,
    }),

  setWsState: (channel, wsState, error = null) =>
    set((state) => {
      const key = `ws_${channel}`;
      const now = new Date().toISOString();
      const updatedEndpoints = { ...state.endpoints };
      if (updatedEndpoints[key]) {
        const probeState: EndpointProbeState =
          wsState === 'open'
            ? 'Reachable'
            : wsState === 'error'
              ? 'Failed'
              : updatedEndpoints[key].probeState;
        updatedEndpoints[key] = {
          ...updatedEndpoints[key],
          probeState,
          lastCheckedAt: now,
          lastError: error,
          statusLabel:
            wsState === 'open'
              ? 'Verified with real backend'
              : updatedEndpoints[key].statusLabel,
        };
      }
      return {
        wsStates: { ...state.wsStates, [channel]: wsState },
        wsErrors: { ...state.wsErrors, [channel]: error },
        endpoints: updatedEndpoints,
      };
    }),

  setWsRtt: (channel, rttMs) =>
    set((state) => ({
      wsRttMs: { ...state.wsRttMs, [channel]: rttMs },
    })),

  setWsReconnectAttempts: (channel, attempts) =>
    set((state) => ({
      wsReconnectAttempts: { ...state.wsReconnectAttempts, [channel]: attempts },
    })),

  recordInvalidPayload: (channel, summary) =>
    set((state) => {
      const entry: InvalidPayloadRecord = {
        id: `${Date.now()}-${state.invalidPayloadCount + 1}`,
        channel,
        timestamp: new Date().toISOString(),
        summary: summary.slice(0, 240),
      };
      return {
        invalidPayloadCount: state.invalidPayloadCount + 1,
        invalidPayloads: [entry, ...state.invalidPayloads].slice(0, 100),
      };
    }),

  clearInvalidPayloads: () => set({ invalidPayloadCount: 0, invalidPayloads: [] }),

  markEndpointProbe: (key, probeState, error = null) =>
    set((state) => {
      const current = state.endpoints[key];
      if (!current) return state;
      return {
        endpoints: {
          ...state.endpoints,
          [key]: {
            ...current,
            probeState,
            lastCheckedAt: new Date().toISOString(),
            lastError: error,
            statusLabel:
              probeState === 'Reachable'
                ? 'Verified with real backend'
                : probeState === 'Failed'
                  ? 'Backend integration pending'
                  : current.statusLabel,
          },
        },
      };
    }),

  hasCapability: (capability) => get().capabilities.includes(capability),
}));
