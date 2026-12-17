import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FrameSnapshot } from '../data/types';
import { RendererBridge } from '../render/RendererBridge';
import { ALL_SPRITE_KEYS, SpriteAtlas } from '../render/SpriteAtlas';

function createMinimalSnapshot(): FrameSnapshot {
  return {
    cameraMode: 'title',
    transitionProgress: 0,
    stageIndex: 0,
    nextStageIndex: 0,
    stageBlend: 0,
    scrollDistance: 0,
    time: 0,
    playerX: 0,
    playerMoveTilt: 0,
    playerShootRecoil: 0,
    aimYaw: 0,
    captainEvolutionTier: 0,
    hasHeavyArmor: false,
    muzzleFlash: 0,
    dangerState: { inDanger: false, escapeDir: 0 },
    overdriveActive: false,
    feverActive: false,
    primaryWeaponId: 'primary_blue_falcon',
    soldiers: [],
    orbs: [],
    subweapons: [],
    summons: [],
    gates: [],
    enemies: [],
    bullets: [],
    hazards: [],
    encounters: [],
    boss: null,
    airstrikeActive: 0,
    manualSupportActive: 0,
    particleBursts: [],
    shockwaveEvents: [],
    hitCrossEvents: [],
    floatingTextEvents: [],
    impactPillars: [],
    shakeIntensity: 0,
    enemyProjectiles: [],
    lightningArcs: [],
    homingMissiles: [],
    orbitalLasers: [],
  };
}

describe('RendererBridge fallback safety', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('WebGLRenderer 初期化が失敗しても例外を投げず React ルートをクラッシュさせない', () => {
    const fakeCanvas = {
      style: {} as Record<string, string>,
      parentElement: null as unknown,
      getContext: () => null,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const children: unknown[] = [];
    const fakeContainer = {
      clientWidth: 1280,
      clientHeight: 720,
      appendChild: (node: unknown) => {
        children.push(node);
        fakeCanvas.parentElement = fakeContainer;
        return node;
      },
      removeChild: (node: unknown) => {
        const idx = children.indexOf(node);
        if (idx >= 0) children.splice(idx, 1);
        fakeCanvas.parentElement = null;
        return node;
      },
    } as unknown as HTMLElement;

    vi.stubGlobal('document', {
      createElement: () => fakeCanvas,
    });
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const onBackend = vi.fn();
    const bridge = new RendererBridge(fakeContainer, 'medium', onBackend);

    expect(bridge.initError).not.toBeNull();
    expect(onBackend).not.toHaveBeenCalled();
    expect(() => bridge.resize('low')).not.toThrow();
    expect(() => bridge.renderFrame(createMinimalSnapshot())).not.toThrow();
    expect(() => bridge.dispose()).not.toThrow();
    expect(children).toHaveLength(0);
    expect(errSpy).toHaveBeenCalled();
  });

  it('SpriteAtlas はヘッドレス環境でも全23種スプライトのフォールバックテクスチャを例外なく返す', () => {
    const atlas = new SpriteAtlas('./');
    expect(() => atlas.preloadAll()).not.toThrow();
    expect(ALL_SPRITE_KEYS).toHaveLength(23);
    for (const key of ALL_SPRITE_KEYS) {
      expect(atlas.getTexture(key)).toBeTruthy();
      expect(atlas.getAspect(key)).toBeGreaterThan(0);
    }
    expect(atlas.getGroundShadowTexture()).toBeTruthy();
    expect(() => atlas.dispose()).not.toThrow();
  });
});
