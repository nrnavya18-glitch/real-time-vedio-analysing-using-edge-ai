import { ServerOff } from 'lucide-react';
import { useConnectionStore } from '@/store/useConnectionStore';
import { StatusBadge } from './StatusBadge';

interface CapabilityBannerProps {
  capability: string;
  label: string;
}

export function CapabilityBanner({ capability, label }: CapabilityBannerProps) {
  const healthStatus = useConnectionStore((s) => s.healthStatus);
  const capabilities = useConnectionStore((s) => s.capabilities);

  if (healthStatus !== 'connected') {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated/60 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-secondary">
          <ServerOff className="h-4 w-4 text-status-warn" />
          <span>
            Backend is disconnected. Live {label.toLowerCase()} requires a connected FastAPI backend.
          </span>
        </div>
        <StatusBadge tone="neutral" label="Disconnected" />
      </div>
    );
  }

  if (!capabilities.includes(capability)) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-status-warn/40 bg-status-warn-bg px-4 py-2.5 text-xs">
        <span className="text-foreground">
          Backend does not report this capability yet (<code className="font-mono">{capability}</code>).
        </span>
        <StatusBadge tone="warn" label="Capability missing" />
      </div>
    );
  }

  return null;
}
