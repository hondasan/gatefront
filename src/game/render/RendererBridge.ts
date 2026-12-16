import type { FrameSnapshot, QualityPreset } from '../data/types';
import { BattleRenderer } from './BattleRenderer';
import type { RenderWorkerInMessage, RenderWorkerOutMessage } from './RenderWorker';

export class RendererBridge {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement | null = null;
  private worker: Worker | null = null;
  private workerReady = false;
  private readyTimeoutId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private fallbackRenderer: BattleRenderer | null = null;
  private latestSnapshot: FrameSnapshot | null = null;
  private quality: QualityPreset;
  private disposed = false;
  private fellBackToMain = false;
  private onBackendSelected?: (backend: 'worker' | 'main') => void;
  private readonly baseUrl: string;

  constructor(
    container: HTMLElement,
    quality: QualityPreset,
    onBackendSelected?: (backend: 'worker' | 'main') => void
  ) {
    this.container = container;
    this.quality = quality;
    this.onBackendSelected = onBackendSelected;
    this.baseUrl =
      typeof window !== 'undefined' ? new URL('./', window.location.href).href : '/';
    this.mountCanvas();
    this.attachResizeObserver();
  }

  private attachResizeObserver(): void {
    if (typeof ResizeObserver === 'undefined') return;
    this.resizeObserver = new ResizeObserver(() => {
      if (!this.disposed) {
        this.resize(this.quality);
      }
    });
    this.resizeObserver.observe(this.container);
  }

  private mountCanvas(): void {
    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    this.container.appendChild(canvas);
    this.canvas = canvas;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    const supportsOffscreen =
      typeof Worker !== 'undefined' &&
      typeof OffscreenCanvas !== 'undefined' &&
      typeof canvas.transferControlToOffscreen === 'function';

    if (supportsOffscreen) {
      try {
        const offscreen = canvas.transferControlToOffscreen();
        const worker = new Worker(new URL('./RenderWorker.ts', import.meta.url), {
          type: 'module',
        });

        this.readyTimeoutId = window.setTimeout(() => {
          if (!this.disposed && !this.workerReady) {
            this.switchToMainThreadFallback();
          }
        }, 2000);

        worker.onmessage = (e: MessageEvent<RenderWorkerOutMessage>) => {
          if (this.disposed) return;
          if (e.data.type === 'ready') {
            if (this.readyTimeoutId !== null) {
              window.clearTimeout(this.readyTimeoutId);
              this.readyTimeoutId = null;
            }
            this.workerReady = true;
            this.onBackendSelected?.('worker');
            this.resize(this.quality);
            if (this.latestSnapshot) {
              worker.postMessage({
                type: 'frame',
                snapshot: this.latestSnapshot,
              } satisfies RenderWorkerInMessage);
            }
          } else if (e.data.type === 'error') {
            console.error('[RendererBridge] Worker reported error:', e.data.message);
            this.switchToMainThreadFallback();
          }
        };

        worker.onerror = (ev) => {
          console.error('[RendererBridge] Worker error:', ev?.message ?? ev);
          if (!this.disposed) {
            this.switchToMainThreadFallback();
          }
        };

        const initMsg: RenderWorkerInMessage = {
          type: 'init',
          canvas: offscreen,
          width,
          height,
          quality: this.quality,
          baseUrl: this.baseUrl,
        };
        worker.postMessage(initMsg, [offscreen]);
        this.worker = worker;
        return;
      } catch {
        this.switchToMainThreadFallback();
        return;
      }
    }

    this.initMainThreadRenderer(canvas, width, height);
  }

  private switchToMainThreadFallback(): void {
    if (this.fellBackToMain || this.disposed) return;
    this.fellBackToMain = true;
    if (this.readyTimeoutId !== null) {
      window.clearTimeout(this.readyTimeoutId);
      this.readyTimeoutId = null;
    }
    this.workerReady = false;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.canvas && this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
    const freshCanvas = document.createElement('canvas');
    freshCanvas.style.width = '100%';
    freshCanvas.style.height = '100%';
    freshCanvas.style.display = 'block';
    this.container.appendChild(freshCanvas);
    this.canvas = freshCanvas;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.initMainThreadRenderer(freshCanvas, width, height);
  }

  private initMainThreadRenderer(
    canvas: HTMLCanvasElement,
    width: number,
    height: number
  ): void {
    this.fallbackRenderer = new BattleRenderer(
      canvas,
      width,
      height,
      this.quality,
      this.baseUrl
    );
    this.onBackendSelected?.('main');
    if (this.latestSnapshot) {
      try {
        this.fallbackRenderer.renderFrame(this.latestSnapshot);
      } catch (err) {
        console.error('[RendererBridge] fallback initial renderFrame failed:', err);
      }
    }
  }

  resize(quality: QualityPreset): void {
    this.quality = quality;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    if (this.worker && this.workerReady) {
      const msg: RenderWorkerInMessage = {
        type: 'resize',
        width,
        height,
        quality,
      };
      this.worker.postMessage(msg);
    } else if (this.fallbackRenderer) {
      this.fallbackRenderer.applyQualityAndResize(width, height, quality);
    }
  }

  renderFrame(snapshot: FrameSnapshot): void {
    if (this.disposed) return;
    this.latestSnapshot = snapshot;
    if (this.worker) {
      if (!this.workerReady) return;
      const msg: RenderWorkerInMessage = { type: 'frame', snapshot };
      this.worker.postMessage(msg);
    } else if (this.fallbackRenderer) {
      try {
        this.fallbackRenderer.renderFrame(snapshot);
      } catch (err) {
        console.error('[RendererBridge] fallback renderFrame error:', err);
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.readyTimeoutId !== null) {
      window.clearTimeout(this.readyTimeoutId);
      this.readyTimeoutId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.worker) {
      this.worker.postMessage({ type: 'dispose' } satisfies RenderWorkerInMessage);
      this.worker.terminate();
      this.worker = null;
    }
    if (this.fallbackRenderer) {
      this.fallbackRenderer.dispose();
      this.fallbackRenderer = null;
    }
    if (this.canvas && this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
    this.canvas = null;
  }
}
