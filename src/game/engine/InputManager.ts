export interface InputCallbacks {
  onSupportTrigger: () => void;
  onPauseToggle: () => void;
  onCardKeySelect: (index: 0 | 1 | 2) => void;
  onFirstGesture: () => void;
  isPlaying?: () => boolean;
}

export class InputManager {
  private targetElement: HTMLElement | null = null;
  private callbacks: InputCallbacks;

  private keysDown = new Set<string>();
  private activePointerId: number | null = null;
  private dragStartClientX = 0;
  private dragStartPlayerX = 0;
  private dragMoved = false;

  private desiredX: number | null = null;
  private currentPlayerX = 0;
  private readonly roadHalfWidth = 4.6;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;
  }

  attach(element: HTMLElement): () => void {
    this.targetElement = element;

    const handleKeyDown = (e: KeyboardEvent) => {
      this.callbacks.onFirstGesture();
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      const isSpace = e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar';
      if (isSpace) {
        if (!this.callbacks.isPlaying || this.callbacks.isPlaying()) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof document !== 'undefined') {
            (document.activeElement as HTMLElement | null)?.blur?.();
          }
          this.callbacks.onSupportTrigger();
        }
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        this.callbacks.onPauseToggle();
        return;
      }
      if (e.key === '1') this.callbacks.onCardKeySelect(0);
      if (e.key === '2') this.callbacks.onCardKeySelect(1);
      if (e.key === '3') this.callbacks.onCardKeySelect(2);

      this.keysDown.add(e.code);
      if (
        e.code === 'KeyA' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        this.desiredX = null;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      this.keysDown.delete(e.code);
    };

    const handlePointerDown = (e: PointerEvent) => {
      this.callbacks.onFirstGesture();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.activePointerId = e.pointerId;
      this.dragStartClientX = e.clientX;
      this.dragStartPlayerX = this.currentPlayerX;
      this.dragMoved = false;
      this.desiredX = null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (this.activePointerId !== e.pointerId || !this.targetElement) return;
      const rect = this.targetElement.getBoundingClientRect();
      const dxPx = e.clientX - this.dragStartClientX;
      if (Math.abs(dxPx) > 6) {
        this.dragMoved = true;
      }
      const worldSpan = this.roadHalfWidth * 2.2;
      const dxWorld = (dxPx / Math.max(280, rect.width * 0.55)) * worldSpan;
      this.desiredX = Math.max(
        -this.roadHalfWidth,
        Math.min(this.roadHalfWidth, this.dragStartPlayerX + dxWorld)
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (this.activePointerId !== e.pointerId || !this.targetElement) return;
      if (!this.dragMoved) {
        // タップ／クリックで対象レーン・ゲート方向へ移動
        const rect = this.targetElement.getBoundingClientRect();
        const normX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        // 左側クリックなら左レーン中央(-2.25)、右側なら右レーン中央(+2.25)、極端なら端寄り
        if (Math.abs(normX) < 0.08) {
          this.desiredX = 0;
        } else if (normX < 0) {
          this.desiredX = Math.max(-this.roadHalfWidth, Math.min(-1.6, normX * 4.8));
        } else {
          this.desiredX = Math.min(this.roadHalfWidth, Math.max(1.6, normX * 4.8));
        }
      }
      this.activePointerId = null;
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp);
    element.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp);
      element.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      this.targetElement = null;
    };
  }

  syncPlayerX(x: number): void {
    this.currentPlayerX = x;
  }

  reset(): void {
    this.keysDown.clear();
    this.activePointerId = null;
    this.desiredX = null;
    this.currentPlayerX = 0;
  }

  computeNextX(currentX: number, dt: number, moveSpeed: number): number {
    this.currentPlayerX = currentX;

    let keyDir = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) keyDir -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) keyDir += 1;

    if (keyDir !== 0) {
      this.desiredX = null;
      return Math.max(
        -this.roadHalfWidth,
        Math.min(this.roadHalfWidth, currentX + keyDir * moveSpeed * dt)
      );
    }

    if (this.desiredX !== null) {
      const diff = this.desiredX - currentX;
      if (Math.abs(diff) <= 0.04) {
        const snap = this.desiredX;
        if (this.activePointerId === null) {
          this.desiredX = null;
        }
        return snap;
      }
      const followMul = this.activePointerId !== null ? 2.8 : 1.7;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), moveSpeed * followMul * dt);
      return Math.max(-this.roadHalfWidth, Math.min(this.roadHalfWidth, currentX + step));
    }

    return currentX;
  }
}
