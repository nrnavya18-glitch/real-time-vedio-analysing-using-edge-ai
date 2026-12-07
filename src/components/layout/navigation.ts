import {
  Activity,
  AlertTriangle,
  BarChart3,
  Box,
  Camera,
  FileSpreadsheet,
  Flame,
  LayoutDashboard,
  MapPin,
  PersonStanding,
  Route,
  Settings,
  ShieldAlert,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  path: string;
  label: string;
  title: string;
  icon: LucideIcon;
  capability?: string;
}

export interface NavGroup {
  group: 'OVERVIEW' | 'MONITORING' | 'INTELLIGENT ANALYSIS' | 'MANAGEMENT';
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    group: 'OVERVIEW',
    items: [
      {
        path: '/',
        label: 'Dashboard',
        title: 'Operations Dashboard',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    group: 'MONITORING',
    items: [
      {
        path: '/live-camera',
        label: 'Live Camera',
        title: 'Live Camera & Ingestion',
        icon: Camera,
      },
      {
        path: '/human-detection',
        label: 'Human Detection',
        title: 'Human Detection',
        icon: Users,
        capability: 'person_detection',
      },
      {
        path: '/object-detection',
        label: 'Object Detection',
        title: 'Object Detection',
        icon: Box,
        capability: 'object_detection',
      },
      {
        path: '/person-tracking',
        label: 'Person Tracking',
        title: 'Person Tracking',
        icon: Route,
        capability: 'tracking',
      },
    ],
  },
  {
    group: 'INTELLIGENT ANALYSIS',
    items: [
      {
        path: '/crowd-monitoring',
        label: 'Crowd Monitoring',
        title: 'Crowd Monitoring',
        icon: Users,
        capability: 'crowd',
      },
      {
        path: '/restricted-areas',
        label: 'Restricted Areas',
        title: 'Restricted Areas & Zones',
        icon: MapPin,
        capability: 'zones',
      },
      {
        path: '/anomaly-detection',
        label: 'Unusual Movement Detection',
        title: 'Unusual Movement Detection',
        icon: Activity,
        capability: 'anomaly',
      },
      {
        path: '/fall-detection',
        label: 'Fall Detection',
        title: 'Fall Detection',
        icon: PersonStanding,
        capability: 'fall',
      },
      {
        path: '/heatmap',
        label: 'Movement Heatmap',
        title: 'Movement Heatmap',
        icon: Flame,
        capability: 'heatmap',
      },
    ],
  },
  {
    group: 'MANAGEMENT',
    items: [
      {
        path: '/alerts',
        label: 'Alert History',
        title: 'Alert History',
        icon: ShieldAlert,
      },
      {
        path: '/analytics',
        label: 'Analytics',
        title: 'Analytics & Telemetry',
        icon: BarChart3,
      },
      {
        path: '/reports',
        label: 'Reports',
        title: 'Event Reports & Export',
        icon: FileSpreadsheet,
      },
      {
        path: '/settings',
        label: 'Settings',
        title: 'System Settings & Diagnostics',
        icon: Settings,
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function findNavItemByPath(pathname: string): NavItem {
  return (
    ALL_NAV_ITEMS.find((item) => item.path === pathname) ?? {
      path: pathname,
      label: 'Operations Console',
      title: 'Operations Console',
      icon: AlertTriangle,
    }
  );
}
