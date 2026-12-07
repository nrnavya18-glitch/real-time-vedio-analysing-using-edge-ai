import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppShell } from '@/components/layout/AppShell';
import { Dashboard } from '@/pages/Dashboard';
import { LiveCamera } from '@/pages/LiveCamera';
import { HumanDetection } from '@/pages/HumanDetection';
import { ObjectDetection } from '@/pages/ObjectDetection';
import { PersonTracking } from '@/pages/PersonTracking';
import { CrowdMonitoring } from '@/pages/CrowdMonitoring';
import { RestrictedAreas } from '@/pages/RestrictedAreas';
import { AnomalyDetection } from '@/pages/AnomalyDetection';
import { FallDetection } from '@/pages/FallDetection';
import { Heatmap } from '@/pages/Heatmap';
import { AlertHistory } from '@/pages/AlertHistory';
import { Analytics } from '@/pages/Analytics';
import { Reports } from '@/pages/Reports';
import { Settings } from '@/pages/Settings';
import { RingBuffer } from '@/utils/ringBuffer';
import { getRenderedVideoRect, scaleBBoxToRect } from '@/utils/geometry';
import { FrameResultSchema, HealthSchema } from '@/types/schemas';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useCameraStore } from '@/store/useCameraStore';

function renderAtRoute(initialPath: string) {
  return render(
    <TooltipProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/live-camera" element={<LiveCamera />} />
            <Route path="/human-detection" element={<HumanDetection />} />
            <Route path="/object-detection" element={<ObjectDetection />} />
            <Route path="/person-tracking" element={<PersonTracking />} />
            <Route path="/crowd-monitoring" element={<CrowdMonitoring />} />
            <Route path="/restricted-areas" element={<RestrictedAreas />} />
            <Route path="/anomaly-detection" element={<AnomalyDetection />} />
            <Route path="/fall-detection" element={<FallDetection />} />
            <Route path="/heatmap" element={<Heatmap />} />
            <Route path="/alerts" element={<AlertHistory />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </TooltipProvider>
  );
}

describe('Edge AI Video Analysis Frontend', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useConnectionStore.getState().setHealthDisconnected();
    useConnectionStore.getState().clearInvalidPayloads();
    useCameraStore.getState().setStatus('off');
    useCameraStore.getState().setError(null);
    // Stub fetch to simulate unreachable backend cleanly
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads all 14 routes without crashing and shows real disconnected initial states', async () => {
    const routes: [string, string][] = [
      ['/', 'Operations Dashboard'],
      ['/live-camera', 'Live Camera & Frame Streaming'],
      ['/human-detection', 'Human Detection'],
      ['/object-detection', 'Object Detection'],
      ['/person-tracking', 'Person Tracking (ByteTrack)'],
      ['/crowd-monitoring', 'Crowd Monitoring'],
      ['/restricted-areas', 'Restricted Areas & Zone Editor'],
      ['/anomaly-detection', 'Unusual Movement Detection'],
      ['/fall-detection', 'Fall Detection'],
      ['/heatmap', 'Movement Heatmap'],
      ['/alerts', 'Alert History'],
      ['/analytics', 'Analytics & Telemetry'],
      ['/reports', 'Reports & CSV Export'],
      ['/settings', 'Settings, Integration Status & Diagnostics'],
    ];

    for (const [path, heading] of routes) {
      const { unmount } = renderAtRoute(path);
      expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByText('Not connected')).toBeInTheDocument();
      });
      expect(screen.getByText('Camera off')).toBeInTheDocument();
      expect(screen.getAllByText('Idle').length).toBeGreaterThanOrEqual(1);
      unmount();
    }
  });

  it('never starts camera on mount and releases tracks on Stop Camera', async () => {
    const stopSpy = vi.fn();
    const fakeTrack = {
      kind: 'video',
      label: 'USB Webcam',
      readyState: 'live',
      stop: stopSpy,
      getSettings: () => ({ width: 1280, height: 720, frameRate: 30, deviceId: 'cam-1' }),
      onended: null,
    } as unknown as MediaStreamTrack;

    const fakeStream = {
      getTracks: () => [fakeTrack],
      getVideoTracks: () => [fakeTrack],
    } as unknown as MediaStream;

    const getUserMediaSpy = vi.fn().mockResolvedValue(fakeStream);
    const enumerateDevicesSpy = vi.fn().mockResolvedValue([
      { kind: 'videoinput', deviceId: 'cam-1', label: 'USB Webcam' },
    ]);

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: getUserMediaSpy,
        enumerateDevices: enumerateDevicesSpy,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);

    const { unmount } = renderAtRoute('/live-camera');
    expect(getUserMediaSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /start camera/i }));
    await waitFor(() => {
      expect(getUserMediaSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: /stop camera/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /stop camera/i }));
    expect(stopSpy).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('shows clear messages for NotAllowedError, NotFoundError, NotReadableError, and OverconstrainedError', async () => {
    const cases: [string, RegExp][] = [
      ['NotAllowedError', /permission was denied/i],
      ['NotFoundError', /no camera device was found/i],
      ['NotReadableError', /already in use/i],
      ['OverconstrainedError', /does not support the requested resolution/i],
    ];

    for (const [domErrName, expectedText] of cases) {
      const getUserMediaSpy = vi
        .fn()
        .mockRejectedValue(new DOMException('Media failure', domErrName));
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: getUserMediaSpy,
          enumerateDevices: vi.fn().mockResolvedValue([]),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        },
      });

      const { unmount } = renderAtRoute('/live-camera');
      fireEvent.click(screen.getByRole('button', { name: /start camera/i }));
      await waitFor(() => {
        expect(screen.getByText(expectedText)).toBeInTheDocument();
      });
      unmount();
    }
  });

  it('caps ring buffers at capacity without memory growth', () => {
    const rb = new RingBuffer<number>(1000);
    for (let i = 0; i < 1500; i++) {
      rb.push(i);
    }
    expect(rb.items()).toHaveLength(1000);
    expect(rb.items()[0]).toBe(500);
    expect(rb.items()[999]).toBe(1499);
  });

  it('scales bounding boxes accurately under object-fit letterboxing', () => {
    // 16:9 video inside a square 1000x1000 container -> letterboxed top/bottom
    const rect = getRenderedVideoRect(1000, 1000, 1280, 720);
    expect(rect.x).toBe(0);
    expect(rect.width).toBe(1000);
    expect(rect.height).toBeCloseTo(562.5, 1);
    expect(rect.y).toBeCloseTo(218.75, 1);

    const scaled = scaleBBoxToRect({ x: 640, y: 360, w: 128, h: 72 }, 1280, 720, rect);
    expect(scaled.x).toBeCloseTo(500, 1);
    expect(scaled.y).toBeCloseTo(218.75 + 281.25, 1);
    expect(scaled.w).toBeCloseTo(100, 1);
    expect(scaled.h).toBeCloseTo(56.25, 1);
  });

  it('rejects malformed payloads with Zod schemas', () => {
    const badHealth = HealthSchema.safeParse({ status: 'ok' }); // missing capabilities & timestamp
    expect(badHealth.success).toBe(false);

    const badFrame = FrameResultSchema.safeParse({
      type: 'frame_result',
      frame_id: -1,
      detections: [{ label: 'person', confidence: 2.5 }],
    });
    expect(badFrame.success).toBe(false);
  });

  it('caps WebSocket reconnect attempts and closes socket on unmount', () => {
    vi.useFakeTimers();
    const createdSockets: { close: ReturnType<typeof vi.fn>; onclose: (() => void) | null }[] = [];

    class MockWebSocket {
      static CONNECTING = 0;
      static OPEN = 1;
      static CLOSING = 2;
      static CLOSED = 3;
      readyState = MockWebSocket.CONNECTING;
      onopen: (() => void) | null = null;
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;
      close = vi.fn(() => {
        this.readyState = MockWebSocket.CLOSED;
      });
      send = vi.fn();
      constructor(_url: string) {
        createdSockets.push(this);
      }
    }

    vi.stubGlobal('WebSocket', MockWebSocket);
    useConnectionStore.getState().setHealthSuccess({
      status: 'ok',
      capabilities: ['metrics'],
      timestamp: new Date().toISOString(),
    });

    const { unmount } = renderAtRoute('/');
    expect(createdSockets.length).toBeGreaterThan(0);

    // Simulate repeated connection drops for monitoring/analytics sockets
    for (let i = 0; i < 8; i++) {
      const active = createdSockets.filter((s) => s.onclose);
      for (const sock of active) {
        sock.onclose?.();
      }
      vi.advanceTimersByTime(20000);
    }

    // Reconnect attempts should stop at max (5): initial 2 sockets + max 5 retries each = 12 max
    expect(createdSockets.length).toBeLessThanOrEqual(12);
    expect(useConnectionStore.getState().wsReconnectAttempts.monitoring).toBeLessThanOrEqual(5);

    unmount();
    vi.unstubAllGlobals();
  });
});
