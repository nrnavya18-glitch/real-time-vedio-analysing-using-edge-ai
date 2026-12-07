import '@testing-library/jest-dom/vitest';

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverMock;

// Provide minimal canvas 2d context stub for jsdom
HTMLCanvasElement.prototype.getContext = (() => ({
  clearRect: () => {},
  setTransform: () => {},
  beginPath: () => {},
  moveTo: () => {},
  lineTo: () => {},
  closePath: () => {},
  stroke: () => {},
  fill: () => {},
  arc: () => {},
  strokeRect: () => {},
  fillRect: () => {},
  fillText: () => {},
  measureText: () => ({ width: 40 }),
  save: () => {},
  restore: () => {},
  setLineDash: () => {},
  drawImage: () => {},
  createRadialGradient: () => ({
    addColorStop: () => {},
  }),
})) as unknown as typeof HTMLCanvasElement.prototype.getContext;
