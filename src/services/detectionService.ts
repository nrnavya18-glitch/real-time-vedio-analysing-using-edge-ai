import { z } from 'zod';
import { apiRequest } from './api';
import { DetectionSchema, type Detection } from '@/types/schemas';

export async function getDetections(signal?: AbortSignal): Promise<Detection[]> {
  return apiRequest({
    method: 'GET',
    path: '/api/detections',
    schema: z.array(DetectionSchema),
    endpointKey: 'detections',
    signal,
  });
}
