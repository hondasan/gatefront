import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { EQUIPMENT_MAP } from '../data/equipment';
import { STAGES } from '../data/stages';
import type {
  BossId,
  BulletSpriteKind,
  EnemyVisualKind,
  FrameSnapshot,
  QualityPreset,
} from '../data/types';
import {
  createSharedUnitAssets,
  type EnemyModelInstance,
  type SharedUnitAssets,
} from '../models/ProceduralModels';
import { SpriteAtlas, type SpriteKey } from './SpriteAtlas';
import { TextureFactory } from './TextureFactory';

interface ParticleItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
  size: number;
}

interface ShockwaveItem {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface HitCrossItem {
  active: boolean;
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface ExplosionSpriteItem {
  active: boolean;
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface RainArrowItem {
  active: boolean;
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

interface FloatingPopupItem {
  active: boolean;
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface GateMeshBundle {
  group: THREE.Group;
  frameMat: THREE.MeshStandardMaterial;
  panelMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  lastKey: string;
}

interface HazardMeshBundle {
  group: THREE.Group;
  kind: FrameSnapshot['hazards'][number]['kind'];
  fillMesh: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
  borderMat: THREE.MeshBasicMaterial;
  progressMesh?: THREE.Mesh;
  progressMat?: THREE.MeshBasicMaterial;
  arrowTex?: THREE.CanvasTexture;
}

interface ImpactPillarItem {
  active: boolean;
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  baseRadius: number;
  baseHeight: number;
}

interface SoldierPoolItem {
  root: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  shadow: THREE.Mesh;
  lastKey: SpriteKey;
}

interface Enemy2DItem {
  kind: EnemyVisualKind;
  is2D: boolean;
  root: THREE.Group;
  spriteMesh?: THREE.Mesh;
  spriteMat?: THREE.MeshBasicMaterial;
  spriteKey?: SpriteKey;
  shadowMesh?: THREE.Mesh;
  scanCone?: THREE.Mesh;
  auraRing?: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  model3D?: EnemyModelInstance;
}

interface LightningArcItem {
  active: boolean;
  outerLine: THREE.Line;
  coreLine: THREE.Line;
  outerMat: THREE.LineBasicMaterial;
  coreMat: THREE.LineBasicMaterial;
  life: number;
  maxLife: number;
}

interface OrbitalLaserMeshItem {
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
}

interface BossEmissiveTarget {
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseIntensity: number;
  isEmissivePart: boolean;
}

interface BossVisualBundle {
  root: THREE.Group;
  leftPart: THREE.Object3D;
  rightPart: THREE.Object3D;
  core: THREE.Object3D;
  spriteMesh: THREE.Mesh;
  spriteMat: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
  weaponRig: THREE.Object3D | null;
  emissiveTargets: BossEmissiveTarget[];
  isGlb: boolean;
  lastLeftVisible: boolean;
  lastRightVisible: boolean;
  auraRing?: THREE.Object3D;
  leftShieldRing?: THREE.Object3D;
  rightShieldRing?: THREE.Object3D;
  leftPartHpGroup?: THREE.Group;
  leftPartHpFill?: THREE.Mesh;
  rightPartHpGroup?: THREE.Group;
  rightPartHpFill?: THREE.Mesh;
  jetFlames?: THREE.Object3D[];
}

export class BattleRenderer {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.5, 220);
  private textures = new TextureFactory();

  private quality: QualityPreset = 'medium';
  private width = 1280;
  private height = 720;

  private ambientLight = new THREE.HemisphereLight('#cbd5e1', '#1e293b', 1.15);
  private sunLight = new THREE.DirectionalLight('#f8fafc', 1.75);
  private rimLightCyan = new THREE.DirectionalLight('#38bdf8', 1.6);
  private rimLightWarm = new THREE.DirectionalLight('#fb923c', 1.1);

  // 環境ループ用
  private roadMesh!: THREE.Mesh;
  private roadMat!: THREE.MeshStandardMaterial;
  private defenseLineMat!: THREE.MeshBasicMaterial;
  private defenseGlowMat!: THREE.MeshBasicMaterial;
  private waterMesh!: THREE.Mesh;
  private waterMat!: THREE.MeshStandardMaterial;
  private bridgeSegments: THREE.Group[] = [];
  private buildingSegments: THREE.Group[] = [];
  private lanternLights: THREE.Object3D[] = [];
  private moonMesh!: THREE.Mesh;
  private buildingMat!: THREE.MeshStandardMaterial;
  private pylonMat!: THREE.MeshStandardMaterial;
  private cableMat!: THREE.MeshBasicMaterial;
  private craneMat!: THREE.MeshStandardMaterial;
  private currentStageApplied = -1;

  // 自機・タイトル演出（2.5Dビルボード）
  private sprites!: SpriteAtlas;
  private spritePlaneGeo = new THREE.PlaneGeometry(1, 1);
  private captainGroup!: THREE.Group;
  private captainBillboardMesh!: THREE.Mesh;
  private captainBillboardMat!: THREE.MeshBasicMaterial;
  private captainShadowMesh!: THREE.Mesh;
  private captainWeaponMesh!: THREE.Mesh;
  private captainWeaponMat!: THREE.MeshBasicMaterial;
  private captainMuzzleFlash!: THREE.Object3D;
  private captainEvoRig!: THREE.Group;
  private evoFootRing!: THREE.Mesh;
  private lastCaptainEvoTier = 0;
  private evoBounceTimer = 0;
  private captainScaleMult = 1.0;
  private currentPrimaryId = 'primary_blue_falcon';
  private markerSprite!: THREE.Sprite;
  private markerMat!: THREE.SpriteMaterial;
  private hitboxMesh!: THREE.Mesh;
  private hitboxMat!: THREE.MeshBasicMaterial;
  private lastMarkerDanger = false;
  private escapeArrowGroup!: THREE.Group;
  private overdriveRing!: THREE.Mesh;

  private titleMechGroup!: THREE.Group;
  private titleDrones: THREE.Group[] = [];
  private hoverCarriers: THREE.Group[] = [];
  private bomberGroup!: THREE.Group;

  // 共有アセット・2.5D弾幕・ユニットプール
  private sharedUnitAssets!: SharedUnitAssets;
  private bulletPools = new Map<BulletSpriteKind, { instanced: THREE.InstancedMesh; max: number }>();
  private kobanPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private orbitBladePool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private firePoolMeshes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private lightningStrikePool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private enemyBulletPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private hazardPoolSprites: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private evoRigLayers!: {
    banner1: THREE.Mesh;
    banner2: THREE.Mesh;
    orbs: THREE.Mesh[];
    flameRing: THREE.Mesh;
    taikoDrums: THREE.Mesh[];
    wingLeft: THREE.Mesh;
    wingRight: THREE.Mesh;
    haloOuter: THREE.Mesh;
  };
  private missileCoreInstanced!: THREE.InstancedMesh;
  private missileGlowInstanced!: THREE.InstancedMesh;
  private lightningPool: LightningArcItem[] = [];
  private orbitalLaserPool: OrbitalLaserMeshItem[] = [];
  private enemyPool = new Map<number, Enemy2DItem>();
  private enemyFreePool = new Map<EnemyVisualKind, Enemy2DItem[]>();
  private soldierPool: SoldierPoolItem[] = [];
  private enemyProjMeshes: THREE.Mesh[] = [];
  private rainArrowPool: RainArrowItem[] = [];
  private rainSpawnTimer = 0;
  private explosionPool: ExplosionSpriteItem[] = [];
  private particleInstanced!: THREE.InstancedMesh;
  private particles: ParticleItem[] = [];
  private shockwaves: ShockwaveItem[] = [];
  private hitCrosses: HitCrossItem[] = [];
  private impactPillars: ImpactPillarItem[] = [];
  private floatingPopups: FloatingPopupItem[] = [];
  private readonly maxParticles = 180;
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();

  // 動的マップ（和風3D鳥居）
  private gateMeshes = new Map<number, GateMeshBundle>();
  private gatePillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 3.25, 10);
  private gateBaseGeo = new THREE.CylinderGeometry(0.27, 0.32, 0.42, 10);
  private gateKasagiGeo = new THREE.BoxGeometry(5.15, 0.26, 0.38);
  private gateShimakiGeo = new THREE.BoxGeometry(4.78, 0.16, 0.3);
  private gateNukiGeo = new THREE.BoxGeometry(4.56, 0.17, 0.22);
  private gateGakuzukaGeo = new THREE.BoxGeometry(0.46, 0.52, 0.28);
  private gatePanelGeo = new THREE.PlaneGeometry(3.85, 2.55);
  private gateFloorGlowGeo = new THREE.PlaneGeometry(4.2, 4.8);
  private hazardMeshes = new Map<number, HazardMeshBundle>();
  private encounterMeshes = new Map<number, THREE.Group>();
  private subweaponMeshes = new Map<string, { root: THREE.Group; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }>();
  private summonMeshes = new Map<string, { root: THREE.Group; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; key: SpriteKey }>();

  private readonly camTitlePos = new THREE.Vector3(2.8, 2.1, 6.2);
  private readonly camTitleLook = new THREE.Vector3(0.8, 1.4, -4.5);
  private readonly camBattlePos = new THREE.Vector3();
  private readonly camBattleLook = new THREE.Vector3();
  private readonly camCurrentLook = new THREE.Vector3();

  private bossBundles = new Map<BossId, BossVisualBundle>();
  private bossWeakPointGroup!: THREE.Group;
  private bossWeakPointInner!: THREE.Mesh;
  private bossBreakReticle!: THREE.Sprite;
  private lastFrameTime = 0;

  constructor(
    canvas: OffscreenCanvas | HTMLCanvasElement,
    width: number,
    height: number,
    quality: QualityPreset = 'medium',
    baseUrl: string = './'
  ) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.quality = quality;
    this.sprites = new SpriteAtlas(baseUrl);
    this.sprites.preloadAll();

    this.renderer = new THREE.WebGLRenderer({
      canvas: canvas as HTMLCanvasElement,
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.applyQualityAndResize(this.width, this.height, quality);

    this.setupScene();
    this.setupPostProcessing();
  }

  private setupPostProcessing(): void {
    try {
      const composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.scene, this.camera);
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(this.width, this.height),
        0.32,
        0.32,
        0.86
      );
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
      this.composer = composer;
      this.bloomPass = bloomPass;
      this.applyQualityAndResize(this.width, this.height, this.quality);
    } catch (err) {
      console.warn('[BattleRenderer] Post-processing disabled (fallback to standard render):', err);
      this.bloomPass?.dispose();
      this.composer?.dispose();
      this.bloomPass = null;
      this.composer = null;
    }
  }

  applyQualityAndResize(width: number, height: number, quality: QualityPreset): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.quality = quality;

    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const dpr = Math.min(
      deviceDpr,
      quality === 'high' ? 1.75 : quality === 'medium' ? 1.25 : 0.9
    );
    this.renderer.setPixelRatio(dpr);
    // Worker内 OffscreenCanvas は style を持たないため第3引数 false 必須
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.shadowMap.enabled = quality !== 'low';

    if (this.composer && this.bloomPass) {
      try {
        this.composer.setPixelRatio(dpr);
        this.composer.setSize(this.width, this.height);
        this.bloomPass.setSize(this.width, this.height);
      } catch (err) {
        console.warn('[BattleRenderer] Post-processing resize failed; disabling Bloom:', err);
        this.bloomPass.dispose();
        this.composer.dispose();
        this.bloomPass = null;
        this.composer = null;
      }
    }

    this.camera.aspect = this.width / this.height;
    // モバイル縦長でも両レーンが収まるようにFOVを自動調整（PC=48 / 縦画面=60）
    this.camera.fov = this.camera.aspect < 1.0 ? 60 : 48;
    this.camera.updateProjectionMatrix();
  }

  private initInstancedMesh(im: THREE.InstancedMesh): void {
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    this.dummy.position.set(0, 0, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.setScalar(1);
    this.dummy.updateMatrix();
    im.setMatrixAt(0, this.dummy.matrix);
    im.setColorAt(0, new THREE.Color('#ffffff'));
    im.count = 0;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    this.scene.add(im);
  }

  private setupScene(): void {
    const initialStage = STAGES[0];
    this.scene.background = new THREE.Color(initialStage.palette.skyBottom);
    this.scene.fog = new THREE.Fog(initialStage.palette.fogColor, 50, 135);

    this.scene.add(this.ambientLight);
    this.sunLight.position.set(-14, 24, 14);
    this.sunLight.castShadow = true;
    const shadowRes = this.quality === 'low' ? 512 : this.quality === 'high' ? 1536 : 1024;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 80;
    this.sunLight.shadow.camera.left = -12;
    this.sunLight.shadow.camera.right = 12;
    this.sunLight.shadow.camera.top = 14;
    this.sunLight.shadow.camera.bottom = -36;
    this.scene.add(this.sunLight);

    // 後方斜め上からのSFリムライト（ガンメタ装甲の輪郭をシャープに際立たせる）
    this.rimLightCyan.position.set(16, 14, -26);
    this.rimLightCyan.castShadow = false;
    this.rimLightWarm.position.set(-16, 10, -24);
    this.rimLightWarm.castShadow = false;
    this.scene.add(this.rimLightCyan, this.rimLightWarm);

    // 海面
    const waterTex = this.textures.getWaterTexture(initialStage.palette.waterColor);
    this.waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: 0.35,
      metalness: 0.25,
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 260), this.waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(0, -12, -55);
    this.scene.add(this.waterMesh);

    // 高架道路本体（微光沢アスファルト）
    const roadTex = this.textures.getRoadTexture(
      initialStage.palette.roadColor,
      initialStage.palette.roadLineColor
    );
    this.roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.52,
      metalness: 0.22,
    });
    this.roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 190), this.roadMat);
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.position.set(0, 0, -68);
    this.roadMesh.receiveShadow = true;
    this.scene.add(this.roadMesh);

    // 神聖な蒼白の防衛結界ライン（z = +1.75 に横一線描画＋両端の小祠ポスト）
    this.defenseLineMat = new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.92,
    });
    const defenseLine = new THREE.Mesh(
      new THREE.BoxGeometry(13.2, 0.05, 0.14),
      this.defenseLineMat
    );
    defenseLine.position.set(0, 0.04, 1.75);
    this.scene.add(defenseLine);

    this.defenseGlowMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const defenseGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(13.2, 0.72),
      this.defenseGlowMat
    );
    defenseGlow.rotation.x = -Math.PI / 2;
    defenseGlow.position.set(0, 0.03, 1.75);
    this.scene.add(defenseGlow);

    const shrineWoodMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.45 });
    const shrineRoofMat = new THREE.MeshStandardMaterial({ color: '#1c1917', metalness: 0.35, roughness: 0.45 });
    for (const sx of [-6.55, 6.55]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.24), shrineWoodMat);
      post.position.set(sx, 0.31, 1.75);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 4), shrineRoofMat);
      cap.position.set(sx, 0.72, 1.75);
      cap.rotation.y = Math.PI / 4;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), this.defenseLineMat);
      gem.position.set(sx, 0.5, 1.75);
      this.scene.add(post, cap, gem);
    }

    // 黒檀石の橋縁石 ＋ 朱色の欄干（手すり＋親柱＋金擬宝珠）
    const stripeTex = this.textures.getHazardStripeTexture();
    const stripeMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.58 });
    const vermilionRailMat = new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      emissive: '#450a0a',
      emissiveIntensity: 0.22,
      roughness: 0.42,
      metalness: 0.12,
    });
    const goldOrnamentMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#a16207',
      emissiveIntensity: 0.32,
      metalness: 0.78,
      roughness: 0.24,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.75 });
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 190), stripeMat);
      curb.position.set(side * 6.75, 0.18, -68);
      curb.receiveShadow = true;
      this.scene.add(curb);

      const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 190), darkStoneMat);
      lowerBeam.position.set(side * 7.1, 0.24, -68);
      this.scene.add(lowerBeam);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 190), vermilionRailMat);
      midRail.position.set(side * 7.1, 0.68, -68);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 190), vermilionRailMat);
      topRail.position.set(side * 7.1, 1.08, -68);
      this.scene.add(midRail, topRail);

      for (let bz = 14; bz > -140; bz -= 6) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.24, 0.26), vermilionRailMat);
        post.position.set(side * 7.1, 0.62, bz);
        this.scene.add(post);
        if (bz % 12 === 0 || bz % 12 === 2) {
          const giboshi = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), goldOrnamentMat);
          giboshi.scale.set(1, 1.35, 1);
          giboshi.position.set(side * 7.1, 1.35, bz);
          this.scene.add(giboshi);
        }
      }
    }

    // 朱塗りの橋脚鳥居タワー＋揺れる赤い提灯＋篝火（5セット循環）
    this.pylonMat = new THREE.MeshStandardMaterial({
      color: initialStage.palette.pylonColor,
      roughness: 0.42,
      metalness: 0.15,
    });
    this.cableMat = new THREE.MeshBasicMaterial({ color: initialStage.palette.cableColor });
    const lanternPaperMat = new THREE.MeshBasicMaterial({ color: '#ffedd5' });
    const lanternRedMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    const flameCoreMat = new THREE.MeshBasicMaterial({ color: '#fb923c' });

    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Group();
      seg.position.z = 10 - i * 32;

      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 14.5, 10), this.pylonMat);
        pillar.position.set(side * 7.5, 6.6, 0);
        pillar.castShadow = true;
        seg.add(pillar);

        const baseStone = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 1.2, 10), darkStoneMat);
        baseStone.position.set(side * 7.5, 0.6, 0);
        seg.add(baseStone);

        const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 10), goldOrnamentMat);
        goldBand.position.set(side * 7.5, 12.2, 0);
        seg.add(goldBand);

        // 朱の大貫（橋を挟み込むシルエット）
        const capArm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.46, 0.9), this.pylonMat);
        capArm.position.set(side * 6.95, 13.6, 0);
        seg.add(capArm);

        // 提灯＆篝火（各セグメントの2箇所）
        for (const lz of [-15, 0]) {
          const woodPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.8, 6), darkStoneMat);
          woodPole.position.set(side * 6.95, 1.9, lz);
          seg.add(woodPole);

          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.12), vermilionRailMat);
          arm.position.set(side * 6.55, 3.72, lz);
          seg.add(arm);

          const lantern = new THREE.Group();
          lantern.position.set(side * 6.22, 3.65, lz);
          const lBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 8), lanternPaperMat);
          lBody.position.y = -0.34;
          const lCapTop = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 8), lanternRedMat);
          lCapTop.position.y = -0.04;
          const lCapBot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.08, 8), lanternRedMat);
          lCapBot.position.y = -0.64;
          lantern.add(lBody, lCapTop, lCapBot);
          seg.add(lantern);
          this.lanternLights.push(lantern);

          // 篝火台（足元の石台＋燃える炎）
          if (lz === 0) {
            const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.75, 6), darkStoneMat);
            stand.position.set(side * 6.52, 0.95, 2.2);
            const fire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 6), flameCoreMat);
            fire.position.set(side * 6.52, 1.5, 2.2);
            seg.add(stand, fire);
          }
        }
      }

      // 上空を跨ぐ朱の大橋アーチ梁（橋門）
      if (i % 2 === 0) {
        const crossKasagi = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.62, 1.05), this.pylonMat);
        crossKasagi.position.set(0, 14.1, 0);
        const crossNuki = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.38, 0.65), vermilionRailMat);
        crossNuki.position.set(0, 12.1, 0);
        seg.add(crossKasagi, crossNuki);
      }

      this.bridgeSegments.push(seg);
      this.scene.add(seg);
    }

    // 遠景：夜空の大きな黄金の満月（霧の影響を受けない遠景シンボル）
    this.moonMesh = new THREE.Mesh(
      new THREE.CircleGeometry(18, 36),
      new THREE.MeshBasicMaterial({ color: '#fef08a', fog: false })
    );
    this.moonMesh.position.set(-22, 42, -145);
    this.scene.add(this.moonMesh);

    // 遠景：和風城郭（天守閣シルエット＋石垣＋黄金鯱＋暖色障子灯）
    const bldgTex = this.textures.getBuildingWindowTexture(
      initialStage.palette.buildingColor,
      initialStage.palette.buildingEmissive
    );
    this.buildingMat = new THREE.MeshStandardMaterial({
      map: bldgTex,
      roughness: 0.72,
      metalness: 0.12,
    });
    this.craneMat = new THREE.MeshStandardMaterial({
      color: initialStage.palette.craneColor,
      roughness: 0.65,
    });
    const roofTileMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.55,
      metalness: 0.25,
    });

    for (let i = 0; i < 6; i++) {
      const bGroup = new THREE.Group();
      bGroup.position.z = 12 - i * 28;

      for (const side of [-1, 1]) {
        const baseX = side * (22 + (i % 2) * 5);
        // 石垣土台
        const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 8.6, 12, 4), darkStoneMat);
        stoneBase.rotation.y = Math.PI / 4;
        stoneBase.position.set(baseX, -6, 0);
        bGroup.add(stoneBase);

        // 重厚な多層天守閣
        const tiers = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 3 : 2;
        let curY = 2;
        for (let t = 0; t < tiers; t++) {
          const w = 8.4 - t * 2.1;
          const h = 4.6 - t * 0.6;
          const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), this.buildingMat);
          body.position.set(baseX, curY + h * 0.5, 0);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.92, 2.2, 4), roofTileMat);
          roof.rotation.y = Math.PI / 4;
          roof.position.set(baseX, curY + h + 0.9, 0);
          bGroup.add(body, roof);
          curY += h + 1.4;
        }
        // 最頂部の金鯱風飾り
        const finial = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.4), goldOrnamentMat);
        finial.position.set(baseX, curY + 0.9, 0);
        bGroup.add(finial);

        // 奥手の門櫓シルエット
        const h2 = 12 + ((i * 7) % 10);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(6.5, h2, 6.5), this.buildingMat);
        tower.position.set(side * 34, h2 * 0.5 - 12, -12);
        const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), roofTileMat);
        towerRoof.rotation.y = Math.PI / 4;
        towerRoof.position.set(side * 34, h2 - 12 + 1.1, -12);
        bGroup.add(tower, towerRoof);
      }

      this.buildingSegments.push(bGroup);
      this.scene.add(bGroup);
    }

    // 上空遠景の浮遊鬼火・妖怪灯籠
    for (let i = 0; i < 2; i++) {
      const spiritGroup = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 0),
        new THREE.MeshBasicMaterial({ color: i === 0 ? '#38bdf8' : '#fb923c' })
      );
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.6, 0.12, 6, 18),
        new THREE.MeshBasicMaterial({
          color: '#fde047',
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.rotation.x = Math.PI / 2;
      spiritGroup.add(core, halo);
      spiritGroup.position.set(i === 0 ? -18 : 20, 18 + i * 3, -45 - i * 28);
      this.hoverCarriers.push(spiritGroup);
      this.scene.add(spiritGroup);
    }

    // 自機（2.5D和風将軍ビルボード＋武器スプライト＋接地影）
    this.captainGroup = new THREE.Group();
    const shadowTex = this.sprites.getGroundShadowTexture();
    const capShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    this.captainShadowMesh = new THREE.Mesh(this.spritePlaneGeo, capShadowMat);
    this.captainShadowMesh.rotation.x = -Math.PI / 2;
    this.captainShadowMesh.position.set(0, 0.025, 0);
    this.captainShadowMesh.scale.set(1.45, 1.05, 1);
    this.captainGroup.add(this.captainShadowMesh);

    this.captainBillboardMat = new THREE.MeshBasicMaterial({
      map: this.sprites.getTexture('shogun_tier0'),
      transparent: true,
      alphaTest: 0.35,
      depthWrite: true,
      side: THREE.DoubleSide,
      color: '#ececec',
    });
    this.captainBillboardMesh = new THREE.Mesh(this.spritePlaneGeo, this.captainBillboardMat);
    this.captainBillboardMesh.position.set(0, 0.96, 0);
    this.captainBillboardMesh.rotation.x = -0.32;
    this.captainGroup.add(this.captainBillboardMesh);

    this.captainWeaponMat = new THREE.MeshBasicMaterial({
      map: this.sprites.getTexture('weapon_matchlock'),
      transparent: true,
      alphaTest: 0.35,
      depthWrite: false,
      side: THREE.DoubleSide,
      color: '#f4f4f5',
    });
    this.captainWeaponMesh = new THREE.Mesh(this.spritePlaneGeo, this.captainWeaponMat);
    this.captainWeaponMesh.position.set(0.42, 0.92, -0.2);
    this.captainWeaponMesh.rotation.x = -0.32;
    this.captainWeaponMesh.scale.set(0.84, 0.84, 1);
    this.captainGroup.add(this.captainWeaponMesh);

    // 鋭い十字星型の白金マズルフラッシュ
    const flashGroup = new THREE.Group();
    const fOuterMat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fCoreMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.09), fOuterMat);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.09), fOuterMat);
    const f3 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.07), fCoreMat);
    f3.rotation.z = Math.PI / 4;
    const f4 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.07), fCoreMat);
    f4.rotation.z = -Math.PI / 4;
    flashGroup.add(f1, f2, f3, f4);
    flashGroup.position.set(0.62, 1.08, -0.45);
    flashGroup.visible = false;
    this.captainMuzzleFlash = flashGroup;
    this.captainGroup.add(flashGroup);

    this.captainGroup.scale.setScalar(0.85);
    this.scene.add(this.captainGroup);
    this.setupCaptainEvolutionRig();

    // 頭上「将」マーカー
    this.markerMat = new THREE.SpriteMaterial({
      map: this.textures.getPlayerMarkerTexture(false),
      depthTest: false,
    });
    this.markerSprite = new THREE.Sprite(this.markerMat);
    this.markerSprite.position.set(0, 1.95, 0);
    this.markerSprite.scale.set(0.78, 0.54, 1);
    this.scene.add(this.markerSprite);

    // 足元金色当たり判定円（6分割レーン1.55幅に収まる直径1.12・進化Tierに関わらずサイズ固定）
    this.hitboxMat = new THREE.MeshBasicMaterial({
      map: this.textures.getHitboxRingTexture(false),
      transparent: true,
      depthWrite: false,
    });
    this.hitboxMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), this.hitboxMat);
    this.hitboxMesh.rotation.x = -Math.PI / 2;
    this.hitboxMesh.position.set(0, 0.04, 0);
    this.scene.add(this.hitboxMesh);

    // 回避方向シアン矢印
    this.escapeArrowGroup = new THREE.Group();
    const arrowMat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.24), arrowMat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.45, 4), arrowMat);
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.45;
    this.escapeArrowGroup.add(shaft, tip);
    this.escapeArrowGroup.visible = false;
    this.scene.add(this.escapeArrowGroup);

    // 無双／極限回避オーラリング
    this.overdriveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.78, 24),
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      })
    );
    this.overdriveRing.rotation.x = -Math.PI / 2;
    this.overdriveRing.position.set(0, 0.06, 0);
    this.overdriveRing.visible = false;
    this.scene.add(this.overdriveRing);

    // 共有ユニットアセット（丸太・火薬樽・兵糧箱・宝船など3Dギミック用）
    this.sharedUnitAssets = createSharedUnitAssets();

    // タイトル背景用の2.5D大絡繰ボス＋妖弓兵スプライト
    this.titleMechGroup = new THREE.Group();
    const titleBossMat = new THREE.MeshBasicMaterial({
      map: this.sprites.getTexture('boss_giant_spider'),
      transparent: true,
      alphaTest: 0.35,
      depthWrite: true,
      side: THREE.DoubleSide,
      color: '#ececec',
    });
    this.sprites.bindMaterial('boss_giant_spider', titleBossMat);
    const titleBossMesh = new THREE.Mesh(this.spritePlaneGeo, titleBossMat);
    titleBossMesh.position.set(0, 2.75, 0);
    titleBossMesh.scale.set(6.2, 5.5, 1);
    const titleBossShadow = new THREE.Mesh(
      this.spritePlaneGeo,
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    titleBossShadow.rotation.x = -Math.PI / 2;
    titleBossShadow.position.set(0, 0.025, 0);
    titleBossShadow.scale.set(6.2, 3.6, 1);
    this.titleMechGroup.add(titleBossShadow, titleBossMesh);
    this.titleMechGroup.position.set(2.4, 0, -14);
    this.scene.add(this.titleMechGroup);

    const archerMat = new THREE.MeshBasicMaterial({
      map: this.sprites.getTexture('enemy_archer'),
      transparent: true,
      alphaTest: 0.35,
      depthWrite: true,
      side: THREE.DoubleSide,
      color: '#ececec',
    });
    this.sprites.bindMaterial('enemy_archer', archerMat);
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const m = new THREE.Mesh(this.spritePlaneGeo, archerMat);
      m.scale.set(1.25, 1.65, 1);
      grp.add(m);
      grp.position.set(-4 + i * 4, 4.8 + (i % 2), -10 - i * 3);
      this.titleDrones.push(grp);
      this.scene.add(grp);
    }

    // 互換ダミー（旧爆撃機は非表示維持）
    this.bomberGroup = new THREE.Group();
    this.bomberGroup.visible = false;

    // 2.5D 加算合成弾幕 InstancedMesh プール（全10種武器＋足軽霊矢＋式神弾）
    const bulletSpecs: Array<{
      kind: BulletSpriteKind;
      spriteKey: SpriteKey;
      max: number;
      additive: boolean;
    }> = [
      { kind: 'shogun_gold', spriteKey: 'proj_shogun_gold', max: 140, additive: true },
      { kind: 'ashigaru_arrow', spriteKey: 'proj_ashigaru_arrow', max: 220, additive: true },
      { kind: 'slash_gold', spriteKey: 'proj_slash_gold', max: 90, additive: true },
      { kind: 'weapon_slash', spriteKey: 'proj_weapon_slash', max: 80, additive: true },
      { kind: 'weapon_matchlock', spriteKey: 'proj_weapon_matchlock', max: 120, additive: true },
      { kind: 'weapon_bow', spriteKey: 'proj_weapon_bow', max: 80, additive: true },
      { kind: 'weapon_shuriken', spriteKey: 'proj_weapon_shuriken', max: 60, additive: false },
      { kind: 'weapon_cannon', spriteKey: 'proj_weapon_cannon', max: 40, additive: true },
      { kind: 'weapon_kusarigama', spriteKey: 'proj_weapon_kusarigama', max: 40, additive: false },
      { kind: 'weapon_ofuda', spriteKey: 'proj_weapon_ofuda', max: 80, additive: false },
      { kind: 'weapon_odachi', spriteKey: 'proj_weapon_odachi', max: 40, additive: true },
      { kind: 'weapon_horokudama', spriteKey: 'proj_weapon_horokudama', max: 30, additive: false },
      { kind: 'weapon_tessen', spriteKey: 'proj_weapon_tessen', max: 60, additive: true },
      { kind: 'weapon_flute', spriteKey: 'proj_weapon_flute', max: 24, additive: true },
      { kind: 'weapon_kasha', spriteKey: 'proj_weapon_kasha', max: 24, additive: false },
      { kind: 'weapon_kagura', spriteKey: 'proj_weapon_kagura', max: 24, additive: true },
      { kind: 'summon_orb', spriteKey: 'proj_summon_orb', max: 60, additive: true },
    ];
    for (const spec of bulletSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.sprites.getTexture(spec.spriteKey),
        transparent: true,
        opacity: 0.96,
        alphaTest: spec.additive ? 0 : 0.25,
        blending: spec.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: !spec.additive,
        side: THREE.DoubleSide,
      });
      this.sprites.bindMaterial(spec.spriteKey, mat);
      const inst = new THREE.InstancedMesh(this.spritePlaneGeo, mat, spec.max);
      this.initInstancedMesh(inst);
      this.bulletPools.set(spec.kind, { instanced: inst, max: spec.max });
    }

    // 薙刀・旋風 回転刃プール（最大8枚）
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.sprites.getTexture('proj_weapon_naginata'),
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.sprites.bindMaterial('proj_weapon_naginata', mat);
      const mesh = new THREE.Mesh(this.spritePlaneGeo, mat);
      mesh.rotation.order = 'YXZ';
      mesh.visible = false;
      this.scene.add(mesh);
      this.orbitBladePool.push({ mesh, mat });
    }

    // 妖術・鬼火の陣 地面プール（最大6枚）
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.sprites.getTexture('proj_weapon_firepool'),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.sprites.bindMaterial('proj_weapon_firepool', mat);
      const mesh = new THREE.Mesh(this.spritePlaneGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.firePoolMeshes.push({ mesh, mat });
    }

    // 雷神ノ太刀 縦落雷スプライトプール（最大8本）
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.sprites.getTexture('proj_weapon_lightning'),
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.sprites.bindMaterial('proj_weapon_lightning', mat);
      const mesh = new THREE.Mesh(this.spritePlaneGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.lightningStrikePool.push({ mesh, mat });
    }

    // 実体敵弾幕プール（最大48発：見て避ける火矢・鬼火・氷柱・風刃）
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.sprites.getTexture('proj_enemy_fireball'),
        transparent: true,
        alphaTest: 0.2,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.spritePlaneGeo, mat);
      mesh.rotation.order = 'YXZ';
      mesh.visible = false;
      this.scene.add(mesh);
      this.enemyBulletPool.push({ mesh, mat });
    }

    // 敵の残留業火・毒沼・氷結ゾーンプール（最大12枚）
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.sprites.getTexture('fx_hazard_poison'),
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.spritePlaneGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.hazardPoolSprites.push({ mesh, mat });
    }

    // 千本火矢の雨（降下火矢プール 48本）
    const rainMat = new THREE.MeshBasicMaterial({
      map: this.sprites.getTexture('proj_rain_arrow'),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sprites.bindMaterial('proj_rain_arrow', rainMat);
    for (let i = 0; i < 48; i++) {
      const mesh = new THREE.Mesh(this.spritePlaneGeo, rainMat);
      mesh.rotation.order = 'YXZ';
      mesh.visible = false;
      this.scene.add(mesh);
      this.rainArrowPool.push({
        active: false,
        mesh,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
      });
    }

    // 浮世絵風和風爆発スプライトプール（24個）
    const expTex = this.sprites.getTexture('fx_explosion_scroll');
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.SpriteMaterial({
        map: expTex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.sprites.bindMaterial('fx_explosion_scroll', mat);
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 18;
      this.scene.add(sprite);
      this.explosionPool.push({
        active: false,
        sprite,
        mat,
        life: 0,
        maxLife: 0.42,
        maxScale: 4.2,
      });
    }

    // 陣笠足軽＆赤備え精鋭侍 2.5Dビルボードプール（最大24人）
    for (let i = 0; i < 32; i++) {
      const root = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        map: this.sprites.getTexture('ashigaru'),
        transparent: true,
        alphaTest: 0.35,
        depthWrite: true,
        side: THREE.DoubleSide,
        color: '#ececec',
      });
      const mesh = new THREE.Mesh(this.spritePlaneGeo, mat);
      mesh.rotation.x = -0.32;
      mesh.position.set(0, 0.62, 0);
      const shadow = new THREE.Mesh(
        this.spritePlaneGeo,
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(0, 0.025, 0);
      shadow.scale.set(0.92, 0.65, 1);
      root.add(shadow, mesh);
      root.visible = false;
      this.scene.add(root);
      this.soldierPool.push({
        root,
        mesh,
        mat,
        shadow,
        lastKey: 'ashigaru',
      });
    }

    // 2.5D 小判スプライトプール（マグネット吸引・最大90枚）
    for (let i = 0; i < 90; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.sprites.getTexture('obj_koban'),
        transparent: true,
        alphaTest: 0.3,
        depthWrite: true,
        side: THREE.DoubleSide,
        color: '#ffffff',
      });
      this.sprites.bindMaterial('obj_koban', mat);
      const mesh = new THREE.Mesh(this.spritePlaneGeo, mat);
      mesh.rotation.x = -0.25;
      mesh.visible = false;
      this.scene.add(mesh);
      this.kobanPool.push({ mesh, mat });
    }

    // ホーミング・マイクロミサイル InstancedMesh（最大48発・lookAt向けに+Z先端）
    const missileCoreGeo = new THREE.ConeGeometry(0.11, 0.56, 6);
    missileCoreGeo.rotateX(Math.PI / 2);
    this.missileCoreInstanced = new THREE.InstancedMesh(
      missileCoreGeo,
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      48
    );
    this.initInstancedMesh(this.missileCoreInstanced);

    const missileGlowGeo = new THREE.ConeGeometry(0.19, 0.85, 6);
    missileGlowGeo.rotateX(Math.PI / 2);
    this.missileGlowInstanced = new THREE.InstancedMesh(
      missileGlowGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      48
    );
    this.initInstancedMesh(this.missileGlowInstanced);

    // チェーンライトニング電撃アークプール（最大24本）
    for (let i = 0; i < 24; i++) {
      const dummyGeo1 = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(0, 0, -1),
      ]);
      const dummyGeo2 = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(0, 0, -1),
      ]);
      const outerMat = new THREE.LineBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coreMat = new THREE.LineBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerLine = new THREE.Line(dummyGeo1, outerMat);
      const coreLine = new THREE.Line(dummyGeo2, coreMat);
      outerLine.visible = false;
      coreLine.visible = false;
      outerLine.frustumCulled = false;
      coreLine.frustumCulled = false;
      this.scene.add(outerLine, coreLine);
      this.lightningPool.push({
        active: false,
        outerLine,
        coreLine,
        outerMat,
        coreMat,
        life: 0,
        maxLife: 0.18,
      });
    }

    // オービタル・レーザー（衛星軌道垂直ビーム＋クレーターリング・最大4本）
    const orbOuterGeo = new THREE.CylinderGeometry(0.85, 1.0, 32, 16, 1, true);
    const orbCoreGeo = new THREE.CylinderGeometry(0.32, 0.38, 32, 12);
    const orbRingGeo = new THREE.RingGeometry(0.95, 1.45, 28);
    for (let i = 0; i < 4; i++) {
      const group = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: '#e879f9',
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#f0abfc',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerMesh = new THREE.Mesh(orbOuterGeo, outerMat);
      outerMesh.position.y = 16;
      const coreMesh = new THREE.Mesh(orbCoreGeo, coreMat);
      coreMesh.position.y = 16;
      const ringMesh = new THREE.Mesh(orbRingGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.08;
      group.add(outerMesh, coreMesh, ringMesh);
      group.visible = false;
      this.scene.add(group);
      this.orbitalLaserPool.push({ group, outerMat, coreMat, ringMesh, ringMat });
    }

    // ボス金色弱点ターゲットリング
    this.bossWeakPointGroup = new THREE.Group();
    const wpOuter = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.09, 10, 28),
      new THREE.MeshBasicMaterial({ color: '#facc15' })
    );
    wpOuter.rotation.x = -Math.PI / 2;
    this.bossWeakPointInner = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 24),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.bossWeakPointInner.rotation.x = -Math.PI / 2;
    this.bossWeakPointInner.position.y = 0.02;
    this.bossWeakPointGroup.add(wpOuter, this.bossWeakPointInner);
    this.bossWeakPointGroup.visible = false;
    this.scene.add(this.bossWeakPointGroup);

    // ボス シールド崩壊時の大型白い照準レティクル「◎＋×」
    this.bossBreakReticle = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.getBreakReticleTexture(),
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })
    );
    this.bossBreakReticle.renderOrder = 25;
    this.bossBreakReticle.scale.set(3.2, 3.2, 1);
    this.bossBreakReticle.visible = false;
    this.scene.add(this.bossBreakReticle);

    // 敵の赤い妖弾・火矢プール（2.5D加算合成板ポリゴン・最大16個）
    const enemyArrowMat = new THREE.MeshBasicMaterial({
      map: this.sprites.getTexture('proj_enemy_fireball'),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sprites.bindMaterial('proj_enemy_fireball', enemyArrowMat);
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(this.spritePlaneGeo, enemyArrowMat);
      mesh.rotation.order = 'YXZ';
      mesh.visible = false;
      this.scene.add(mesh);
      this.enemyProjMeshes.push(mesh);
    }

    // 垂直の赤い爆撃着弾柱プール (12個)
    const pillarOuterGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 14, 1, true);
    const pillarInnerGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.0, 10);
    for (let i = 0; i < 12; i++) {
      const group = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerMesh = new THREE.Mesh(pillarOuterGeo, outerMat);
      outerMesh.position.y = 0.5;
      const innerMesh = new THREE.Mesh(pillarInnerGeo, innerMat);
      innerMesh.position.y = 0.5;
      group.add(outerMesh, innerMesh);
      group.visible = false;
      this.scene.add(group);
      this.impactPillars.push({
        active: false,
        group,
        outerMat,
        innerMat,
        life: 0,
        maxLife: 0.34,
        baseRadius: 1.2,
        baseHeight: 11,
      });
    }

    // 衝撃波リングプール (16個)
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#facc15',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.0, 24), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.36,
        maxRadius: 2.4,
      });
    }

    // 和風墨絵ヒットエフェクトプール (28個・fx_hit_ink_slash スプライト)
    const hitInkTex = this.sprites.getTexture('fx_hit_ink_slash');
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.SpriteMaterial({
        map: hitInkTex,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
      });
      this.sprites.bindMaterial('fx_hit_ink_slash', mat);
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 16;
      this.scene.add(sprite);
      this.hitCrosses.push({
        active: false,
        sprite,
        mat,
        life: 0,
        maxLife: 0.22,
        baseScale: 1.4,
      });
    }

    // 3Dワールド空間フローティングテキストプール (30個)
    for (let i = 0; i < 30; i++) {
      const mat = new THREE.SpriteMaterial({
        transparent: true,
        opacity: 1,
        depthTest: false,
        depthWrite: false,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 20;
      this.scene.add(sprite);
      this.floatingPopups.push({
        active: false,
        sprite,
        mat,
        life: 0,
        maxLife: 0.75,
        baseScale: 1.0,
      });
    }

    this.particleInstanced = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.22),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      this.maxParticles
    );
    this.initInstancedMesh(this.particleInstanced);

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        color: new THREE.Color('#facc15'),
        size: 1,
      });
    }

    this.applyStagePalette(0);
  }

  private applyStagePalette(stageIndex: number): void {
    if (this.currentStageApplied === stageIndex) return;
    this.currentStageApplied = stageIndex;
    const stage = STAGES[stageIndex % STAGES.length];
    const p = stage.palette;

    (this.scene.background as THREE.Color).set(p.skyBottom);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(p.fogColor);
    }
    this.ambientLight.color.set(p.ambientColor);
    this.sunLight.color.set(p.sunColor);

    this.roadMat.map = this.textures.getRoadTexture(p.roadColor, p.roadLineColor);
    this.roadMat.needsUpdate = true;

    this.waterMesh.visible = stage.hasWater;
    if (stage.hasWater) {
      this.waterMat.map = this.textures.getWaterTexture(p.waterColor);
      this.waterMat.needsUpdate = true;
    }

    this.pylonMat.color.set(p.pylonColor);
    this.cableMat.color.set(p.cableColor);
    this.craneMat.color.set(p.craneColor);
    this.buildingMat.map = this.textures.getBuildingWindowTexture(
      p.buildingColor,
      p.buildingEmissive
    );
    this.buildingMat.needsUpdate = true;
  }

  renderFrame(snap: FrameSnapshot): void {
    const dt = this.lastFrameTime > 0 ? Math.min(0.05, snap.time - this.lastFrameTime) : 1 / 60;
    this.lastFrameTime = snap.time;

    this.applyStagePalette(snap.stageIndex);
    if (this.bloomPass) {
      this.bloomPass.strength = snap.reducedFlash ? 0.24 : 0.34;
    }

    // 道路＆海面スクロール＋水色防衛ライン脈動
    if (this.roadMat.map) {
      this.roadMat.map.offset.y = -(snap.scrollDistance * 0.085) % 1;
    }
    if (this.waterMat.map) {
      this.waterMat.map.offset.y = -(snap.scrollDistance * 0.025) % 1;
    }
    this.defenseLineMat.opacity = 0.85 + Math.sin(snap.time * 5) * 0.12;
    this.defenseGlowMat.opacity = 0.26 + Math.sin(snap.time * 5) * 0.08;

    // 朱橋＆提灯揺れ＆天守閣循環
    const bridgeSpan = 32 * 5;
    for (let i = 0; i < this.bridgeSegments.length; i++) {
      const z = ((10 - i * 32 + snap.scrollDistance) % bridgeSpan + bridgeSpan) % bridgeSpan - 140;
      this.bridgeSegments[i].position.z = z;
    }
    for (let i = 0; i < this.lanternLights.length; i++) {
      this.lanternLights[i].rotation.z = Math.sin(snap.time * 2.8 + i * 1.1) * 0.14;
    }
    const bldgSpan = 28 * 6;
    for (let i = 0; i < this.buildingSegments.length; i++) {
      const z = ((12 - i * 28 + snap.scrollDistance * 0.72) % bldgSpan + bldgSpan) % bldgSpan - 150;
      this.buildingSegments[i].position.z = z;
    }

    // タイトル用大絡繰2.5D＆妖弓兵表示制御
    const showTitleScene = snap.cameraMode !== 'battle';
    this.titleMechGroup.visible = showTitleScene;
    if (showTitleScene) {
      this.titleMechGroup.position.y = Math.sin(snap.time * 1.5) * 0.22;
      this.titleMechGroup.rotation.z = Math.sin(snap.time * 0.9) * 0.03;
    }
    for (let i = 0; i < this.titleDrones.length; i++) {
      const d = this.titleDrones[i];
      d.visible = showTitleScene;
      if (showTitleScene) {
        d.position.y = 4.8 + Math.sin(snap.time * 2.4 + i) * 0.4;
        d.position.x = -4 + i * 4 + Math.cos(snap.time + i) * 0.8;
      }
    }

    // 上空の鬼火灯籠巡回
    for (let i = 0; i < this.hoverCarriers.length; i++) {
      const c = this.hoverCarriers[i];
      c.position.x = (i === 0 ? -18 : 19) + Math.sin(snap.time * 0.35 + i) * 4;
      c.position.y = 18 + i * 3 + Math.sin(snap.time * 1.4 + i) * 0.4;
      c.position.z = -52 - i * 24 + ((snap.time * 3.5) % 40);
      c.rotation.y = snap.time * 1.6;
    }

    // 将軍 2.5Dビルボード＆歩行バウンス＆武器持ち替え＆リコイル＆進化演出
    const isMovingBattle = snap.cameraMode === 'battle' || snap.cameraMode === 'transition';
    const walkPhase = snap.time * 12;
    const capBob = isMovingBattle ? Math.abs(Math.cos(walkPhase)) * 0.09 : 0;
    const capTilt = isMovingBattle ? Math.sin(walkPhase * 0.5) * 0.045 : 0;
    const recoil = snap.cameraMode === 'battle' ? snap.playerShootRecoil : 0;
    this.captainGroup.position.set(snap.playerX, capBob, 0);
    this.captainGroup.rotation.z =
      Math.max(-0.18, Math.min(0.18, -snap.playerMoveTilt * 0.08)) + capTilt;
    this.captainGroup.rotation.y = 0;

    const tier = snap.cameraMode === 'battle' ? snap.captainEvolutionTier : 0;
    if (tier > this.lastCaptainEvoTier && snap.cameraMode === 'battle') {
      this.evoBounceTimer = 0.56;
      this.spawnBurstAndShockwave(snap.playerX, 0.5, 0, '#facc15', 18, 8.5, 3.0);
    }
    this.lastCaptainEvoTier = tier;

    const targetMult = 1.0 + Math.min(11, Math.max(0, tier)) * 0.077;
    if (this.evoBounceTimer > 0) {
      this.evoBounceTimer = Math.max(0, this.evoBounceTimer - dt);
      const p = 1 - this.evoBounceTimer / 0.56;
      const overshoot =
        p < 0.35
          ? (p / 0.35) * 0.16
          : 0.16 * Math.cos(((p - 0.35) / 0.65) * Math.PI * 1.5) * (1 - p);
      this.captainScaleMult +=
        (targetMult * (1 + overshoot) - this.captainScaleMult) * Math.min(1, dt * 22);
    } else {
      this.captainScaleMult += (targetMult - this.captainScaleMult) * Math.min(1, dt * 10);
    }

    const shogunKey: SpriteKey =
      tier >= 9
        ? 'shogun_tier3'
        : tier >= 6
          ? 'shogun_tier2'
          : tier >= 3
            ? 'shogun_tier1'
            : 'shogun_tier0';
    const shogunTex = this.sprites.getTexture(shogunKey);
    if (this.captainBillboardMat.map !== shogunTex) {
      this.captainBillboardMat.map = shogunTex;
      this.captainBillboardMat.needsUpdate = true;
    }

    const shogunBaseH = 1.95;
    const shogunAspect = this.sprites.getAspect(shogunKey);
    this.captainBillboardMesh.scale.set(shogunBaseH * shogunAspect, shogunBaseH, 1);
    this.captainBillboardMesh.position.set(0, shogunBaseH * 0.48, 0);

    const effectiveScale = 0.92 * this.captainScaleMult;
    this.captainGroup.scale.setScalar(effectiveScale);
    // 接地影はジャンプ揺れに関わらず橋床 y=0.025 に張り付かせる
    this.captainShadowMesh.position.set(0, (0.025 - capBob) / effectiveScale, 0);

    // 進化オーラ＆金粉粒子追従
    this.updateCaptainEvolutionRig(dt, snap, tier, effectiveScale, capBob);

    // 主武器スプライト更新＋射撃リコイル＋マズルフラッシュ
    this.currentPrimaryId = snap.primaryWeaponId;
    const wShape = EQUIPMENT_MAP[this.currentPrimaryId]?.modelShape ?? 'rifle';
    const weaponKey: SpriteKey =
      this.currentPrimaryId === 'weapon_matchlock'
        ? 'weapon_matchlock'
        : this.currentPrimaryId === 'weapon_hama_bow' ||
            this.currentPrimaryId === 'weapon_ofuda' ||
            this.currentPrimaryId === 'weapon_tessen' ||
            this.currentPrimaryId === 'weapon_kagura_bell'
          ? 'weapon_bow'
          : this.currentPrimaryId === 'weapon_onibi_cannon' ||
              this.currentPrimaryId === 'weapon_horokudama' ||
              this.currentPrimaryId === 'weapon_kasha_wheel'
            ? 'weapon_cannon'
            : this.currentPrimaryId.startsWith('weapon_')
              ? 'weapon_katana'
              : wShape === 'shotgun' || wShape === 'wave' || wShape === 'boomerang' || wShape === 'arcgun'
                ? 'weapon_katana'
                : wShape === 'pulse' || wShape === 'twin' || wShape === 'beam' || wShape === 'helix'
                  ? 'weapon_bow'
                  : wShape === 'gatling' || wShape === 'cannon' || wShape === 'missile' || wShape === 'railgun'
                    ? 'weapon_cannon'
                    : 'weapon_matchlock';
    const weaponTex = this.sprites.getTexture(weaponKey);
    if (this.captainWeaponMat.map !== weaponTex) {
      this.captainWeaponMat.map = weaponTex;
      this.captainWeaponMat.needsUpdate = true;
    }

    const recoilKick = Math.max(snap.muzzleFlash * 0.85, recoil);
    this.captainWeaponMesh.visible = snap.cameraMode !== 'title';
    this.captainWeaponMesh.position.set(
      0.46 + snap.aimYaw * 0.16,
      0.86 - recoilKick * 0.05,
      -0.24 + recoilKick * 0.18
    );
    this.captainWeaponMesh.rotation.z = -snap.aimYaw * 0.7 + recoilKick * 0.32;

    this.captainMuzzleFlash.visible = snap.muzzleFlash > 0.12 && snap.cameraMode === 'battle';
    if (this.captainMuzzleFlash.visible) {
      this.captainMuzzleFlash.position.set(
        0.64 + snap.aimYaw * 0.25,
        1.06,
        -0.46
      );
      this.captainMuzzleFlash.rotation.z = snap.time * 40;
      this.captainMuzzleFlash.scale.setScalar(0.85 + snap.muzzleFlash * 0.65);
    }

    if (snap.dangerState.inDanger !== this.lastMarkerDanger) {
      this.lastMarkerDanger = snap.dangerState.inDanger;
      this.markerMat.map = this.textures.getPlayerMarkerTexture(this.lastMarkerDanger);
      this.markerMat.needsUpdate = true;
      this.hitboxMat.map = this.textures.getHitboxRingTexture(this.lastMarkerDanger);
      this.hitboxMat.needsUpdate = true;
    }

    this.markerSprite.visible = snap.cameraMode === 'battle';
    this.markerSprite.position.set(
      snap.playerX,
      2.0 * (0.4 + 0.6 * this.captainScaleMult) + Math.sin(snap.time * 4) * 0.06,
      0
    );
    // 当たり判定リングは進化してもTier 0サイズ固定（1.12）
    this.hitboxMesh.visible = snap.cameraMode === 'battle';
    this.hitboxMesh.position.set(snap.playerX, 0.04, 0);

    this.escapeArrowGroup.visible =
      snap.cameraMode === 'battle' &&
      snap.dangerState.inDanger &&
      snap.dangerState.escapeDir !== 0;
    if (this.escapeArrowGroup.visible) {
      const dir = snap.dangerState.escapeDir;
      this.escapeArrowGroup.position.set(
        snap.playerX + dir * (0.95 + Math.sin(snap.time * 14) * 0.12),
        0.48,
        0
      );
      this.escapeArrowGroup.rotation.y = dir > 0 ? 0 : Math.PI;
    }

    this.overdriveRing.visible = snap.overdriveActive && snap.cameraMode === 'battle';
    if (this.overdriveRing.visible) {
      this.overdriveRing.position.set(snap.playerX, 0.06, 0);
      this.overdriveRing.rotation.z = snap.time * 4;
    }

    // カメラ位置（自キャラを画面下25〜28%付近に引き上げ、背後兵士・防衛ラインも収まる構図）
    this.camBattlePos.set(snap.playerX * 0.22, 9.6, 10.6);
    this.camBattleLook.set(snap.playerX * 0.14, 0.3, -6.8);

    if (snap.cameraMode === 'title') {
      this.camera.position.copy(this.camTitlePos);
      this.camera.lookAt(this.camTitleLook);
    } else if (snap.cameraMode === 'transition') {
      const t = 1 - Math.pow(1 - snap.transitionProgress, 3);
      this.camera.position.lerpVectors(this.camTitlePos, this.camBattlePos, t);
      this.camCurrentLook.lerpVectors(this.camTitleLook, this.camBattleLook, t);
      this.camera.lookAt(this.camCurrentLook);
    } else {
      this.camera.position.lerp(this.camBattlePos, 0.16);
      if (snap.shakeIntensity > 0.005) {
        const amp = snap.shakeIntensity * snap.shakeIntensity * 0.65;
        const sx = Math.sin(snap.time * 79) * amp;
        const sy = Math.cos(snap.time * 67) * amp * 0.8;
        this.camera.position.x += sx;
        this.camera.position.y += sy;
        this.camCurrentLook.set(
          this.camBattleLook.x + sx * 0.55,
          this.camBattleLook.y + sy * 0.55,
          this.camBattleLook.z
        );
        this.camera.lookAt(this.camCurrentLook);
      } else {
        this.camera.lookAt(this.camBattleLook);
      }
    }

    // 随伴足軽＆精鋭侍 2.5Dビルボード同期
    const soldierCount = Math.min(this.soldierPool.length, snap.soldiers.length);
    for (let i = 0; i < this.soldierPool.length; i++) {
      const sItem = this.soldierPool[i];
      if (i >= soldierCount) {
        sItem.root.visible = false;
        continue;
      }
      const s = snap.soldiers[i];
      sItem.root.visible = true;
      const key: SpriteKey = s.tier === 'elite' ? 'samurai_elite' : 'ashigaru';
      const sTex = this.sprites.getTexture(key);
      if (sItem.lastKey !== key || sItem.mat.map !== sTex) {
        sItem.lastKey = key;
        sItem.mat.map = sTex;
        sItem.mat.needsUpdate = true;
      }
      const baseH = s.tier === 'elite' ? 1.46 : 1.24;
      const aspect = this.sprites.getAspect(key);
      const phase = snap.time * 12 + i * 0.9;
      const bob = isMovingBattle ? Math.abs(Math.cos(phase)) * 0.08 : 0;
      const sway = isMovingBattle ? Math.sin(phase * 0.5) * 0.06 : 0;
      const sRecoil = isMovingBattle ? Math.max(0, Math.sin(snap.time * 24 + i * 1.4)) : 0;

      sItem.root.position.set(s.x, bob, s.z);
      sItem.mesh.position.set(0, baseH * 0.48, sRecoil * 0.08);
      sItem.mesh.scale.set(baseH * aspect, baseH * (1 - sRecoil * 0.04), 1);
      sItem.mesh.rotation.z = sway;
      sItem.shadow.position.set(0, 0.025 - bob, 0);
      sItem.shadow.scale.set(baseH * 0.72, baseH * 0.52, 1);
    }

    // 2.5D 武器別弾幕・霊矢・太刀波・手裏剣・鎖鎌・霊符 InstancedMesh 同期
    this.dummy.rotation.order = 'YXZ';
    const poolCounts = new Map<BulletSpriteKind, number>();
    for (const k of this.bulletPools.keys()) {
      poolCounts.set(k, 0);
    }

    for (let i = 0; i < snap.bullets.length; i++) {
      const b = snap.bullets[i];
      const yaw = Math.atan2(-b.vx, -b.vz);
      const kind: BulletSpriteKind =
        b.spriteKind ??
        (b.color === '#38bdf8' || b.color === '#22d3ee'
          ? 'ashigaru_arrow'
          : b.isBeam
            ? 'slash_gold'
            : 'shogun_gold');
      const pool = this.bulletPools.get(kind) ?? this.bulletPools.get('shogun_gold');
      const resolvedKey: BulletSpriteKind = this.bulletPools.has(kind) ? kind : 'shogun_gold';
      if (!pool) continue;
      const idx = poolCounts.get(resolvedKey) ?? 0;
      if (idx >= pool.max) continue;

      this.dummy.position.set(b.x, b.y, b.z);
      if (
        kind === 'weapon_shuriken' ||
        kind === 'weapon_kusarigama' ||
        kind === 'weapon_horokudama' ||
        kind === 'weapon_kasha'
      ) {
        this.dummy.rotation.set(-Math.PI * 0.42, 0, b.spinAngle ?? snap.time * 16);
        this.dummy.scale.set(1.0 * b.scale, 1.0 * b.scale, 1);
      } else if (kind === 'slash_gold' || kind === 'weapon_slash' || kind === 'weapon_odachi') {
        const distGrow = Math.max(1.0, Math.min(2.1, 1.0 + Math.abs(b.z) * 0.022));
        this.dummy.position.y += 0.08;
        this.dummy.rotation.set(-Math.PI * 0.36, yaw, 0);
        const wFactor = kind === 'weapon_odachi' ? 2.8 : 2.15;
        this.dummy.scale.set(wFactor * b.scale * (b.widthScale ?? 1) * distGrow, 1.28 * b.scale * distGrow, 1);
      } else if (kind === 'weapon_tessen') {
        this.dummy.rotation.set(-Math.PI * 0.36, yaw, 0);
        this.dummy.scale.set(1.45 * b.scale, 1.05 * b.scale, 1);
      } else if (kind === 'weapon_flute') {
        this.dummy.rotation.set(-Math.PI * 0.46, 0, snap.time * 5);
        this.dummy.scale.set(2.4 * b.scale, 2.4 * b.scale, 1);
      } else if (kind === 'ashigaru_arrow') {
        this.dummy.rotation.set(-Math.PI * 0.36, yaw, 0);
        this.dummy.scale.set(0.42 * b.scale, 1.75 * b.scale, 1);
      } else if (kind === 'weapon_cannon') {
        this.dummy.rotation.set(-Math.PI * 0.36, yaw, 0);
        this.dummy.scale.set(0.9 * b.scale, 1.45 * b.scale, 1);
      } else if (kind === 'weapon_ofuda') {
        this.dummy.rotation.set(-Math.PI * 0.36, yaw, 0);
        this.dummy.scale.set(0.68 * b.scale, 0.95 * b.scale, 1);
      } else if (kind === 'summon_orb') {
        this.dummy.rotation.set(-Math.PI * 0.36, yaw, 0);
        this.dummy.scale.set(0.65 * b.scale, 0.9 * b.scale, 1);
      } else {
        this.dummy.rotation.set(-Math.PI * 0.36, yaw, 0);
        this.dummy.scale.set(0.54 * b.scale * (b.widthScale ?? 1), 1.85 * b.scale, 1);
      }
      this.dummy.updateMatrix();
      pool.instanced.setMatrixAt(idx, this.dummy.matrix);
      poolCounts.set(resolvedKey, idx + 1);
    }
    for (const [k, pool] of this.bulletPools.entries()) {
      pool.instanced.count = poolCounts.get(k) ?? 0;
      pool.instanced.instanceMatrix.needsUpdate = true;
    }
    this.dummy.rotation.order = 'XYZ';

    // 薙刀・旋風 回転刃プール同期
    for (let i = 0; i < this.orbitBladePool.length; i++) {
      const slot = this.orbitBladePool[i];
      const blade = snap.orbitBlades?.[i];
      if (!blade) {
        slot.mesh.visible = false;
        continue;
      }
      slot.mesh.visible = true;
      slot.mesh.position.set(blade.x, blade.y, blade.z);
      slot.mesh.rotation.set(-Math.PI * 0.42, blade.angle, snap.time * 10);
      slot.mesh.scale.setScalar(1.35 * blade.scale);
      slot.mat.color.set(blade.awakened ? '#fef08a' : '#7dd3fc');
    }

    // 妖術・鬼火の陣 地面プール同期
    for (let i = 0; i < this.firePoolMeshes.length; i++) {
      const slot = this.firePoolMeshes[i];
      const fp = snap.firePools?.[i];
      if (!fp) {
        slot.mesh.visible = false;
        continue;
      }
      slot.mesh.visible = true;
      slot.mesh.position.set(fp.x, 0.08, fp.z);
      const pulse = 1 + Math.sin(snap.time * 9 + i) * 0.06;
      slot.mesh.scale.setScalar(fp.radius * 2.1 * pulse);
      slot.mesh.rotation.z = snap.time * 1.4;
      slot.mat.opacity = 0.85 * Math.min(1, fp.intensity * 1.8);
    }

    // 雷神ノ太刀 縦落雷スプライト同期
    for (let i = 0; i < this.lightningStrikePool.length; i++) {
      const slot = this.lightningStrikePool[i];
      const ls = snap.lightningStrikes?.[i];
      if (!ls) {
        slot.mesh.visible = false;
        continue;
      }
      slot.mesh.visible = true;
      slot.mesh.position.set(ls.x, 4.4, ls.z);
      slot.mesh.scale.set(2.2 * (0.7 + 0.4 * ls.intensity), 9.0, 1);
      slot.mat.opacity = Math.min(1, ls.intensity * 1.6);
    }

    // 敵＆道中オブジェクト 完全2.5Dビルボード同期
    const activeEnemyIds = new Set<number>();
    for (const e of snap.enemies) {
      activeEnemyIds.add(e.id);
      const is2D = true;

      let inst = this.enemyPool.get(e.id);
      if (inst && (inst.kind !== e.kind || inst.is2D !== is2D)) {
        inst.root.visible = false;
        const freeList = this.enemyFreePool.get(inst.kind) ?? [];
        if (freeList.length < 32) {
          freeList.push(inst);
          this.enemyFreePool.set(inst.kind, freeList);
        } else {
          this.scene.remove(inst.root);
        }
        inst = undefined;
      }

      if (!inst) {
        const freeList = this.enemyFreePool.get(e.kind);
        inst = freeList?.pop();
        if (inst) {
          inst.root.visible = true;
        } else {
          inst = this.create2DEnemyPoolItem(e.kind, e.id);
          this.scene.add(inst.root);
        }
        this.enemyPool.set(e.id, inst);
      }

      const hover =
        e.kind === 'drone' ||
        e.kind === 'golden_drone' ||
        e.kind === 'lantern' ||
        e.kind === 'onmyoji_yokai' ||
        e.kind === 'tengu_scout'
          ? Math.sin(snap.time * 5.0 + e.id) * 0.22
          : 0;
      const spiderHop = e.kind === 'spider' ? Math.abs(Math.sin(snap.time * 12 + e.id)) * 0.26 : 0;
      const isStatic =
        e.kind === 'drone' ||
        e.kind === 'golden_drone' ||
        e.kind === 'lantern' ||
        e.kind === 'barricade' ||
        e.kind === 'barrel' ||
        e.kind === 'supply_box' ||
        e.kind === 'onmyoji_yokai' ||
        e.kind === 'tengu_scout';
      const walkPhase = snap.time * 10 + e.id * 0.7;
      const walkBob = isStatic || e.kind === 'spider' ? 0 : Math.abs(Math.cos(walkPhase)) * 0.08;
      const hb = e.hitBounce ?? 0;
      const flashing = e.hitFlash > 0.32;

      if (inst.is2D && inst.spriteMesh && inst.spriteMat && inst.spriteKey) {
        const eTex = this.sprites.getTexture(inst.spriteKey);
        if (inst.spriteMat.map !== eTex) {
          inst.spriteMat.map = eTex;
          inst.spriteMat.needsUpdate = true;
        }
        const baseH =
          e.kind === 'tank' ||
          e.kind === 'mech' ||
          e.kind === 'miniboss' ||
          e.kind === 'shadow' ||
          e.kind === 'ice_golem'
            ? 2.15 * e.scale
            : e.kind === 'boar_oni' || e.kind === 'kasha_chariot'
              ? 1.78 * e.scale
              : e.kind === 'spider'
                ? 1.15 * e.scale
                : e.kind === 'drone' || e.kind === 'tengu_scout'
                  ? 1.48 * e.scale
                  : 1.52 * e.scale;
        const aspect = this.sprites.getAspect(inst.spriteKey);
        const squashX = 1 + hb * 0.16;
        const squashY = 1 - hb * 0.1;

        inst.root.position.set(e.x, e.y + hover + spiderHop + walkBob, e.z);
        inst.root.scale.set(1, 1, 1);
        inst.root.rotation.set(0, 0, 0);

        inst.spriteMesh.position.set(0, baseH * 0.48, 0);
        inst.spriteMesh.scale.set(baseH * aspect * squashX, baseH * squashY, 1);
        inst.spriteMesh.rotation.z =
          (hb > 0.15 ? -0.1 * hb : 0) +
          Math.sin(walkPhase * 0.5) * (e.kind === 'spider' ? 0.08 : 0.045);
        inst.spriteMat.color.set(flashing ? '#ffd9b3' : '#ececec');

        if (inst.shadowMesh) {
          const groundOffset = 0.025 - (e.y + hover + spiderHop + walkBob);
          inst.shadowMesh.position.set(0, groundOffset, 0);
          inst.shadowMesh.scale.set(baseH * aspect * 0.78, baseH * 0.52, 1);
        }
        if (inst.auraRing) {
          inst.auraRing.position.y = 0.04 - (e.y + hover + spiderHop + walkBob);
          inst.auraRing.rotation.z = snap.time * 3.0;
        }
        inst.hpBarGroup.position.y = baseH + 0.25;
      } else if (inst.model3D) {
        const m3d = inst.model3D;
        const swing = isStatic ? 0 : Math.sin(walkPhase) * 0.5;
        const visualScale = e.scale * 0.76;
        inst.root.position.set(e.x, e.y + hover + spiderHop + walkBob, e.z);
        inst.root.scale.set(
          visualScale * (1 + hb * 0.16),
          visualScale * (1 + hb * 0.08),
          visualScale * (1 - hb * 0.1)
        );
        inst.root.rotation.x = e.kind === 'barricade' ? 0 : -0.22 * e.hitFlash;
        inst.root.rotation.z = flashing ? Math.sin(snap.time * 40) * 0.1 : 0;

        if (m3d.leftLeg) m3d.leftLeg.rotation.x = swing;
        if (m3d.rightLeg) m3d.rightLeg.rotation.x = -swing;
        if (m3d.coreOrb) {
          if (e.kind === 'barricade') m3d.coreOrb.rotation.x += dt * 7.5;
          else m3d.coreOrb.scale.setScalar(1 + Math.sin(snap.time * 10 + e.id) * 0.14);
        }
        if (m3d.beacon) {
          const blink = 0.75 + Math.sin(snap.time * 16 + e.id) * 0.45;
          m3d.beacon.scale.setScalar(Math.max(0.4, blink) * 1.35);
        }
        for (const ft of m3d.flashTargets) {
          const nextMat = flashing ? this.sharedUnitAssets.matFlash : ft.baseMat;
          if (ft.mesh.material !== nextMat) ft.mesh.material = nextMat;
        }
      }

      const showHp = e.hpRatio > 0 && e.hpRatio < 0.995;
      inst.hpBarGroup.visible = showHp;
      if (showHp) {
        const clamped = Math.max(0.02, Math.min(1, e.hpRatio));
        inst.hpBarFill.scale.x = clamped;
        inst.hpBarFill.position.x = -0.45 * (1 - clamped);
      }
    }
    for (const [id, inst] of this.enemyPool.entries()) {
      if (!activeEnemyIds.has(id)) {
        inst.root.visible = false;
        const freeList = this.enemyFreePool.get(inst.kind) ?? [];
        if (freeList.length < 32) {
          freeList.push(inst);
          this.enemyFreePool.set(inst.kind, freeList);
        } else {
          this.scene.remove(inst.root);
        }
        this.enemyPool.delete(id);
      }
    }

    // 敵の赤い火矢プール同期（着弾目標へ向けて矢先を向けて飛翔）
    const projCount = Math.min(this.enemyProjMeshes.length, snap.enemyProjectiles.length);
    for (let i = 0; i < this.enemyProjMeshes.length; i++) {
      const mesh = this.enemyProjMeshes[i];
      if (i >= projCount) {
        mesh.visible = false;
        continue;
      }
      const p = snap.enemyProjectiles[i];
      const dx = p.targetX - p.x;
      const dz = p.targetZ - p.z;
      const yaw = Math.atan2(-dx, -dz);
      mesh.visible = true;
      mesh.position.set(p.x, Math.max(0.45, p.y), p.z);
      mesh.rotation.set(-Math.PI * 0.36, yaw, 0);
      const pulse = 1 + Math.sin(snap.time * 10 + i) * 0.08;
      mesh.scale.set(0.65 * pulse, 2.0 * pulse, 1);
    }

    // 見て避ける実体敵弾幕プール同期
    const ebCount = Math.min(this.enemyBulletPool.length, snap.enemyBullets?.length ?? 0);
    for (let i = 0; i < this.enemyBulletPool.length; i++) {
      const slot = this.enemyBulletPool[i];
      if (i >= ebCount || !snap.enemyBullets) {
        slot.mesh.visible = false;
        continue;
      }
      const eb = snap.enemyBullets[i];
      const skey: SpriteKey =
        eb.kind === 'ice'
          ? 'proj_enemy_ice'
          : eb.kind === 'wind'
            ? 'proj_enemy_wind'
            : eb.kind === 'fireball'
              ? 'proj_enemy_fireball'
              : 'proj_enemy_firearrow';
      const eTex = this.sprites.getTexture(skey);
      if (slot.mat.map !== eTex) {
        slot.mat.map = eTex;
        slot.mat.needsUpdate = true;
      }
      const yaw = Math.atan2(eb.vx, eb.vz);
      slot.mesh.visible = true;
      slot.mesh.position.set(eb.x, Math.max(0.55, eb.y), eb.z);
      slot.mesh.rotation.set(-Math.PI * 0.35, yaw, eb.kind === 'wind' ? snap.time * 12 : 0);
      const sz = eb.kind === 'ice' ? 1.15 : 1.05;
      slot.mesh.scale.set(sz * this.sprites.getAspect(skey), sz, 1);
    }

    // 敵の残留業火・毒沼・氷結ゾーン同期
    const hpCount = Math.min(this.hazardPoolSprites.length, snap.hazardPools?.length ?? 0);
    for (let i = 0; i < this.hazardPoolSprites.length; i++) {
      const slot = this.hazardPoolSprites[i];
      if (i >= hpCount || !snap.hazardPools) {
        slot.mesh.visible = false;
        continue;
      }
      const hp = snap.hazardPools[i];
      const skey: SpriteKey =
        hp.poolKind === 'fire' ? 'proj_weapon_firepool' : 'fx_hazard_poison';
      const tex = this.sprites.getTexture(skey);
      if (slot.mat.map !== tex) {
        slot.mat.map = tex;
        slot.mat.needsUpdate = true;
      }
      slot.mesh.visible = true;
      slot.mesh.position.set(hp.x, 0.06, hp.z);
      slot.mesh.scale.setScalar(hp.radius * 2.15);
      slot.mesh.rotation.z = snap.time * (hp.poolKind === 'ice' ? 0.5 : 1.4) + i;
      slot.mat.color.set(
        hp.poolKind === 'ice' ? '#7dd3fc' : hp.poolKind === 'fire' ? '#fb923c' : '#c084fc'
      );
      slot.mat.opacity = 0.72 * Math.min(1, hp.ratio * 2.2);
    }

    // 2.5D 小判スプライトプール同期
    const orbCount = Math.min(this.kobanPool.length, snap.orbs.length);
    for (let i = 0; i < this.kobanPool.length; i++) {
      const slot = this.kobanPool[i];
      if (i >= orbCount) {
        slot.mesh.visible = false;
        continue;
      }
      const o = snap.orbs[i];
      slot.mesh.visible = true;
      slot.mesh.position.set(o.x, o.y, o.z);
      slot.mesh.rotation.y = snap.time * 5.2 + i * 0.7;
      const aspect = this.sprites.getAspect('obj_koban');
      const sz = 0.56 * o.scale;
      slot.mesh.scale.set(sz * aspect, sz, 1);
    }

    // 副武器＆召喚物
    this.syncDynamicEquipmentMeshes(snap);

    // ゲート同期
    this.syncGates(snap);

    // 危険エリア＆安全誘導
    this.syncHazards(snap);

    // 遭遇ノード・宝箱
    this.syncEncounters(snap);

    // ボスモデル
    this.syncBoss(snap);

    // 千本火矢の雨＆和風爆発＆墨ヒット＆衝撃波＆電撃＆ミサイル＆オービタル＆ポップアップ更新
    this.updateRainArrowsAndExplosions(dt, snap);
    this.updateHomingMissilesAndOrbitals(snap);
    this.updateLightningArcs(dt, snap);
    this.updateParticles(dt, snap);
    this.updateShockwavesAndCrosses(dt, snap);
    this.updateImpactPillars(dt, snap);
    this.updateFloatingPopups(dt, snap);

    if (this.quality !== 'low' && this.composer) {
      try {
        this.composer.render();
      } catch (err) {
        console.warn('[BattleRenderer] Composer render failed; falling back to standard render:', err);
        this.bloomPass?.dispose();
        this.composer?.dispose();
        this.bloomPass = null;
        this.composer = null;
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private syncDynamicEquipmentMeshes(snap: FrameSnapshot): void {
    const activeSubIds = new Set(snap.subweapons.map((s) => s.id));
    for (const [id, bundle] of this.subweaponMeshes.entries()) {
      if (!activeSubIds.has(id)) {
        this.scene.remove(bundle.root);
        bundle.mat.dispose();
        this.subweaponMeshes.delete(id);
      }
    }
    for (const sub of snap.subweapons) {
      let bundle = this.subweaponMeshes.get(sub.id);
      if (!bundle) {
        const root = new THREE.Group();
        const key: SpriteKey = sub.id.includes('frost') ? 'proj_weapon_shuriken' : 'proj_weapon_ofuda';
        const mat = new THREE.MeshBasicMaterial({
          map: this.sprites.getTexture(key),
          transparent: true,
          alphaTest: 0.25,
          depthWrite: true,
          side: THREE.DoubleSide,
        });
        this.sprites.bindMaterial(key, mat);
        const mesh = new THREE.Mesh(this.spritePlaneGeo, mat);
        mesh.scale.setScalar(0.75);
        root.add(mesh);
        this.scene.add(root);
        bundle = { root, mesh, mat };
        this.subweaponMeshes.set(sub.id, bundle);
      }
      bundle.root.position.set(sub.x, sub.y, sub.z);
      bundle.mesh.rotation.z = Math.sin(snap.time * 3.5) * 0.12;
    }

    const activeSumIds = new Set(snap.summons.map((s) => s.id));
    for (const [id, bundle] of this.summonMeshes.entries()) {
      if (!activeSumIds.has(id)) {
        this.scene.remove(bundle.root);
        bundle.mat.dispose();
        this.summonMeshes.delete(id);
      }
    }
    for (const sum of snap.summons) {
      let bundle = this.summonMeshes.get(sum.id);
      if (!bundle) {
        const root = new THREE.Group();
        const key: SpriteKey =
          sum.id === 'summon_mech_dog'
            ? 'summon_shikigami'
            : sum.id === 'summon_falcon_gunship'
              ? 'summon_kitsune'
              : sum.id === 'summon_titan_mech'
                ? 'summon_tengu'
                : sum.id === 'summon_frost_guard'
                  ? 'summon_cannon_turret'
                  : 'summon_guardian_dragon';
        const shadow = new THREE.Mesh(
          this.spritePlaneGeo,
          new THREE.MeshBasicMaterial({
            map: this.sprites.getGroundShadowTexture(),
            transparent: true,
            depthWrite: false,
          })
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.set(0, 0.03, 0);
        shadow.scale.set(1.15, 0.78, 1);
        const mat = new THREE.MeshBasicMaterial({
          map: this.sprites.getTexture(key),
          transparent: true,
          alphaTest: 0.3,
          depthWrite: true,
          side: THREE.DoubleSide,
          color: '#ececec',
        });
        this.sprites.bindMaterial(key, mat);
        const mesh = new THREE.Mesh(this.spritePlaneGeo, mat);
        mesh.rotation.x = -0.25;
        mesh.position.set(0, 0.78, 0);
        root.add(shadow, mesh);
        this.scene.add(root);
        bundle = { root, mesh, mat, key };
        this.summonMeshes.set(sum.id, bundle);
      }
      const tex = this.sprites.getTexture(bundle.key);
      if (bundle.mat.map !== tex) {
        bundle.mat.map = tex;
        bundle.mat.needsUpdate = true;
      }
      const aspect = this.sprites.getAspect(bundle.key);
      const sz = 1.38;
      bundle.mesh.scale.set(sz * aspect, sz, 1);
      const hoverY = Math.sin(snap.time * 4.2) * 0.14;
      bundle.root.position.set(sum.x, sum.y + hoverY, sum.z);
    }
  }

  private syncGates(snap: FrameSnapshot): void {
    const activeIds = new Set(snap.gates.map((g) => g.id));
    for (const [id, bundle] of this.gateMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(bundle.group);
        bundle.frameMat.dispose();
        bundle.panelMat.dispose();
        bundle.glowMat.dispose();
        this.gateMeshes.delete(id);
      }
    }

    for (const g of snap.gates) {
      let bundle = this.gateMeshes.get(g.id);
      if (!bundle) {
        const group = new THREE.Group();
        const frameMat = new THREE.MeshStandardMaterial({
          color: '#dc2626',
          emissive: '#7f1d1d',
          emissiveIntensity: 0.45,
          roughness: 0.35,
          fog: false,
        });
        const baseStoneMat = new THREE.MeshStandardMaterial({
          color: '#1c1917',
          roughness: 0.72,
          fog: false,
        });
        const leftPillar = new THREE.Mesh(this.gatePillarGeo, frameMat);
        leftPillar.position.set(-2.02, 1.72, 0);
        const rightPillar = new THREE.Mesh(this.gatePillarGeo, frameMat);
        rightPillar.position.set(2.02, 1.72, 0);

        const leftBase = new THREE.Mesh(this.gateBaseGeo, baseStoneMat);
        leftBase.position.set(-2.02, 0.21, 0);
        const rightBase = new THREE.Mesh(this.gateBaseGeo, baseStoneMat);
        rightBase.position.set(2.02, 0.21, 0);

        const kasagi = new THREE.Mesh(this.gateKasagiGeo, frameMat);
        kasagi.position.set(0, 3.48, 0);
        const shimaki = new THREE.Mesh(this.gateShimakiGeo, frameMat);
        shimaki.position.set(0, 3.28, 0);
        const nuki = new THREE.Mesh(this.gateNukiGeo, frameMat);
        nuki.position.set(0, 2.86, 0);
        const gakuzuka = new THREE.Mesh(this.gateGakuzukaGeo, baseStoneMat);
        gakuzuka.position.set(0, 3.07, 0);

        const panelMat = new THREE.MeshBasicMaterial({
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
        });
        const panel = new THREE.Mesh(this.gatePanelGeo, panelMat);
        panel.position.set(0, 1.48, 0);

        const glowMat = new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.26,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const floorGlow = new THREE.Mesh(this.gateFloorGlowGeo, glowMat);
        floorGlow.rotation.x = -Math.PI / 2;
        floorGlow.position.set(0, 0.03, 2.0);

        group.add(
          leftPillar,
          rightPillar,
          leftBase,
          rightBase,
          kasagi,
          shimaki,
          nuki,
          gakuzuka,
          panel,
          floorGlow
        );
        this.scene.add(group);
        bundle = { group, frameMat, panelMat, glowMat, lastKey: '' };
        this.gateMeshes.set(g.id, bundle);
      }

      bundle.group.visible = !g.passed;
      const shakeX = g.hitFlash > 0.15 ? Math.sin(snap.time * 14) * 0.045 * g.hitFlash : 0;
      bundle.group.position.set(g.x + shakeX, 0, g.z);

      const frameColor =
        g.visualType === 'purple'
          ? '#a855f7'
          : g.visualType === 'gold' || g.visualType === 'jackpot'
            ? '#facc15'
            : g.visualType === 'mystery'
              ? '#c084fc'
              : g.visualType === 'skill'
                ? '#e879f9'
                : g.visualType === 'red'
                  ? '#dc2626'
                  : g.visualType === 'green' || g.visualType === 'subweapon'
                    ? '#10b981'
                    : g.visualType === 'summon'
                      ? '#f97316'
                      : '#0284c7';

      if (g.hitFlash > 0.35) {
        bundle.frameMat.color.set('#fde047');
        bundle.frameMat.emissive.set('#facc15');
        bundle.frameMat.emissiveIntensity = 0.65;
      } else {
        bundle.frameMat.color.set(frameColor);
        bundle.frameMat.emissive.set(frameColor);
        bundle.frameMat.emissiveIntensity = g.visualType === 'red' ? 0.5 : 0.42;
      }

      const progBucket = Math.round(g.invertProgress * 4);
      const texKey = `${g.visualType}_${g.labelMain}_${g.labelSub}_${progBucket}`;
      if (bundle.lastKey !== texKey) {
        bundle.lastKey = texKey;
        bundle.glowMat.color.set(frameColor);
        const tex = this.textures.getGatePanelTexture(
          g.visualType,
          g.labelTop,
          g.labelMain,
          g.labelSub,
          g.invertProgress
        );
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        bundle.panelMat.map = tex;
        bundle.panelMat.needsUpdate = true;
      }
    }
  }

  private syncHazards(snap: FrameSnapshot): void {
    const activeIds = new Set(snap.hazards.map((h) => h.id));
    for (const [id, bundle] of this.hazardMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(bundle.group);
        bundle.group.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
        });
        bundle.fillMat.dispose();
        bundle.borderMat.dispose();
        bundle.progressMat?.dispose();
        this.hazardMeshes.delete(id);
      }
    }

    for (const h of snap.hazards) {
      let bundle = this.hazardMeshes.get(h.id);
      if (!bundle) {
        const group = new THREE.Group();
        const fillMat = new THREE.MeshBasicMaterial({
          color: '#ef4444',
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const borderMat = new THREE.MeshBasicMaterial({
          color: '#ff3b30',
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide,
        });

        let fillMesh: THREE.Mesh;
        let progressMesh: THREE.Mesh | undefined;
        let progressMat: THREE.MeshBasicMaterial | undefined;
        let arrowTex: THREE.CanvasTexture | undefined;

        if (h.kind === 'safe_lane') {
          arrowTex = this.textures.getSafeLaneArrowTexture();
          fillMat.color.set('#ffffff');
          fillMat.map = arrowTex;
          fillMat.opacity = 0.85;
          fillMesh = new THREE.Mesh(new THREE.PlaneGeometry(h.width, h.length), fillMat);
          fillMesh.rotation.x = -Math.PI / 2;
          group.add(fillMesh);

          // 左右2本の明るい緑〜シアンの発光境界線
          borderMat.color.set('#2dd4bf');
          const lineThick = h.width <= 1.8 ? 0.07 : 0.14;
          const lineGeo = new THREE.BoxGeometry(lineThick, 0.05, h.length);
          const leftBorder = new THREE.Mesh(lineGeo, borderMat);
          leftBorder.position.set(-h.width * 0.5, 0.03, 0);
          const rightBorder = new THREE.Mesh(lineGeo.clone(), borderMat);
          rightBorder.position.set(h.width * 0.5, 0.03, 0);
          group.add(leftBorder, rightBorder);
        } else if (h.kind === 'premonition_line') {
          fillMat.color.set('#ffffff');
          fillMat.map = this.textures.getYellowDashedRectTexture();
          fillMat.opacity = 0.88;
          fillMesh = new THREE.Mesh(new THREE.PlaneGeometry(h.width, h.length), fillMat);
          fillMesh.rotation.x = -Math.PI / 2;
          group.add(fillMesh);
        } else if (h.kind === 'red_circle') {
          const r = h.width * 0.5;
          fillMesh = new THREE.Mesh(new THREE.CircleGeometry(r, 28), fillMat);
          fillMesh.rotation.x = -Math.PI / 2;
          group.add(fillMesh);

          const ringMesh = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.1, r - 0.16), r, 28), borderMat);
          ringMesh.rotation.x = -Math.PI / 2;
          ringMesh.position.y = 0.02;
          group.add(ringMesh);

          progressMat = new THREE.MeshBasicMaterial({
            color: '#ef4444',
            transparent: true,
            opacity: 0.48,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          progressMesh = new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 28), progressMat);
          progressMesh.rotation.x = -Math.PI / 2;
          progressMesh.position.y = 0.015;
          group.add(progressMesh);
        } else {
          // red_rect / ultimate：くっきり発光赤枠線 ＋ 内側から満ちていく濃い赤充填ゲージ
          fillMesh = new THREE.Mesh(new THREE.PlaneGeometry(h.width, h.length), fillMat);
          fillMesh.rotation.x = -Math.PI / 2;
          group.add(fillMesh);

          const thick = h.width <= 1.8 ? 0.075 : 0.14;
          const topB = new THREE.Mesh(new THREE.BoxGeometry(h.width, 0.04, thick), borderMat);
          topB.position.set(0, 0.025, -h.length * 0.5);
          const botB = new THREE.Mesh(new THREE.BoxGeometry(h.width, 0.04, thick), borderMat);
          botB.position.set(0, 0.025, h.length * 0.5);
          const leftB = new THREE.Mesh(new THREE.BoxGeometry(thick, 0.04, h.length), borderMat);
          leftB.position.set(-h.width * 0.5, 0.025, 0);
          const rightB = new THREE.Mesh(new THREE.BoxGeometry(thick, 0.04, h.length), borderMat);
          rightB.position.set(h.width * 0.5, 0.025, 0);
          group.add(topB, botB, leftB, rightB);

          progressMat = new THREE.MeshBasicMaterial({
            color: h.kind === 'ultimate' ? '#dc2626' : '#ef4444',
            transparent: true,
            opacity: 0.48,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          progressMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(h.width * 0.94, h.length * 0.94),
            progressMat
          );
          progressMesh.rotation.x = -Math.PI / 2;
          progressMesh.position.y = 0.015;
          group.add(progressMesh);
        }

        this.scene.add(group);
        bundle = {
          group,
          kind: h.kind,
          fillMesh,
          fillMat,
          borderMat,
          progressMesh,
          progressMat,
          arrowTex,
        };
        this.hazardMeshes.set(h.id, bundle);
      }

      const posY =
        h.kind === 'premonition_line'
          ? 0.062
          : h.kind === 'safe_lane'
            ? 0.045
            : 0.052;
      bundle.group.position.set(h.x, posY, h.z);
      bundle.group.rotation.y = h.angle ?? 0;
      if (h.kind === 'safe_lane') {
        if (bundle.arrowTex) {
          bundle.arrowTex.offset.y = (snap.time * 2.2) % 1;
        }
        const pulse = 0.72 + Math.sin(snap.time * 6) * 0.14;
        bundle.fillMat.opacity = pulse;
        bundle.borderMat.opacity = 0.88;
      } else if (h.kind === 'premonition_line') {
        bundle.fillMat.opacity = 0.55 + Math.sin(snap.time * 8) * 0.25;
      } else {
        const progress = Math.max(
          0.03,
          Math.min(1, 1 - Math.max(0, h.countdown) / Math.max(0.1, h.maxCountdown))
        );
        const urgent = h.countdown <= 0.35;
        const gentleWave = urgent ? 0.65 + 0.35 * Math.sin(snap.time * 14) : 1.0;
        const baseColor =
          h.kind === 'ultimate'
            ? '#dc2626'
            : h.kind === 'charge_lane'
              ? '#f97316'
              : h.kind === 'slash_cross'
                ? '#38bdf8'
                : h.armorPiercing
                  ? '#f97316'
                  : '#ef4444';
        bundle.fillMat.color.set(baseColor);
        bundle.fillMat.opacity = 0.15 * gentleWave;
        bundle.borderMat.color.set(urgent ? '#fecaca' : baseColor);
        bundle.borderMat.opacity = 0.85 * gentleWave;
        if (bundle.progressMesh && bundle.progressMat) {
          bundle.progressMesh.scale.set(progress, progress, 1);
          bundle.progressMat.color.set(baseColor);
          bundle.progressMat.opacity = (0.28 + progress * 0.32) * gentleWave;
        }
      }
    }
  }

  private syncEncounters(snap: FrameSnapshot): void {
    const activeIds = new Set(snap.encounters.map((n) => n.id));
    for (const [id, group] of this.encounterMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(group);
        this.encounterMeshes.delete(id);
      }
    }

    for (const node of snap.encounters) {
      let group = this.encounterMeshes.get(node.id);
      if (!group) {
        group = new THREE.Group();
        const ringColor =
          node.kind === 'chest'
            ? '#facc15'
            : node.kind === 'decode_pad'
              ? '#38bdf8'
              : '#fde047';
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(node.radius * 0.72, node.radius, 24),
          new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.07;
        group.add(ring);

        if (node.kind === 'chest') {
          const chestMat = new THREE.MeshBasicMaterial({
            map: this.sprites.getTexture('obj_treasure_chest'),
            transparent: true,
            alphaTest: 0.3,
            depthWrite: true,
            side: THREE.DoubleSide,
            color: '#ffffff',
          });
          this.sprites.bindMaterial('obj_treasure_chest', chestMat);
          const chestSprite = new THREE.Mesh(this.spritePlaneGeo, chestMat);
          const aspect = this.sprites.getAspect('obj_treasure_chest');
          chestSprite.position.set(0, 0.9, 0);
          chestSprite.scale.set(1.65 * aspect, 1.65, 1);
          chestSprite.rotation.x = -0.2;

          // 天からの黄金光柱（視認性抜群の薄い縦帯）
          const beamMat = new THREE.MeshBasicMaterial({
            color: '#fde047',
            transparent: true,
            opacity: 0.32,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const beamPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 8.5), beamMat);
          beamPlane.position.y = 4.25;
          group.add(beamPlane, chestSprite);
        }
        this.scene.add(group);
        this.encounterMeshes.set(node.id, group);
      }
      group.position.set(node.x, node.kind === 'chest' ? Math.sin(snap.time * 4) * 0.14 : 0, node.z);
    }
  }

  private attachBossRaidEffects(bundle: BossVisualBundle, bossId: BossId): void {
    // 足元の巨大回転・戦術魔法陣風オーラリング
    const auraGroup = new THREE.Group();
    auraGroup.position.set(0, 0.16, 0);
    const auraColor = bossId === 'azure_valkyrie' ? '#38bdf8' : '#ef4444';
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.08, 8, 40),
      new THREE.MeshBasicMaterial({
        color: auraColor,
        transparent: true,
        opacity: 0.72,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.3, 0.05, 8, 32),
      new THREE.MeshBasicMaterial({
        color: '#f97316',
        transparent: true,
        opacity: 0.6,
      })
    );
    innerRing.rotation.x = -Math.PI / 2;
    const darkDisc = new THREE.Mesh(
      new THREE.CircleGeometry(4.3, 32),
      new THREE.MeshBasicMaterial({
        color: '#090205',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    darkDisc.rotation.x = -Math.PI / 2;
    auraGroup.add(darkDisc, outerRing, innerRing);
    bundle.root.add(auraGroup);
    bundle.auraRing = auraGroup;

    // 左右破壊可能部位の周囲に回転する橙色シールドリング
    const shieldGeo = new THREE.TorusGeometry(1.15, 0.075, 8, 28);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.88,
    });
    const leftRing = new THREE.Mesh(shieldGeo, shieldMat);
    leftRing.position.set(-2.55, 1.6, 1.05);
    const rightRing = new THREE.Mesh(shieldGeo, shieldMat);
    rightRing.position.set(2.55, 1.6, 1.05);
    bundle.root.add(leftRing, rightRing);
    bundle.leftShieldRing = leftRing;
    bundle.rightShieldRing = rightRing;

    // 左右破壊可能コアの頭上3D個別HPバー
    const makePartHp = (px: number) => {
      const grp = new THREE.Group();
      grp.position.set(px, 3.05, 1.05);
      const bg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.2),
        new THREE.MeshBasicMaterial({ color: '#090d16', side: THREE.DoubleSide })
      );
      const fill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.42, 0.13),
        new THREE.MeshBasicMaterial({ color: '#fb923c', side: THREE.DoubleSide })
      );
      fill.position.z = 0.015;
      grp.add(bg, fill);
      grp.visible = false;
      bundle.root.add(grp);
      return { grp, fill };
    };
    const leftHp = makePartHp(-2.55);
    const rightHp = makePartHp(2.55);
    bundle.leftPartHpGroup = leftHp.grp;
    bundle.leftPartHpFill = leftHp.fill;
    bundle.rightPartHpGroup = rightHp.grp;
    bundle.rightPartHpFill = rightHp.fill;

    // 背面ジェット噴射炎
    const jetMat = new THREE.MeshBasicMaterial({
      color: bossId === 'azure_valkyrie' ? '#38bdf8' : '#fb923c',
      transparent: true,
      opacity: 0.82,
    });
    const jetGeo = new THREE.ConeGeometry(0.36, 1.4, 10);
    jetGeo.rotateX(-Math.PI / 2);
    const flames: THREE.Object3D[] = [];
    for (const jx of [-1.1, 1.1]) {
      const f = new THREE.Mesh(jetGeo, jetMat);
      f.position.set(jx, 2.0, -2.35);
      bundle.root.add(f);
      flames.push(f);
    }
    bundle.jetFlames = flames;
  }

  private create2DEnemyPoolItem(kind: EnemyVisualKind, enemyId: number): Enemy2DItem {
    const root = new THREE.Group();
    const spriteKey: SpriteKey =
      kind === 'spider'
        ? 'enemy_spider'
        : kind === 'drone'
          ? 'enemy_archer'
          : kind === 'ninja'
            ? 'enemy_ninja'
            : kind === 'lantern'
              ? 'enemy_lantern'
              : kind === 'boar_oni'
                ? 'enemy_boar_oni'
                : kind === 'onmyoji_yokai'
                  ? 'enemy_onmyoji'
                  : kind === 'ice_golem'
                    ? 'enemy_ice_golem'
                    : kind === 'tengu_scout'
                      ? 'enemy_tengu_scout'
                      : kind === 'kamaitachi'
                        ? 'enemy_kamaitachi'
                        : kind === 'kasha_chariot'
                          ? 'enemy_kasha'
                          : kind === 'barricade'
                            ? 'obj_obstacle_log'
                            : kind === 'barrel'
                              ? 'obj_powder_barrel'
                              : kind === 'supply_box'
                                ? 'obj_supply_box'
                                : kind === 'golden_drone'
                                  ? 'obj_treasure_chest'
                                  : kind === 'tank' || kind === 'mech' || kind === 'miniboss'
                                    ? 'enemy_elite_oni'
                                    : kind === 'shadow'
                                      ? 'enemy_skeleton'
                                      : enemyId % 2 === 0
                                        ? 'enemy_oni'
                                        : 'enemy_skeleton';

    const shadowMesh = new THREE.Mesh(
      this.spritePlaneGeo,
      new THREE.MeshBasicMaterial({
        map: this.sprites.getGroundShadowTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, 0.025, 0);
    root.add(shadowMesh);

    const spriteMat = new THREE.MeshBasicMaterial({
      map: this.sprites.getTexture(spriteKey),
      transparent: true,
      alphaTest: 0.35,
      depthWrite: true,
      side: THREE.DoubleSide,
      color: '#ececec',
    });
    const spriteMesh = new THREE.Mesh(this.spritePlaneGeo, spriteMat);
    spriteMesh.rotation.x = -0.26;
    root.add(spriteMesh);

    let scanCone: THREE.Mesh | undefined;
    if (kind === 'drone') {
      scanCone = new THREE.Mesh(
        this.sharedUnitAssets.geoScanCone,
        this.sharedUnitAssets.matScanLaser
      );
      scanCone.position.set(0, -1.0, 0);
      root.add(scanCone);
    }

    let auraRing: THREE.Mesh | undefined;
    if (kind === 'tank' || kind === 'mech' || kind === 'miniboss' || kind === 'shadow') {
      auraRing = new THREE.Mesh(
        this.sharedUnitAssets.geoAuraRing,
        this.sharedUnitAssets.matCrimsonGlow
      );
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.y = 0.04;
      root.add(auraRing);
    }

    const hpBarGroup = new THREE.Group();
    const bg = new THREE.Mesh(this.sharedUnitAssets.geoHpBarBg, this.sharedUnitAssets.matHpBg);
    const hpBarFill = new THREE.Mesh(
      this.sharedUnitAssets.geoHpBarFill,
      this.sharedUnitAssets.matHpFill
    );
    hpBarFill.position.z = 0.01;
    hpBarGroup.add(bg, hpBarFill);
    hpBarGroup.visible = false;
    root.add(hpBarGroup);

    return {
      kind,
      is2D: true,
      root,
      spriteMesh,
      spriteMat,
      spriteKey,
      shadowMesh,
      scanCone,
      auraRing,
      hpBarGroup,
      hpBarFill,
    };
  }

  private spawnExplosionSprite(x: number, y: number, z: number, maxScale: number): void {
    let slot = this.explosionPool.find((e) => !e.active);
    if (!slot) {
      slot = this.explosionPool.reduce((oldest, cur) =>
        cur.life > oldest.life ? cur : oldest
      );
    }
    slot.active = true;
    slot.life = 0;
    slot.maxScale = maxScale;
    slot.sprite.position.set(x, y, z);
    slot.sprite.scale.setScalar(maxScale * 0.35);
    slot.mat.rotation = Math.random() * Math.PI * 2;
    slot.mat.opacity = 1.0;
    slot.sprite.visible = true;
  }

  private spawnBurstAndShockwave(
    x: number,
    y: number,
    z: number,
    color: string,
    count: number,
    speed: number,
    maxRadius: number
  ): void {
    this.spawnExplosionSprite(x, Math.max(0.9, y), z, Math.max(2.6, maxRadius * 1.4));
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const a = Math.random() * Math.PI * 2;
      const up = 0.4 + Math.random() * 0.9;
      p.vx = Math.cos(a) * speed * (0.4 + Math.random() * 0.8);
      p.vy = up * speed;
      p.vz = Math.sin(a) * speed * (0.4 + Math.random() * 0.8);
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.25;
      p.color.set(color);
      p.size = 1.1 + Math.random() * 0.9;
      spawned++;
      if (spawned >= count) break;
    }

    const slot = this.shockwaves.find((s) => !s.active);
    if (slot) {
      slot.active = true;
      slot.life = 0;
      slot.maxRadius = maxRadius;
      slot.mat.color.set(color);
      slot.mesh.position.set(x, 0.12, z);
      slot.mesh.scale.setScalar(0.3);
      slot.mesh.visible = true;
    }
  }

  private syncBoss(snap: FrameSnapshot): void {
    for (const [id, bundle] of this.bossBundles.entries()) {
      bundle.root.visible = snap.boss?.id === id;
    }
    if (!snap.boss) {
      this.bossWeakPointGroup.visible = false;
      this.bossBreakReticle.visible = false;
      return;
    }

    let bundle = this.bossBundles.get(snap.boss.id);
    if (!bundle) {
      const root = new THREE.Group();
      const shadowMesh = new THREE.Mesh(
        this.spritePlaneGeo,
        new THREE.MeshBasicMaterial({
          map: this.sprites.getGroundShadowTexture(),
          transparent: true,
          depthWrite: false,
        })
      );
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.set(0, 0.025, 0);
      shadowMesh.scale.set(6.4, 3.8, 1);
      root.add(shadowMesh);

      const bossSpriteKey: SpriteKey =
        snap.boss.id === 'molten_dread'
          ? 'boss_flame_oni'
          : snap.boss.id === 'azure_valkyrie'
            ? 'boss_kyubi'
            : 'boss_giant_spider';
      const spriteMat = new THREE.MeshBasicMaterial({
        map: this.sprites.getTexture(bossSpriteKey),
        transparent: true,
        alphaTest: 0.35,
        depthWrite: true,
        side: THREE.DoubleSide,
        color: '#ececec',
      });
      const spriteMesh = new THREE.Mesh(this.spritePlaneGeo, spriteMat);
      spriteMesh.rotation.x = -0.22;
      spriteMesh.position.set(0, 2.75, 0);
      root.add(spriteMesh);

      const leftPart = new THREE.Group();
      const rightPart = new THREE.Group();
      const core = new THREE.Group();
      bundle = {
        root,
        leftPart,
        rightPart,
        core,
        spriteMesh,
        spriteMat,
        shadowMesh,
        weaponRig: null,
        emissiveTargets: [],
        isGlb: false,
        lastLeftVisible: true,
        lastRightVisible: true,
      };
      this.attachBossRaidEffects(bundle, snap.boss.id);
      this.bossBundles.set(snap.boss.id, bundle);
      this.scene.add(bundle.root);
    }

    bundle.root.visible = true;
    const bossSpriteKey: SpriteKey =
      snap.boss.id === 'molten_dread'
        ? 'boss_flame_oni'
        : snap.boss.id === 'azure_valkyrie'
          ? 'boss_kyubi'
          : snap.boss.id === 'yukionna'
            ? 'boss_yukionna'
            : snap.boss.id === 'shuten_doji'
              ? 'boss_shuten'
              : snap.boss.id === 'daitengu'
                ? 'boss_daitengu'
                : 'boss_giant_spider';
    const bossTex = this.sprites.getTexture(bossSpriteKey);
    if (bundle.spriteMat.map !== bossTex) {
      bundle.spriteMat.map = bossTex;
      bundle.spriteMat.needsUpdate = true;
    }
    const bossH = 5.4;
    const bossAspect = this.sprites.getAspect(bossSpriteKey);
    const isDying = snap.boss.dyingProgress !== undefined;
    const hoverY = Math.sin(snap.time * 2.2) * 0.18;
    const chargeShake =
      isDying
        ? Math.sin(snap.time * 28) * 0.18
        : snap.boss.attackCharge > 0.1
          ? Math.sin(snap.time * 16) * 0.06 * snap.boss.attackCharge
          : 0;
    bundle.root.position.set(snap.boss.x + chargeShake, hoverY, snap.boss.z);
    bundle.root.rotation.z = isDying ? Math.sin(snap.time * 24) * 0.12 : 0;

    const hitFlashing = snap.boss.hitFlash > 0.45;
    const charging = snap.boss.attackCharge > 0.12;
    const baseTint = '#ececec';
    bundle.spriteMat.color.set(
      hitFlashing ? '#ffcaa0' : charging ? '#ff8e70' : baseTint
    );

    const squashX = hitFlashing ? 1.06 : 1.0;
    const squashY = hitFlashing ? 0.94 : 1.0;
    bundle.spriteMesh.scale.set(bossH * bossAspect * squashX, bossH * squashY, 1);
    bundle.spriteMesh.position.set(0, bossH * 0.5, 0);
    bundle.shadowMesh.position.set(0, 0.025 - hoverY, 0);
    bundle.shadowMesh.scale.set(bossH * bossAspect * 0.95, 3.8, 1);

    const leftPart = snap.boss.parts.find((p) => p.side === 'left');
    const rightPart = snap.boss.parts.find((p) => p.side === 'right');
    const leftVisible = leftPart ? !leftPart.destroyed : false;
    const rightVisible = rightPart ? !rightPart.destroyed : false;

    if (bundle.lastLeftVisible && !leftVisible) {
      this.spawnBurstAndShockwave(snap.boss.x - 2.55, 1.8, snap.boss.z + 1.0, '#facc15', 22, 10, 3.6);
    }
    if (bundle.lastRightVisible && !rightVisible) {
      this.spawnBurstAndShockwave(snap.boss.x + 2.55, 1.8, snap.boss.z + 1.0, '#facc15', 22, 10, 3.6);
    }
    bundle.lastLeftVisible = leftVisible;
    bundle.lastRightVisible = rightVisible;

    bundle.leftPart.visible = leftVisible;
    bundle.rightPart.visible = rightVisible;
    if (bundle.leftShieldRing) {
      bundle.leftShieldRing.visible = leftVisible;
      bundle.leftShieldRing.position.set(-2.35, 1.9, 0.35);
      bundle.leftShieldRing.rotation.z = snap.time * 2.6;
      bundle.leftShieldRing.rotation.y = Math.sin(snap.time * 1.8) * 0.3;
    }
    if (bundle.rightShieldRing) {
      bundle.rightShieldRing.visible = rightVisible;
      bundle.rightShieldRing.position.set(2.35, 1.9, 0.35);
      bundle.rightShieldRing.rotation.z = -snap.time * 2.6;
      bundle.rightShieldRing.rotation.y = -Math.sin(snap.time * 1.8) * 0.3;
    }
    if (bundle.leftPartHpGroup && bundle.leftPartHpFill) {
      const showL = leftVisible && Boolean(leftPart) && leftPart!.hpRatio < 0.998;
      bundle.leftPartHpGroup.visible = showL;
      bundle.leftPartHpGroup.position.set(-2.35, 3.35, 0.35);
      if (showL && leftPart) {
        const r = Math.max(0.02, Math.min(1, leftPart.hpRatio));
        bundle.leftPartHpFill.scale.x = r;
        bundle.leftPartHpFill.position.x = -0.71 * (1 - r);
      }
    }
    if (bundle.rightPartHpGroup && bundle.rightPartHpFill) {
      const showR = rightVisible && Boolean(rightPart) && rightPart!.hpRatio < 0.998;
      bundle.rightPartHpGroup.visible = showR;
      bundle.rightPartHpGroup.position.set(2.35, 3.35, 0.35);
      if (showR && rightPart) {
        const r = Math.max(0.02, Math.min(1, rightPart.hpRatio));
        bundle.rightPartHpFill.scale.x = r;
        bundle.rightPartHpFill.position.x = -0.71 * (1 - r);
      }
    }
    if (bundle.auraRing) {
      bundle.auraRing.position.y = 0.08 - hoverY;
      bundle.auraRing.rotation.y = -snap.time * 0.9;
      const auraPulse = 1.0 + Math.sin(snap.time * 4.5) * 0.05;
      bundle.auraRing.scale.setScalar(auraPulse);
    }
    if (bundle.jetFlames) {
      for (const jf of bundle.jetFlames) {
        jf.visible = false;
      }
    }

    // 攻撃チャージ中の火花パーティクル
    if (snap.boss.attackCharge > 0.2 && Math.random() < 0.35) {
      this.spawnBurstAndShockwave(
        snap.boss.x + (Math.random() - 0.5) * 2.8,
        1.7 + Math.random() * 0.8,
        snap.boss.z + 1.2,
        '#fb923c',
        2,
        4.5,
        0.5
      );
    }

    // コア破壊／シールド崩壊時の大きな白い照準レティクル「◎＋×」
    const showBreakReticle =
      !isDying && (snap.boss.brokenState || snap.boss.shieldsRemaining === 0);
    this.bossBreakReticle.visible = showBreakReticle;
    if (showBreakReticle) {
      this.bossBreakReticle.position.set(
        snap.boss.x,
        2.15 + Math.sin(snap.time * 2.2) * 0.18,
        snap.boss.z + 0.8
      );
      const rScale = 3.1 + Math.sin(snap.time * 12) * 0.25;
      this.bossBreakReticle.scale.set(rScale, rScale, 1);
      (this.bossBreakReticle.material as THREE.SpriteMaterial).rotation = snap.time * 0.85;
    }

    // 3D空間上の金色弱点ターゲットリング
    if (snap.boss.weakPoint) {
      this.bossWeakPointGroup.visible = true;
      this.bossWeakPointGroup.position.set(
        snap.boss.weakPoint.x,
        0.16,
        snap.boss.weakPoint.z
      );
      this.bossWeakPointGroup.rotation.y = snap.time * 3.2;
      const wpScale = 1.0 + Math.sin(snap.time * 10) * 0.08;
      this.bossWeakPointGroup.scale.setScalar(wpScale);
      const innerScale = Math.max(0.15, snap.boss.weakPoint.progress);
      this.bossWeakPointInner.scale.setScalar(innerScale);
    } else {
      this.bossWeakPointGroup.visible = false;
    }
  }

  private updateParticles(dt: number, snap: FrameSnapshot): void {
    const density = this.quality === 'low' ? 0.5 : this.quality === 'high' ? 1.25 : 1.0;
    for (const burst of snap.particleBursts) {
      const targetCount = Math.max(1, Math.round(burst.count * density));
      let spawned = 0;
      for (const p of this.particles) {
        if (p.active) continue;
        p.active = true;
        p.x = burst.x;
        p.y = burst.y;
        p.z = burst.z;
        const a = Math.random() * Math.PI * 2;
        const up = 0.35 + Math.random() * 0.85;
        p.vx = Math.cos(a) * burst.speed * (0.4 + Math.random() * 0.7);
        p.vy = up * burst.speed;
        p.vz = Math.sin(a) * burst.speed * (0.4 + Math.random() * 0.7);
        p.life = 0;
        p.maxLife = 0.32 + Math.random() * 0.2;
        p.color.set(burst.color);
        p.size = 0.75 + Math.random() * 0.85;
        spawned++;
        if (spawned >= targetCount) break;
      }
    }

    // 参ノ陣：桜吹雪 / 弐ノ陣：火の粉 環境パーティクル
    if (snap.sakuraActive && Math.random() < Math.min(0.55, dt * 24) * density) {
      const slot = this.particles.find((p) => !p.active);
      if (slot) {
        slot.active = true;
        slot.life = 0;
        slot.maxLife = 1.6;
        slot.x = (Math.random() - 0.5) * 14;
        slot.y = 5.5 + Math.random() * 3.5;
        slot.z = -18 + Math.random() * 20;
        slot.vx = -1.6 + Math.random() * 3.2;
        slot.vy = 14.5; // -18*dt の重力相殺用上向き初期速度でゆっくり舞う
        slot.vz = 5.5;
        slot.color.set(Math.random() < 0.6 ? '#fbcfe8' : '#f9a8d4');
        slot.size = 0.62;
      }
    } else if (snap.emberActive && Math.random() < Math.min(0.45, dt * 18) * density) {
      const slot = this.particles.find((p) => !p.active);
      if (slot) {
        slot.active = true;
        slot.life = 0;
        slot.maxLife = 0.85;
        slot.x = (Math.random() - 0.5) * 14;
        slot.y = 0.4 + Math.random() * 1.4;
        slot.z = -24 + Math.random() * 26;
        slot.vx = (Math.random() - 0.5) * 1.8;
        slot.vy = 11.5;
        slot.vz = 3.0;
        slot.color.set(Math.random() < 0.5 ? '#fb923c' : '#fde047');
        slot.size = 0.48;
      }
    } else if (snap.snowActive && Math.random() < Math.min(0.55, dt * 24) * density) {
      const slot = this.particles.find((p) => !p.active);
      if (slot) {
        slot.active = true;
        slot.life = 0;
        slot.maxLife = 1.65;
        slot.x = (Math.random() - 0.5) * 14;
        slot.y = 6.0 + Math.random() * 3.0;
        slot.z = -20 + Math.random() * 22;
        slot.vx = -2.2 + Math.random() * 1.8;
        slot.vy = 14.2;
        slot.vz = 6.0;
        slot.color.set(Math.random() < 0.7 ? '#e0f2fe' : '#bae6fd');
        slot.size = 0.55;
      }
    } else if (snap.miasmaActive && Math.random() < Math.min(0.42, dt * 16) * density) {
      const slot = this.particles.find((p) => !p.active);
      if (slot) {
        slot.active = true;
        slot.life = 0;
        slot.maxLife = 1.1;
        slot.x = (Math.random() - 0.5) * 14;
        slot.y = 0.3 + Math.random() * 1.2;
        slot.z = -24 + Math.random() * 26;
        slot.vx = (Math.random() - 0.5) * 1.5;
        slot.vy = 11.2;
        slot.vz = 2.4;
        slot.color.set(Math.random() < 0.5 ? '#c084fc' : '#a855f7');
        slot.size = 0.54;
      }
    } else if (snap.lightningStormActive && Math.random() < Math.min(0.4, dt * 14) * density) {
      const slot = this.particles.find((p) => !p.active);
      if (slot) {
        slot.active = true;
        slot.life = 0;
        slot.maxLife = 0.8;
        slot.x = (Math.random() - 0.5) * 14;
        slot.y = 1.8 + Math.random() * 3.0;
        slot.z = -22 + Math.random() * 24;
        slot.vx = (Math.random() - 0.5) * 2.5;
        slot.vy = 10.5;
        slot.vz = 4.5;
        slot.color.set(Math.random() < 0.6 ? '#fde047' : '#38bdf8');
        slot.size = 0.52;
      }
    }

    let visibleCount = 0;
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;

      const fade = 1 - p.life / p.maxLife;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.life * 8, p.life * 6, 0);
      this.dummy.scale.setScalar(p.size * fade);
      this.dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(visibleCount, this.dummy.matrix);
      this.particleInstanced.setColorAt(visibleCount, p.color);
      visibleCount++;
    }

    this.particleInstanced.count = visibleCount;
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) {
      this.particleInstanced.instanceColor.needsUpdate = true;
    }
  }

  private updateShockwavesAndCrosses(dt: number, snap: FrameSnapshot): void {
    for (const ev of snap.shockwaveEvents) {
      if (ev.maxRadius >= 2.2) {
        this.spawnExplosionSprite(ev.x, 1.25, ev.z, ev.maxRadius * 1.45);
      }
      const slot = this.shockwaves.find((s) => !s.active);
      if (!slot) break;
      slot.active = true;
      slot.life = 0;
      slot.maxRadius = ev.maxRadius;
      slot.mat.color.set(ev.color);
      slot.mesh.position.set(ev.x, 0.08, ev.z);
      slot.mesh.scale.setScalar(0.2);
      slot.mesh.visible = true;
    }

    for (const s of this.shockwaves) {
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const t = s.life / s.maxLife;
      const radius = 0.25 + (s.maxRadius - 0.25) * (1 - (1 - t) * (1 - t));
      s.mesh.scale.setScalar(radius);
      s.mat.opacity = 0.85 * (1 - t);
    }

    for (const hc of snap.hitCrossEvents) {
      const slot = this.hitCrosses.find((c) => !c.active);
      if (!slot) break;
      slot.active = true;
      slot.life = 0;
      slot.mat.color.set(hc.color === '#ffffff' ? '#ffffff' : '#f8fafc');
      slot.mat.rotation = Math.random() * Math.PI * 2;
      slot.mat.opacity = 1.0;
      slot.sprite.position.set(hc.x, hc.y, hc.z + 0.4);
      slot.baseScale = 1.25 + Math.random() * 0.4;
      slot.sprite.scale.setScalar(slot.baseScale * 0.75);
      slot.sprite.visible = true;
    }

    for (const c of this.hitCrosses) {
      if (!c.active) continue;
      c.life += dt;
      if (c.life >= c.maxLife) {
        c.active = false;
        c.sprite.visible = false;
        continue;
      }
      const t = c.life / c.maxLife;
      c.sprite.scale.setScalar(c.baseScale * (0.75 + t * 0.65));
      c.mat.opacity = 1 - t * t;
    }
  }

  private updateImpactPillars(dt: number, snap: FrameSnapshot): void {
    for (const ev of snap.impactPillars) {
      const slot = this.impactPillars.find((p) => !p.active);
      if (!slot) break;
      slot.active = true;
      slot.life = 0;
      slot.baseRadius = Math.max(0.75, ev.radius);
      slot.baseHeight = ev.height ?? 11;
      slot.outerMat.color.set(ev.color);
      slot.group.position.set(ev.x, 0.02, ev.z);
      slot.group.scale.set(slot.baseRadius, slot.baseHeight, slot.baseRadius);
      slot.group.visible = true;
    }

    for (const p of this.impactPillars) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.group.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      const radialScale = p.baseRadius * (1.1 - t * 0.65);
      const heightScale = p.baseHeight * (1 - t * 0.25);
      p.group.scale.set(radialScale, heightScale, radialScale);
      p.outerMat.opacity = 0.68 * (1 - t);
      p.innerMat.opacity = 0.94 * (1 - t);
    }
  }

  private updateFloatingPopups(dt: number, snap: FrameSnapshot): void {
    for (const ev of snap.floatingTextEvents) {
      let slot = this.floatingPopups.find((p) => !p.active);
      if (!slot) {
        slot = this.floatingPopups.reduce((oldest, cur) =>
          cur.life > oldest.life ? cur : oldest
        );
      }
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.75;
      slot.baseScale = ev.scale ?? 1.0;
      slot.mat.map = this.textures.getPopupTexture(ev.text, ev.color);
      slot.mat.opacity = 1;
      slot.mat.needsUpdate = true;
      slot.sprite.position.set(ev.x, ev.y, ev.z);
      slot.sprite.scale.set(3.4 * slot.baseScale, 0.85 * slot.baseScale, 1);
      slot.sprite.visible = true;
    }

    for (const p of this.floatingPopups) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      p.sprite.position.y += 2.2 * dt;
      const popScale = t < 0.16 ? 0.8 + (t / 0.16) * 0.35 : 1.15 - (t - 0.16) * 0.18;
      p.sprite.scale.set(
        3.4 * p.baseScale * popScale,
        0.85 * p.baseScale * popScale,
        1
      );
      p.mat.opacity = t > 0.35 ? Math.max(0, 1 - (t - 0.35) / 0.65) : 1;
    }
  }

  private updateRainArrowsAndExplosions(dt: number, snap: FrameSnapshot): void {
    const airActive = Math.max(snap.manualSupportActive, snap.airstrikeActive);
    if (airActive > 0) {
      this.rainSpawnTimer -= dt;
      while (this.rainSpawnTimer <= 0) {
        this.rainSpawnTimer += 0.032;
        const slot = this.rainArrowPool.find((a) => !a.active);
        if (!slot) break;
        slot.active = true;
        slot.x = (Math.random() - 0.5) * 9.0;
        slot.y = 14 + Math.random() * 4;
        slot.z = -30 + Math.random() * 24;
        slot.vx = (Math.random() - 0.5) * 3.0;
        slot.vy = -34 - Math.random() * 8;
        slot.vz = -16 - Math.random() * 5;
        slot.mesh.visible = true;
        slot.mesh.scale.set(0.85, 3.2, 1);
      }
    } else {
      this.rainSpawnTimer = 0;
    }

    for (const a of this.rainArrowPool) {
      if (!a.active) continue;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt;
      a.mesh.position.set(a.x, a.y, a.z);
      const yaw = Math.atan2(-a.vx, -a.vz);
      a.mesh.rotation.set(-Math.PI * 0.22, yaw, 0);
      if (a.y <= 0.45) {
        a.active = false;
        a.mesh.visible = false;
        this.spawnExplosionSprite(a.x, 1.2, a.z, 3.6);
      }
    }

    for (const ex of this.explosionPool) {
      if (!ex.active) continue;
      ex.life += dt;
      if (ex.life >= ex.maxLife) {
        ex.active = false;
        ex.sprite.visible = false;
        continue;
      }
      const t = ex.life / ex.maxLife;
      const sc = ex.maxScale * (0.35 + Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5) * 0.65);
      ex.sprite.scale.setScalar(sc);
      ex.mat.opacity = t > 0.35 ? Math.max(0, 1 - (t - 0.35) / 0.65) : 1;
    }
  }

  private setupCaptainEvolutionRig(): void {
    this.captainEvoRig = new THREE.Group();
    this.evoFootRing = new THREE.Mesh(
      new THREE.RingGeometry(0.66, 0.82, 24),
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.evoFootRing.rotation.x = -Math.PI / 2;
    this.evoFootRing.position.y = 0.05;
    this.captainEvoRig.add(this.evoFootRing);

    const makeBanner = (col: string) =>
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 1.05),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
      );
    const banner1 = makeBanner('#dc2626');
    const banner2 = makeBanner('#facc15');
    banner1.position.set(-0.42, 1.45, 0.25);
    banner2.position.set(0.42, 1.45, 0.25);
    banner1.rotation.z = 0.2;
    banner2.rotation.z = -0.2;
    this.captainEvoRig.add(banner1, banner2);

    const orbs: THREE.Mesh[] = [];
    const orbGeo = new THREE.SphereGeometry(0.13, 10, 10);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#38bdf8' : '#fde047',
      });
      const orb = new THREE.Mesh(orbGeo, mat);
      this.captainEvoRig.add(orb);
      orbs.push(orb);
    }

    const flameRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({
        color: '#fb923c',
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    flameRing.position.set(0, 1.15, 0.35);
    this.captainEvoRig.add(flameRing);

    const taikoDrums: THREE.Mesh[] = [];
    const drumGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12);
    for (let i = 0; i < 6; i++) {
      const drum = new THREE.Mesh(
        drumGeo,
        new THREE.MeshBasicMaterial({ color: '#fde047' })
      );
      drum.rotation.x = Math.PI / 2;
      this.captainEvoRig.add(drum);
      taikoDrums.push(drum);
    }

    const wingGeo = new THREE.PlaneGeometry(0.85, 0.42);
    const wingMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wingLeft = new THREE.Mesh(wingGeo, wingMat);
    const wingRight = new THREE.Mesh(wingGeo, wingMat);
    wingLeft.position.set(-0.78, 1.28, 0.25);
    wingRight.position.set(0.78, 1.28, 0.25);
    wingLeft.rotation.z = 0.42;
    wingRight.rotation.z = -0.42;
    this.captainEvoRig.add(wingLeft, wingRight);

    const haloOuter = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.38, 32),
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    haloOuter.position.set(0, 1.3, 0.42);
    this.captainEvoRig.add(haloOuter);

    this.evoRigLayers = {
      banner1,
      banner2,
      orbs,
      flameRing,
      taikoDrums,
      wingLeft,
      wingRight,
      haloOuter,
    };

    this.captainEvoRig.visible = false;
    this.scene.add(this.captainEvoRig);
  }

  private updateCaptainEvolutionRig(
    dt: number,
    snap: FrameSnapshot,
    tier: number,
    effectiveScale: number,
    _capBob: number
  ): void {
    const show = snap.cameraMode === 'battle' && tier >= 1;
    this.captainEvoRig.visible = show;
    if (!show) return;

    const rigScale = 0.9 + effectiveScale * 0.22;
    this.captainEvoRig.position.set(snap.playerX, 0.02, 0);
    this.captainEvoRig.scale.setScalar(rigScale);
    this.evoFootRing.rotation.z = snap.time * 2.4;

    const layers = this.evoRigLayers;
    layers.banner1.visible = tier >= 2;
    layers.banner2.visible = tier >= 3;
    const orbCount = tier >= 10 ? 6 : tier >= 6 ? 4 : tier >= 4 ? 2 : 0;
    for (let i = 0; i < layers.orbs.length; i++) {
      const orb = layers.orbs[i];
      orb.visible = i < orbCount;
      if (orb.visible) {
        const ang = snap.time * 2.8 + (i * Math.PI * 2) / Math.max(1, orbCount);
        orb.position.set(Math.cos(ang) * 1.15, 0.95 + Math.sin(ang * 2) * 0.16, Math.sin(ang) * 0.65);
      }
    }

    layers.flameRing.visible = tier >= 5;
    if (layers.flameRing.visible) {
      layers.flameRing.rotation.z = -snap.time * 1.8;
      layers.flameRing.scale.setScalar(tier >= 8 ? 1.18 : 0.95);
    }

    layers.wingLeft.visible = tier >= 7;
    layers.wingRight.visible = tier >= 7;
    if (layers.wingLeft.visible) {
      const flap = Math.sin(snap.time * 5.5) * 0.12;
      layers.wingLeft.rotation.z = 0.42 + flap;
      layers.wingRight.rotation.z = -0.42 - flap;
    }

    for (let i = 0; i < layers.taikoDrums.length; i++) {
      const drum = layers.taikoDrums[i];
      drum.visible = tier >= 9;
      if (drum.visible) {
        const ang = snap.time * 1.2 + (i * Math.PI * 2) / 6;
        drum.position.set(Math.cos(ang) * 1.12, 1.3 + Math.sin(ang) * 0.85, 0.38);
      }
    }

    layers.haloOuter.visible = tier >= 11;
    if (layers.haloOuter.visible) {
      layers.haloOuter.rotation.z = snap.time * 1.5;
    }

    // 高位進化（Tier 8+）：舞い上がる神光粒子オーラ
    if (tier >= 8 && Math.random() < Math.min(0.45, dt * 16)) {
      const slot = this.particles.find((p) => !p.active);
      if (slot) {
        slot.active = true;
        slot.life = 0;
        slot.maxLife = 0.55;
        slot.x = snap.playerX + (Math.random() - 0.5) * 1.5;
        slot.y = 0.25 + Math.random() * 0.55;
        slot.z = (Math.random() - 0.5) * 0.7;
        slot.vx = (Math.random() - 0.5) * 0.8;
        slot.vy = 5.5 + Math.random() * 3.5;
        slot.vz = (Math.random() - 0.5) * 0.8;
        slot.size = 0.13;
        slot.color.set(tier >= 11 ? '#7dd3fc' : Math.random() < 0.7 ? '#facc15' : '#fef08a');
      }
    }
  }

  private updateHomingMissilesAndOrbitals(snap: FrameSnapshot): void {
    const mCount = Math.min(48, snap.homingMissiles.length);
    this.missileCoreInstanced.count = mCount;
    this.missileGlowInstanced.count = mCount;
    for (let i = 0; i < mCount; i++) {
      const m = snap.homingMissiles[i];
      this.dummy.position.set(m.x, m.y, m.z);
      this.dummy.lookAt(m.x + m.vx, m.y + m.vy, m.z + m.vz);
      this.dummy.scale.setScalar(1.0);
      this.dummy.updateMatrix();
      this.missileCoreInstanced.setMatrixAt(i, this.dummy.matrix);
      this.missileGlowInstanced.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.set(m.color);
      this.missileGlowInstanced.setColorAt(i, this.tmpColor);

      if (Math.random() < 0.35) {
        const slot = this.particles.find((p) => !p.active);
        if (slot) {
          slot.active = true;
          slot.life = 0;
          slot.maxLife = 0.24;
          slot.x = m.x;
          slot.y = m.y;
          slot.z = m.z;
          slot.vx = (Math.random() - 0.5) * 1.5;
          slot.vy = 1.0;
          slot.vz = 1.5;
          slot.size = 0.1;
          slot.color.set(m.color);
        }
      }
    }
    this.missileCoreInstanced.instanceMatrix.needsUpdate = true;
    this.missileGlowInstanced.instanceMatrix.needsUpdate = true;
    if (this.missileGlowInstanced.instanceColor) {
      this.missileGlowInstanced.instanceColor.needsUpdate = true;
    }

    for (let i = 0; i < this.orbitalLaserPool.length; i++) {
      const poolItem = this.orbitalLaserPool[i];
      const data = snap.orbitalLasers[i];
      if (!data) {
        poolItem.group.visible = false;
        continue;
      }
      poolItem.group.visible = true;
      poolItem.group.position.set(data.x, 0, data.z);
      const pulse = 0.82 + Math.sin(snap.time * 42 + i) * 0.2;
      const wScale = (data.radius / 1.8) * pulse * (0.5 + 0.5 * data.intensity);
      poolItem.group.scale.set(wScale, 1, wScale);
      poolItem.outerMat.color.set(data.color);
      poolItem.outerMat.opacity = 0.62 * data.intensity;
      poolItem.coreMat.opacity = 0.96 * data.intensity;
      poolItem.ringMat.opacity = 0.85 * data.intensity;
      poolItem.ringMesh.rotation.z = snap.time * 6;
    }
  }

  private updateLightningArcs(dt: number, snap: FrameSnapshot): void {
    for (const arc of snap.lightningArcs) {
      if (arc.points.length < 2) continue;
      let slot = this.lightningPool.find((l) => !l.active);
      if (!slot) {
        slot = this.lightningPool.reduce((oldest, cur) =>
          cur.life > oldest.life ? cur : oldest
        );
      }
      slot.active = true;
      slot.life = 0;
      const vecs = arc.points.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z));
      slot.outerLine.geometry.setFromPoints(vecs);
      slot.coreLine.geometry.setFromPoints(vecs);
      slot.outerMat.color.set(arc.color);
      slot.outerMat.opacity = 0.95;
      slot.coreMat.opacity = 1.0;
      slot.outerLine.visible = true;
      slot.coreLine.visible = true;
    }

    for (const l of this.lightningPool) {
      if (!l.active) continue;
      l.life += dt;
      if (l.life >= l.maxLife) {
        l.active = false;
        l.outerLine.visible = false;
        l.coreLine.visible = false;
        continue;
      }
      const fade = 1 - l.life / l.maxLife;
      l.outerMat.opacity = 0.95 * fade;
      l.coreMat.opacity = fade;
    }
  }

  dispose(): void {
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.sprites.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}
