import { z } from 'zod';
import { apiRequest } from './api';
import {
  AlertSchema,
  type Alert,
  type AlertCategory,
  type AlertSeverity,
  type AlertStatus,
} from '@/types/schemas';

export interface AlertsQuery {
  category?: AlertCategory;
  severity?: AlertSeverity;
  from?: string;
  to?: string;
  status?: AlertStatus;
}

export async function getAlerts(
  query: AlertsQuery = {},
  signal?: AbortSignal
): Promise<Alert[]> {
  const params = new URLSearchParams();
  if (query.category) params.set('category', query.category);
  if (query.severity) params.set('severity', query.severity);
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  if (query.status) params.set('status', query.status);

  const qs = params.toString();
  return apiRequest({
    method: 'GET',
    path: `/api/alerts${qs ? `?${qs}` : ''}`,
    schema: z.array(AlertSchema),
    endpointKey: 'alerts',
    signal,
  });
}

export async function acknowledgeAlert(alertId: string): Promise<Alert> {
  return apiRequest({
    method: 'POST',
    path: `/api/alerts/${encodeURIComponent(alertId)}/acknowledge`,
    body: {},
    schema: AlertSchema,
    endpointKey: 'alert_ack',
  });
}
