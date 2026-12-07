import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type PreferredResolution = '640x480' | '1280x720' | '1920x1080';
export type FrameWidthOption = 320 | 480 | 640 | 960;

export interface OverlayPreferences {
  boxes: boolean;
  labels: boolean;
  ids: boolean;
  trails: boolean;
  zones: boolean;
}

export interface SettingsState {
  backendUrl: string;
  operatorName: string;
  theme: 'dark' | 'light';
  selectedDeviceId: string | null;
  preferredResolution: PreferredResolution;
  confidenceThreshold: number;
  anomalySensitivity: number;
  crowdThreshold: number;
  loiteringSeconds: number;
  sendFps: number;
  frameWidth: FrameWidthOption;
  overlay: OverlayPreferences;
  faceBlur: boolean;
  retentionDays: number;
  evidenceStorageEnabled: boolean;
  notificationsEnabled: boolean;

  setBackendUrl: (url: string) => void;
  setOperatorName: (name: string) => void;
  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  setSelectedDeviceId: (deviceId: string | null) => void;
  setPreferredResolution: (res: PreferredResolution) => void;
  updateAiSettings: (partial: Partial<Pick<
    SettingsState,
    | 'confidenceThreshold'
    | 'anomalySensitivity'
    | 'crowdThreshold'
    | 'loiteringSeconds'
    | 'sendFps'
    | 'frameWidth'
  >>) => void;
  setOverlayPref: (key: keyof OverlayPreferences, value: boolean) => void;
  updatePrivacySettings: (partial: Partial<Pick<
    SettingsState,
    'faceBlur' | 'retentionDays' | 'evidenceStorageEnabled'
  >>) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  resetDefaults: () => void;
}

const DEFAULT_SETTINGS = {
  backendUrl: 'http://localhost:8000',
  operatorName: 'Operator',
  theme: 'dark' as const,
  selectedDeviceId: null as string | null,
  preferredResolution: '1280x720' as PreferredResolution,
  confidenceThreshold: 0.5,
  anomalySensitivity: 0.6,
  crowdThreshold: 5,
  loiteringSeconds: 15,
  sendFps: 10,
  frameWidth: 640 as FrameWidthOption,
  overlay: {
    boxes: true,
    labels: true,
    ids: true,
    trails: true,
    zones: true,
  },
  faceBlur: false,
  retentionDays: 7,
  evidenceStorageEnabled: false,
  notificationsEnabled: true,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,

      setBackendUrl: (url) => set({ backendUrl: url.trim() }),
      setOperatorName: (name) => set({ operatorName: name.trim() || 'Operator' }),
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
      setTheme: (theme) => set({ theme }),
      setSelectedDeviceId: (selectedDeviceId) => set({ selectedDeviceId }),
      setPreferredResolution: (preferredResolution) => set({ preferredResolution }),
      updateAiSettings: (partial) => set((state) => ({ ...state, ...partial })),
      setOverlayPref: (key, value) =>
        set((state) => ({
          overlay: { ...state.overlay, [key]: value },
        })),
      updatePrivacySettings: (partial) => set((state) => ({ ...state, ...partial })),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      resetDefaults: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: 'edgeai_settings_v1',
      version: 1,
    }
  )
);
