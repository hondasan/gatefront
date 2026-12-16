export type FixedStepCallback = (fixedDt: number, unscaledDt: number) => void;
export type RenderCallback = (alpha: number, unscaledDt: number) => void;

export class GameLoop {
  private readonly fixedStep = 1 / 60;
  private accumulator = 0;
  private lastTimestamp = 0;
  private rafId: number | null = null;
  private running = false;

  private slowMoScale = 1.0;
  private slowMoStartScale = 0.34;
  private slowMoRemaining = 0;
  private slowMoDuration = 0.38;
  private consecutiveErrors = 0;

  private readonly onFixedStep: FixedStepCallback;
  private readonly onRender: RenderCallback;

  constructor(onFixedStep: FixedStepCallback, onRender: RenderCallback) {
    this.onFixedStep = onFixedStep;
    this.onRender = onRender;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.consecutiveErrors = 0;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const rawDt = Math.min(0.1, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;

      try {
        this.updateSlowMo(rawDt);
        const scaledDt = rawDt * this.slowMoScale;
        this.accumulator += scaledDt;

        let steps = 0;
        while (this.accumulator >= this.fixedStep && steps < 6) {
          this.onFixedStep(this.fixedStep, rawDt);
          this.accumulator -= this.fixedStep;
          steps++;
        }

        this.onRender(this.accumulator / this.fixedStep, rawDt);
        this.consecutiveErrors = 0;
      } catch (err) {
        this.consecutiveErrors += 1;
        this.accumulator = 0;
        console.error('[GameLoop] tick error:', err);
        if (this.consecutiveErrors >= 10) {
          console.error('[GameLoop] Too many consecutive errors, stopping loop.');
          this.running = false;
          this.rafId = null;
          return;
        }
      }

      if (this.running) {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  triggerSlowMotion(scale: number = 0.34, durationSec: number = 0.38): void {
    this.slowMoScale = Math.max(0.15, Math.min(1.0, scale));
    this.slowMoStartScale = this.slowMoScale;
    this.slowMoDuration = Math.max(0.1, durationSec);
    this.slowMoRemaining = this.slowMoDuration;
  }

  triggerHitStop(durationSec: number = 0.05, scale: number = 0.12): void {
    // ジャスト回避など長めのスロー中は上書きしない
    if (this.slowMoRemaining > 0.14) return;
    this.slowMoScale = Math.max(0.05, Math.min(0.6, scale));
    this.slowMoStartScale = this.slowMoScale;
    this.slowMoDuration = Math.max(0.03, Math.min(0.1, durationSec));
    this.slowMoRemaining = this.slowMoDuration;
  }

  getTimeScale(): number {
    return this.slowMoScale;
  }

  private updateSlowMo(rawDt: number): void {
    if (this.slowMoRemaining <= 0) {
      this.slowMoScale = 1.0;
      return;
    }
    this.slowMoRemaining = Math.max(0, this.slowMoRemaining - rawDt);
    const t = 1 - this.slowMoRemaining / this.slowMoDuration;
    this.slowMoScale = this.slowMoStartScale + (1.0 - this.slowMoStartScale) * (t * t);
  }
}
