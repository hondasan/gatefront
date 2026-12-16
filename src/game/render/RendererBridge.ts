import type { FrameSnapshot, QualityPreset } from '../data/types';
import { BattleRenderer } from './BattleRenderer';

export class RendererBridge {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private renderer: BattleRenderer | null = null;
  private latestSnapshot: FrameSnapshot | null = null;
  private quality: QualityPreset;
  private disposed = false;
  private onBackendSelected?: (backend: 'worker' | 'main') => void;
  private readonly baseUrl: string;
  public initError: string | null = null;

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
    this.initMainThreadRenderer(canvas, width, height);
  }

  private initMainThreadRenderer(
    canvas: HTMLCanvasElement,
    width: number,
    height: number
  ): void {
    try {
      this.renderer = new BattleRenderer(
        canvas,
        width,
        height,
        this.quality,
        this.baseUrl
      );
      this.initError = null;
      this.onBackendSelected?.('main');
    } catch (err) {
      this.renderer = null;
      this.initError = err instanceof Error ? err.message : String(err);
      console.error(
        '[RendererBridge] WebGLRenderer initialization failed; continuing without 3D canvas:',
        err
      );
      return;
    }

    if (this.latestSnapshot) {
      try {
        this.renderer.renderFrame(this.latestSnapshot);
      } catch (err) {
        console.error('[RendererBridge] initial renderFrame failed:', err);
      }
    }
  }

  resize(quality: QualityPreset): void {
    this.quality = quality;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    if (this.renderer) {
      try {
        this.renderer.applyQualityAndResize(width, height, quality);
      } catch (err) {
        console.error('[RendererBridge] resize failed:', err);
      }
    }
  }

  renderFrame(snapshot: FrameSnapshot): void {
    if (this.disposed) return;
    this.latestSnapshot = snapshot;
    if (this.renderer) {
      try {
        this.renderer.renderFrame(snapshot);
      } catch (err) {
        console.error('[RendererBridge] renderFrame error:', err);
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.renderer) {
      try {
        this.renderer.dispose();
      } catch (err) {
        console.error('[RendererBridge] dispose failed:', err);
      }
      this.renderer = null;
    }
    if (this.canvas && this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
    this.canvas = null;
  }
}
