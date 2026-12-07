import { z } from 'zod';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useConnectionStore } from '@/store/useConnectionStore';

export class ApiError extends Error {
  readonly status: number | null;
  readonly isNetworkError: boolean;
  readonly isValidationError: boolean;
  readonly isTimeout: boolean;

  constructor(
    message: string,
    options?: {
      status?: number | null;
      isNetworkError?: boolean;
      isValidationError?: boolean;
      isTimeout?: boolean;
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options?.status ?? null;
    this.isNetworkError = options?.isNetworkError ?? false;
    this.isValidationError = options?.isValidationError ?? false;
    this.isTimeout = options?.isTimeout ?? false;
  }
}

export function getNormalizedBackendUrl(): string {
  const raw = useSettingsStore.getState().backendUrl.trim();
  return raw.replace(/\/+$/, '');
}

export function buildWsUrl(path: string): string | null {
  const base = getNormalizedBackendUrl();
  if (!base) return null;
  try {
    const parsed = new URL(base);
    parsed.protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    parsed.pathname = `${parsed.pathname.replace(/\/+$/, '')}${path}`;
    return parsed.toString();
  } catch {
    return null;
  }
}

export interface RequestOptions<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  schema: z.ZodType<T>;
  endpointKey?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export async function apiRequest<T>({
  method = 'GET',
  path,
  body,
  schema,
  endpointKey,
  timeoutMs = 5000,
  signal,
}: RequestOptions<T>): Promise<T> {
  const baseUrl = getNormalizedBackendUrl();
  if (!baseUrl) {
    const err = new ApiError('Backend URL is not configured.', { isNetworkError: true });
    if (endpointKey) useConnectionStore.getState().markEndpointProbe(endpointKey, 'Failed', err.message);
    throw err;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `HTTP ${response.status} ${response.statusText}`.trim();
      try {
        const text = await response.text();
        if (text) {
          const maybeJson = JSON.parse(text) as { detail?: unknown; message?: unknown };
          if (typeof maybeJson.detail === 'string') detail = maybeJson.detail;
          else if (typeof maybeJson.message === 'string') detail = maybeJson.message;
        }
      } catch {
        // Ignore non-JSON error body
      }
      const err = new ApiError(detail, { status: response.status });
      if (endpointKey) useConnectionStore.getState().markEndpointProbe(endpointKey, 'Failed', err.message);
      throw err;
    }

    const json: unknown = await response.json();
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      const summary = parsed.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
        .join('; ');
      useConnectionStore.getState().recordInvalidPayload(path, summary);
      const err = new ApiError(`Invalid payload from ${path}: ${summary}`, {
        status: response.status,
        isValidationError: true,
      });
      if (endpointKey) useConnectionStore.getState().markEndpointProbe(endpointKey, 'Failed', err.message);
      throw err;
    }

    if (endpointKey) {
      useConnectionStore.getState().markEndpointProbe(endpointKey, 'Reachable', null);
    }
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      const err = new ApiError(`Request to ${path} timed out or was aborted.`, {
        isTimeout: true,
        isNetworkError: true,
      });
      if (endpointKey) useConnectionStore.getState().markEndpointProbe(endpointKey, 'Failed', err.message);
      throw err;
    }
    const err = new ApiError(
      error instanceof Error ? `Network error: ${error.message}` : 'Backend unreachable.',
      { isNetworkError: true }
    );
    if (endpointKey) useConnectionStore.getState().markEndpointProbe(endpointKey, 'Failed', err.message);
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
