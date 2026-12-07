import { useCallback, useEffect, useRef } from 'react';
import { buildWsUrl } from '@/services/api';
import { useConnectionStore, type WsChannel } from '@/store/useConnectionStore';
import { useSettingsStore } from '@/store/useSettingsStore';

export interface UseWebSocketOptions {
  channel: WsChannel;
  path: string;
  enabled: boolean;
  maxReconnectAttempts?: number;
  onMessage?: (data: unknown) => void;
}

const DEFAULT_MAX_RECONNECTS = 5;

export function useWebSocket({
  channel,
  path,
  enabled,
  maxReconnectAttempts = DEFAULT_MAX_RECONNECTS,
  onMessage,
}: UseWebSocketOptions) {
  const backendUrl = useSettingsStore((s) => s.backendUrl);
  const setWsState = useConnectionStore((s) => s.setWsState);
  const setWsReconnectAttempts = useConnectionStore((s) => s.setWsReconnectAttempts);
  const setWsRtt = useConnectionStore((s) => s.setWsRtt);
  const recordInvalidPayload = useConnectionStore((s) => s.recordInvalidPayload);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const lastPingSentAtRef = useRef<number | null>(null);
  const attemptsRef = useRef<number>(0);
  const manualDisconnectRef = useRef<boolean>(false);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const cleanupSocket = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pingTimerRef.current !== null) {
      window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      wsRef.current.onclose = null;
      if (
        wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING
      ) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
    lastPingSentAtRef.current = null;
  }, []);

  const connect = useCallback(() => {
    cleanupSocket();

    const wsUrl = buildWsUrl(path);
    if (!wsUrl) {
      setWsState(channel, 'error', 'Invalid backend URL for WebSocket.');
      return;
    }

    manualDisconnectRef.current = false;
    setWsState(channel, 'connecting', null);

    let socket: WebSocket;
    try {
      socket = new WebSocket(wsUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create WebSocket.';
      setWsState(channel, 'error', msg);
      return;
    }

    wsRef.current = socket;

    socket.onopen = () => {
      attemptsRef.current = 0;
      setWsReconnectAttempts(channel, 0);
      setWsState(channel, 'open', null);

      pingTimerRef.current = window.setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          lastPingSentAtRef.current = performance.now();
          try {
            socket.send(JSON.stringify({ type: 'ping', sent_at: new Date().toISOString() }));
          } catch {
            // Ignore send error; onclose will handle state
          }
        }
      }, 5000);
    };

    socket.onmessage = (event) => {
      if (typeof event.data !== 'string') {
        recordInvalidPayload(path, 'Received unexpected binary frame on JSON channel.');
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        recordInvalidPayload(path, 'Received malformed JSON message over WebSocket.');
        return;
      }

      if (
        parsed &&
        typeof parsed === 'object' &&
        (parsed as { type?: unknown }).type === 'pong' &&
        lastPingSentAtRef.current !== null
      ) {
        const rtt = Math.round(performance.now() - lastPingSentAtRef.current);
        lastPingSentAtRef.current = null;
        setWsRtt(channel, rtt);
        return;
      }

      onMessageRef.current?.(parsed);
    };

    socket.onerror = () => {
      setWsState(channel, 'error', `WebSocket error on ${path}`);
    };

    socket.onclose = () => {
      if (pingTimerRef.current !== null) {
        window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      wsRef.current = null;

      if (manualDisconnectRef.current || !enabled) {
        setWsState(channel, 'closed', null);
        return;
      }

      if (attemptsRef.current < maxReconnectAttempts) {
        const nextAttempt = attemptsRef.current + 1;
        attemptsRef.current = nextAttempt;
        setWsReconnectAttempts(channel, nextAttempt);
        setWsState(
          channel,
          'closed',
          `Disconnected. Reconnect attempt ${nextAttempt}/${maxReconnectAttempts} scheduled.`
        );
        const delayMs = Math.min(16000, 1000 * 2 ** (nextAttempt - 1));
        reconnectTimerRef.current = window.setTimeout(() => {
          connect();
        }, delayMs);
      } else {
        setWsState(
          channel,
          'error',
          `Stopped reconnecting after ${maxReconnectAttempts} failed attempts.`
        );
      }
    };
  }, [
    channel,
    cleanupSocket,
    enabled,
    maxReconnectAttempts,
    path,
    recordInvalidPayload,
    setWsReconnectAttempts,
    setWsRtt,
    setWsState,
  ]);

  const disconnect = useCallback(() => {
    manualDisconnectRef.current = true;
    attemptsRef.current = 0;
    setWsReconnectAttempts(channel, 0);
    cleanupSocket();
    setWsState(channel, 'closed', null);
  }, [channel, cleanupSocket, setWsReconnectAttempts, setWsState]);

  const reconnect = useCallback(() => {
    attemptsRef.current = 0;
    setWsReconnectAttempts(channel, 0);
    connect();
  }, [channel, connect, setWsReconnectAttempts]);

  const sendJson = useCallback((payload: unknown): boolean => {
    const sock = wsRef.current;
    if (!sock || sock.readyState !== WebSocket.OPEN) return false;
    try {
      sock.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }, []);

  const sendBinary = useCallback((buffer: ArrayBuffer): boolean => {
    const sock = wsRef.current;
    if (!sock || sock.readyState !== WebSocket.OPEN) return false;
    try {
      sock.send(buffer);
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (enabled && backendUrl.trim()) {
      attemptsRef.current = 0;
      connect();
    } else {
      disconnect();
    }

    return () => {
      manualDisconnectRef.current = true;
      cleanupSocket();
      setWsState(channel, 'closed', null);
    };
  }, [enabled, backendUrl, connect, disconnect, cleanupSocket, channel, setWsState]);

  return {
    connect,
    disconnect,
    reconnect,
    sendJson,
    sendBinary,
  };
}
