import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { STAGES } from '../data/stages';
import type {
  BossId,
  EnemyVisualKind,
  FrameSnapshot,
  QualityPreset,
} from '../data/types';
import {
  buildBossModel,
  buildCaptainModel,
  buildEnemyUnitModel,
  buildEquipmentModel,
  buildSquadSoldierModel,
  createSharedUnitAssets,
  type EnemyModelInstance,
  type SharedUnitAssets,
} from '../models/ProceduralModels';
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
  group: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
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
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  bodyMesh: THREE.Mesh;
  headMesh: THREE.Mesh;
  gunMesh: THREE.Object3D | null;
  baseBodyMat: THREE.Material;
  baseHeadMat: THREE.Material;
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

  // 自機・タイトル演出
  private captainGroup!: THREE.Group;
  private captainUpperBody!: THREE.Object3D;
  private captainScarf!: THREE.Object3D;
  private captainWeaponAnchor!: THREE.Object3D;
  private captainWeaponRecoilGroup!: THREE.Object3D;
  private captainHeavyArmor!: THREE.Object3D;
  private captainMuzzleFlash!: THREE.Object3D;
  private captainLeftLeg!: THREE.Object3D;
  private captainRightLeg!: THREE.Object3D;
  private captainLeftArm!: THREE.Object3D;
  private captainRightArm!: THREE.Object3D;
  private captainEvo1!: THREE.Object3D;
  private captainEvo2!: THREE.Object3D;
  private captainEvo3!: THREE.Object3D;
  private captainEvoRig!: THREE.Group;
  private evoRigTier1!: THREE.Group;
  private evoRigTier2!: THREE.Group;
  private evoRigTier3!: THREE.Group;
  private evoThrusterFlames: THREE.Mesh[] = [];
  private evoFootRing!: THREE.Mesh;
  private evoWingsLeft: THREE.Mesh[] = [];
  private evoWingsRight: THREE.Mesh[] = [];
  private evoWingMats: THREE.MeshBasicMaterial[] = [];
  private evoOrbitBits: THREE.Group[] = [];
  private evoHaloGroup!: THREE.Group;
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

  // 共有アセット・弾幕・ユニットプール
  private sharedUnitAssets!: SharedUnitAssets;
  private bulletCoreInstanced!: THREE.InstancedMesh;
  private bulletGlowInstanced!: THREE.InstancedMesh;
  private missileCoreInstanced!: THREE.InstancedMesh;
  private missileGlowInstanced!: THREE.InstancedMesh;
  private orbInstanced!: THREE.InstancedMesh;
  private lightningPool: LightningArcItem[] = [];
  private orbitalLaserPool: OrbitalLaserMeshItem[] = [];
  private enemyPool = new Map<number, EnemyModelInstance>();
  private enemyFreePool = new Map<EnemyVisualKind, EnemyModelInstance[]>();
  private soldierPool: SoldierPoolItem[] = [];
  private enemyProjMeshes: THREE.Group[] = [];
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
  private subweaponMeshes = new Map<string, THREE.Group>();
  private summonMeshes = new Map<string, THREE.Group>();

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
    _baseUrl: string = './'
  ) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.quality = quality;

    this.renderer = new THREE.WebGLRenderer({
      canvas: canvas as HTMLCanvasElement,
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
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
        0.48,
        0.35,
        0.78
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

    // 自機（SD隊長）
    const cap = buildCaptainModel();
    this.captainGroup = cap.root;
    this.captainUpperBody = cap.upperBody;
    this.captainScarf = cap.scarf;
    this.captainWeaponAnchor = cap.weaponAnchor;
    this.captainWeaponRecoilGroup = cap.weaponRecoilGroup;
    this.captainHeavyArmor = cap.heavyArmorGroup;
    this.captainMuzzleFlash = cap.muzzleFlash;
    this.captainLeftLeg = cap.leftLeg;
    this.captainRightLeg = cap.rightLeg;
    this.captainLeftArm = cap.leftArm;
    this.captainRightArm = cap.rightArm;
    this.captainEvo1 = cap.evoTier1;
    this.captainEvo2 = cap.evoTier2;
    this.captainEvo3 = cap.evoTier3;
    this.captainGroup.scale.setScalar(0.76);
    this.scene.add(this.captainGroup);
    this.setupCaptainEvolutionRig();

    // 頭上「YOU」マーカー
    this.markerMat = new THREE.SpriteMaterial({
      map: this.textures.getPlayerMarkerTexture(false),
      depthTest: false,
    });
    this.markerSprite = new THREE.Sprite(this.markerMat);
    this.markerSprite.position.set(0, 1.75, 0);
    this.markerSprite.scale.set(0.78, 0.54, 1);
    this.scene.add(this.markerSprite);

    // 足元金色当たり判定円（6分割レーン1.55幅に収まる直径1.12）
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

    // 超頻オーラリング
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

    // 共有ユニットアセット（和風妖怪・足軽モデル用）
    this.sharedUnitAssets = createSharedUnitAssets();

    // タイトル背景用の大絡繰ボス＋提灯お化け
    const titleMech = buildBossModel('giant_claw');
    this.titleMechGroup = titleMech.root;
    this.titleMechGroup.position.set(3.2, 0, -14);
    this.titleMechGroup.scale.setScalar(1.22);
    this.scene.add(this.titleMechGroup);

    for (let i = 0; i < 3; i++) {
      const lantern = buildEnemyUnitModel('drone', this.sharedUnitAssets);
      lantern.root.position.set(-4 + i * 4, 5.0 + (i % 2), -10 - i * 3);
      lantern.root.scale.setScalar(0.95);
      this.titleDrones.push(lantern.root);
      this.scene.add(lantern.root);
    }

    // 千本火矢の支援飛翔体
    this.bomberGroup = new THREE.Group();
    const fuselage = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.45, 4.2),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', emissive: '#7f1d1d', emissiveIntensity: 0.3 })
    );
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.14, 1.3),
      new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#d97706', emissiveIntensity: 0.55 })
    );
    this.bomberGroup.add(fuselage, wing);
    this.bomberGroup.visible = false;
    this.scene.add(this.bomberGroup);

    // 極細・高速・加算合成トレーサー弾幕（純白コア＋加算発光グロー）
    const bulletCoreGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.9, 6);
    bulletCoreGeo.rotateX(-Math.PI / 2);
    this.bulletCoreInstanced = new THREE.InstancedMesh(
      bulletCoreGeo,
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      420
    );
    this.initInstancedMesh(this.bulletCoreInstanced);

    const bulletGlowGeo = new THREE.CylinderGeometry(0.055, 0.035, 2.2, 6);
    bulletGlowGeo.rotateX(-Math.PI / 2);
    this.bulletGlowInstanced = new THREE.InstancedMesh(
      bulletGlowGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      420
    );
    this.initInstancedMesh(this.bulletGlowInstanced);

    // 随伴兵士モデルプール（最大32体・合体圧縮対応）
    for (let i = 0; i < 32; i++) {
      const s = buildSquadSoldierModel(this.sharedUnitAssets);
      s.root.visible = false;
      this.scene.add(s.root);
      this.soldierPool.push({
        root: s.root,
        leftLeg: s.leftLeg,
        rightLeg: s.rightLeg,
        bodyMesh: s.bodyMesh,
        headMesh: s.headMesh,
        gunMesh: s.gunMesh,
        baseBodyMat: s.bodyMesh.material as THREE.Material,
        baseHeadMat: s.headMesh.material as THREE.Material,
      });
    }

    // スコア／ポイントオーブ（マグネット吸引・最大120個）
    this.orbInstanced = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: '#fde047' }),
      120
    );
    this.initInstancedMesh(this.orbInstanced);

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

    // 敵の尾を引く赤いエネルギー弾プール（最大16個）
    const projCoreGeo = new THREE.SphereGeometry(0.15, 10, 10);
    const projCoreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const projHaloGeo = new THREE.SphereGeometry(0.29, 10, 10);
    const projHaloMat = new THREE.MeshBasicMaterial({
      color: '#ff3b30',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const projTailGeo = new THREE.ConeGeometry(0.22, 1.35, 8);
    projTailGeo.rotateX(Math.PI / 2);
    const projTailMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 16; i++) {
      const grp = new THREE.Group();
      const core = new THREE.Mesh(projCoreGeo, projCoreMat);
      const halo = new THREE.Mesh(projHaloGeo, projHaloMat);
      const tail = new THREE.Mesh(projTailGeo, projTailMat);
      tail.position.z = -0.7;
      grp.add(tail, halo, core);
      grp.visible = false;
      this.scene.add(grp);
      this.enemyProjMeshes.push(grp);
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

    // ヒットX字スラッシュ閃光プール (24個・くっきりした黄色い「×」スパーク)
    for (let i = 0; i < 24; i++) {
      const group = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.08), mat);
      s1.rotation.z = Math.PI / 4;
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.08), mat);
      s2.rotation.z = -Math.PI / 4;
      group.add(s1, s2);
      group.visible = false;
      this.scene.add(group);
      this.hitCrosses.push({
        active: false,
        group,
        mat,
        life: 0,
        maxLife: 0.15,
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

    // タイトル用大絡繰＆提灯お化け表示制御
    const showTitleScene = snap.cameraMode !== 'battle';
    this.titleMechGroup.visible = showTitleScene;
    if (showTitleScene) {
      this.titleMechGroup.position.y = Math.sin(snap.time * 1.5) * 0.25;
      this.titleMechGroup.rotation.y = -0.35 + Math.sin(snap.time * 0.6) * 0.08;
    }
    for (let i = 0; i < this.titleDrones.length; i++) {
      const d = this.titleDrones[i];
      d.visible = showTitleScene;
      if (showTitleScene) {
        d.position.y = 5.0 + Math.sin(snap.time * 2.4 + i) * 0.4;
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

    // 自機（隊長）＆歩行アニメ＆重装甲＆上半身・右腕リコイル＆マズルフラッシュ＆危険状態更新
    const isMovingBattle = snap.cameraMode === 'battle' || snap.cameraMode === 'transition';
    const walkPhase = snap.time * 12;
    const stride = isMovingBattle ? Math.sin(walkPhase) : 0;
    const capBob = isMovingBattle ? Math.abs(Math.cos(walkPhase)) * 0.08 : 0;
    const recoil = snap.cameraMode === 'battle' ? snap.playerShootRecoil : 0;
    this.captainGroup.position.set(snap.playerX, capBob, 0);
    this.captainGroup.rotation.z = Math.max(-0.18, Math.min(0.18, -snap.playerMoveTilt * 0.08));
    this.captainGroup.rotation.y =
      snap.cameraMode === 'title' ? 0.35 : -snap.aimYaw * 0.72;
    if (this.captainUpperBody !== this.captainGroup) {
      this.captainUpperBody.rotation.x = isMovingBattle ? recoil * 0.12 : 0;
    } else {
      this.captainGroup.rotation.x = isMovingBattle ? recoil * 0.08 : 0;
    }
    const tier = snap.cameraMode === 'battle' ? snap.captainEvolutionTier : 0;
    if (tier > this.lastCaptainEvoTier && snap.cameraMode === 'battle') {
      this.evoBounceTimer = 0.56;
    }
    this.lastCaptainEvoTier = tier;

    const targetMult = [1.0, 1.22, 1.45, 1.7][tier] ?? 1.0;
    if (this.evoBounceTimer > 0) {
      this.evoBounceTimer = Math.max(0, this.evoBounceTimer - dt);
      const p = 1 - this.evoBounceTimer / 0.56;
      // 目標倍率の1.15倍へ一気に膨張してから減衰着地するスプリングバウンス
      const overshoot = p < 0.35 ? (p / 0.35) * 0.16 : 0.16 * Math.cos(((p - 0.35) / 0.65) * Math.PI * 1.5) * (1 - p);
      this.captainScaleMult += (targetMult * (1 + overshoot) - this.captainScaleMult) * Math.min(1, dt * 22);
    } else {
      this.captainScaleMult += (targetMult - this.captainScaleMult) * Math.min(1, dt * 10);
    }

    const baseCaptainScale = 0.76;
    const effectiveScale = baseCaptainScale * this.captainScaleMult;

    this.captainEvo1.visible = tier >= 1;
    this.captainEvo2.visible = tier >= 2;
    this.captainEvo3.visible = tier >= 3;
    this.captainGroup.scale.setScalar(effectiveScale);

    // 進化プロシージャル発光リグの追従＆アニメーション
    this.updateCaptainEvolutionRig(dt, snap, tier, effectiveScale, capBob);
    this.captainLeftLeg.rotation.x = stride * 0.55;
    this.captainRightLeg.rotation.x = -stride * 0.55;
    this.captainLeftArm.rotation.x = isMovingBattle ? -0.68 - stride * 0.08 : -stride * 0.35;
    this.captainRightArm.rotation.x = isMovingBattle
      ? -0.78 - recoil * 0.28
      : stride * 0.18;
    const baseRecoilZ = -0.32;
    this.captainWeaponRecoilGroup.position.z =
      baseRecoilZ + Math.max(snap.muzzleFlash * 0.75, recoil) * 0.12;

    this.captainScarf.rotation.z = Math.sin(snap.time * 10) * 0.14;
    this.captainScarf.rotation.x = 0.08 + Math.cos(snap.time * 8) * 0.06;
    this.captainHeavyArmor.visible = snap.hasHeavyArmor;
    this.captainMuzzleFlash.visible = snap.muzzleFlash > 0.12 && snap.cameraMode === 'battle';
    if (this.captainMuzzleFlash.visible) {
      this.captainMuzzleFlash.rotation.z = snap.time * 40;
      this.captainMuzzleFlash.scale.setScalar(0.85 + snap.muzzleFlash * 0.65);
    }

    if (snap.primaryWeaponId !== this.currentPrimaryId) {
      this.currentPrimaryId = snap.primaryWeaponId;
      this.captainWeaponAnchor.clear();
      const model = buildEquipmentModel(this.currentPrimaryId);
      model.scale.setScalar(0.82);
      this.captainWeaponAnchor.add(model);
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
      1.75 * (0.35 + 0.65 * this.captainScaleMult) + Math.sin(snap.time * 4) * 0.06,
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

    // 随伴兵士 本格SDモデルプール同期
    const soldierCount = Math.min(this.soldierPool.length, snap.soldiers.length);
    for (let i = 0; i < this.soldierPool.length; i++) {
      const sModel = this.soldierPool[i];
      if (i >= soldierCount) {
        sModel.root.visible = false;
        continue;
      }
      const s = snap.soldiers[i];
      sModel.root.visible = true;
      const sc = s.tier === 'elite' ? 0.88 : 0.68;
      const phase = snap.time * 11 + i * 0.9;
      const swing = Math.sin(phase);
      const bob = Math.abs(Math.cos(phase)) * 0.07;
      const sRecoil = isMovingBattle ? Math.max(0, Math.sin(snap.time * 24 + i * 1.4)) : 0;

      sModel.root.position.set(s.x, bob, s.z);
      sModel.root.scale.setScalar(sc);
      sModel.root.rotation.x = -sRecoil * 0.06;
      sModel.root.rotation.y = -snap.aimYaw * 0.65;
      sModel.leftLeg.rotation.x = swing * 0.55;
      sModel.rightLeg.rotation.x = -swing * 0.55;
      if (sModel.gunMesh) {
        sModel.gunMesh.position.z = -0.28 + sRecoil * 0.08;
      }

      // 精鋭侍（elite）は朱赤鎧＋金兜、通常足軽は藍紺鎧＋金紋陣笠
      const bodyMat =
        s.tier === 'elite'
          ? this.sharedUnitAssets.matSoldierGold
          : sModel.baseBodyMat;
      const headMat =
        s.tier === 'elite'
          ? this.sharedUnitAssets.matSoldierGold
          : sModel.baseHeadMat;
      if (sModel.bodyMesh.material !== bodyMat) sModel.bodyMesh.material = bodyMat;
      if (sModel.headMesh.material !== headMat) sModel.headMesh.material = headMat;
    }

    // 極細・加算合成トレーサー弾幕 InstancedMesh
    const bulletCount = Math.min(420, snap.bullets.length);
    this.bulletCoreInstanced.count = bulletCount;
    this.bulletGlowInstanced.count = bulletCount;
    for (let i = 0; i < bulletCount; i++) {
      const b = snap.bullets[i];
      const yaw = Math.atan2(-b.vx, -b.vz);
      const lenScale = b.isBeam ? Math.max(1.2, b.scale * 1.65) : Math.max(0.85, b.scale * 1.05);
      const widthScale = Math.min(1.6, b.scale * (b.widthScale ?? 1));

      this.dummy.position.set(b.x, b.y, b.z);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.scale.set(widthScale, b.scale, lenScale);
      this.dummy.updateMatrix();
      this.bulletCoreInstanced.setMatrixAt(i, this.dummy.matrix);

      this.dummy.scale.set(widthScale * 1.15, b.scale * 1.15, lenScale * 1.1);
      this.dummy.updateMatrix();
      this.bulletGlowInstanced.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.set(b.color);
      this.bulletGlowInstanced.setColorAt(i, this.tmpColor);
    }
    this.bulletCoreInstanced.instanceMatrix.needsUpdate = true;
    this.bulletGlowInstanced.instanceMatrix.needsUpdate = true;
    if (this.bulletGlowInstanced.instanceColor) {
      this.bulletGlowInstanced.instanceColor.needsUpdate = true;
    }

    // 敵 本格SDモデルプール同期（歩行アニメ・個体別白フラッシュ・被弾時ミニHPバー）
    const activeEnemyIds = new Set<number>();
    for (const e of snap.enemies) {
      activeEnemyIds.add(e.id);
      let inst = this.enemyPool.get(e.id);
      if (inst && inst.kind !== e.kind) {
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
          inst = buildEnemyUnitModel(e.kind, this.sharedUnitAssets);
          this.scene.add(inst.root);
        }
        this.enemyPool.set(e.id, inst);
      }

    const hover =
      e.kind === 'drone' || e.kind === 'golden_drone'
        ? Math.sin(snap.time * 6 + e.id) * 0.25
        : 0;
    const spiderHop = e.kind === 'spider' ? Math.abs(Math.sin(snap.time * 12 + e.id)) * 0.28 : 0;
    const isStatic =
      e.kind === 'drone' ||
      e.kind === 'golden_drone' ||
      e.kind === 'barricade' ||
      e.kind === 'barrel';
      const walkPhase = snap.time * 9 + e.id * 0.7;
      const walkBob = isStatic || e.kind === 'spider' ? 0 : Math.abs(Math.cos(walkPhase)) * 0.06;
      const swing = isStatic ? 0 : Math.sin(walkPhase) * 0.5;

      const hb = e.hitBounce ?? 0;
      const visualScale = e.scale * 0.76;
      inst.root.position.set(e.x, e.y + hover + spiderHop + walkBob, e.z);
      inst.root.scale.set(
        visualScale * (1 + hb * 0.16),
        visualScale * (1 + hb * 0.08),
        visualScale * (1 - hb * 0.1)
      );
      inst.root.rotation.x = e.kind === 'barricade' ? 0 : -0.22 * e.hitFlash;
      inst.root.rotation.z =
        e.hitFlash > 0.2
          ? Math.sin(snap.time * 40) * 0.1
          : e.kind === 'spider'
            ? Math.sin(snap.time * 10 + e.id) * 0.12
            : e.kind === 'mech'
              ? Math.sin(snap.time * 4.5 + e.id) * 0.05
              : 0;

      if (inst.leftLeg) inst.leftLeg.rotation.x = swing;
      if (inst.rightLeg) inst.rightLeg.rotation.x = -swing;
      if (inst.leftArm) inst.leftArm.rotation.x = -swing * 0.6;
      if (inst.rightArm) inst.rightArm.rotation.x = swing * 0.6;
      if (inst.rotors) {
        for (const r of inst.rotors) r.rotation.z = snap.time * 14;
      }
      if (inst.turret) {
        inst.turret.rotation.y = Math.atan2(snap.playerX - e.x, Math.max(2.0, -e.z));
      }
      if (inst.coreOrb) {
        if (e.kind === 'barricade') {
          inst.coreOrb.rotation.x += dt * 7.5;
        } else {
          const pulse = 1 + Math.sin(snap.time * 10 + e.id) * 0.14;
          inst.coreOrb.scale.setScalar(pulse);
        }
      }
      if (inst.auraRing) {
        inst.auraRing.rotation.z = snap.time * 3.0;
      }
      if (inst.beacon) {
        const blink = 0.75 + Math.sin(snap.time * 16 + e.id) * 0.45;
        inst.beacon.scale.setScalar(Math.max(0.4, blink) * 1.35);
      }
      if (inst.shieldRing) inst.shieldRing.visible = e.shielded;

      const flashing = e.hitFlash > 0.25;
      for (const ft of inst.flashTargets) {
        const nextMat = flashing ? this.sharedUnitAssets.matFlash : ft.baseMat;
        if (ft.mesh.material !== nextMat) {
          ft.mesh.material = nextMat;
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

    // 敵の尾を引く赤いエネルギー弾プール同期
    const projCount = Math.min(this.enemyProjMeshes.length, snap.enemyProjectiles.length);
    for (let i = 0; i < this.enemyProjMeshes.length; i++) {
      const grp = this.enemyProjMeshes[i];
      if (i >= projCount) {
        grp.visible = false;
        continue;
      }
      const p = snap.enemyProjectiles[i];
      grp.visible = true;
      grp.position.set(p.x, p.y, p.z);
      grp.lookAt(p.targetX, 0.2, p.targetZ);
      grp.scale.setScalar(1 + Math.sin(snap.time * 22 + i) * 0.14);
    }

    // スコアオーブ InstancedMesh 同期
    const orbCount = Math.min(120, snap.orbs.length);
    this.orbInstanced.count = orbCount;
    for (let i = 0; i < orbCount; i++) {
      const o = snap.orbs[i];
      this.dummy.position.set(o.x, o.y, o.z);
      this.dummy.rotation.set(snap.time * 5 + i, snap.time * 7 + i, 0);
      this.dummy.scale.setScalar(o.scale);
      this.dummy.updateMatrix();
      this.orbInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.orbInstanced.instanceMatrix.needsUpdate = true;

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

    // 爆撃機オーバーフライ
    const airActive = Math.max(snap.manualSupportActive, snap.airstrikeActive);
    this.bomberGroup.visible = airActive > 0;
    if (this.bomberGroup.visible) {
      const z = 12 - (1 - airActive) * 76;
      this.bomberGroup.position.set(Math.sin(snap.time * 4) * 1.2, 8.5, z);
    }

    // パーティクル＆衝撃波＆X字ヒット閃光＆着弾柱＆電撃＆ミサイル＆オービタル＆ポップアップ更新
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
    for (const [id, mesh] of this.subweaponMeshes.entries()) {
      if (!activeSubIds.has(id)) {
        this.scene.remove(mesh);
        this.subweaponMeshes.delete(id);
      }
    }
    for (const sub of snap.subweapons) {
      let mesh = this.subweaponMeshes.get(sub.id);
      if (!mesh) {
        mesh = buildEquipmentModel(sub.id);
        mesh.scale.setScalar(0.44);
        this.subweaponMeshes.set(sub.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(sub.x, sub.y, sub.z);
      mesh.rotation.y = snap.time * 2.2;
    }

    const activeSumIds = new Set(snap.summons.map((s) => s.id));
    for (const [id, mesh] of this.summonMeshes.entries()) {
      if (!activeSumIds.has(id)) {
        this.scene.remove(mesh);
        this.summonMeshes.delete(id);
      }
    }
    for (const sum of snap.summons) {
      let mesh = this.summonMeshes.get(sum.id);
      if (!mesh) {
        mesh = buildEquipmentModel(sum.id);
        mesh.scale.setScalar(0.58);
        this.summonMeshes.set(sum.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(sum.x, sum.y + Math.sin(snap.time * 3.5) * 0.12, sum.z);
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
      const shakeX = g.hitFlash > 0.05 ? Math.sin(snap.time * 65) * 0.08 * g.hitFlash : 0;
      bundle.group.position.set(g.x + shakeX, 0, g.z);

      const frameColor =
        g.visualType === 'mystery'
          ? snap.time % 0.5 < 0.25
            ? '#c084fc'
            : '#facc15'
          : g.visualType === 'skill'
            ? '#e879f9'
            : g.visualType === 'jackpot'
              ? '#facc15'
              : g.visualType === 'red'
                ? '#dc2626'
                : g.visualType === 'green' || g.visualType === 'subweapon'
                  ? '#10b981'
                  : g.visualType === 'summon'
                    ? '#f97316'
                    : '#0284c7';

      if (g.hitFlash > 0.2) {
        bundle.frameMat.color.set('#fde047');
        bundle.frameMat.emissive.set('#facc15');
        bundle.frameMat.emissiveIntensity = 0.95;
      } else {
        bundle.frameMat.color.set(frameColor);
        bundle.frameMat.emissive.set(frameColor);
        bundle.frameMat.emissiveIntensity = g.visualType === 'red' ? 0.58 : 0.45;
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
      if (h.kind === 'safe_lane') {
        if (bundle.arrowTex) {
          bundle.arrowTex.offset.y = (snap.time * 2.2) % 1;
        }
        const pulse = 0.72 + Math.sin(snap.time * 10) * 0.22;
        bundle.fillMat.opacity = pulse;
        bundle.borderMat.opacity = 0.88 + Math.sin(snap.time * 8) * 0.12;
      } else if (h.kind === 'premonition_line') {
        bundle.fillMat.opacity = Math.sin(snap.time * 18) > 0 ? 0.92 : 0.35;
      } else {
        const progress = Math.max(
          0.03,
          Math.min(1, 1 - Math.max(0, h.countdown) / Math.max(0.1, h.maxCountdown))
        );
        const urgent = h.countdown <= 0.35;
        const blinkOn = !urgent || Math.sin(snap.time * 48) > 0;
        const baseColor =
          h.kind === 'ultimate' ? '#dc2626' : h.armorPiercing ? '#f97316' : '#ef4444';
        bundle.fillMat.color.set(baseColor);
        bundle.fillMat.opacity = blinkOn ? 0.18 : 0.06;
        bundle.borderMat.color.set(urgent ? '#fecaca' : '#ff453a');
        bundle.borderMat.opacity = blinkOn ? 0.98 : 0.32;
        if (bundle.progressMesh && bundle.progressMat) {
          bundle.progressMesh.scale.set(progress, progress, 1);
          bundle.progressMat.color.set(baseColor);
          bundle.progressMat.opacity = blinkOn ? 0.36 + progress * 0.34 : 0.12;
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
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(1.3, 0.95, 0.95),
            new THREE.MeshStandardMaterial({
              color: '#facc15',
              emissive: '#f59e0b',
              emissiveIntensity: 0.65,
              metalness: 0.6,
            })
          );
          box.position.y = 0.6;
          group.add(box);
        }
        this.scene.add(group);
        this.encounterMeshes.set(node.id, group);
      }
      group.position.set(node.x, 0, node.z);
      group.rotation.y = snap.time * 1.4;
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

  private spawnBurstAndShockwave(
    x: number,
    y: number,
    z: number,
    color: string,
    count: number,
    speed: number,
    maxRadius: number
  ): void {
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
      const proc = buildBossModel(snap.boss.id);
      const procTargets: BossEmissiveTarget[] = [];
      proc.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).material instanceof THREE.MeshStandardMaterial) {
          const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
          procTargets.push({
            mat,
            baseColor: mat.color.clone(),
            baseEmissive: mat.emissive.clone(),
            baseIntensity: mat.emissiveIntensity,
            isEmissivePart: mat.emissiveIntensity > 0.5,
          });
        }
      });
      bundle = {
        root: proc.root,
        leftPart: proc.leftPart,
        rightPart: proc.rightPart,
        core: proc.core,
        weaponRig: null,
        emissiveTargets: procTargets,
        isGlb: false,
        lastLeftVisible: true,
        lastRightVisible: true,
      };
      this.attachBossRaidEffects(bundle, snap.boss.id);
      this.bossBundles.set(snap.boss.id, bundle);
      this.scene.add(bundle.root);
    }

    bundle.root.visible = true;
    const isDying = snap.boss.dyingProgress !== undefined;
    const chargeShake =
      isDying
        ? Math.sin(snap.time * 68) * 0.22
        : snap.boss.attackCharge > 0.1
          ? Math.sin(snap.time * 55) * 0.08 * snap.boss.attackCharge
          : 0;
    bundle.root.position.set(
      snap.boss.x + chargeShake,
      Math.sin(snap.time * 2.2) * 0.18,
      snap.boss.z
    );
    bundle.root.rotation.z = isDying ? Math.sin(snap.time * 48) * 0.14 : 0;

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
      bundle.leftShieldRing.rotation.z = snap.time * 2.6;
      bundle.leftShieldRing.rotation.y = Math.sin(snap.time * 1.8) * 0.3;
    }
    if (bundle.rightShieldRing) {
      bundle.rightShieldRing.visible = rightVisible;
      bundle.rightShieldRing.rotation.z = -snap.time * 2.6;
      bundle.rightShieldRing.rotation.y = -Math.sin(snap.time * 1.8) * 0.3;
    }
    if (bundle.leftPartHpGroup && bundle.leftPartHpFill) {
      const showL = leftVisible && Boolean(leftPart) && leftPart!.hpRatio < 0.998;
      bundle.leftPartHpGroup.visible = showL;
      if (showL && leftPart) {
        const r = Math.max(0.02, Math.min(1, leftPart.hpRatio));
        bundle.leftPartHpFill.scale.x = r;
        bundle.leftPartHpFill.position.x = -0.71 * (1 - r);
      }
    }
    if (bundle.rightPartHpGroup && bundle.rightPartHpFill) {
      const showR = rightVisible && Boolean(rightPart) && rightPart!.hpRatio < 0.998;
      bundle.rightPartHpGroup.visible = showR;
      if (showR && rightPart) {
        const r = Math.max(0.02, Math.min(1, rightPart.hpRatio));
        bundle.rightPartHpFill.scale.x = r;
        bundle.rightPartHpFill.position.x = -0.71 * (1 - r);
      }
    }
    if (bundle.auraRing) {
      bundle.auraRing.rotation.y = -snap.time * 0.9;
      const auraPulse = 1.0 + Math.sin(snap.time * 4.5) * 0.05;
      bundle.auraRing.scale.setScalar(auraPulse);
    }
    if (bundle.jetFlames) {
      const jetPulse = 0.85 + Math.sin(snap.time * 28) * 0.25;
      for (const jf of bundle.jetFlames) {
        jf.scale.set(1, 1, jetPulse);
      }
    }

    const coreScale = isDying
      ? 1.55 + Math.sin(snap.time * 32) * 0.25
      : snap.boss.brokenState
        ? 1.32 + Math.sin(snap.time * 14) * 0.16
        : 1.0 + snap.boss.attackCharge * 0.25;
    bundle.core.scale.setScalar(coreScale);

    if (bundle.weaponRig) {
      bundle.weaponRig.rotation.y = Math.sin(snap.time * 1.1) * 0.12;
      if (snap.boss.attackCharge > 0.1) {
        bundle.weaponRig.position.z = Math.sin(snap.time * 60) * 0.06 * snap.boss.attackCharge;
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

    // 被弾フラッシュ（装甲色が白飛びしないよう控えめな橙閃光）＆攻撃前チャージ発光
    const hitFlashing = snap.boss.hitFlash > 0.45;
    const charging = snap.boss.attackCharge > 0.12;
    for (const target of bundle.emissiveTargets) {
      if (hitFlashing) {
        if (target.isEmissivePart) {
          target.mat.emissive.copy(target.baseEmissive);
          target.mat.emissiveIntensity = target.baseIntensity + 0.35;
        } else {
          target.mat.emissive.set('#ea580c');
          target.mat.emissiveIntensity = 0.15;
        }
      } else if (charging) {
        if (target.isEmissivePart) {
          target.mat.emissive.set('#ff4500');
          target.mat.emissiveIntensity = target.baseIntensity + snap.boss.attackCharge * 0.9;
        } else {
          target.mat.emissive.set('#991b1b');
          target.mat.emissiveIntensity = 0.22 * snap.boss.attackCharge;
        }
      } else {
        target.mat.emissive.copy(target.baseEmissive);
        target.mat.emissiveIntensity = target.baseIntensity;
      }
    }

    // コア破壊／シールド崩壊時の大きな白い照準レティクル「◎＋×」
    const showBreakReticle =
      !isDying && (snap.boss.brokenState || snap.boss.shieldsRemaining === 0);
    this.bossBreakReticle.visible = showBreakReticle;
    if (showBreakReticle) {
      this.bossBreakReticle.position.set(
        snap.boss.x,
        2.05 + Math.sin(snap.time * 2.2) * 0.18,
        snap.boss.z + 2.1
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
      slot.mat.color.set(hc.color);
      slot.group.position.set(hc.x, hc.y, hc.z + 0.35);
      slot.group.rotation.z = Math.random() * Math.PI;
      slot.group.scale.setScalar(0.95);
      slot.group.visible = true;
    }

    for (const c of this.hitCrosses) {
      if (!c.active) continue;
      c.life += dt;
      if (c.life >= c.maxLife) {
        c.active = false;
        c.group.visible = false;
        continue;
      }
      const t = c.life / c.maxLife;
      c.group.scale.setScalar(0.95 + t * 0.55);
      c.mat.opacity = 1 - t;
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

  private setupCaptainEvolutionRig(): void {
    this.captainEvoRig = new THREE.Group();

    const goldArmorMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#d97706',
      emissiveIntensity: 0.72,
      metalness: 0.78,
      roughness: 0.22,
    });
    const crimsonArmorMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.35,
      metalness: 0.45,
      roughness: 0.35,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: '#1c1917',
      roughness: 0.65,
    });
    const bannerMat = new THREE.MeshBasicMaterial({
      color: '#dc2626',
      side: THREE.DoubleSide,
    });
    const bannerGoldMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      side: THREE.DoubleSide,
    });

    // Tier 1（大将 / 1.22x）：巨大な金鍬形前立＋吹き返し＋背中の旗指物＋足元回転陣
    this.evoRigTier1 = new THREE.Group();
    for (const side of [-1, 1] as const) {
      // 大鍬形（U字の大きく張り出した黄金ツノ）
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.06), goldArmorMat);
      horn.position.set(side * 0.22, 1.88, -0.22);
      horn.rotation.z = side * -0.42;
      horn.rotation.y = side * 0.16;
      const hornTip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.06), goldArmorMat);
      hornTip.position.set(side * 0.31, 2.16, -0.2);
      hornTip.rotation.z = side * 0.12;
      // 兜の吹き返し
      const fukigaeshi = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), crimsonArmorMat);
      fukigaeshi.position.set(side * 0.34, 1.46, -0.02);
      fukigaeshi.rotation.z = side * -0.25;
      this.evoRigTier1.add(horn, hornTip, fukigaeshi);
    }
    const maedateGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldArmorMat);
    maedateGem.position.set(0, 1.68, -0.24);
    this.evoRigTier1.add(maedateGem);

    // 背中の旗指物（のぼり旗：朱地に金紋）
    const poleV = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.78, 6), darkWoodMat);
    poleV.position.set(0.18, 1.62, 0.34);
    const poleH = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.04), darkWoodMat);
    poleH.position.set(0.45, 2.48, 0.34);
    const flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 1.18), bannerMat);
    flagCloth.position.set(0.45, 1.88, 0.34);
    flagCloth.rotation.y = Math.PI * 0.18;
    const flagCrest = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), bannerGoldMat);
    flagCrest.position.set(0.45, 2.02, 0.355);
    flagCrest.rotation.y = Math.PI * 0.18;
    this.evoRigTier1.add(poleV, poleH, flagCloth, flagCrest);
    this.evoThrusterFlames.push(flagCloth, flagCrest);

    this.evoFootRing = new THREE.Mesh(
      new THREE.RingGeometry(0.66, 0.82, 24),
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.evoFootRing.rotation.x = -Math.PI / 2;
    this.evoFootRing.position.y = 0.05;
    this.evoRigTier1.add(this.evoFootRing);
    this.evoRigTier1.visible = false;
    this.captainEvoRig.add(this.evoRigTier1);

    // Tier 2（鬼将軍 / 1.45x）：朱金大鎧大袖（多段肩当て）＋背後に燃える金炎オーラ＋2霊玉
    this.evoRigTier2 = new THREE.Group();
    const flameUpperGeo = new THREE.BoxGeometry(1.12, 0.36, 0.08);
    const flameLowerGeo = new THREE.BoxGeometry(0.84, 0.24, 0.07);
    for (const side of [-1, 1] as const) {
      // 二段重ねの大袖
      const oosodeTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.5), crimsonArmorMat);
      oosodeTop.position.set(side * 0.62, 1.06, -0.02);
      oosodeTop.rotation.z = side * -0.22;
      const oosodeRim = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.09, 0.52), goldArmorMat);
      oosodeRim.position.set(side * 0.64, 0.92, -0.02);
      oosodeRim.rotation.z = side * -0.22;
      this.evoRigTier2.add(oosodeTop, oosodeRim);

      // 金炎オーラ翼
      const m1 = new THREE.MeshBasicMaterial({
        color: '#f97316',
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m2 = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.evoWingMats.push(m1, m2);

      const wUpper = new THREE.Mesh(flameUpperGeo, m1);
      wUpper.position.set(side * 0.78, 1.38, 0.36);
      wUpper.rotation.z = side * 0.45;
      wUpper.rotation.y = side * -0.22;

      const wLower = new THREE.Mesh(flameLowerGeo, m2);
      wLower.position.set(side * 0.64, 1.04, 0.38);
      wLower.rotation.z = side * 0.18;
      wLower.rotation.y = side * -0.18;

      this.evoRigTier2.add(wUpper, wLower);
      if (side < 0) this.evoWingsLeft.push(wUpper, wLower);
      else this.evoWingsRight.push(wUpper, wLower);
    }

    // 周囲を回る霊玉（計4基、Tier2で2つ・Tier3で4つ）
    const orbCoreGeo = new THREE.OctahedronGeometry(0.16, 0);
    const orbMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    for (let i = 0; i < 4; i++) {
      const bit = new THREE.Group();
      const bMesh = new THREE.Mesh(orbCoreGeo, orbMat);
      const bRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.032, 6, 16),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? '#38bdf8' : '#facc15',
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      bit.add(bMesh, bRing);
      bit.visible = false;
      this.evoOrbitBits.push(bit);
      if (i < 2) this.evoRigTier2.add(bit);
    }
    this.evoRigTier2.visible = false;
    this.captainEvoRig.add(this.evoRigTier2);

    // Tier 3（天下人 / 1.70x）：背後の雷神の太鼓光輪（黄金リング＋8個の和太鼓）＋追加霊玉2基
    this.evoRigTier3 = new THREE.Group();
    this.evoHaloGroup = new THREE.Group();
    this.evoHaloGroup.position.set(0, 1.38, 0.44);
    const raijinRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.048, 8, 36),
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.evoHaloGroup.add(raijinRing);
    const drumBodyMat = new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.4,
      metalness: 0.35,
    });
    const drumSkinMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    const drumGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8);
    drumGeo.rotateX(Math.PI / 2);
    const skinGeo = new THREE.CircleGeometry(0.11, 8);
    for (let d = 0; d < 8; d++) {
      const ang = (d * Math.PI * 2) / 8;
      const drum = new THREE.Group();
      drum.position.set(Math.cos(ang) * 1.02, Math.sin(ang) * 1.02, 0);
      const body = new THREE.Mesh(drumGeo, drumBodyMat);
      const skinFront = new THREE.Mesh(skinGeo, drumSkinMat);
      skinFront.position.z = 0.065;
      drum.add(body, skinFront);
      this.evoHaloGroup.add(drum);
    }
    this.evoRigTier3.add(this.evoHaloGroup);
    if (this.evoOrbitBits[2]) this.evoRigTier3.add(this.evoOrbitBits[2]);
    if (this.evoOrbitBits[3]) this.evoRigTier3.add(this.evoOrbitBits[3]);
    this.evoRigTier3.visible = false;
    this.captainEvoRig.add(this.evoRigTier3);

    this.scene.add(this.captainEvoRig);
  }

  private updateCaptainEvolutionRig(
    dt: number,
    snap: FrameSnapshot,
    tier: 0 | 1 | 2 | 3,
    effectiveScale: number,
    capBob: number
  ): void {
    const show = snap.cameraMode === 'battle' && tier >= 1;
    this.captainEvoRig.visible = show;
    if (!show) return;

    this.captainEvoRig.position.set(snap.playerX, capBob, 0);
    this.captainEvoRig.rotation.copy(this.captainGroup.rotation);
    this.captainEvoRig.scale.setScalar(effectiveScale);

    this.evoRigTier1.visible = tier >= 1;
    this.evoRigTier2.visible = tier >= 2;
    this.evoRigTier3.visible = tier >= 3;

    // 旗指物のはためき＆足元回転陣
    for (let i = 0; i < this.evoThrusterFlames.length; i++) {
      const flag = this.evoThrusterFlames[i];
      flag.rotation.y = Math.PI * 0.18 + Math.sin(snap.time * 11) * 0.16;
    }
    this.evoFootRing.rotation.z = snap.time * 2.8;
    const invRing = 1 / Math.max(1, this.captainScaleMult * 0.72);
    this.evoFootRing.scale.setScalar(invRing);

    // 鬼将軍金炎オーラ＆霊玉公転
    if (tier >= 2) {
      const flap = Math.sin(snap.time * 5.8) * 0.14;
      for (const w of this.evoWingsLeft) w.rotation.y = 0.22 + flap;
      for (const w of this.evoWingsRight) w.rotation.y = -0.22 - flap;
      if (tier >= 3) {
        const pulse = 0.8 + Math.sin(snap.time * 8) * 0.18;
        this.evoWingMats[0]?.color.set('#facc15');
        this.evoWingMats[2]?.color.set('#facc15');
        this.evoWingMats[1]?.color.set('#fef08a');
        this.evoWingMats[3]?.color.set('#fef08a');
        for (const m of this.evoWingMats) m.opacity = pulse;
      } else {
        this.evoWingMats[0]?.color.set('#f97316');
        this.evoWingMats[2]?.color.set('#f97316');
        this.evoWingMats[1]?.color.set('#fde047');
        this.evoWingMats[3]?.color.set('#fde047');
      }

      const activeBits = tier >= 3 ? 4 : 2;
      for (let i = 0; i < this.evoOrbitBits.length; i++) {
        const bit = this.evoOrbitBits[i];
        bit.visible = i < activeBits;
        if (!bit.visible) continue;
        const ang = snap.time * 2.8 + (i * Math.PI * 2) / activeBits;
        bit.position.set(
          Math.cos(ang) * 1.15,
          1.26 + Math.sin(ang * 2) * 0.22,
          Math.sin(ang) * 0.68
        );
        bit.rotation.y = -ang;
        bit.rotation.x = snap.time * 4;
      }
    }

    // 天下人：雷神の太鼓光輪回転＆上昇する金粉オーラ粒子
    if (tier >= 3) {
      this.evoHaloGroup.rotation.z = snap.time * 1.45;
      if (Math.random() < Math.min(0.45, dt * 18)) {
        const slot = this.particles.find((p) => !p.active);
        if (slot) {
          slot.active = true;
          slot.life = 0;
          slot.maxLife = 0.5;
          slot.x = snap.playerX + (Math.random() - 0.5) * 1.2;
          slot.y = 0.25 + Math.random() * 0.45;
          slot.z = (Math.random() - 0.5) * 0.7;
          slot.vx = (Math.random() - 0.5) * 0.8;
          slot.vy = 5.5 + Math.random() * 3.5;
          slot.vz = (Math.random() - 0.5) * 0.8;
          slot.size = 0.12;
          slot.color.set(Math.random() < 0.7 ? '#facc15' : '#fef08a');
        }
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
    this.textures.dispose();
    this.renderer.dispose();
  }
}
