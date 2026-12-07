import { useEffect, useRef, useState } from 'react';
import { Flame, RefreshCw, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { CapabilityBanner } from '@/components/common/CapabilityGate';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useDetectionStore } from '@/store/useDetectionStore';
import { useConnectionStore } from '@/store/useConnectionStore';
import { getHeatmap } from '@/services/analyticsService';

function heatColor(norm: number, alpha: number): string {
  const clamped = Math.max(0, Math.min(1, norm));
  const r = clamped > 0.5 ? 239 : Math.round(59 + clamped * 2 * 180);
  const g = clamped < 0.5 ? Math.round(130 + clamped * 2 * 80) : Math.round(210 - (clamped - 0.5) * 2 * 140);
  const b = clamped < 0.5 ? Math.round(246 - clamped * 2 * 180) : 68;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function Heatmap() {
  const liveHeatmapPoints = useDetectionStore((s) => s.liveHeatmapPoints);
  const backendHeatmap = useDetectionStore((s) => s.backendHeatmap);
  const setBackendHeatmap = useDetectionStore((s) => s.setBackendHeatmap);
  const clearLiveHeatmap = useDetectionStore((s) => s.clearLiveHeatmap);
  const healthStatus = useConnectionStore((s) => s.healthStatus);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sourceMode, setSourceMode] = useState<'backend' | 'live'>('live');
  const [intensity, setIntensity] = useState(0.75);
  const [fromIso, setFromIso] = useState('');
  const [toIso, setToIso] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFetchHeatmap = async () => {
    setLoading(true);
    setError(null);
    try {
      const hm = await getHeatmap({
        from: fromIso ? new Date(fromIso).toISOString() : undefined,
        to: toIso ? new Date(toIso).toISOString() : undefined,
      });
      setBackendHeatmap(hm);
      setSourceMode('backend');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch GET /api/heatmap.');
    } finally {
      setLoading(false);
    }
  };

  const hasBackendData = backendHeatmap !== null && backendHeatmap.cells.length > 0;
  const hasLiveData = liveHeatmapPoints.length > 0;
  const hasAnyData = sourceMode === 'backend' ? hasBackendData : hasLiveData;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (sourceMode === 'backend' && backendHeatmap && backendHeatmap.cells.length > 0) {
      const { grid_width, grid_height, cells } = backendHeatmap;
      const maxVal = Math.max(1, ...cells);
      const cellW = w / grid_width;
      const cellH = h / grid_height;

      for (let row = 0; row < grid_height; row++) {
        for (let col = 0; col < grid_width; col++) {
          const val = cells[row * grid_width + col] ?? 0;
          if (val <= 0) continue;
          const norm = val / maxVal;
          ctx.fillStyle = heatColor(norm, norm * intensity);
          ctx.fillRect(col * cellW, row * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    } else if (sourceMode === 'live' && liveHeatmapPoints.length > 0) {
      for (const pt of liveHeatmapPoints) {
        const px = pt.x * w;
        const py = pt.y * h;
        const grad = ctx.createRadialGradient(px, py, 2, px, py, 26);
        grad.addColorStop(0, `rgba(239, 68, 68, ${0.35 * intensity})`);
        grad.addColorStop(0.5, `rgba(245, 158, 11, ${0.2 * intensity})`);
        grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, 26, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [backendHeatmap, intensity, liveHeatmapPoints, sourceMode]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Movement Heatmap"
        description="Spatial occupancy density rendered from backend GET /api/heatmap grids or accumulated live track coordinates."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                clearLiveHeatmap();
                setBackendHeatmap(null);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Heatmap
            </Button>
            <ActionTooltipButton
              type="button"
              size="sm"
              disabled={healthStatus !== 'connected' || loading}
              disabledReason="Backend must be connected to fetch GET /api/heatmap"
              onClick={() => void handleFetchHeatmap()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Load Backend Heatmap
            </ActionTooltipButton>
          </>
        }
      />

      <CapabilityBanner capability="heatmap" label="Movement Heatmap" />

      {error && (
        <ErrorState
          title="Heatmap load error"
          message={error}
          onRetry={() => void handleFetchHeatmap()}
        />
      )}

      <Card>
        <CardHeader className="py-3">
          <CardTitle>Filters &amp; Rendering Controls</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="hm-source" className="text-xs font-medium text-secondary">
              Data Source
            </label>
            <Select
              id="hm-source"
              value={sourceMode}
              onChange={(e) => setSourceMode(e.target.value as 'backend' | 'live')}
            >
              <option value="live">Live Track Coordinates ({liveHeatmapPoints.length} pts)</option>
              <option value="backend">Backend Grid (GET /api/heatmap)</option>
            </Select>
          </div>

          <div className="space-y-1">
            <label htmlFor="hm-from" className="text-xs font-medium text-secondary">
              From (Local Time)
            </label>
            <Input
              id="hm-from"
              type="datetime-local"
              value={fromIso}
              onChange={(e) => setFromIso(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="hm-to" className="text-xs font-medium text-secondary">
              To (Local Time)
            </label>
            <Input
              id="hm-to"
              type="datetime-local"
              value={toIso}
              onChange={(e) => setToIso(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="hm-intensity" className="text-xs font-medium text-secondary">
              Intensity ({Math.round(intensity * 100)}%)
            </label>
            <input
              id="hm-intensity"
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full accent-accent"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3 flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-accent" />
            Spatial Density Canvas
          </CardTitle>
          <div className="flex items-center gap-2 text-[11px] text-muted">
            <span>Low</span>
            <div className="h-2.5 w-24 rounded-full bg-gradient-to-r from-accent via-status-warn to-status-danger" />
            <span>High</span>
          </div>
        </CardHeader>
        <CardContent>
          {!hasAnyData ? (
            <EmptyState
              title="No heatmap data available"
              description={
                sourceMode === 'live'
                  ? 'Live track coordinates accumulate only when FrameResult tracks arrive from the backend.'
                  : 'Click "Load Backend Heatmap" when connected to fetch GET /api/heatmap.'
              }
            />
          ) : (
            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-black">
              <canvas
                ref={canvasRef}
                width={960}
                height={540}
                className="h-full w-full object-contain"
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
