import { useState } from 'react';
import { Bell, CheckCheck, Moon, Sun, Trash2, User } from 'lucide-react';
import { useLocation } from 'react-router';
import { findNavItemByPath } from './navigation';
import { StatusBadge, type StatusTone } from '@/components/common/StatusBadge';
import { useConnectionStore } from '@/store/useConnectionStore';
import { useCameraStore } from '@/store/useCameraStore';
import { useDetectionStore } from '@/store/useDetectionStore';
import { useAlertStore } from '@/store/useAlertStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { formatTimestamp } from '@/utils/format';

export function TopBar() {
  const location = useLocation();
  const page = findNavItemByPath(location.pathname);

  const healthStatus = useConnectionStore((s) => s.healthStatus);
  const wsStates = useConnectionStore((s) => s.wsStates);
  const cameraStatus = useCameraStore((s) => s.status);
  const aiActive = useDetectionStore((s) => s.aiActive);
  const notifications = useAlertStore((s) => s.notifications);
  const markAllNotificationsRead = useAlertStore((s) => s.markAllNotificationsRead);
  const clearNotifications = useAlertStore((s) => s.clearNotifications);

  const operatorName = useSettingsStore((s) => s.operatorName);
  const theme = useSettingsStore((s) => s.theme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);

  const [bellOpen, setBellOpen] = useState(false);

  const anyWsOpen =
    wsStates.video === 'open' ||
    wsStates.analytics === 'open' ||
    wsStates.monitoring === 'open';

  let backendLabel = 'Not connected';
  let backendTone: StatusTone = 'neutral';
  if (healthStatus === 'checking') {
    backendLabel = 'Checking';
    backendTone = 'info';
  } else if (healthStatus === 'connected' && anyWsOpen) {
    backendLabel = 'Connected';
    backendTone = 'ok';
  } else if (healthStatus === 'connected') {
    backendLabel = 'Health OK (WS closed)';
    backendTone = 'warn';
  }

  let cameraLabel = 'Camera off';
  let cameraTone: StatusTone = 'neutral';
  if (cameraStatus === 'requesting') {
    cameraLabel = 'Requesting';
    cameraTone = 'info';
  } else if (cameraStatus === 'active') {
    cameraLabel = 'Camera active';
    cameraTone = 'ok';
  } else if (cameraStatus === 'paused') {
    cameraLabel = 'Camera paused';
    cameraTone = 'warn';
  } else if (cameraStatus === 'error') {
    cameraLabel = 'Camera error';
    cameraTone = 'danger';
  }

  const aiLabel = aiActive ? 'AI Active' : 'Idle';
  const aiTone: StatusTone = aiActive ? 'ok' : 'neutral';

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur-xs">
      <div className="flex items-center gap-3 min-w-0">
        <h2 className="truncate text-sm font-semibold text-foreground">{page.title}</h2>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="hidden md:flex items-center gap-1.5" aria-label="System statuses">
          <span className="text-[11px] text-muted">Backend:</span>
          <StatusBadge tone={backendTone} label={backendLabel} />
          <span className="ml-1 text-[11px] text-muted">Camera:</span>
          <StatusBadge tone={cameraTone} label={cameraLabel} />
          <span className="ml-1 text-[11px] text-muted">AI:</span>
          <StatusBadge tone={aiTone} label={aiLabel} />
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setBellOpen((o) => !o)}
            aria-label="Notifications"
            className="relative flex h-8 w-8 items-center justify-center rounded-md border border-border bg-elevated text-secondary hover:bg-surface-hover hover:text-foreground"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-status-danger px-1 text-[10px] font-semibold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {bellOpen && (
            <div
              role="dialog"
              aria-label="Notifications panel"
              className="absolute right-0 mt-2 w-80 rounded-lg border border-border-strong bg-surface p-3 shadow-elevated z-50"
            >
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-xs font-semibold text-foreground">Notifications</span>
                {notifications.length > 0 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      title="Mark all read"
                      className="rounded p-1 text-muted hover:bg-elevated hover:text-foreground"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={clearNotifications}
                      title="Clear notifications"
                      className="rounded p-1 text-muted hover:bg-elevated hover:text-foreground"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-2 max-h-64 overflow-y-auto space-y-2">
                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted">
                    No notifications. Alerts will appear here only when received from the backend.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-md border border-border bg-elevated/70 p-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{n.title}</span>
                        <span className="font-mono text-[10px] text-muted">
                          {formatTimestamp(n.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-secondary">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-1.5 rounded-md border border-border bg-elevated px-2.5 py-1 text-xs text-secondary">
          <User className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
          <span>{operatorName}</span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-elevated text-secondary hover:bg-surface-hover hover:text-foreground"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
