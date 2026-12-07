import { useEffect, useRef, useState } from 'react';
import { FileVideo, Loader2, Upload, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ActionTooltipButton } from '@/components/common/ActionTooltipButton';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { getVideoJobStatus, uploadVideoFile } from '@/services/cameraService';
import { useConnectionStore } from '@/store/useConnectionStore';
import { formatBytes } from '@/utils/format';
import type { VideoJobStatus } from '@/types/schemas';

const ACCEPTED_MIME_PREFIXES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska'];
const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB

export function VideoUploadPanel() {
  const healthStatus = useConnectionStore((s) => s.healthStatus);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<VideoJobStatus | null>(null);

  const abortUploadRef = useRef<(() => void) | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      abortUploadRef.current?.();
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!videoId) return;
    let active = true;
    const controller = new AbortController();

    const poll = async () => {
      try {
        const status = await getVideoJobStatus(videoId, controller.signal);
        if (!active) return;
        setJobStatus(status);
        setUploadError(null);
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        setUploadError(err instanceof Error ? err.message : 'Failed to poll video status.');
      }
    };

    void poll();
    const timer = window.setInterval(() => {
      if (jobStatus && ['completed', 'failed', 'error'].includes(jobStatus.status.toLowerCase())) {
        return;
      }
      void poll();
    }, 2000);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [videoId, jobStatus]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setValidationError(null);
    setUploadError(null);
    setJobStatus(null);
    setVideoId(null);
    setUploadProgress(null);

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validType =
      file.type.startsWith('video/') || ACCEPTED_MIME_PREFIXES.includes(file.type);
    if (!validType) {
      setValidationError('Unsupported file type. Select an MP4, WebM, MOV, AVI, or MKV video.');
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      setValidationError(`File exceeds 500 MB limit (${formatBytes(file.size)}).`);
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClear = () => {
    abortUploadRef.current?.();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSelectedFile(null);
    setValidationError(null);
    setUploadError(null);
    setUploadProgress(null);
    setUploading(false);
    setVideoId(null);
    setJobStatus(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);
    setJobStatus(null);
    setVideoId(null);

    const { promise, abort } = uploadVideoFile(selectedFile, (pct) => {
      setUploadProgress(pct);
    });
    abortUploadRef.current = abort;

    try {
      const res = await promise;
      setVideoId(res.video_id);
      setUploadProgress(100);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setUploading(false);
      abortUploadRef.current = null;
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between py-3">
        <CardTitle className="flex items-center gap-2">
          <FileVideo className="h-4 w-4 text-accent" />
          Recorded Video Upload &amp; Batch Analysis
        </CardTitle>
        {selectedFile && (
          <Button type="button" variant="ghost" size="sm" onClick={handleClear}>
            <X className="h-3.5 w-3.5" />
            Clear
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            aria-label="Select recorded video file"
            className="block text-xs text-secondary file:mr-3 file:rounded-md file:border file:border-border file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-foreground hover:file:bg-surface-hover"
          />

          <ActionTooltipButton
            type="button"
            size="sm"
            disabled={!selectedFile || uploading || healthStatus !== 'connected'}
            disabledReason={
              healthStatus !== 'connected'
                ? 'Backend must be connected to upload video to POST /api/video/upload'
                : !selectedFile
                  ? 'Select a video file first'
                  : 'Upload in progress'
            }
            onClick={() => void handleUpload()}
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {uploading ? `Uploading (${uploadProgress ?? 0}%)` : 'Upload for Analysis'}
          </ActionTooltipButton>
        </div>

        {validationError && <ErrorState title="Invalid video file" message={validationError} />}
        {uploadError && <ErrorState title="Upload / processing error" message={uploadError} />}

        {selectedFile && (
          <div className="rounded-md border border-border bg-elevated/60 p-3 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-foreground">{selectedFile.name}</span>
              <span className="font-mono text-muted">{formatBytes(selectedFile.size)}</span>
            </div>

            {uploadProgress !== null && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-secondary">
                  <span>Real XHR Upload Progress</span>
                  <span className="font-mono tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface border border-border">
                  <div
                    className="h-full bg-accent transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {previewUrl && (
              <video
                src={previewUrl}
                controls
                className="mt-2 max-h-48 w-full rounded-md border border-border bg-black object-contain"
              />
            )}
          </div>
        )}

        {jobStatus && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-elevated px-3 py-2 text-xs">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground">Job {jobStatus.video_id}</span>
                <StatusBadge tone="info" label={jobStatus.status} />
              </div>
              <p className="text-muted font-mono">
                Processed frames: {jobStatus.processed_frames ?? '—'} / {jobStatus.total_frames ?? '—'} ·
                Detections: {jobStatus.detections_count ?? '—'}
              </p>
            </div>
            {jobStatus.progress !== undefined && (
              <span className="font-mono text-sm font-semibold text-foreground">
                {Math.round(jobStatus.progress)}%
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
