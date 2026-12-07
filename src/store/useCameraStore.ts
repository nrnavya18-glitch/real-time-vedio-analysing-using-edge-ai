import { create } from 'zustand';

export type CameraStatus = 'off' | 'requesting' | 'active' | 'paused' | 'error';
export type AnalysisSessionStatus = 'idle' | 'starting' | 'active' | 'stopping' | 'error';

export interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

export interface StreamFacts {
  width: number | null;
  height: number | null;
  frameRate: number | null;
  deviceId: string | null;
  label: string | null;
}

export interface CameraErrorInfo {
  code: string;
  message: string;
}

export interface CameraState {
  status: CameraStatus;
  devices: CameraDeviceOption[];
  labelsAvailable: boolean;
  streamFacts: StreamFacts | null;
  renderFps: number | null;
  error: CameraErrorInfo | null;

  analysisStatus: AnalysisSessionStatus;
  analysisSessionId: string | null;
  analysisError: string | null;
  framesSent: number;
  frameTimeouts: number;

  setStatus: (status: CameraStatus) => void;
  setDevices: (devices: CameraDeviceOption[], labelsAvailable: boolean) => void;
  setStreamFacts: (facts: StreamFacts | null) => void;
  setRenderFps: (fps: number | null) => void;
  setError: (error: CameraErrorInfo | null) => void;
  setAnalysisStatus: (status: AnalysisSessionStatus, sessionId?: string | null, error?: string | null) => void;
  incrementFramesSent: () => void;
  incrementFrameTimeouts: () => void;
  resetStreamingCounters: () => void;
}

export const useCameraStore = create<CameraState>((set) => ({
  status: 'off',
  devices: [],
  labelsAvailable: false,
  streamFacts: null,
  renderFps: null,
  error: null,

  analysisStatus: 'idle',
  analysisSessionId: null,
  analysisError: null,
  framesSent: 0,
  frameTimeouts: 0,

  setStatus: (status) => set({ status }),
  setDevices: (devices, labelsAvailable) => set({ devices, labelsAvailable }),
  setStreamFacts: (streamFacts) => set({ streamFacts }),
  setRenderFps: (renderFps) => set({ renderFps }),
  setError: (error) => set({ error }),
  setAnalysisStatus: (analysisStatus, sessionId = null, error = null) =>
    set({
      analysisStatus,
      analysisSessionId: sessionId,
      analysisError: error,
    }),
  incrementFramesSent: () => set((state) => ({ framesSent: state.framesSent + 1 })),
  incrementFrameTimeouts: () => set((state) => ({ frameTimeouts: state.frameTimeouts + 1 })),
  resetStreamingCounters: () => set({ framesSent: 0, frameTimeouts: 0 }),
}));
