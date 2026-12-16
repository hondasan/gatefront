export class SeededRandom {
  private state: number;

  constructor(seed: number = Date.now() >>> 0) {
    this.state = seed >>> 0 || 123456789;
  }

  getSeed(): number {
    return this.state >>> 0;
  }

  setSeed(seed: number): void {
    this.state = seed >>> 0 || 123456789;
  }

  /** Mulberry32: [0, 1) */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }
}
