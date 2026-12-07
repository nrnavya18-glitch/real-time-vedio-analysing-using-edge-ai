/**
 * Fixed-capacity FIFO ring buffer to prevent unbounded memory growth
 * for real-time telemetry and detection time series.
 */
export class RingBuffer<T> {
  private readonly capacity: number;
  private buffer: T[] = [];

  constructor(capacity = 1000) {
    this.capacity = Math.max(1, capacity);
  }

  push(item: T): T[] {
    if (this.buffer.length >= this.capacity) {
      this.buffer = [...this.buffer.slice(this.buffer.length - this.capacity + 1), item];
    } else {
      this.buffer = [...this.buffer, item];
    }
    return this.buffer;
  }

  replaceAll(items: T[]): T[] {
    this.buffer = items.slice(-this.capacity);
    return this.buffer;
  }

  clear(): T[] {
    this.buffer = [];
    return this.buffer;
  }

  items(): T[] {
    return this.buffer;
  }
}
