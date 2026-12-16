import type { FrameSnapshot, QualityPreset } from '../data/types';
import { BattleRenderer } from './BattleRenderer';

export type RenderWorkerInMessage =
  | {
      type: 'init';
      canvas: OffscreenCanvas;
      width: number;
      height: number;
      quality: QualityPreset;
      baseUrl?: string;
    }
  | {
      type: 'resize';
      width: number;
      height: number;
      quality: QualityPreset;
    }
  | {
      type: 'frame';
      snapshot: FrameSnapshot;
    }
  | {
      type: 'dispose';
    };

export type RenderWorkerOutMessage =
  | { type: 'ready' }
  | { type: 'error'; message: string };

let renderer: BattleRenderer | null = null;
let latestSnapshot: FrameSnapshot | null = null;
let rafId = 0;
let disposed = false;

function startWorkerLoop(): void {
  if (rafId !== 0) return;
  const loop = () => {
    if (disposed) return;
    if (renderer && latestSnapshot) {
      const snap = latestSnapshot;
      latestSnapshot = null;
      try {
        renderer.renderFrame(snap);
      } catch (err) {
        self.postMessage({
          type: 'error',
          message: err instanceof Error ? err.message : 'RenderWorker frame failed',
        } satisfies RenderWorkerOutMessage);
      }
    }
    rafId = self.requestAnimationFrame(loop);
  };
  rafId = self.requestAnimationFrame(loop);
}

self.onmessage = (event: MessageEvent<RenderWorkerInMessage>) => {
  const msg = event.data;
  try {
    if (msg.type === 'init') {
      disposed = false;
      renderer = new BattleRenderer(msg.canvas, msg.width, msg.height, msg.quality, msg.baseUrl);
      startWorkerLoop();
      self.postMessage({ type: 'ready' } satisfies RenderWorkerOutMessage);
      return;
    }
    if (msg.type === 'resize' && renderer) {
      renderer.applyQualityAndResize(msg.width, msg.height, msg.quality);
      return;
    }
    if (msg.type === 'frame') {
      latestSnapshot = msg.snapshot;
      return;
    }
    if (msg.type === 'dispose') {
      disposed = true;
      if (rafId !== 0) {
        self.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      latestSnapshot = null;
      renderer?.dispose();
      renderer = null;
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'RenderWorker initialization failed',
    } satisfies RenderWorkerOutMessage);
  }
};
