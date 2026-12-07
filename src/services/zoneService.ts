import { z } from 'zod';
import { apiRequest } from './api';
import { ZoneSchema, type Zone } from '@/types/schemas';

export async function getZones(signal?: AbortSignal): Promise<Zone[]> {
  return apiRequest({
    method: 'GET',
    path: '/api/zones',
    schema: z.array(ZoneSchema),
    endpointKey: 'zones_get',
    signal,
  });
}

export async function createRestrictedZone(
  zone: Omit<Zone, 'id'>
): Promise<Zone> {
  return apiRequest({
    method: 'POST',
    path: '/api/restricted-zones',
    body: zone,
    schema: ZoneSchema,
    endpointKey: 'zones_post',
  });
}

export async function updateZone(id: string, zone: Zone): Promise<Zone> {
  return apiRequest({
    method: 'PUT',
    path: `/api/zones/${encodeURIComponent(id)}`,
    body: zone,
    schema: ZoneSchema,
    endpointKey: 'zones_put',
  });
}

export async function deleteZone(id: string): Promise<{ deleted?: boolean }> {
  return apiRequest({
    method: 'DELETE',
    path: `/api/zones/${encodeURIComponent(id)}`,
    schema: z.object({ deleted: z.boolean().optional() }),
    endpointKey: 'zones_del',
  });
}
