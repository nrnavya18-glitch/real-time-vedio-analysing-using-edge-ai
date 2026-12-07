import { apiRequest } from './api';
import {
  AnalyticsResponseSchema,
  BackendSettingsSchema,
  HealthSchema,
  HeatmapSchema,
  type AnalyticsResponse,
  type BackendSettings,
  type Health,
  type Heatmap,
} from '@/types/schemas';

export async function getHealth(signal?: AbortSignal): Promise<Health> {
  return apiRequest({
    method: 'GET',
    path: '/api/health',
    schema: HealthSchema,
    endpointKey: 'health',
    timeoutMs: 3500,
    signal,
  });
}

export async function getHeatmap(
  params: { from?: string; to?: string } = {},
  signal?: AbortSignal
): Promise<Heatmap> {
  const qs = new URLSearchParams();
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  const query = qs.toString();
  return apiRequest({
    method: 'GET',
    path: `/api/heatmap${query ? `?${query}` : ''}`,
    schema: HeatmapSchema,
    endpointKey: 'heatmap',
    signal,
  });
}

export async function getAnalytics(
  params: { from?: string; to?: string } = {},
  signal?: AbortSignal
): Promise<AnalyticsResponse> {
  const qs = new URLSearchParams();
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  const query = qs.toString();
  return apiRequest({
    method: 'GET',
    path: `/api/analytics${query ? `?${query}` : ''}`,
    schema: AnalyticsResponseSchema,
    endpointKey: 'analytics',
    signal,
  });
}

export async function getBackendSettings(signal?: AbortSignal): Promise<BackendSettings> {
  return apiRequest({
    method: 'GET',
    path: '/api/settings',
    schema: BackendSettingsSchema,
    endpointKey: 'settings_get',
    signal,
  });
}

export async function updateBackendSettings(
  payload: BackendSettings
): Promise<BackendSettings> {
  return apiRequest({
    method: 'PUT',
    path: '/api/settings',
    body: payload,
    schema: BackendSettingsSchema,
    endpointKey: 'settings_put',
  });
}
