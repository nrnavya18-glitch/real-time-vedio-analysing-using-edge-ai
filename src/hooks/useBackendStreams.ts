import { useCallback, useRef } from 'react';
import { useWebSocket } from './useWebSocket';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useMetricsStore } from '@/store/useMetricsStore';
import { useAlertStore } from '@/store/useAlertStore';
import { useCameraStore } from '@/store/useCameraStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  WsAnalyticsMessageSchema,
  WsMonitoringMessageSchema,
} from '@/types/schemas';

export function useBackendStreams() {
  const healthStatus = useConnectionStore((s) => s.healthStatus);
  const recordInvalidPayload = useConnectionStore((s) => s.recordInvalidPayload);
  const pushSystemMetrics = useMetricsStore((s) => s.pushSystemMetrics);
  const pushActivityPoint = useMetricsStore((s) => s.pushActivityPoint);
  const upsertAlert = useAlertStore((s) => s.upsertAlert);
  const pushNotification = useAlertStore((s) => s.pushNotification);
  const crowdBreachActiveRef = useRef(false);

  const handleMonitoringMessage = useCallback(
    (raw: unknown) => {
      const parsed = WsMonitoringMessageSchema.safeParse(raw);
      if (!parsed.success) {
        recordInvalidPayload(
          '/ws/monitoring',
          parsed.error.issues.map((i) => i.message).join('; ')
        );
        return;
      }

      if (parsed.data.type === 'metrics') {
        const renderFps = useCameraStore.getState().renderFps;
        pushSystemMetrics(parsed.data.data, renderFps);
      } else if (parsed.data.type === 'alert') {
        const notificationsEnabled = useSettingsStore.getState().notificationsEnabled;
        upsertAlert(parsed.data.data, notificationsEnabled);
      }
    },
    [pushSystemMetrics, recordInvalidPayload, upsertAlert]
  );

  const handleAnalyticsMessage = useCallback(
    (raw: unknown) => {
      const parsed = WsAnalyticsMessageSchema.safeParse(raw);
      if (!parsed.success) {
        recordInvalidPayload(
          '/ws/analytics',
          parsed.error.issues.map((i) => i.message).join('; ')
        );
        return;
      }

      const msg = parsed.data;
      pushActivityPoint({
        timestamp: msg.timestamp,
        people: msg.human_count ?? 0,
        objects: msg.object_count ?? 0,
        crowd: msg.crowd_count ?? null,
        anomalies: msg.anomaly_count ?? 0,
      });

      const threshold = useSettingsStore.getState().crowdThreshold;
      const notificationsEnabled = useSettingsStore.getState().notificationsEnabled;
      if (msg.crowd_count !== undefined && msg.crowd_count > threshold) {
        if (!crowdBreachActiveRef.current && notificationsEnabled) {
          crowdBreachActiveRef.current = true;
          pushNotification({
            title: 'Crowd threshold exceeded',
            message: `Received crowd count ${msg.crowd_count} exceeds configured threshold (${threshold}).`,
            severity: 'high',
            timestamp: msg.timestamp,
          });
        }
      } else {
        crowdBreachActiveRef.current = false;
      }
    },
    [pushActivityPoint, pushNotification, recordInvalidPayload]
  );

  const isConnected = healthStatus === 'connected';

  const monitoring = useWebSocket({
    channel: 'monitoring',
    path: '/ws/monitoring',
    enabled: isConnected,
    onMessage: handleMonitoringMessage,
  });

  const analytics = useWebSocket({
    channel: 'analytics',
    path: '/ws/analytics',
    enabled: isConnected,
    onMessage: handleAnalyticsMessage,
  });

  return { monitoring, analytics };
}
