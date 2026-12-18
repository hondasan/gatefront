export type SengokuWeaponId =
  | 'weapon_katana_soyo'
  | 'weapon_matchlock'
  | 'weapon_hama_bow'
  | 'weapon_fuma_shuriken'
  | 'weapon_onibi_cannon'
  | 'weapon_naginata'
  | 'weapon_raijin_blade'
  | 'weapon_kusarigama'
  | 'weapon_onibi_pool'
  | 'weapon_ofuda'
  | 'weapon_odachi'
  | 'weapon_horokudama'
  | 'weapon_tessen'
  | 'weapon_curse_flute'
  | 'weapon_kasha_wheel'
  | 'weapon_kagura_bell';

export type RelicId =
  | 'relic_magatama'
  | 'relic_tengu_fan'
  | 'relic_fox_mask'
  | 'relic_thunder_drum'
  | 'relic_prayer_beads'
  | 'relic_demon_horn'
  | 'relic_spirit_bell'
  | 'relic_gunpowder_scroll';

export interface EquippedRelic {
  id: RelicId;
  level: number;
}

export interface EquippedSengokuWeapon {
  id: SengokuWeaponId;
  level: number;
  awakened: boolean;
}

export type DemonContractId =
  | 'blood_festival'
  | 'golden_temptation'
  | 'last_stand'
  | 'one_vs_thousand';

export type YokaiFactionId =
  | 'oni_assault'
  | 'tsuchigumo_nest'
  | 'archer_ninja'
  | 'hyakki_lantern';

export type RouletteTier = 1 | 3 | 5;

export interface RouletteRewardItem {
  id: string;
  kind:
    | 'weapon_new'
    | 'weapon_level'
    | 'weapon_awaken'
    | 'relic_new'
    | 'relic_level'
    | 'summon'
    | 'koban_bonus';
  weaponId?: SengokuWeaponId;
  relicId?: RelicId;
  equipmentId?: string;
  title: string;
  subtitle: string;
  description: string;
  accentColor: string;
  levelAfter?: number;
  kobanAmount?: number;
  iconKey: string;
}

export interface RouletteSession {
  tier: RouletteTier;
  rewards: RouletteRewardItem[];
  fullHeal: boolean;
}

export type RogueSkillId =
  | 'chain_lightning'
  | 'homing_missiles'
  | 'orbital_laser'
  | 'split_ricochet';

export interface StageMutatorDef {
  id: string;
  name: string;
  shortEffect: string;
  accentColor: string;
  fireRatePct?: number;
  damagePct?: number;
  critBonus?: number;
  enemySpeedMul?: number;
  enemyHpMul?: number;
  mysteryRateMul?: number;
  gateInvertSpeedMul?: number;
  eliteRateMul?: number;
  scoreMul?: number;
  supportChargeMul?: number;
  goldenDroneRateMul?: number;
}

export interface LightningArcEvent {
  points: Array<{ x: number; y: number; z: number }>;
  color: string;
}

export interface HomingMissileSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
}

export interface OrbitalLaserSnapshot {
  x: number;
  z: number;
  radius: number;
  intensity: number;
  color: string;
}

export type EquipmentCategory =
  | 'primary'
  | 'soldier'
  | 'bullet'
  | 'subweapon'
  | 'armor'
  | 'summon';

export type QualityPreset = 'low' | 'medium' | 'high';
export type GameScreenMode =
  | 'title'
  | 'transition'
  | 'playing'
  | 'paused'
  | 'chest'
  | 'gameover';

export type ActiveModalType =
  | null
  | 'baseUpgrade'
  | 'battleRecord'
  | 'codex'
  | 'fieldGuide'
  | 'settings';

export type LaneSide = 'left' | 'right';

export interface StatBarMetric {
  label: string;
  value: number; // 0..100
}

export interface EquipmentDef {
  id: string;
  category: EquipmentCategory;
  name: string;
  shortDesc: string;
  detailDesc: string;
  roleTag: string;
  accentColor: string;
  secondaryColor: string;
  modelShape:
    | 'rifle'
    | 'shotgun'
    | 'gatling'
    | 'railgun'
    | 'arcgun'
    | 'cannon'
    | 'twin'
    | 'pulse'
    | 'beam'
    | 'boomerang'
    | 'missile'
    | 'wave'
    | 'sniper'
    | 'flamer'
    | 'helix'
    | 'soldier_std'
    | 'soldier_sniper'
    | 'soldier_medic'
    | 'soldier_tech'
    | 'soldier_heavy'
    | 'bullet_fire'
    | 'bullet_frost'
    | 'bullet_chain'
    | 'bullet_split'
    | 'bullet_phase'
    | 'bullet_overload'
    | 'sub_bits'
    | 'sub_shoulder'
    | 'sub_coil'
    | 'sub_disc'
    | 'sub_drill'
    | 'armor_heavy'
    | 'armor_regen'
    | 'armor_swift'
    | 'armor_swarm'
    | 'armor_reactive'
    | 'summon_dog'
    | 'summon_gunship'
    | 'summon_titan'
    | 'summon_frost'
    | 'summon_wyvern'
    | 'summon_nebula';
  metrics: [StatBarMetric, StatBarMetric, StatBarMetric];
  combatParams: {
    fireRateMul?: number;
    damageMul?: number;
    pellets?: number;
    rangeAdd?: number;
    spreadDeg?: number;
    pierce?: number;
    chainCount?: number;
    aoeRadius?: number;
    homing?: number;
    critBonus?: number;
    dotDps?: number;
    slowRatio?: number;
    damageReduce?: number;
    moveSpeedMul?: number;
    dodgeGraceAdd?: number;
    regenSec?: number;
    cooldownSec?: number;
    boomerang?: boolean;
    helixAmp?: number;
    hitWidthMul?: number;
  };
}

export interface SynergyDef {
  id: string;
  name: string;
  categories: [EquipmentCategory, EquipmentCategory];
  description: string;
  tagLabel: string;
  bonus: {
    damageMul?: number;
    fireRateMul?: number;
    summonDamageMul?: number;
    subDamageMul?: number;
    armorRegenSec?: number;
    dodgeBonusSec?: number;
    pressureReliefMul?: number;
    critBonus?: number;
    supportChargeMul?: number;
  };
}

export type CardCategory = 'system' | 'tactical' | 'evolution' | 'ace';

export interface UpgradeCardDef {
  id: string;
  category: CardCategory;
  title: string;
  subtitle: string;
  description: string;
  accentColor: string;
  targetEquipmentId?: string;
  targetCategory?: EquipmentCategory;
  minGrowthPoints?: number;
  minChestCount?: number;
  minScore?: number;
  effect: {
    grantEquipmentId?: string;
    damagePct?: number;
    fireRatePct?: number;
    bulletsAdd?: number;
    maxHpAdd?: number;
    healPct?: number;
    armorAdd?: number;
    supportCdReduceSec?: number;
    supportChargePct?: number;
    pressureReduce?: number;
    dodgeGraceAdd?: number;
    overdriveDurationAdd?: number;
    gateInvertSpeedMul?: number;
    scoreMulAdd?: number;
    airstrikeIntervalReduceSec?: number;
    aceEffectTag?: string;
    grantRogueSkillId?: RogueSkillId;
  };
}

export interface BaseUpgradeLevel {
  level: number;
  cost: number;
  valueLabel: string;
  numericValue: number;
}

export interface BaseUpgradeDef {
  id: keyof GatefrontSaveData['baseUpgrades'];
  name: string;
  description: string;
  unit: string;
  maxLevel: number;
  baseValueLabel: string;
  baseNumericValue: number;
  levels: BaseUpgradeLevel[];
}

export interface StagePalette {
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  roadColor: string;
  roadLineColor: string;
  pylonColor: string;
  cableColor: string;
  waterColor: string;
  buildingColor: string;
  buildingEmissive: string;
  craneColor: string;
  ambientColor: string;
  sunColor: string;
}

export interface StageDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  minDistance: number;
  palette: StagePalette;
  hasWater: boolean;
  particleTheme?: 'ember' | 'sakura' | 'snow' | 'miasma' | 'lightning';
}

export type BossId =
  | 'giant_claw'
  | 'molten_dread'
  | 'azure_valkyrie'
  | 'yukionna'
  | 'shuten_doji'
  | 'daitengu';

export interface BossDef {
  id: BossId;
  name: string;
  title: string;
  baseHp: number;
  partBaseHp: number;
  leftPartName: string;
  rightPartName: string;
  bodyColor: string;
  accentColor: string;
  coreColor: string;
  scoreReward: number;
}

export interface FieldGuideEntry {
  number: string;
  category: '基礎操作' | '戦術ギミック' | '育成・装備' | '高難度・記録';
  title: string;
  summary: string;
  details: string;
}

export interface BaseUpgradeLevels {
  baseDamage: number; // 1. 腕力 0..5
  captainHp: number; // 2. 生命 0..5
  startArmor: number; // 3. 大鎧 0..4
  fireRate: number; // 4. 早駆け 0..5
  moveSpeed: number; // 5. 神速 0..4
  critRate: number; // 6. 会心 0..5
  startSoldiers: number; // 7. 初期足軽 0..4
  startBullets: number; // 8. 初期弾数 0..3
  supportCharge: number; // 9. 必殺充填 0..4
  kobanGain: number; // 10. 小判増量 0..5
  kobanMagnet: number; // 11. 小判吸引 0..4
  chestLuck: number; // 12. 千両箱運 0..4
  phoenixTalisman: number; // 13. 不死鳥の護符 0..3
}

export interface GatefrontSaveData {
  version: number;
  profile: {
    nickname: string;
    points: number;
    totalPointsEarned: number;
    settings: {
      muted: boolean;
      bgmEnabled?: boolean;
      reducedFlash?: boolean;
      quality: QualityPreset;
      language: 'ja' | 'zh' | 'en';
      showKeyGuide: boolean;
    };
  };
  baseUpgrades: BaseUpgradeLevels;
  unlockedWeapons: SengokuWeaponId[];
  selectedStartWeapon: SengokuWeaponId;
  records: {
    bestScore: number;
    bestDistance: number;
    bestBossKills: number;
    totalRuns: number;
    longestRunSec: number;
    lastRunSec: number;
  };
  codexUnlocked: string[];
  localLeaderboard: Array<{
    nickname: string;
    score: number;
    distance: number;
    bossKills: number;
    playedAt: string;
    isSeed?: boolean;
  }>;
  activeRunSnapshot: ActiveRunSnapshot | null;
}

export interface ActiveRunSnapshot {
  savedAt: string;
  rngSeed: number;
  distance: number;
  stageIndex: number;
  tier: number;
  bossKills: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  score: number;
  combo: number;
  elapsedSec: number;
  supportCharge: number;
  supportCooldownRemaining: number;
  supportCooldownMax: number;
  airstrikeLevel: number;
  airstrikeTimer: number;
  playerX: number;
  soldiersCount: number;
  soldierTypeId: string;
  equipmentLevels: Record<string, number>;
  primaryWeaponIds: string[];
  bulletTypeIds: string[];
  subweaponIds: string[];
  armorTypeIds: string[];
  summonIds: string[];
  growthPoints: number;
  totalGrowthPoints: number;
  chestCount: number;
  bonusDamagePct: number;
  bonusFireRatePct: number;
  bonusBullets: number;
  bonusRange: number;
  bonusScoreMul: number;
  dodgeGraceBonus: number;
  overdriveDurationBonus: number;
  gateInvertSpeedMul: number;
  pressureReliefBonus: number;
  aceChips: string[];
  activeSynergies: string[];
  soloGatePassCount: number;
  leftPressure: number;
  rightPressure: number;
  waveKills: number;
  waveTarget: number;
  nextBossDistance: number;
  rogueSkills?: Record<string, number>;
  mutatorId?: string;
  equippedWeapons?: EquippedSengokuWeapon[];
  kobanRun?: number;
}

export type GateVisualType =
  | 'blue'
  | 'green'
  | 'red'
  | 'purple'
  | 'gold'
  | 'weapon'
  | 'subweapon'
  | 'summon'
  | 'jackpot'
  | 'mystery'
  | 'skill';

export interface GateSnapshotItem {
  id: number;
  x: number;
  z: number;
  width: number;
  visualType: GateVisualType;
  labelTop: string;
  labelMain: string;
  labelSub: string;
  invertProgress: number; // 0..1
  inverted: boolean;
  passed: boolean;
  hitFlash: number; // 0..1
}

export type EnemyVisualKind =
  | 'robot'
  | 'spider'
  | 'tank'
  | 'drone'
  | 'golden_drone'
  | 'mech'
  | 'barricade'
  | 'barrel'
  | 'supply_box'
  | 'miniboss'
  | 'shadow'
  | 'ninja'
  | 'lantern'
  | 'boar_oni'
  | 'onmyoji_yokai'
  | 'ice_golem'
  | 'tengu_scout'
  | 'kamaitachi'
  | 'kasha_chariot';

export interface EnemySnapshotItem {
  id: number;
  kind: EnemyVisualKind;
  x: number;
  y: number;
  z: number;
  hpRatio: number;
  hitFlash: number;
  hitBounce?: number;
  scale: number;
  shielded: boolean;
}

export type BulletSpriteKind =
  | 'shogun_gold'
  | 'ashigaru_arrow'
  | 'slash_gold'
  | 'weapon_slash'
  | 'weapon_matchlock'
  | 'weapon_bow'
  | 'weapon_shuriken'
  | 'weapon_cannon'
  | 'weapon_naginata'
  | 'weapon_lightning'
  | 'weapon_kusarigama'
  | 'weapon_firepool'
  | 'weapon_ofuda'
  | 'weapon_odachi'
  | 'weapon_horokudama'
  | 'weapon_tessen'
  | 'weapon_flute'
  | 'weapon_kasha'
  | 'weapon_kagura'
  | 'summon_orb';

export interface BulletSnapshotItem {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  color: string;
  scale: number;
  widthScale?: number;
  isBeam?: boolean;
  spriteKind?: BulletSpriteKind;
  spinAngle?: number;
}

export interface HazardSnapshotItem {
  id: number;
  kind:
    | 'red_rect'
    | 'red_circle'
    | 'safe_lane'
    | 'premonition_line'
    | 'ultimate'
    | 'charge_lane'
    | 'slash_cross'
    | 'hazard_pool';
  x: number;
  z: number;
  width: number;
  length: number;
  countdown: number;
  maxCountdown: number;
  armorPiercing: boolean;
  side?: LaneSide;
  angle?: number;
  poolKind?: 'fire' | 'poison' | 'ice';
}

export interface EnemyBulletSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  kind: 'firearrow' | 'fireball' | 'ice' | 'wind';
}

export interface HazardPoolSnapshot {
  x: number;
  z: number;
  radius: number;
  poolKind: 'fire' | 'poison' | 'ice';
  ratio: number;
}

export interface EncounterNodeSnapshot {
  id: number;
  kind: 'weak_point' | 'supply_circle' | 'light_circle' | 'decode_pad' | 'gold_star' | 'chest';
  x: number;
  z: number;
  radius: number;
  progress: number; // 0..1
  label: string;
}

export interface BossPartSnapshot {
  side: LaneSide;
  name: string;
  hpRatio: number;
  destroyed: boolean;
  x: number;
  z: number;
  highlighted: boolean;
}

export interface BossSnapshot {
  id: BossId;
  name: string;
  x: number;
  z: number;
  hpRatio: number;
  shieldsRemaining: number;
  brokenState: boolean;
  hitFlash: number;
  attackCharge: number; // 0..1
  dyingProgress?: number;
  weakPoint: {
    x: number;
    z: number;
    progress: number;
  } | null;
  parts: BossPartSnapshot[];
}

export interface OrbSnapshotItem {
  x: number;
  y: number;
  z: number;
  scale: number;
}

export interface ParticleBurstEvent {
  x: number;
  y: number;
  z: number;
  color: string;
  count: number;
  speed: number;
}

export interface ShockwaveEvent {
  x: number;
  z: number;
  color: string;
  maxRadius: number;
}

export interface HitCrossEvent {
  x: number;
  y: number;
  z: number;
  color: string;
}

export interface FloatingTextEvent {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  scale?: number;
}

export interface ImpactPillarEvent {
  x: number;
  z: number;
  radius: number;
  color: string;
  height?: number;
}

export interface EnemyProjectileSnapshot {
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetZ: number;
  progress: number;
}

export interface FrameSnapshot {
  cameraMode: 'title' | 'transition' | 'battle';
  transitionProgress: number;
  stageIndex: number;
  nextStageIndex: number;
  stageBlend: number;
  scrollDistance: number;
  time: number;
  playerX: number;
  playerMoveTilt: number;
  playerShootRecoil: number;
  aimYaw: number;
  captainEvolutionTier: number;
  hasHeavyArmor: boolean;
  muzzleFlash: number;
  dangerState: {
    inDanger: boolean;
    escapeDir: -1 | 0 | 1;
  };
  overdriveActive: boolean;
  feverActive: boolean;
  primaryWeaponId: string;
  soldiers: Array<{
    x: number;
    z: number;
    rank: number;
    typeId: string;
    tier: 'normal' | 'elite' | 'mech';
  }>;
  orbs: OrbSnapshotItem[];
  subweapons: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
  }>;
  summons: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
  }>;
  gates: GateSnapshotItem[];
  enemies: EnemySnapshotItem[];
  bullets: BulletSnapshotItem[];
  hazards: HazardSnapshotItem[];
  encounters: EncounterNodeSnapshot[];
  boss: BossSnapshot | null;
  airstrikeActive: number; // 0..1
  manualSupportActive: number; // 0..1
  particleBursts: ParticleBurstEvent[];
  shockwaveEvents: ShockwaveEvent[];
  hitCrossEvents: HitCrossEvent[];
  floatingTextEvents: FloatingTextEvent[];
  impactPillars: ImpactPillarEvent[];
  shakeIntensity: number;
  enemyProjectiles: EnemyProjectileSnapshot[];
  lightningArcs: LightningArcEvent[];
  homingMissiles: HomingMissileSnapshot[];
  orbitalLasers: OrbitalLaserSnapshot[];
  orbitBlades?: Array<{
    x: number;
    y: number;
    z: number;
    angle: number;
    scale: number;
    awakened: boolean;
  }>;
  firePools?: Array<{
    x: number;
    z: number;
    radius: number;
    intensity: number;
  }>;
  lightningStrikes?: Array<{
    x: number;
    z: number;
    intensity: number;
  }>;
  sakuraActive?: boolean;
  emberActive?: boolean;
  snowActive?: boolean;
  miasmaActive?: boolean;
  lightningStormActive?: boolean;
  reducedFlash?: boolean;
  enemyBullets?: EnemyBulletSnapshot[];
  hazardPools?: HazardPoolSnapshot[];
}

export interface HudState {
  screenMode: GameScreenMode;
  distance: number;
  stageName: string;
  tier: number;
  bossKills: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  score: number;
  combo: number;
  comboMultiplier: number;
  comboTimerRatio: number;
  soldiersCount: number;
  soldierRankName: string;
  soldierProgressInRank: number;
  bulletsPerShot: number;
  damagePct: number;
  fireRatePct: number;
  rangeValue: number;
  leftPressure: number;
  rightPressure: number;
  leftCrisisRemaining: number | null;
  rightCrisisRemaining: number | null;
  leftMisstepRemaining: number | null;
  rightMisstepRemaining: number | null;
  waveKills: number;
  waveTarget: number;
  supportCharge: number;
  supportCooldownRemaining: number;
  supportCooldownMax: number;
  overdriveActive: boolean;
  overdriveRemaining: number;
  feverGauge: number;
  feverActive: boolean;
  feverRemaining: number;
  dodgeStreak: number;
  primaryWeaponName: string;
  primaryWeaponId: string;
  bulletSummary: string;
  equippedSummary: Array<{ id: string; name: string; level: number; category: EquipmentCategory }>;
  activeSynergies: Array<{ id: string; name: string; tagLabel: string }>;
  aceChips: string[];
  growthPoints: number;
  captainEvolutionTier: number;
  captainTitle?: string;
  nextEvolutionProgress?: number;
  rogueSkills: Array<{ id: RogueSkillId; name: string; level: number; accentColor: string }>;
  activeMutator: { id: string; name: string; shortEffect: string; accentColor: string } | null;
  bossHud: {
    name: string;
    hpRatio: number;
    shieldsRemaining: number;
    brokenState: boolean;
    guideText: string;
    parts: Array<{
      side: LaneSide;
      name: string;
      hpRatio: number;
      destroyed: boolean;
    }>;
  } | null;
  centerAlert: {
    text: string;
    tone: 'warning' | 'safe' | 'overdrive' | 'gold' | 'info';
    subText?: string;
  } | null;
  gateGrowthLog: {
    id: number;
    text: string;
    positive: boolean;
  } | null;
  gatePreview: {
    label: string;
    before: string;
    after: string;
    positive: boolean;
  } | null;
  statToasts: Array<{
    id: number;
    text: string;
    tone: 'mint' | 'gold' | 'warn';
  }>;
  laneWarningText: string | null;
  activeEncounterText: string | null;
  screenFlash: {
    tone: 'damage' | 'cyan' | 'gold';
    intensity: number;
  } | null;
  kobanRun: number;
  kobanTotal: number;
  equippedWeapons: Array<{
    id: SengokuWeaponId;
    name: string;
    level: number;
    awakened: boolean;
    accentColor: string;
  }>;
  equippedRelics?: Array<{
    id: RelicId;
    name: string;
    level: number;
    accentColor: string;
  }>;
  activeContracts: Array<{
    id: DemonContractId;
    name: string;
    remainingSec: number | null;
    shortDesc: string;
  }>;
  factionBannerToast: {
    id: number;
    title: string;
    subtitle: string;
    accentColor: string;
  } | null;
  synergyToast: {
    id: number;
    text: string;
  } | null;
  phoenixRevivesLeft: number;
  critChancePct: number;
  moveSpeedPct: number;
  nextBossDistance: number;
  nextBossName: string;
  runSummary: {
    score: number;
    distance: number;
    bossKills: number;
    durationSec: number;
    earnedPoints: number;
    earnedKoban: number;
    nextBossDistance: number;
    nextBossName: string;
    isNewBest: boolean;
  } | null;
}
