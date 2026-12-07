export interface ContentRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Computes the actual rendered video rectangle inside a container
 * when using CSS object-fit: contain (letterboxing/pillarboxing).
 */
export function getRenderedVideoRect(
  containerWidth: number,
  containerHeight: number,
  videoWidth: number,
  videoHeight: number
): ContentRect {
  if (containerWidth <= 0 || containerHeight <= 0 || videoWidth <= 0 || videoHeight <= 0) {
    return { x: 0, y: 0, width: containerWidth, height: containerHeight };
  }

  const containerAspect = containerWidth / containerHeight;
  const videoAspect = videoWidth / videoHeight;

  if (videoAspect > containerAspect) {
    const renderedWidth = containerWidth;
    const renderedHeight = containerWidth / videoAspect;
    return {
      x: 0,
      y: (containerHeight - renderedHeight) / 2,
      width: renderedWidth,
      height: renderedHeight,
    };
  }

  const renderedHeight = containerHeight;
  const renderedWidth = containerHeight * videoAspect;
  return {
    x: (containerWidth - renderedWidth) / 2,
    y: 0,
    width: renderedWidth,
    height: renderedHeight,
  };
}

export function scaleBBoxToRect(
  bbox: { x: number; y: number; w: number; h: number },
  frameWidth: number,
  frameHeight: number,
  rect: ContentRect
): { x: number; y: number; w: number; h: number } {
  if (frameWidth <= 0 || frameHeight <= 0) {
    return { x: 0, y: 0, w: 0, h: 0 };
  }
  const scaleX = rect.width / frameWidth;
  const scaleY = rect.height / frameHeight;
  return {
    x: rect.x + bbox.x * scaleX,
    y: rect.y + bbox.y * scaleY,
    w: bbox.w * scaleX,
    h: bbox.h * scaleY,
  };
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
