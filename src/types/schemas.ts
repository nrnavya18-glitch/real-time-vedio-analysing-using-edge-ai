import { z } from 'zod';

export const IsoTimestampSchema = z.string().refine(
  (val) => !Number.isNaN(Date.parse(val)),
  { message: 'Expected valid ISO-8601 UTC timestamp' }
);

export const BBoxSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  w: z.number().finite().nonnegative(),
  h: z.number().finite().nonnegative(),
});

export const DetectionSchema = z.object({
  class_id: z.number().int(),
  label: z.string().min(1),
  category: z.enum(['person', 'object']),
  confidence: z.number().min(0).max(1),
  bbox: BBoxSchema,
  track_id: z.number().int().nullable().optional(),
});

export const TrailPointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  t: IsoTimestampSchema,
});

export const TrackSchema = z.object({
  track_id: z.number().int(),
  bbox: BBoxSchema,
  confidence: z.number().min(0).max(1).optional(),
  state: z.string().min(1),
  first_seen_at: IsoTimestampSchema,
  last_seen_at: IsoTimestampSchema,
  trail: z.array(TrailPointSchema),
});

export const FrameResultSchema = z.object({
  type: z.literal('frame_result'),
  frame_id: z.number().int().nonnegative(),
  frame_width: z.number().positive(),
  frame_height: z.number().positive(),
  captured_at: IsoTimestampSchema,
  processed_at: IsoTimestampSchema,
  inference_ms: z.number().nonnegative().optional(),
  detections: z.array(DetectionSchema),
  tracks: z.array(TrackSchema).optional(),
  crowd_count: z.number().int().nonnegative().optional(),
});

export const AlertCategorySchema = z.enum(['intrusion', 'fall', 'anomaly', 'crowd']);
export const AlertSeveritySchema = z.enum(['low', 'medium', 'high', 'critical']);
export const AlertSourceSchema = z.enum(['rule', 'ml', 'hybrid', 'system']);
export const AlertStatusSchema = z.enum(['new', 'acknowledged']);

export const AlertSchema = z.object({
  id: z.string().min(1),
  category: AlertCategorySchema,
  severity: AlertSeveritySchema,
  timestamp: IsoTimestampSchema,
  description: z.string().min(1),
  source: AlertSourceSchema,
  track_id: z.number().int().nullable().optional(),
  zone_id: z.string().nullable().optional(),
  score: z.number().finite().optional(),
  confidence: z.number().min(0).max(1).optional(),
  evidence: z
    .object({
      snapshot_url: z.string().optional(),
      notes: z.string().optional(),
    })
    .optional(),
  status: AlertStatusSchema,
  requires_review: z.boolean(),
});

export const NormalizedPointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const ZoneAlertConditionSchema = z.object({
  trigger: z.enum(['enter', 'dwell', 'exit']),
  dwell_seconds: z.number().nonnegative().optional(),
});

export const ZoneSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.string().min(1),
  active: z.boolean(),
  polygon: z.array(NormalizedPointSchema).min(3),
  alert_condition: ZoneAlertConditionSchema,
});

export const SystemMetricsSchema = z.object({
  timestamp: IsoTimestampSchema,
  cpu_percent: z.number().min(0).max(100).optional(),
  ram_percent: z.number().min(0).max(100).optional(),
  ram_used_mb: z.number().nonnegative().optional(),
  backend_fps: z.number().nonnegative().optional(),
  avg_latency_ms: z.number().nonnegative().optional(),
});

export const HealthSchema = z.object({
  status: z.string().min(1),
  version: z.string().optional(),
  capabilities: z.array(z.string()),
  timestamp: IsoTimestampSchema,
});

export const HeatmapSchema = z.object({
  grid_width: z.number().int().positive(),
  grid_height: z.number().int().positive(),
  cells: z.array(z.number().nonnegative()),
  from: IsoTimestampSchema,
  to: IsoTimestampSchema,
});

export const CameraSessionResponseSchema = z.object({
  status: z.string(),
  session_id: z.string().optional(),
  message: z.string().optional(),
  timestamp: IsoTimestampSchema.optional(),
});

export const BackendCameraItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string().optional(),
});

export const VideoUploadResponseSchema = z.object({
  video_id: z.string().min(1),
  status: z.string(),
  filename: z.string().optional(),
});

export const VideoJobStatusSchema = z.object({
  video_id: z.string().min(1),
  status: z.string(),
  progress: z.number().min(0).max(100).optional(),
  processed_frames: z.number().int().nonnegative().optional(),
  total_frames: z.number().int().nonnegative().optional(),
  detections_count: z.number().int().nonnegative().optional(),
  error: z.string().optional(),
  completed_at: IsoTimestampSchema.optional(),
});

export const AnalyticsPointSchema = z.object({
  timestamp: IsoTimestampSchema,
  human_count: z.number().int().nonnegative().optional(),
  object_count: z.number().int().nonnegative().optional(),
  crowd_count: z.number().int().nonnegative().optional(),
  anomaly_count: z.number().int().nonnegative().optional(),
  backend_fps: z.number().nonnegative().optional(),
  avg_latency_ms: z.number().nonnegative().optional(),
  cpu_percent: z.number().min(0).max(100).optional(),
  ram_percent: z.number().min(0).max(100).optional(),
});

export const AnalyticsResponseSchema = z.object({
  from: IsoTimestampSchema,
  to: IsoTimestampSchema,
  points: z.array(AnalyticsPointSchema),
});

export const BackendSettingsSchema = z.object({
  confidence_threshold: z.number().min(0.05).max(1).optional(),
  anomaly_sensitivity: z.number().min(0).max(1).optional(),
  crowd_threshold: z.number().int().min(1).optional(),
  loitering_seconds: z.number().int().min(1).optional(),
  face_blur: z.boolean().optional(),
  retention_days: z.number().int().min(1).optional(),
  evidence_storage_enabled: z.boolean().optional(),
});

export const WsAnalyticsMessageSchema = z.object({
  type: z.literal('analytics_update'),
  timestamp: IsoTimestampSchema,
  human_count: z.number().int().nonnegative().optional(),
  object_count: z.number().int().nonnegative().optional(),
  crowd_count: z.number().int().nonnegative().optional(),
  anomaly_count: z.number().int().nonnegative().optional(),
});

export const WsMonitoringMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('metrics'),
    data: SystemMetricsSchema,
  }),
  z.object({
    type: z.literal('alert'),
    data: AlertSchema,
  }),
]);

export type BBox = z.infer<typeof BBoxSchema>;
export type Detection = z.infer<typeof DetectionSchema>;
export type TrailPoint = z.infer<typeof TrailPointSchema>;
export type Track = z.infer<typeof TrackSchema>;
export type FrameResult = z.infer<typeof FrameResultSchema>;
export type AlertCategory = z.infer<typeof AlertCategorySchema>;
export type AlertSeverity = z.infer<typeof AlertSeveritySchema>;
export type AlertSource = z.infer<typeof AlertSourceSchema>;
export type AlertStatus = z.infer<typeof AlertStatusSchema>;
export type Alert = z.infer<typeof AlertSchema>;
export type NormalizedPoint = z.infer<typeof NormalizedPointSchema>;
export type ZoneAlertCondition = z.infer<typeof ZoneAlertConditionSchema>;
export type Zone = z.infer<typeof ZoneSchema>;
export type SystemMetrics = z.infer<typeof SystemMetricsSchema>;
export type Health = z.infer<typeof HealthSchema>;
export type Heatmap = z.infer<typeof HeatmapSchema>;
export type CameraSessionResponse = z.infer<typeof CameraSessionResponseSchema>;
export type BackendCameraItem = z.infer<typeof BackendCameraItemSchema>;
export type VideoUploadResponse = z.infer<typeof VideoUploadResponseSchema>;
export type VideoJobStatus = z.infer<typeof VideoJobStatusSchema>;
export type AnalyticsPoint = z.infer<typeof AnalyticsPointSchema>;
export type AnalyticsResponse = z.infer<typeof AnalyticsResponseSchema>;
export type BackendSettings = z.infer<typeof BackendSettingsSchema>;

export type DataSourceKind = 'Backend' | 'Browser' | 'User setting';

export type CapabilityName =
  | 'person_detection'
  | 'object_detection'
  | 'tracking'
  | 'zones'
  | 'anomaly'
  | 'fall'
  | 'heatmap'
  | 'metrics'
  | 'crowd';

export interface InvalidPayloadRecord {
  id: string;
  channel: string;
  timestamp: string;
  summary: string;
}

export type EndpointProbeState =
  | 'Not probed'
  | 'Reachable'
  | 'Failed'
  | 'Capability not reported';

export interface EndpointIntegrationEntry {
  key: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'WS';
  path: string;
  description: string;
  probeState: EndpointProbeState;
  lastCheckedAt: string | null;
  lastError: string | null;
  statusLabel: 'Frontend implemented' | 'Backend integration pending' | 'Verified with real backend';
}
