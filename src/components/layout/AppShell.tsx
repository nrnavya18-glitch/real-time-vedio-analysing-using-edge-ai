import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useBackendStatus } from '@/hooks/useBackendStatus';
import { useBackendStreams } from '@/hooks/useBackendStreams';
import { useDetectionStore } from '@/store/useDetectionStore';

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const theme = useSettingsStore((s) => s.theme);
  const refreshAiActiveStatus = useDetectionStore((s) => s.refreshAiActiveStatus);

  useBackendStatus();
  useBackendStreams();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
  }, [theme]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      refreshAiActiveStatus();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [refreshAiActiveStatus]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas text-foreground">
      <Sidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-4 md:p-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
