import { z } from 'zod';
import {
  apiRequest,
  ApiError,
  getNormalizedBackendUrl,
} from './api';
import {
  BackendCameraItemSchema,
  CameraSessionResponseSchema,
  VideoJobStatusSchema,
  VideoUploadResponseSchema,
  type BackendCameraItem,
  type CameraSessionResponse,
  type VideoJobStatus,
  type VideoUploadResponse,
} from '@/types/schemas';
import { useConnectionStore } from '@/store/useConnectionStore';

export async function getBackendCameras(signal?: AbortSignal): Promise<BackendCameraItem[]> {
  return apiRequest({
    method: 'GET',
    path: '/api/cameras',
    schema: z.array(BackendCameraItemSchema),
    endpointKey: 'cameras',
    signal,
  });
}

export async function startBackendAnalysisSession(payload: {
  source: 'browser_webcam';
  device_label?: string | null;
  frame_width: number;
  send_fps: number;
}): Promise<CameraSessionResponse> {
  return apiRequest({
    method: 'POST',
    path: '/api/camera/start',
    body: payload,
    schema: CameraSessionResponseSchema,
    endpointKey: 'camera_start',
  });
}

export async function stopBackendAnalysisSession(): Promise<CameraSessionResponse> {
  return apiRequest({
    method: 'POST',
    path: '/api/camera/stop',
    body: {},
    schema: CameraSessionResponseSchema,
    endpointKey: 'camera_stop',
  });
}

export function uploadVideoFile(
  file: File,
  onProgress: (percent: number) => void
): { promise: Promise<VideoUploadResponse>; abort: () => void } {
  const baseUrl = getNormalizedBackendUrl();
  const xhr = new XMLHttpRequest();

  const promise = new Promise<VideoUploadResponse>((resolve, reject) => {
    if (!baseUrl) {
      const err = new ApiError('Backend URL is not configured.', { isNetworkError: true });
      useConnectionStore.getState().markEndpointProbe('video_upload', 'Failed', err.message);
      reject(err);
      return;
    }

    xhr.open('POST', `${baseUrl}/api/video/upload`, true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        const err = new ApiError(`Upload failed: HTTP ${xhr.status}`, { status: xhr.status });
        useConnectionStore.getState().markEndpointProbe('video_upload', 'Failed', err.message);
        reject(err);
        return;
      }

      try {
        const raw: unknown = JSON.parse(xhr.responseText);
        const parsed = VideoUploadResponseSchema.safeParse(raw);
        if (!parsed.success) {
          const summary = parsed.error.issues.map((i) => i.message).join('; ');
          useConnectionStore.getState().recordInvalidPayload('/api/video/upload', summary);
          const err = new ApiError(`Invalid upload response: ${summary}`, {
            isValidationError: true,
          });
          useConnectionStore.getState().markEndpointProbe('video_upload', 'Failed', err.message);
          reject(err);
          return;
        }
        useConnectionStore.getState().markEndpointProbe('video_upload', 'Reachable', null);
        resolve(parsed.data);
      } catch {
        const err = new ApiError('Invalid JSON response from /api/video/upload', {
          isValidationError: true,
        });
        useConnectionStore.getState().markEndpointProbe('video_upload', 'Failed', err.message);
        reject(err);
      }
    };

    xhr.onerror = () => {
      const err = new ApiError('Network error while uploading video to backend.', {
        isNetworkError: true,
      });
      useConnectionStore.getState().markEndpointProbe('video_upload', 'Failed', err.message);
      reject(err);
    };

    xhr.onabort = () => {
      reject(new ApiError('Video upload cancelled.', { isNetworkError: true }));
    };

    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });

  return {
    promise,
    abort: () => xhr.abort(),
  };
}

export async function getVideoJobStatus(videoId: string, signal?: AbortSignal): Promise<VideoJobStatus> {
  return apiRequest({
    method: 'GET',
    path: `/api/video/${encodeURIComponent(videoId)}/status`,
    schema: VideoJobStatusSchema,
    endpointKey: 'video_status',
    signal,
  });
}
