import { useCallback, useEffect } from 'react';
import { getHealth } from '@/services/analyticsService';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useSettingsStore } from '@/store/useSettingsStore';

const HEALTH_POLL_INTERVAL_MS = 5000;

export function useBackendStatus() {
  const backendUrl = useSettingsStore((s) => s.backendUrl);
  const setHealthChecking = useConnectionStore((s) => s.setHealthChecking);
  const setHealthSuccess = useConnectionStore((s) => s.setHealthSuccess);
  const setHealthFailure = useConnectionStore((s) => s.setHealthFailure);
  const setHealthDisconnected = useConnectionStore((s) => s.setHealthDisconnected);

  const checkNow = useCallback(
    async (signal?: AbortSignal) => {
      if (!backendUrl.trim()) {
        setHealthDisconnected();
        return;
      }
      setHealthChecking();
      try {
        const health = await getHealth(signal);
        if (!signal?.aborted) {
          setHealthSuccess(health);
        }
      } catch (err) {
        if (signal?.aborted) return;
        const message =
          err instanceof Error ? err.message : 'Unable to reach backend /api/health.';
        setHealthFailure(message);
      }
    },
    [backendUrl, setHealthChecking, setHealthSuccess, setHealthFailure, setHealthDisconnected]
  );

  useEffect(() => {
    if (!backendUrl.trim()) {
      setHealthDisconnected();
      return;
    }

    const controller = new AbortController();
    void checkNow(controller.signal);

    const intervalId = window.setInterval(() => {
      void checkNow(controller.signal);
    }, HEALTH_POLL_INTERVAL_MS);

    return () => {
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, [backendUrl, checkNow, setHealthDisconnected]);

  return { checkNow: () => void checkNow() };
}
