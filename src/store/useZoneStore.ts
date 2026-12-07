import { create } from 'zustand';
import type { Zone } from '@/types/schemas';

export interface ZoneItem extends Zone {
  unsavedDraft?: boolean;
}

export interface ZoneState {
  zones: ZoneItem[];
  loading: boolean;
  error: string | null;
  syncedWithBackend: boolean;
  lastSyncedAt: string | null;

  setBackendZones: (zones: Zone[]) => void;
  addOrUpdateLocalZone: (zone: ZoneItem) => void;
  removeLocalZone: (id: string) => void;
  markZoneSynced: (tempId: string, saved: Zone) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useZoneStore = create<ZoneState>((set) => ({
  zones: [],
  loading: false,
  error: null,
  syncedWithBackend: false,
  lastSyncedAt: null,

  setBackendZones: (backendZones) =>
    set((state) => {
      const drafts = state.zones.filter((z) => z.unsavedDraft);
      const merged = [
        ...backendZones.map((z) => ({ ...z, unsavedDraft: false })),
        ...drafts.filter((d) => !backendZones.some((b) => b.id === d.id)),
      ];
      return {
        zones: merged,
        syncedWithBackend: true,
        lastSyncedAt: new Date().toISOString(),
        error: null,
      };
    }),

  addOrUpdateLocalZone: (zone) =>
    set((state) => {
      const exists = state.zones.some((z) => z.id === zone.id);
      const nextZones = exists
        ? state.zones.map((z) => (z.id === zone.id ? zone : z))
        : [...state.zones, zone];
      return { zones: nextZones };
    }),

  removeLocalZone: (id) =>
    set((state) => ({
      zones: state.zones.filter((z) => z.id !== id),
    })),

  markZoneSynced: (tempId, saved) =>
    set((state) => ({
      zones: state.zones.map((z) =>
        z.id === tempId || z.id === saved.id ? { ...saved, unsavedDraft: false } : z
      ),
      lastSyncedAt: new Date().toISOString(),
    })),

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
}));
