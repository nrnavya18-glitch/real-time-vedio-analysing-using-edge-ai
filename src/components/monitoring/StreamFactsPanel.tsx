import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SourceBadge } from '@/components/common/SourceBadge';
import { useCameraStore } from '@/store/useCameraStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useDetectionStore } from '@/store/useDetectionStore';
import { formatNullableNumber } from '@/utils/format';

export function StreamFactsPanel() {
  const streamFacts = useCameraStore((s) => s.streamFacts);
  const renderFps = useCameraStore((s) => s.renderFps);
  const framesSent = useCameraStore((s) => s.framesSent);
  const frameTimeouts = useCameraStore((s) => s.frameTimeouts);
  const wsVideoRtt = useConnectionStore((s) => s.wsRttMs.video);
  const lastInferenceMs = useDetectionStore((s) => s.lastInferenceMs);
  const lastFrameId = useDetectionStore((s) => s.lastFrameId);

  const rows: { label: string; value: string; source: 'Browser' | 'Backend' }[] = [
    {
      label: 'Device Label',
      value: streamFacts?.label ?? '— (Camera off or label hidden)',
      source: 'Browser',
    },
    {
      label: 'Capture Resolution',
      value:
        streamFacts?.width && streamFacts?.height
          ? `${streamFacts.width} × ${streamFacts.height}`
          : '— (No active track)',
      source: 'Browser',
    },
    {
      label: 'Track Frame Rate',
      value: streamFacts?.frameRate ? `${streamFacts.frameRate} fps` : '— (Not reported)',
      source: 'Browser',
    },
    {
      label: 'Measured Render FPS',
      value: renderFps !== null ? `${renderFps} fps` : '— (Camera not active)',
      source: 'Browser',
    },
    {
      label: 'Frames Sent (WS)',
      value: `${framesSent}`,
      source: 'Browser',
    },
    {
      label: 'In-Flight Timeouts (>1s)',
      value: `${frameTimeouts}`,
      source: 'Browser',
    },
    {
      label: 'WebSocket RTT',
      value: formatNullableNumber(wsVideoRtt, 0, ' ms'),
      source: 'Browser',
    },
    {
      label: 'Last Frame Result ID',
      value: lastFrameId !== null ? `#${lastFrameId}` : '— (No backend result)',
      source: 'Backend',
    },
    {
      label: 'Backend Inference Time',
      value: formatNullableNumber(lastInferenceMs, 1, ' ms'),
      source: 'Backend',
    },
  ];

  return (
    <Card>
      <CardHeader className="py-3">
        <CardTitle>Stream &amp; Telemetry Facts</CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-border/70 p-0">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-2 px-4 py-2 text-xs"
          >
            <span className="text-secondary">{row.label}</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate font-mono tabular-nums text-foreground">
                {row.value}
              </span>
              <SourceBadge source={row.source} />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
