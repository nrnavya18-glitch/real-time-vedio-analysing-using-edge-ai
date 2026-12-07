import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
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

export function App() {
  return (
    <TooltipProvider delayDuration={200}>
      <BrowserRouter>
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
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  );
}

export default App;
