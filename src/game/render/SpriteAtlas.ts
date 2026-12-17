import * as THREE from 'three';

export type SpriteKey =
  | 'shogun_tier0'
  | 'shogun_tier1'
  | 'shogun_tier2'
  | 'shogun_tier3'
  | 'ashigaru'
  | 'samurai_elite'
  | 'enemy_oni'
  | 'enemy_skeleton'
  | 'enemy_spider'
  | 'enemy_archer'
  | 'enemy_elite_oni'
  | 'boss_giant_spider'
  | 'proj_shogun_gold'
  | 'proj_ashigaru_arrow'
  | 'proj_slash_gold'
  | 'proj_enemy_firearrow'
  | 'proj_rain_arrow'
  | 'fx_hit_ink_slash'
  | 'fx_explosion_scroll'
  | 'weapon_katana'
  | 'weapon_matchlock'
  | 'weapon_bow'
  | 'weapon_cannon';

export const ALL_SPRITE_KEYS: readonly SpriteKey[] = [
  'shogun_tier0',
  'shogun_tier1',
  'shogun_tier2',
  'shogun_tier3',
  'ashigaru',
  'samurai_elite',
  'enemy_oni',
  'enemy_skeleton',
  'enemy_spider',
  'enemy_archer',
  'enemy_elite_oni',
  'boss_giant_spider',
  'proj_shogun_gold',
  'proj_ashigaru_arrow',
  'proj_slash_gold',
  'proj_enemy_firearrow',
  'proj_rain_arrow',
  'fx_hit_ink_slash',
  'fx_explosion_scroll',
  'weapon_katana',
  'weapon_matchlock',
  'weapon_bow',
  'weapon_cannon',
];

const FALLBACK_COLORS: Record<SpriteKey, string> = {
  shogun_tier0: '#2563eb',
  shogun_tier1: '#facc15',
  shogun_tier2: '#dc2626',
  shogun_tier3: '#fde047',
  ashigaru: '#3b82f6',
  samurai_elite: '#ef4444',
  enemy_oni: '#dc2626',
  enemy_skeleton: '#cbd5e1',
  enemy_spider: '#9333ea',
  enemy_archer: '#b91c1c',
  enemy_elite_oni: '#991b1b',
  boss_giant_spider: '#b91c1c',
  proj_shogun_gold: '#facc15',
  proj_ashigaru_arrow: '#38bdf8',
  proj_slash_gold: '#fde047',
  proj_enemy_firearrow: '#ef4444',
  proj_rain_arrow: '#fb923c',
  fx_hit_ink_slash: '#fde047',
  fx_explosion_scroll: '#f97316',
  weapon_katana: '#facc15',
  weapon_matchlock: '#94a3b8',
  weapon_bow: '#38bdf8',
  weapon_cannon: '#f59e0b',
};

type MappableMaterial = THREE.MeshBasicMaterial | THREE.SpriteMaterial;

export class SpriteAtlas {
  private textures = new Map<SpriteKey, THREE.Texture>();
  private loading = new Set<SpriteKey>();
  private bindings = new Map<SpriteKey, Set<MappableMaterial>>();
  private aspects = new Map<SpriteKey, number>();
  private shadowTex: THREE.Texture | null = null;
  private loader: THREE.TextureLoader | null = null;
  private readonly baseUrl: string;
  private disposed = false;

  constructor(baseUrl: string = './') {
    this.baseUrl = baseUrl;
    if (typeof THREE.TextureLoader === 'function' && typeof Image !== 'undefined') {
      this.loader = new THREE.TextureLoader();
    }
    for (const key of ALL_SPRITE_KEYS) {
      this.aspects.set(key, 1.0);
    }
  }

  private resolveUrl(relPath: string): string {
    try {
      return new URL(relPath, this.baseUrl).href;
    } catch {
      return relPath;
    }
  }

  private createFallbackTexture(key: SpriteKey): THREE.Texture {
    if (typeof document === 'undefined') {
      const data = new Uint8Array([255, 255, 255, 0]);
      const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
      tex.needsUpdate = true;
      return tex;
    }
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const col = FALLBACK_COLORS[key] ?? '#facc15';
      const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 26);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, col);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(32, 32, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  getTexture(key: SpriteKey): THREE.Texture {
    const existing = this.textures.get(key);
    if (existing) return existing;

    const fallback = this.createFallbackTexture(key);
    this.textures.set(key, fallback);

    if (this.loader && !this.disposed && !this.loading.has(key)) {
      this.loading.add(key);
      const url = this.resolveUrl(`sprites/${key}.png`);
      this.loader.load(
        url,
        (loaded) => {
          this.loading.delete(key);
          if (this.disposed) {
            loaded.dispose();
            return;
          }
          const img = loaded.image as { width?: number; height?: number } | undefined;
          if (img && img.width && img.height && img.height > 0) {
            this.aspects.set(key, img.width / img.height);
          }
          loaded.colorSpace = THREE.SRGBColorSpace;
          loaded.anisotropy = 4;
          loaded.minFilter = THREE.LinearMipmapLinearFilter;
          loaded.magFilter = THREE.LinearFilter;
          loaded.generateMipmaps = true;
          loaded.needsUpdate = true;

          // WebGL2 texStorage2D のサイズ固定制約を回避するため、
          // 新しい THREE.Texture インスタンスごと差し替え、登録マテリアルを更新する
          const old = this.textures.get(key);
          this.textures.set(key, loaded);
          if (old && old !== loaded) {
            old.dispose();
          }
          const mats = this.bindings.get(key);
          if (mats) {
            for (const m of mats) {
              m.map = loaded;
              m.needsUpdate = true;
            }
          }
        },
        undefined,
        () => {
          this.loading.delete(key);
        }
      );
    }

    return fallback;
  }

  /**
   * 固定マテリアルにキーを紐付け、PNG非同期ロード完了時に自動で .map を差し替える
   */
  bindMaterial(key: SpriteKey, mat: MappableMaterial): void {
    let set = this.bindings.get(key);
    if (!set) {
      set = new Set();
      this.bindings.set(key, set);
    }
    set.add(mat);
    const tex = this.getTexture(key);
    if (mat.map !== tex) {
      mat.map = tex;
      mat.needsUpdate = true;
    }
  }

  preloadAll(): void {
    for (const key of ALL_SPRITE_KEYS) {
      this.getTexture(key);
    }
  }

  getAspect(key: SpriteKey): number {
    return this.aspects.get(key) ?? 1.0;
  }

  getGroundShadowTexture(): THREE.Texture {
    if (this.shadowTex) return this.shadowTex;
    if (typeof document === 'undefined') {
      const tex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 140]), 1, 1, THREE.RGBAFormat);
      tex.needsUpdate = true;
      this.shadowTex = tex;
      return tex;
    }
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(5, 8, 18, 0.72)');
    grad.addColorStop(0.55, 'rgba(5, 8, 18, 0.36)');
    grad.addColorStop(1, 'rgba(5, 8, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    this.shadowTex = tex;
    return tex;
  }

  dispose(): void {
    this.disposed = true;
    this.bindings.clear();
    for (const tex of this.textures.values()) {
      tex.dispose();
    }
    this.textures.clear();
    if (this.shadowTex) {
      this.shadowTex.dispose();
      this.shadowTex = null;
    }
  }
}
