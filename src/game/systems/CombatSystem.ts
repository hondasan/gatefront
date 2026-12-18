import { EQUIPMENT_MAP } from '../data/equipment';
import { MAX_EQUIPPED_RELICS, MAX_RELIC_LEVEL, RELIC_MAP } from '../data/relics';
import {
  ARMORY_MASTERY_DAMAGE_BONUS,
  MAX_EQUIPPED_SENGOKU_WEAPONS,
  MAX_WEAPON_LEVEL,
  SENGOKU_WEAPON_MAP,
} from '../data/sengokuWeapons';
import type {
  BulletSnapshotItem,
  BulletSpriteKind,
  EquippedRelic,
  EquippedSengokuWeapon,
  FloatingTextEvent,
  HitCrossEvent,
  HomingMissileSnapshot,
  LaneSide,
  LightningArcEvent,
  OrbitalLaserSnapshot,
  ParticleBurstEvent,
  RelicId,
  SengokuWeaponId,
  ShockwaveEvent,
} from '../data/types';
import { SeededRandom } from '../engine/Random';
import { BossSystem } from './BossSystem';
import { ActiveEnemy, EncounterSystem } from './EncounterSystem';
import { GateSystem } from './GateSystem';
import { UpgradeSystem } from './UpgradeSystem';

export interface ActiveBullet {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  remainingRange: number;
  maxRange: number;
  pierceLeft: number;
  hitIds: Set<number>;
  color: string;
  scale: number;
  hitWidthMul: number;
  dotDps: number;
  isBeam: boolean;
  aoeRadius: number;
  chainCount: number;
  homing: number;
  hasMolten: boolean;
  hasFrost: boolean;
  hasSplit: boolean;
  isSplitChild: boolean;
  boomerang?: boolean;
  boomerangReturned?: boolean;
  helixAmp?: number;
  helixPhase?: number;
  isCrit?: boolean;
  spriteKind?: BulletSpriteKind;
  spinAngle?: number;
  spinSpeed?: number;
  ricochetLeft?: number;
  gateBonusMul?: number;
  wallBounceLeft?: number;
  clusterBombs?: number;
  appliesVuln?: boolean;
  knockbackAdd?: number;
  hitSoundKind?: 'slash' | 'impact' | 'explode' | 'crit';
  isAwakenedShot?: boolean;
  flightTime: number;
}

export interface CombatUpdateOutcome {
  shotsFired: number;
  mainWeaponFired: boolean;
  hits: number;
  kills: Array<{ side: LaneSide; isElite: boolean; score: number; support: number }>;
  gatesInverted: number;
  gateStepUps: number;
  barrelExplosions: number;
  bossPartsBroken: string[];
  particleBursts: ParticleBurstEvent[];
  shockwaves: ShockwaveEvent[];
  hitCrosses: HitCrossEvent[];
  floatingTexts: FloatingTextEvent[];
  killedPositions: Array<{
    x: number;
    z: number;
    isElite: boolean;
    isBarrel: boolean;
    guaranteeChest?: boolean;
  }>;
  killedGoldenDrones: Array<{ x: number; z: number }>;
  killedMysteryRewardElites: Array<{ x: number; z: number }>;
  killedSupplyBoxes: Array<{ x: number; z: number }>;
  lanternPlayerHits: Array<{ damage: number }>;
  icePoolSpawns: Array<{ x: number; z: number }>;
  lightningArcs: LightningArcEvent[];
  lightningTriggered: boolean;
  missilesLaunched: number;
  orbitalLaserFired: boolean;
  healFromMedic: number;
  healFromKagura: number;
  armorFromRegen: number;
  hitSounds: Array<'slash' | 'impact' | 'explode' | 'crit'>;
  heavyHitTriggered: boolean;
}

interface ActiveHomingMissile {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  damage: number;
  targetId: number | null;
  targetBoss: boolean;
  color: string;
}

interface ActiveOrbitalLaser {
  x: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damagePerTick: number;
  color: string;
}

interface ActiveFirePool {
  x: number;
  z: number;
  radius: number;
  ttl: number;
  maxTtl: number;
  tickTimer: number;
  dps: number;
}

interface ActiveLightningStrike {
  x: number;
  z: number;
  ttl: number;
  maxTtl: number;
}

export class CombatSystem {
  readonly maxBullets = 420;
  readonly maxSoldiers = 24;

  bullets: ActiveBullet[] = [];
  activeMissiles: ActiveHomingMissile[] = [];
  activeOrbitalLasers: ActiveOrbitalLaser[] = [];
  equippedWeapons: EquippedSengokuWeapon[] = [
    { id: 'weapon_katana_soyo', level: 1, awakened: false },
  ];
  equippedRelics: EquippedRelic[] = [];
  private unlockedWeaponIds = new Set<SengokuWeaponId>(['weapon_katana_soyo']);
  private relicRegenTimer = 0;
  private weaponCooldowns = new Map<SengokuWeaponId, number>();
  private orbitPhase = 0;
  private naginataHitCooldowns = new Map<number, number>();
  private naginataBossCd = 0;
  activeOrbitBlades: Array<{
    x: number;
    y: number;
    z: number;
    angle: number;
    scale: number;
    awakened: boolean;
  }> = [];
  activeFirePools: ActiveFirePool[] = [];
  activeLightningStrikes: ActiveLightningStrike[] = [];

  soldiersCount = 0;
  private fireCooldown = 0;
  private soldierStaggerTimer = 0;
  private soldierFireCursor = 0;
  private subCooldowns = new Map<string, number>();
  private summonCooldowns = new Map<string, number>();
  private chainHitCounter = 0;
  private missileSalvoTimer = 0.8;
  private orbitalLaserTimer = 1.2;
  private ricochetSpawnedThisFrame = 0;

  combo = 0;
  comboTimer = 0;
  readonly comboMaxDuration = 4.2;

  private medicTimer = 0;
  private armorRegenTimer = 0;
  private fusionIndex = 0;
  lastAimYaw = 0;

  reset(
    soldiersCount = 0,
    startWeaponId: SengokuWeaponId = 'weapon_katana_soyo',
    unlockedWeapons?: SengokuWeaponId[]
  ): void {
    this.bullets = [];
    this.activeMissiles = [];
    this.activeOrbitalLasers = [];
    this.equippedWeapons = [{ id: startWeaponId, level: 1, awakened: false }];
    this.equippedRelics = [];
    this.unlockedWeaponIds = new Set<SengokuWeaponId>(
      unlockedWeapons && unlockedWeapons.length > 0 ? unlockedWeapons : [startWeaponId]
    );
    this.relicRegenTimer = 0;
    this.weaponCooldowns.clear();
    this.orbitPhase = 0;
    this.naginataHitCooldowns.clear();
    this.naginataBossCd = 0;
    this.activeOrbitBlades = [];
    this.activeFirePools = [];
    this.activeLightningStrikes = [];
    this.soldiersCount = Math.max(0, Math.min(this.maxSoldiers, soldiersCount));
    this.fireCooldown = 0;
    this.soldierStaggerTimer = 0;
    this.soldierFireCursor = 0;
    this.subCooldowns.clear();
    this.summonCooldowns.clear();
    this.chainHitCounter = 0;
    this.missileSalvoTimer = 0.8;
    this.orbitalLaserTimer = 1.2;
    this.ricochetSpawnedThisFrame = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.medicTimer = 0;
    this.armorRegenTimer = 0;
    this.lastAimYaw = 0;
  }

  equipOrUpgradeSengokuWeapon(weaponId: SengokuWeaponId): {
    kind: 'weapon_new' | 'weapon_level' | 'weapon_awaken';
    level: number;
    awakened: boolean;
  } {
    const existing = this.equippedWeapons.find((w) => w.id === weaponId);
    if (existing) {
      if (existing.level < MAX_WEAPON_LEVEL) {
        existing.level += 1;
        return { kind: 'weapon_level', level: existing.level, awakened: existing.awakened };
      }
      if (!existing.awakened) {
        existing.awakened = true;
        return { kind: 'weapon_awaken', level: existing.level, awakened: true };
      }
      return { kind: 'weapon_level', level: existing.level, awakened: existing.awakened };
    }
    if (this.equippedWeapons.length < MAX_EQUIPPED_SENGOKU_WEAPONS) {
      this.equippedWeapons.push({ id: weaponId, level: 1, awakened: false });
      this.weaponCooldowns.set(weaponId, 0);
      return { kind: 'weapon_new', level: 1, awakened: false };
    }
    // 枠が満杯の場合は最もレベルの低い所持武器を強化
    const fallback = [...this.equippedWeapons].sort((a, b) => a.level - b.level)[0];
    if (fallback.level < MAX_WEAPON_LEVEL) {
      fallback.level += 1;
      return { kind: 'weapon_level', level: fallback.level, awakened: fallback.awakened };
    }
    fallback.awakened = true;
    return { kind: 'weapon_awaken', level: fallback.level, awakened: true };
  }

  equipOrUpgradeRelic(relicId: RelicId): {
    kind: 'relic_new' | 'relic_level';
    level: number;
  } {
    const existing = this.equippedRelics.find((r) => r.id === relicId);
    if (existing) {
      existing.level = Math.min(MAX_RELIC_LEVEL, existing.level + 1);
      return { kind: 'relic_level', level: existing.level };
    }
    if (this.equippedRelics.length < MAX_EQUIPPED_RELICS) {
      this.equippedRelics.push({ id: relicId, level: 1 });
      return { kind: 'relic_new', level: 1 };
    }
    const lowest = [...this.equippedRelics].sort((a, b) => a.level - b.level)[0];
    lowest.level = Math.min(MAX_RELIC_LEVEL, lowest.level + 1);
    return { kind: 'relic_level', level: lowest.level };
  }

  hasRelic(relicId: RelicId): boolean {
    return this.equippedRelics.some((r) => r.id === relicId);
  }

  getRelicTotals() {
    let damagePct = 0;
    let fireRatePct = 0;
    let critPct = 0;
    let critDmgPct = 0;
    let areaScalePct = 0;
    let pierceBonus = 0;
    let kobanPct = 0;
    let moveSpeedPct = 0;
    let dodgeGraceSec = 0;
    let supportChargePct = 0;
    let hpRegenPerSec = 0;
    let explosionDotPct = 0;

    for (const slot of this.equippedRelics) {
      const def = RELIC_MAP[slot.id];
      if (!def) continue;
      const lv = slot.level;
      if (def.perLevel.damagePct) damagePct += def.perLevel.damagePct * lv;
      if (def.perLevel.fireRatePct) fireRatePct += def.perLevel.fireRatePct * lv;
      if (def.perLevel.critPct) critPct += def.perLevel.critPct * lv;
      if (def.perLevel.critDmgPct) critDmgPct += def.perLevel.critDmgPct * lv;
      if (def.perLevel.areaScalePct) areaScalePct += def.perLevel.areaScalePct * lv;
      if (def.perLevel.pierceBonusEvery2Lv) pierceBonus += Math.floor(lv / 2);
      if (def.perLevel.kobanPct) kobanPct += def.perLevel.kobanPct * lv;
      if (def.perLevel.moveSpeedPct) moveSpeedPct += def.perLevel.moveSpeedPct * lv;
      if (def.perLevel.dodgeGraceSec) dodgeGraceSec += def.perLevel.dodgeGraceSec * lv;
      if (def.perLevel.supportChargePct) supportChargePct += def.perLevel.supportChargePct * lv;
      if (def.perLevel.hpRegenPerSec) hpRegenPerSec += def.perLevel.hpRegenPerSec * lv;
      if (def.perLevel.explosionDotPct) explosionDotPct += def.perLevel.explosionDotPct * lv;
    }

    return {
      damagePct,
      fireRatePct,
      critPct,
      critDmgPct,
      areaScalePct,
      pierceBonus,
      kobanPct,
      moveSpeedPct,
      dodgeGraceSec,
      supportChargePct,
      hpRegenPerSec,
      explosionDotPct,
    };
  }

  addSoldiers(delta: number): void {
    this.soldiersCount = Math.max(0, Math.min(this.maxSoldiers, this.soldiersCount + delta));
  }

  getSoldierRank(): { rank: number; label: string } {
    if (this.soldiersCount <= 0) return { rank: 0, label: '単騎出陣' };
    if (this.soldiersCount < 12) return { rank: 0, label: '陣笠足軽隊' };
    if (this.soldiersCount < 24) return { rank: 1, label: '赤備え精鋭侍' };
    return { rank: 2, label: '天下無双侍隊' };
  }

  getVisualSquad(
    playerX: number,
    soldierTypeId: string,
    captainEvolutionTier: number = 0
  ): Array<{ x: number; z: number; rank: number; typeId: string; tier: 'normal' | 'elite' | 'mech' }> {
    const total = Math.min(this.maxSoldiers, this.soldiersCount);
    if (total <= 0) return [];

    // 12人ごとに赤い甲冑の「精鋭侍」へ自動昇格
    const eliteCount = total >= 24 ? 12 : total >= 12 ? 6 : 0;
    const normalCount = Math.max(0, total - eliteCount);

    const clearance = Math.min(11, Math.max(0, captainEvolutionTier)) * 0.095;
    const rank = this.getSoldierRank().rank;
    const list: Array<{
      x: number;
      z: number;
      rank: number;
      typeId: string;
      tier: 'normal' | 'elite' | 'mech';
    }> = [];

    let rowCursor = 0;
    if (eliteCount > 0) {
      for (let i = 0; i < eliteCount; i++) {
        const row = Math.floor(i / 5);
        const col = i % 5;
        const rowCount = Math.min(5, eliteCount - row * 5);
        const offsetX = Math.max(-1.15, Math.min(1.15, (col - (rowCount - 1) / 2) * 0.42));
        list.push({
          x: Math.max(-4.4, Math.min(4.4, playerX + offsetX)),
          z: 0.72 + clearance + row * 0.48,
          rank,
          typeId: soldierTypeId,
          tier: 'elite',
        });
      }
      rowCursor = Math.ceil(eliteCount / 5) * 5;
    }

    if (normalCount > 0) {
      const baseRow = Math.floor(rowCursor / 5);
      for (let i = 0; i < normalCount; i++) {
        const row = baseRow + Math.floor(i / 5);
        const col = i % 5;
        const rowCount = Math.min(5, normalCount - Math.floor(i / 5) * 5);
        const offsetX = Math.max(-1.15, Math.min(1.15, (col - (rowCount - 1) / 2) * 0.38));
        list.push({
          x: Math.max(-4.4, Math.min(4.4, playerX + offsetX)),
          z: 0.72 + clearance + row * 0.48,
          rank,
          typeId: soldierTypeId,
          tier: 'normal',
        });
      }
    }

    return list;
  }

  getComboMultiplier(): number {
    if (this.combo >= 60) return 2.5;
    if (this.combo >= 40) return 2.0;
    if (this.combo >= 22) return 1.75;
    if (this.combo >= 12) return 1.5;
    if (this.combo >= 5) return 1.25;
    return 1.0;
  }

  computeStats(params: {
    baseDamagePct: number;
    bonusDamagePct: number;
    bonusFireRatePct: number;
    baseBullets: number;
    bonusBullets: number;
    bonusRange: number;
    overdriveActive: boolean;
    feverActive?: boolean;
    mutatorDamagePct?: number;
    mutatorFireRatePct?: number;
    mutatorCritBonus?: number;
    baseCritBonus?: number;
    upgrades: UpgradeSystem;
  }): {
    damagePct: number;
    fireRatePct: number;
    rangeValue: number;
    bulletsPerShot: number;
    critChance: number;
    damageReduceRatio: number;
    moveSpeedMul: number;
    dodgeGraceBonus: number;
    subDamageMul: number;
    summonDamageMul: number;
    supportChargeMul: number;
    pressureReliefMul: number;
  } {
    const { upgrades } = params;
    const primaries = upgrades.state.primaryWeaponIds;
    const leadId = primaries[0] ?? 'primary_blue_falcon';
    const leadDef = EQUIPMENT_MAP[leadId];
    const leadLv = upgrades.state.equipmentLevels[leadId] ?? 1;

    const relicTotals = this.getRelicTotals();

    let dmgMul =
      (params.baseDamagePct / 100) *
      (1 + (params.bonusDamagePct + (params.mutatorDamagePct ?? 0) + relicTotals.damagePct) / 100) *
      (leadDef?.combatParams.damageMul ?? 1.0) *
      (1 + (leadLv - 1) * 0.14);

    // 異種主武器融合ボーナス
    if (primaries.length > 1) {
      dmgMul *= 1 + (primaries.length - 1) * 0.12;
    }

    let fireRateMul =
      (1 + (params.bonusFireRatePct + (params.mutatorFireRatePct ?? 0) + relicTotals.fireRatePct) / 100) *
      (leadDef?.combatParams.fireRateMul ?? 1.0) *
      (1 + (leadLv - 1) * 0.04);

    let range = 17 + params.bonusRange + (leadDef?.combatParams.rangeAdd ?? 0);
    let critChance =
      0.05 +
      (leadDef?.combatParams.critBonus ?? 0) +
      (params.mutatorCritBonus ?? 0) +
      (params.baseCritBonus ?? 0) +
      relicTotals.critPct / 100;
    let damageReduceRatio = 0;
    let moveSpeedMul = 1.0 + relicTotals.moveSpeedPct / 100;
    let dodgeGraceBonus = relicTotals.dodgeGraceSec;
    let subDamageMul = 1.0;
    let summonDamageMul = 1.0;
    let supportChargeMul = 1.0 + relicTotals.supportChargePct / 100;
    let pressureReliefMul = 1.0;

    // 弾種融合
    for (const bId of upgrades.state.bulletTypeIds) {
      const def = EQUIPMENT_MAP[bId];
      const lv = upgrades.state.equipmentLevels[bId] ?? 1;
      if (def) {
        dmgMul *= (def.combatParams.damageMul ?? 1.0) + (lv - 1) * 0.06;
        critChance += def.combatParams.critBonus ?? 0;
      }
    }

    // 兵士タイプ効果
    const soldierDef = EQUIPMENT_MAP[upgrades.state.soldierTypeId];
    if (soldierDef && this.soldiersCount > 0) {
      if (soldierDef.id === 'soldier_mechanic') {
        subDamageMul *= 1.28;
        summonDamageMul *= 1.28;
      }
      damageReduceRatio += soldierDef.combatParams.damageReduce ?? 0;
      range += soldierDef.combatParams.rangeAdd ?? 0;
    }

    // 装甲効果
    for (const aId of upgrades.state.armorTypeIds) {
      const def = EQUIPMENT_MAP[aId];
      const lv = upgrades.state.equipmentLevels[aId] ?? 1;
      if (def) {
        damageReduceRatio += (def.combatParams.damageReduce ?? 0) * (1 + (lv - 1) * 0.15);
        moveSpeedMul = Math.max(moveSpeedMul, def.combatParams.moveSpeedMul ?? 1.0);
        dodgeGraceBonus += def.combatParams.dodgeGraceAdd ?? 0;
      }
    }

    // 自動連携ボーナス
    for (const syn of upgrades.getActiveSynergyDefs()) {
      if (syn.bonus.damageMul) dmgMul *= syn.bonus.damageMul;
      if (syn.bonus.fireRateMul) fireRateMul *= syn.bonus.fireRateMul;
      if (syn.bonus.subDamageMul) subDamageMul *= syn.bonus.subDamageMul;
      if (syn.bonus.summonDamageMul) summonDamageMul *= syn.bonus.summonDamageMul;
      if (syn.bonus.critBonus) critChance += syn.bonus.critBonus;
      if (syn.bonus.dodgeBonusSec) dodgeGraceBonus += syn.bonus.dodgeBonusSec;
      if (syn.bonus.supportChargeMul) supportChargeMul *= syn.bonus.supportChargeMul;
      if (syn.bonus.pressureReliefMul) pressureReliefMul *= syn.bonus.pressureReliefMul;
    }

    if (params.overdriveActive) {
      dmgMul *= 1.32;
      fireRateMul *= 1.38;
    }
    if (params.feverActive) {
      fireRateMul *= 1.8;
    }

    const bulletsPerShot = Math.max(
      1,
      params.baseBullets + params.bonusBullets + ((leadDef?.combatParams.pellets ?? 1) - 1)
    );

    const clampedDmgMul = Math.max(0.4, dmgMul);
    const clampedFireRateMul = Math.max(0.45, fireRateMul);

    return {
      damagePct: Math.round(clampedDmgMul * 100),
      fireRatePct: Math.round(clampedFireRateMul * 100),
      rangeValue: Math.round(range),
      bulletsPerShot,
      critChance: Math.min(0.75, critChance),
      damageReduceRatio: Math.min(0.65, damageReduceRatio),
      moveSpeedMul,
      dodgeGraceBonus,
      subDamageMul,
      summonDamageMul,
      supportChargeMul,
      pressureReliefMul,
    };
  }

  update(
    dt: number,
    playerX: number,
    stats: ReturnType<CombatSystem['computeStats']>,
    upgrades: UpgradeSystem,
    gateSystem: GateSystem,
    encounterSystem: EncounterSystem,
    bossSystem: BossSystem,
    gateInvertSpeedMul: number,
    rng: SeededRandom,
    feverActive: boolean = false,
    options?: { captainEvolutionTier?: number; shogunWeaponMul?: number }
  ): CombatUpdateOutcome {
    const evoTier = Math.max(0, Math.min(11, options?.captainEvolutionTier ?? 0));
    const shogunWeaponMul = options?.shogunWeaponMul ?? 1.0;
    const captainScaleMult = 1.0 + evoTier * 0.077;
    const soldierClearance = evoTier * 0.095;
    this.ricochetSpawnedThisFrame = 0;

    const outcome: CombatUpdateOutcome = {
      shotsFired: 0,
      mainWeaponFired: false,
      hits: 0,
      kills: [],
      gatesInverted: 0,
      gateStepUps: 0,
      barrelExplosions: 0,
      bossPartsBroken: [],
      particleBursts: [],
      shockwaves: [],
      hitCrosses: [],
      floatingTexts: [],
      killedPositions: [],
      killedGoldenDrones: [],
      killedMysteryRewardElites: [],
      killedSupplyBoxes: [],
      lanternPlayerHits: [],
      icePoolSpawns: [],
      lightningArcs: [],
      lightningTriggered: false,
      missilesLaunched: 0,
      orbitalLaserFired: false,
      healFromMedic: 0,
      healFromKagura: 0,
      armorFromRegen: 0,
      hitSounds: [],
      heavyHitTriggered: false,
    };

    const relicTotals = this.getRelicTotals();
    if (relicTotals.hpRegenPerSec > 0) {
      this.relicRegenTimer += dt;
      if (this.relicRegenTimer >= 2.0) {
        this.relicRegenTimer -= 2.0;
        outcome.healFromKagura += Math.max(1, Math.round(relicTotals.hpRegenPerSec * 2));
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // 救援兵定期回復
    if (this.soldiersCount > 0 && upgrades.state.soldierTypeId === 'soldier_medic') {
      this.medicTimer += dt;
      if (this.medicTimer >= 8.5) {
        this.medicTimer = 0;
        outcome.healFromMedic = 8 + Math.floor(this.soldiersCount * 0.4);
      }
    }

    // 再生シールド／連携による装甲自動再生
    const hasRegenArmor = upgrades.state.armorTypeIds.includes('armor_regen');
    const regenSyn = upgrades
      .getActiveSynergyDefs()
      .find((s) => s.bonus.armorRegenSec !== undefined);
    const regenInterval = hasRegenArmor ? 11 : regenSyn?.bonus.armorRegenSec ?? 0;
    if (regenInterval > 0) {
      this.armorRegenTimer += dt;
      if (this.armorRegenTimer >= regenInterval) {
        this.armorRegenTimer = 0;
        outcome.armorFromRegen = 1;
      }
    }

    // 主武器（狭角オートエイム：前方±16°かつ同レーン〜中央付近の敵・赤門のみ追尾）
    const baseAimRad = this.findNarrowAimYaw(
      playerX,
      -1.05,
      stats.rangeValue + 20,
      encounterSystem,
      gateSystem,
      bossSystem
    );
    this.lastAimYaw = baseAimRad;

    const shotsPerSec = 5.3 * (stats.fireRatePct / 100);
    const baseUnitDamage = 14.5 * (stats.damagePct / 100);
    const bulletTypes = upgrades.state.bulletTypeIds;
    const hasLegacyPrimaryOverride =
      upgrades.state.primaryWeaponIds.length > 1 ||
      (upgrades.state.primaryWeaponIds[0] ?? 'primary_blue_falcon') !== 'primary_blue_falcon';

    if (!hasLegacyPrimaryOverride && this.equippedWeapons.length > 0) {
      this.updateEquippedSengokuWeapons(
        dt,
        playerX,
        baseAimRad,
        captainScaleMult,
        shogunWeaponMul,
        stats,
        upgrades,
        encounterSystem,
        bossSystem,
        rng,
        feverActive,
        outcome
      );
    } else {
      this.fireCooldown -= dt;
      if (this.fireCooldown <= 0) {
        this.fireCooldown = 1 / Math.max(1.2, shotsPerSec);
        const primaries = upgrades.state.primaryWeaponIds;
        const activePrimaryId = primaries[this.fusionIndex % primaries.length] ?? 'primary_blue_falcon';
        this.fusionIndex++;
        const activeDef = EQUIPMENT_MAP[activePrimaryId];
        const awakeTier = upgrades.getWeaponAwakeningTier(activePrimaryId);

        const isCrit = rng.next() < stats.critChance;
        const critMul = isCrit ? 1.8 : 1.0;

        const count = stats.bulletsPerShot;
        const actualCount = Math.min(10, count);
        const compressionMul = count > actualCount ? count / actualCount : 1.0;

        const spreadDeg = activeDef?.combatParams.spreadDeg ?? 3.5;
        const rainbowPalette = ['#facc15', '#38bdf8', '#fde047', '#fef08a'];
        const awakeScaleMul =
          awakeTier === 3 ? 1.35 : awakeTier === 2 ? 1.2 : awakeTier === 1 ? 1.1 : 1.0;
        const awakePierceAdd = awakeTier;
        const awakeAoeAdd = awakeTier >= 3 ? 1.4 : awakeTier >= 2 ? 0.8 : 0;

        const bulletColor = feverActive
          ? rainbowPalette[this.fusionIndex % rainbowPalette.length]
          : isCrit
            ? '#fef08a'
            : '#facc15';

        const maxRange = stats.rangeValue + 24;
        const hitWidthMul = activeDef?.combatParams.hitWidthMul ?? 1.0;
        const dotDps = activeDef?.combatParams.dotDps ?? 0;
        const bulletScale =
          (isCrit ? 1.22 : 1.0) *
          awakeScaleMul *
          (feverActive ? 1.15 : 1.0) *
          (compressionMul > 1 ? Math.min(1.35, 1 + (compressionMul - 1) * 0.16) : 1.0);

        for (let i = 0; i < actualCount; i++) {
          const offset = actualCount === 1 ? 0 : (i - (actualCount - 1) / 2) * 0.24;
          const spreadOffset =
            actualCount === 1
              ? ((rng.next() - 0.5) * spreadDeg * Math.PI) / 180
              : (((i - (actualCount - 1) / 2) * Math.max(3.5, spreadDeg * 0.42)) * Math.PI) / 180;
          const angleRad = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, baseAimRad + spreadOffset));
          const speed = activeDef?.modelShape === 'sniper' ? 96 : 82;
          const basePierce =
            (activeDef?.combatParams.pierce ?? 0) +
            (bulletTypes.includes('bullet_phase') ? 2 : 0) +
            awakePierceAdd;
          const isSlashWave =
            basePierce > 0 ||
            activeDef?.modelShape === 'beam' ||
            activeDef?.modelShape === 'railgun' ||
            activeDef?.modelShape === 'sniper' ||
            activeDef?.modelShape === 'helix' ||
            activeDef?.modelShape === 'wave' ||
            Boolean(activeDef?.combatParams.boomerang) ||
            awakeTier >= 1 ||
            (this.combo >= 10 && this.fusionIndex % 3 === 0);
          this.pushBullet({
            x: playerX + offset * captainScaleMult,
            y: 0.88 * (0.72 + 0.28 * captainScaleMult),
            z: -1.05 * captainScaleMult,
            vx: Math.sin(angleRad) * speed,
            vz: -Math.cos(angleRad) * speed,
            damage: baseUnitDamage * critMul * compressionMul,
            remainingRange: maxRange,
            maxRange,
            pierceLeft: feverActive ? Math.max(basePierce, 99) : basePierce,
            color: bulletColor,
            scale: bulletScale,
            hitWidthMul,
            dotDps,
            spriteKind: isSlashWave ? 'slash_gold' : 'shogun_gold',
            isBeam:
              activeDef?.modelShape === 'beam' ||
              activeDef?.modelShape === 'railgun' ||
              activeDef?.modelShape === 'sniper' ||
              activeDef?.modelShape === 'helix' ||
              awakeTier >= 2,
            aoeRadius: Math.min(
              2.8,
              (activeDef?.combatParams.aoeRadius ?? 0) +
                awakeAoeAdd +
                (isCrit && bulletTypes.includes('bullet_overload') ? 1.0 : 0)
            ),
            chainCount:
              (activeDef?.combatParams.chainCount ?? 0) +
              (bulletTypes.includes('bullet_chain') ? 2 : 0),
            homing: activeDef?.combatParams.homing ?? 0,
            hasMolten: bulletTypes.includes('bullet_molten') || dotDps > 0,
            hasFrost:
              bulletTypes.includes('bullet_frost') || (activeDef?.combatParams.slowRatio ?? 0) > 0,
            hasSplit: bulletTypes.includes('bullet_split'),
            isSplitChild: false,
            boomerang: activeDef?.combatParams.boomerang,
            boomerangReturned: false,
            helixAmp: activeDef?.combatParams.helixAmp,
            helixPhase: i % 2 === 0 ? 0 : Math.PI,
            isCrit,
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      }
    }

    // 陣笠足軽隊＆精鋭侍のスタガー連射弾幕（鮮やかな水色の霊矢・火縄レーザー）
    if (this.soldiersCount > 0) {
      const activeShooters = Math.min(this.maxSoldiers, this.soldiersCount);
      const soldierRank = this.getSoldierRank().rank;
      const soldierRankBonus = 1 + soldierRank * 0.3;
      const eliteSlots =
        this.soldiersCount >= 24 ? 12 : this.soldiersCount >= 12 ? 6 : 0;

      const volleyCycle = 1 / Math.max(1.2, shotsPerSec);
      const staggerInterval = Math.max(0.02, volleyCycle / activeShooters);

      this.soldierStaggerTimer = Math.max(
        -staggerInterval * 3,
        this.soldierStaggerTimer - dt
      );
      let firedThisFrame = 0;
      while (this.soldierStaggerTimer <= 0 && firedThisFrame < 5) {
        this.soldierStaggerTimer += staggerInterval;
        firedThisFrame++;
        const idx = this.soldierFireCursor++ % activeShooters;
        const isEliteShot = idx < eliteSlots;

        const row = Math.floor(idx / 5);
        const col = idx % 5;
        const offsetX = Math.max(-0.95, Math.min(0.95, (col - 2) * 0.38));
        const sx = Math.max(-4.5, Math.min(4.5, playerX + offsetX));
        const sz = 0.72 + soldierClearance + row * 0.48 - 0.42;
        const jitter = (rng.next() - 0.5) * 0.04;
        const shotAngle = baseAimRad * 0.8 + jitter;

        const basePierce =
          (bulletTypes.includes('bullet_phase') ? 1 : 0) + (isEliteShot ? 1 : 0);
        // 足軽隊の弾は鮮やかな水色（シアン霊矢）に統一
        const shotColor = isEliteShot ? '#22d3ee' : '#38bdf8';
        const shotScale = isEliteShot ? 1.02 : 0.8;

        this.pushBullet({
          x: sx,
          y: 0.74,
          z: sz,
          vx: Math.sin(shotAngle) * 78,
          vz: -Math.cos(shotAngle) * 78,
          damage:
            baseUnitDamage *
            0.22 *
            soldierRankBonus *
            (isEliteShot ? 1.2 : 1.0),
          remainingRange: stats.rangeValue + 22,
          maxRange: stats.rangeValue + 22,
          pierceLeft: feverActive ? Math.max(basePierce, 99) : basePierce,
          color: shotColor,
          scale: shotScale,
          hitWidthMul: 1.0,
          dotDps: bulletTypes.includes('bullet_molten') ? 16 : 0,
          isBeam: true,
          aoeRadius: 0,
          chainCount: bulletTypes.includes('bullet_chain') ? 1 : 0,
          homing: 0,
          hasMolten: bulletTypes.includes('bullet_molten'),
          hasFrost: bulletTypes.includes('bullet_frost'),
          hasSplit: false,
          isSplitChild: false,
          spriteKind: 'ashigaru_arrow',
          flightTime: 0,
        });
        outcome.shotsFired++;
      }
    }

    // 副武器＆召喚物の並行攻撃
    this.updateAutonomousUnits(
      dt,
      playerX,
      stats,
      upgrades,
      encounterSystem,
      bossSystem
    );

    // ローグライト2スキル（8連ホーミングミサイル斉射 / オービタルレーザー）更新
    this.updateRogueSkills(
      dt,
      playerX,
      captainScaleMult,
      stats,
      upgrades,
      encounterSystem,
      bossSystem,
      rng,
      outcome
    );

    // 弾丸移動とヒット判定（ループ中に生成された分裂・跳弾は次フレームから移動開始させる）
    const initialBulletCount = this.bullets.length;
    const survivingBullets: ActiveBullet[] = [];
    for (let bi = 0; bi < initialBulletCount; bi++) {
      const b = this.bullets[bi];
      b.flightTime += dt;

      // 簡易ホーミング（同レーン〜近距離の敵のみ誘導）
      if (b.homing > 0 && encounterSystem.enemies.length > 0) {
        let nearest: ActiveEnemy | null = null;
        let bestDist = Infinity;
        for (const e of encounterSystem.enemies) {
          if (Math.abs(e.x - b.x) > 2.4) continue;
          const d = (e.x - b.x) * (e.x - b.x) + (e.z - b.z) * (e.z - b.z);
          if (d < bestDist) {
            bestDist = d;
            nearest = e;
          }
        }
        if (nearest) {
          const dx = nearest.x - b.x;
          b.vx += Math.sign(dx) * 38 * b.homing * dt;
        }
      }

      // 螺旋レーザー横揺れ
      if (b.helixAmp && b.helixAmp > 0) {
        b.x += Math.cos(b.flightTime * 18 + (b.helixPhase ?? 0)) * b.helixAmp * 14 * dt;
      }

      // ブーメラン往復折り返し
      if (b.boomerang && !b.boomerangReturned && b.remainingRange <= b.maxRange * 0.48) {
        b.boomerangReturned = true;
        b.vz = Math.abs(b.vz) * 0.85;
        b.vx *= -0.5;
        b.hitIds.clear();
      }

      const prevX = b.x;
      const prevZ = b.z;
      const stepX = b.vx * dt;
      const stepZ = b.vz * dt;
      b.x += stepX;
      b.z += stepZ;
      if (b.wallBounceLeft && b.wallBounceLeft > 0 && Math.abs(b.x) > 4.35) {
        b.x = Math.sign(b.x) * 4.35;
        b.vx = -b.vx;
        b.wallBounceLeft -= 1;
        b.hitIds.clear();
      }
      b.remainingRange -= Math.hypot(stepX, stepZ);
      if (b.spinSpeed) {
        b.spinAngle = (b.spinAngle ?? 0) + b.spinSpeed * dt;
      }

      if (b.remainingRange <= 0 || b.z < -78 || b.z > 4 || Math.abs(b.x) > 7.5) {
        continue;
      }

      const segMinZ = Math.min(prevZ, b.z);
      const segMaxZ = Math.max(prevZ, b.z);
      const segDz = b.z - prevZ;
      const sampleXAtZ = (targetZ: number): number => {
        if (Math.abs(segDz) < 1e-4) return b.x;
        const t = Math.max(0, Math.min(1, (targetZ - prevZ) / segDz));
        return prevX + (b.x - prevX) * t;
      };

      let consumed = false;

      // 手前（Zが大きい側）から順にゲート・ボス・敵の当たり判定を解決（高速弾のトンネリング防止）
      let hitGate: (typeof gateSystem.gates)[number] | null = null;
      for (const gate of gateSystem.gates) {
        const canShootGate =
          gate.isNegative ||
          (gate.countUpMode && gate.value < gate.maxInvertedValue) ||
          (gate.visualType === 'jackpot' && (gate.jackpotStep ?? 0) < 4);
        if (
          canShootGate &&
          gate.z >= segMinZ - 1.15 &&
          gate.z <= segMaxZ + 1.15 &&
          Math.abs(sampleXAtZ(gate.z) - gate.x) <= gate.width * 0.48
        ) {
          if (!hitGate || gate.z > hitGate.z) {
            hitGate = gate;
          }
        }
      }

      const activeBoss = bossSystem.activeBoss;
      const bossInRange =
        activeBoss &&
        activeBoss.z >= segMinZ - 2.4 &&
        activeBoss.z <= segMaxZ + 2.4 &&
        Math.abs(sampleXAtZ(activeBoss.z) - activeBoss.x) <= 4.0
          ? activeBoss
          : null;

      let hitEnemies: ActiveEnemy[] | null = null;
      for (const enemy of encounterSystem.enemies) {
        if (b.hitIds.has(enemy.id)) continue;
        const marginZ = 1.15 * enemy.scale;
        if (
          enemy.z >= segMinZ - marginZ &&
          enemy.z <= segMaxZ + marginZ &&
          Math.abs(sampleXAtZ(enemy.z) - enemy.x) <= 0.85 * enemy.scale * b.hitWidthMul
        ) {
          if (!hitEnemies) hitEnemies = [];
          hitEnemies.push(enemy);
        }
      }

      if (hitGate || bossInRange || hitEnemies) {
        type HitCandidate =
          | { kind: 'gate'; z: number; gate: NonNullable<typeof hitGate> }
          | { kind: 'boss'; z: number; boss: NonNullable<typeof bossInRange> }
          | { kind: 'enemy'; z: number; enemy: ActiveEnemy };

        const candidates: HitCandidate[] = [];
        if (hitGate) candidates.push({ kind: 'gate', z: hitGate.z, gate: hitGate });
        if (bossInRange) candidates.push({ kind: 'boss', z: bossInRange.z, boss: bossInRange });
        if (hitEnemies) {
          for (const enemy of hitEnemies) {
            candidates.push({ kind: 'enemy', z: enemy.z, enemy });
          }
        }
        candidates.sort((a, c) => c.z - a.z);

        for (const cand of candidates) {
          if (cand.kind === 'gate') {
            const gate = cand.gate;
            const hitRes = gateSystem.applyBulletHitToGateDetailed(
              gate,
              b.damage * (b.gateBonusMul ?? 1.0),
              gateInvertSpeedMul
            );
            outcome.hits++;
            outcome.particleBursts.push({
              x: b.x,
              y: 1.4,
              z: gate.z,
              color: hitRes.inverted || !gate.isNegative ? '#38bdf8' : '#f87171',
              count: hitRes.inverted ? 18 : 3,
              speed: hitRes.inverted ? 8.5 : 4,
            });
            if (hitRes.stepped && !hitRes.inverted) {
              outcome.gateStepUps++;
            }
            if (hitRes.stepLabel && outcome.floatingTexts.length < 8) {
              outcome.floatingTexts.push({
                x: gate.x,
                y: 2.75,
                z: gate.z,
                text: hitRes.stepLabel,
                color: hitRes.inverted ? '#38bdf8' : '#fde047',
                scale: hitRes.inverted ? 1.35 : 1.08,
              });
            }
            if (hitRes.inverted) {
              outcome.gatesInverted++;
              outcome.shockwaves.push({
                x: gate.x,
                z: gate.z,
                color: '#38bdf8',
                maxRadius: 3.2,
              });
            }
            consumed = true;
            break;
          }

          if (cand.kind === 'boss') {
            const boss = cand.boss;
            const res = bossSystem.applyDamage(b.x, b.damage, b.aoeRadius > 0);
            if (res.hit) {
              outcome.hits++;
              outcome.hitSounds.push(
                b.isCrit ? 'crit' : b.hitSoundKind ?? 'impact'
              );
              if (res.partBroken) {
                outcome.bossPartsBroken.push(res.partBroken);
                outcome.heavyHitTriggered = true;
              } else if (b.isCrit || b.isAwakenedShot) {
                outcome.heavyHitTriggered = true;
              }
              if ((b.isCrit || outcome.hits <= 2) && outcome.floatingTexts.length < 12) {
                outcome.floatingTexts.push({
                  x: b.x,
                  y: 2.05,
                  z: boss.z + 1.1,
                  text: b.isCrit ? `${Math.round(b.damage)}!` : `${Math.round(b.damage)}`,
                  color: b.isCrit ? '#fb7185' : '#fef9c3',
                  scale: b.isCrit ? 1.24 : 0.92,
                });
              }
              outcome.particleBursts.push({
                x: b.x,
                y: 1.5,
                z: boss.z + 1.2,
                color: res.partBroken ? '#facc15' : '#fb923c',
                count: res.partBroken ? 18 : 4,
                speed: res.partBroken ? 9 : 4,
              });
              consumed = true;
              break;
            }
            continue;
          }

          const enemy = cand.enemy;
          b.hitIds.add(enemy.id);
          outcome.hits++;
          this.applyHitToEnemy(enemy, b, encounterSystem, upgrades, rng, outcome);

          if (b.ricochetLeft && b.ricochetLeft > 0) {
            b.ricochetLeft -= 1;
            const nextEnemy = encounterSystem.enemies
              .filter((o) => !b.hitIds.has(o.id) && o.hp > 0)
              .map((o) => ({ e: o, d: Math.hypot(o.x - enemy.x, o.z - enemy.z) }))
              .filter((item) => item.d <= 8.5)
              .sort((a, c) => a.d - c.d)[0]?.e;
            if (nextEnemy) {
              const spd = Math.max(42, Math.hypot(b.vx, b.vz));
              const dx = nextEnemy.x - b.x;
              const dz = nextEnemy.z - b.z;
              const len = Math.max(0.05, Math.hypot(dx, dz));
              b.vx = (dx / len) * spd;
              b.vz = (dz / len) * spd;
              b.remainingRange = Math.max(b.remainingRange, 14);
              continue;
            }
          }

          if (b.pierceLeft > 0) {
            b.pierceLeft -= 1;
          } else {
            consumed = true;
            break;
          }
        }
      }

      if (!consumed) {
        survivingBullets.push(b);
      }
    }

    // 爆発ドラム缶の連鎖爆破判定＋撃破回収
    const explodedBarrels = new Set<number>();
    const barrelQueue: ActiveEnemy[] = [];
    for (const enemy of encounterSystem.enemies) {
      if (enemy.hp <= 0 && enemy.kind === 'barrel' && !explodedBarrels.has(enemy.id)) {
        explodedBarrels.add(enemy.id);
        barrelQueue.push(enemy);
      }
    }
    let chainOrder = 0;
    while (barrelQueue.length > 0) {
      const barrel = barrelQueue.shift()!;
      chainOrder++;
      outcome.barrelExplosions++;
      const blastDmg = Math.max(120, barrel.maxHp * 4.5);
      for (const other of encounterSystem.enemies) {
        if (other.id === barrel.id) continue;
        if (Math.hypot(other.x - barrel.x, other.z - barrel.z) <= 4.5) {
          other.hp -= blastDmg;
          other.hitFlash = 1.0;
          other.hitBounce = 1.0;
          if (other.hp <= 0 && other.kind === 'barrel' && !explodedBarrels.has(other.id)) {
            explodedBarrels.add(other.id);
            barrelQueue.push(other);
          }
        }
      }
      if (bossSystem.activeBoss) {
        const boss = bossSystem.activeBoss;
        if (Math.hypot(boss.x - barrel.x, boss.z - barrel.z) <= 8.0) {
          bossSystem.applyDamage(barrel.x, blastDmg, true);
        }
      }
      outcome.particleBursts.push({
        x: barrel.x,
        y: 1.0,
        z: barrel.z,
        color: '#f97316',
        count: 22,
        speed: 10.5,
      });
      outcome.shockwaves.push({
        x: barrel.x,
        z: barrel.z,
        color: '#f97316',
        maxRadius: 6.5,
      });
      if (outcome.floatingTexts.length < 10) {
        outcome.floatingTexts.push({
          x: barrel.x,
          y: 2.0,
          z: barrel.z,
          text: chainOrder >= 2 ? `CHAIN ×${chainOrder}!` : 'BOOM!!',
          color: '#fb923c',
          scale: chainOrder >= 2 ? 1.45 : 1.3,
        });
      }
    }

    // 撃破回収＋特殊撃破ギミック（土蜘蛛分裂・提灯自爆誘爆）
    const splitChildren: ActiveEnemy[] = [];
    const aliveEnemies: ActiveEnemy[] = [];
    for (const enemy of encounterSystem.enemies) {
      if (enemy.hp <= 0) {
        const side: LaneSide = enemy.x < 0 ? 'left' : 'right';
        this.combo += 1;
        this.comboTimer = this.comboMaxDuration;
        encounterSystem.waveKills += 1;
        const killScore = Math.round(enemy.scoreValue * this.getComboMultiplier());
        outcome.kills.push({
          side,
          isElite: enemy.isElite,
          score: killScore,
          support: enemy.supportValue,
        });
        outcome.killedPositions.push({
          x: enemy.x,
          z: enemy.z,
          isElite: enemy.isElite,
          isBarrel: enemy.kind === 'barrel',
          guaranteeChest: enemy.guaranteeChest,
        });
        if (enemy.kind === 'golden_drone') {
          outcome.killedGoldenDrones.push({ x: enemy.x, z: enemy.z });
        }
        if (enemy.kind === 'supply_box') {
          outcome.killedSupplyBoxes.push({ x: enemy.x, z: enemy.z });
        }
        if (enemy.mysteryReward) {
          outcome.killedMysteryRewardElites.push({ x: enemy.x, z: enemy.z });
        }
        // 土蜘蛛の巣窟：撃破時に子蜘蛛2体へ分裂
        if (enemy.splitOnDeath && enemy.kind === 'spider' && encounterSystem.enemies.length < 78) {
          for (const dir of [-0.65, 0.65]) {
            splitChildren.push({
              ...enemy,
              id: Math.floor(rng.next() * 1_000_000) + 90000 + encounterSystem.waveKills,
              x: Math.max(-4.3, Math.min(4.3, enemy.x + dir)),
              baseX: Math.max(-4.3, Math.min(4.3, enemy.x + dir)),
              z: Math.max(-60, enemy.z - 0.5),
              hp: Math.max(8, Math.round(enemy.maxHp * 0.36)),
              maxHp: Math.max(8, Math.round(enemy.maxHp * 0.36)),
              scale: 0.62,
              splitOnDeath: false,
              guaranteeChest: false,
              scoreValue: 65,
              supportValue: 1.5,
              hitFlash: 0.4,
              hitBounce: 0.4,
              age: 0,
            });
          }
        }
        // 百鬼提灯隊：撃破時に自爆誘爆
        if (enemy.explodeOnDeath && enemy.kind === 'lantern') {
          outcome.shockwaves.push({
            x: enemy.x,
            z: enemy.z,
            color: '#38bdf8',
            maxRadius: 3.8,
          });
          outcome.particleBursts.push({
            x: enemy.x,
            y: 1.2,
            z: enemy.z,
            color: '#fb923c',
            count: 14,
            speed: 8.0,
          });
          const lanternDmg = Math.max(38, enemy.maxHp * 1.25);
          for (const other of encounterSystem.enemies) {
            if (other.id !== enemy.id && other.hp > 0) {
              if (Math.hypot(other.x - enemy.x, other.z - enemy.z) <= 3.8) {
                other.hp -= lanternDmg;
                other.hitFlash = 0.9;
              }
            }
          }
          if (Math.hypot(enemy.x - playerX, enemy.z) <= 2.35) {
            outcome.lanternPlayerHits.push({ damage: 14 });
          }
        }
        if (enemy.kind === 'ice_golem') {
          outcome.icePoolSpawns.push({ x: enemy.x, z: enemy.z });
        }
        if (enemy.isElite) {
          outcome.heavyHitTriggered = true;
        }
        if (enemy.isElite && outcome.floatingTexts.length < 14) {
          outcome.floatingTexts.push({
            x: enemy.x,
            y: 1.85,
            z: enemy.z,
            text: `強敵 +${killScore}`,
            color: '#facc15',
            scale: 1.25,
          });
        }
        outcome.particleBursts.push({
          x: enemy.x,
          y: 0.9,
          z: enemy.z,
          color: enemy.isElite ? '#f97316' : '#facc15',
          count: enemy.isElite ? 16 : 9,
          speed: enemy.isElite ? 8 : 5.5,
        });
        outcome.shockwaves.push({
          x: enemy.x,
          z: enemy.z,
          color: enemy.isElite ? '#fb923c' : '#facc15',
          maxRadius: enemy.isElite ? 3.2 : 2.1,
        });
      } else {
        aliveEnemies.push(enemy);
      }
    }
    encounterSystem.enemies = aliveEnemies.concat(splitChildren);
    this.bullets = survivingBullets.concat(this.bullets.slice(initialBulletCount));

    return outcome;
  }

  private updateEquippedSengokuWeapons(
    dt: number,
    playerX: number,
    baseAimRad: number,
    captainScaleMult: number,
    shogunWeaponMul: number,
    stats: ReturnType<CombatSystem['computeStats']>,
    upgrades: UpgradeSystem,
    encounterSystem: EncounterSystem,
    bossSystem: BossSystem,
    rng: SeededRandom,
    feverActive: boolean,
    outcome: CombatUpdateOutcome
  ): void {
    const rateMul = Math.max(0.5, stats.fireRatePct / 100);
    const baseDmg = 13.5 * (stats.damagePct / 100) * shogunWeaponMul;
    const bulletTypes = upgrades.state.bulletTypeIds;
    const maxRange = stats.rangeValue + 24;

    // 薙刀・旋風 回転刃更新
    const naginata = this.equippedWeapons.find((w) => w.id === 'weapon_naginata');
    for (const [eid, cd] of this.naginataHitCooldowns.entries()) {
      const next = cd - dt;
      if (next <= 0) this.naginataHitCooldowns.delete(eid);
      else this.naginataHitCooldowns.set(eid, next);
    }
    if (this.naginataBossCd > 0) this.naginataBossCd = Math.max(0, this.naginataBossCd - dt);

    if (naginata) {
      this.orbitPhase += dt * (4.4 + naginata.level * 0.45);
      const bladeCount = naginata.awakened ? 5 : 2 + Math.floor(naginata.level / 2);
      const orbitR = (2.15 + naginata.level * 0.14 + (naginata.awakened ? 0.55 : 0)) * (0.9 + 0.1 * captainScaleMult);
      const bladeScale = (1.15 + naginata.level * 0.12) * shogunWeaponMul * (naginata.awakened ? 1.25 : 1.0);
      const blades: typeof this.activeOrbitBlades = [];
      for (let i = 0; i < bladeCount; i++) {
        const ang = this.orbitPhase + (i * Math.PI * 2) / bladeCount;
        const bx = playerX + Math.cos(ang) * orbitR;
        const bz = Math.sin(ang) * orbitR * 0.92;
        blades.push({
          x: bx,
          y: 0.9,
          z: bz,
          angle: -ang,
          scale: bladeScale,
          awakened: naginata.awakened,
        });
        for (const enemy of encounterSystem.enemies) {
          if (enemy.hp <= 0 || this.naginataHitCooldowns.has(enemy.id)) continue;
          if (Math.hypot(enemy.x - bx, enemy.z - bz) <= 1.15 * enemy.scale) {
            this.naginataHitCooldowns.set(enemy.id, 0.28);
            const ndmg = baseDmg * (0.72 + naginata.level * 0.22) * (naginata.awakened ? 1.45 : 1.0);
            enemy.hp -= ndmg;
            enemy.hitFlash = 0.9;
            enemy.hitBounce = 0.7;
            enemy.z = Math.max(-68, enemy.z - 0.32);
            outcome.hits++;
            outcome.particleBursts.push({
              x: enemy.x,
              y: 0.9,
              z: enemy.z,
              color: '#22d3ee',
              count: 4,
              speed: 5,
            });
          }
        }
        if (bossSystem.activeBoss && this.naginataBossCd <= 0) {
          const boss = bossSystem.activeBoss;
          if (Math.hypot(boss.x - bx, boss.z - bz) <= 3.6) {
            this.naginataBossCd = 0.3;
            bossSystem.applyDamage(bx, baseDmg * (0.9 + naginata.level * 0.25), false);
          }
        }
      }
      this.activeOrbitBlades = blades;
    } else {
      this.activeOrbitBlades = [];
    }

    // 妖術・鬼火の陣 設置プール更新
    if (this.activeFirePools.length > 0) {
      const nextPools: ActiveFirePool[] = [];
      for (const pool of this.activeFirePools) {
        pool.ttl -= dt;
        pool.tickTimer -= dt;
        if (pool.tickTimer <= 0) {
          pool.tickTimer = 0.26;
          for (const enemy of encounterSystem.enemies) {
            if (enemy.hp > 0 && Math.hypot(enemy.x - pool.x, enemy.z - pool.z) <= pool.radius) {
              enemy.hp -= pool.dps * 0.26;
              enemy.hitFlash = 0.55;
              enemy.slowTimer = Math.max(enemy.slowTimer, 0.55);
              enemy.slowRatio = Math.max(enemy.slowRatio, 0.4);
            }
          }
          if (
            bossSystem.activeBoss &&
            Math.hypot(bossSystem.activeBoss.x - pool.x, bossSystem.activeBoss.z - pool.z) <=
              pool.radius + 2.2
          ) {
            bossSystem.applyDamage(pool.x, pool.dps * 0.25, true);
          }
        }
        if (pool.ttl > 0) nextPools.push(pool);
      }
      this.activeFirePools = nextPools;
    }

    // 縦落雷演出タイマー更新
    if (this.activeLightningStrikes.length > 0) {
      this.activeLightningStrikes = this.activeLightningStrikes
        .map((s) => ({ ...s, ttl: s.ttl - dt }))
        .filter((s) => s.ttl > 0);
    }

    // 装備中の各武器（最大6枠）を独立クールダウンで発射
    for (let wIdx = 0; wIdx < this.equippedWeapons.length; wIdx++) {
      const slot = this.equippedWeapons[wIdx];
      const def = SENGOKU_WEAPON_MAP[slot.id];
      if (!def) continue;
      if (slot.id === 'weapon_naginata') continue;

      const prevCd = this.weaponCooldowns.get(slot.id) ?? 0;
      const nextCd = prevCd - dt;
      if (nextCd > 0) {
        this.weaponCooldowns.set(slot.id, nextCd);
        continue;
      }

      const lvFactor = 1 - (slot.level - 1) * 0.06;
      const cd = Math.max(0.11, (def.baseCooldownSec * lvFactor) / rateMul);
      this.weaponCooldowns.set(slot.id, cd);

      const isCrit = rng.next() < stats.critChance;
      const relicTotals = this.getRelicTotals();
      const critMul = isCrit ? 1.85 + relicTotals.critDmgPct / 100 : 1.0;
      const masteryMul = this.unlockedWeaponIds.has(slot.id)
        ? 1 + ARMORY_MASTERY_DAMAGE_BONUS
        : 1.0;
      const lvDmgMul = (1 + (slot.level - 1) * 0.24 + (slot.awakened ? 0.5 : 0)) * masteryMul;
      const dmg = baseDmg * def.baseDamageMul * lvDmgMul * critMul;
      const extraPellets = wIdx === 0 ? Math.max(0, stats.bulletsPerShot - 1) : Math.floor(Math.max(0, stats.bulletsPerShot - 1) / 3);
      const areaMul = 1 + relicTotals.areaScalePct / 100;
      const sizeMul =
        (slot.awakened ? 1.25 : 1 + (slot.level - 1) * 0.06) *
        (shogunWeaponMul > 1.5 ? 1.35 : 1.0) *
        areaMul;
      const relicPierce = relicTotals.pierceBonus;
      const explosionMul = 1 + relicTotals.explosionDotPct / 100;

      if (slot.id === 'weapon_katana_soyo') {
        const count = (slot.awakened ? 2 : 1) + Math.min(5, extraPellets);
        for (let i = 0; i < count; i++) {
          const offset = count === 1 ? 0 : (i - (count - 1) / 2) * 0.35;
          const ang = baseAimRad + (count === 1 ? 0 : (i - (count - 1) / 2) * 0.065);
          this.pushBullet({
            x: playerX + offset * captainScaleMult,
            y: 0.92,
            z: -1.05 * captainScaleMult,
            vx: Math.sin(ang) * 76,
            vz: -Math.cos(ang) * 76,
            damage: dmg,
            remainingRange: maxRange,
            maxRange,
            pierceLeft: feverActive ? 99 : 2 + slot.level + (slot.awakened ? 3 : 0),
            color: slot.awakened ? '#fef08a' : '#facc15',
            scale: 1.28 * sizeMul,
            hitWidthMul: 1.65 + slot.level * 0.12,
            dotDps: 0,
            isBeam: false,
            aoeRadius: 0,
            chainCount: 0,
            homing: 0,
            hasMolten: bulletTypes.includes('bullet_molten'),
            hasFrost: bulletTypes.includes('bullet_frost'),
            hasSplit: bulletTypes.includes('bullet_split'),
            isSplitChild: false,
            isCrit,
            spriteKind: 'weapon_slash',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_matchlock') {
        const count = (slot.awakened ? 3 : 1) + Math.min(4, extraPellets);
        for (let i = 0; i < count; i++) {
          const offset = count === 1 ? 0 : (i - (count - 1) / 2) * 0.16;
          const ang = baseAimRad + (rng.next() - 0.5) * 0.025;
          this.pushBullet({
            x: playerX + offset * captainScaleMult,
            y: 0.9,
            z: -1.1 * captainScaleMult,
            vx: Math.sin(ang) * 96,
            vz: -Math.cos(ang) * 96,
            damage: dmg,
            remainingRange: maxRange + 6,
            maxRange: maxRange + 6,
            pierceLeft: feverActive ? 99 : bulletTypes.includes('bullet_phase') ? 2 : 0,
            color: '#fde047',
            scale: 1.02 * sizeMul,
            hitWidthMul: 1.0,
            dotDps: 0,
            isBeam: false,
            aoeRadius: 0,
            chainCount: 0,
            homing: 0,
            hasMolten: bulletTypes.includes('bullet_molten'),
            hasFrost: bulletTypes.includes('bullet_frost'),
            hasSplit: bulletTypes.includes('bullet_split'),
            isSplitChild: false,
            isCrit,
            gateBonusMul: 1.45,
            spriteKind: 'weapon_matchlock',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_hama_bow') {
        const count = (slot.awakened ? 3 : 1 + Math.floor(slot.level / 2)) + Math.min(2, extraPellets);
        for (let i = 0; i < count; i++) {
          const ang = baseAimRad + (i - (count - 1) / 2) * 0.14;
          this.pushBullet({
            x: playerX + (i - (count - 1) / 2) * 0.25,
            y: 1.0,
            z: -1.0 * captainScaleMult,
            vx: Math.sin(ang) * 64,
            vz: -Math.cos(ang) * 64,
            damage: dmg,
            remainingRange: maxRange + 8,
            maxRange: maxRange + 8,
            pierceLeft: feverActive ? 99 : slot.awakened ? 2 : 1,
            color: '#fef9c3',
            scale: 1.08 * sizeMul,
            hitWidthMul: 1.1,
            dotDps: 0,
            isBeam: false,
            aoeRadius: 0,
            chainCount: 0,
            homing: 3.2,
            hasMolten: bulletTypes.includes('bullet_molten'),
            hasFrost: bulletTypes.includes('bullet_frost'),
            hasSplit: bulletTypes.includes('bullet_split'),
            isSplitChild: false,
            isCrit,
            spriteKind: 'weapon_bow',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_fuma_shuriken') {
        const count = (slot.awakened ? 2 : 1) + Math.min(2, extraPellets);
        for (let i = 0; i < count; i++) {
          const ang = baseAimRad + (i - (count - 1) / 2) * 0.22;
          this.pushBullet({
            x: playerX,
            y: 0.92,
            z: -1.0 * captainScaleMult,
            vx: Math.sin(ang) * 56,
            vz: -Math.cos(ang) * 56,
            damage: dmg,
            remainingRange: maxRange,
            maxRange,
            pierceLeft: feverActive ? 99 : 0,
            ricochetLeft: 2 + slot.level + (slot.awakened ? 3 : 0),
            color: '#38bdf8',
            scale: 1.18 * sizeMul,
            hitWidthMul: 1.25,
            dotDps: 0,
            isBeam: false,
            aoeRadius: 0,
            chainCount: 0,
            homing: 0,
            hasMolten: bulletTypes.includes('bullet_molten'),
            hasFrost: bulletTypes.includes('bullet_frost'),
            hasSplit: false,
            isSplitChild: false,
            spinAngle: 0,
            spinSpeed: 20,
            isCrit,
            spriteKind: 'weapon_shuriken',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_onibi_cannon') {
        const count = slot.awakened ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const ang = baseAimRad + (count === 2 ? (i === 0 ? -0.1 : 0.1) : 0);
          this.pushBullet({
            x: playerX + (count === 2 ? (i === 0 ? -0.3 : 0.3) : 0),
            y: 1.05,
            z: -1.0 * captainScaleMult,
            vx: Math.sin(ang) * 46,
            vz: -Math.cos(ang) * 46,
            damage: dmg,
            remainingRange: maxRange,
            maxRange,
            pierceLeft: feverActive ? 99 : 0,
            color: '#f97316',
            scale: 1.35 * sizeMul,
            hitWidthMul: 1.35,
            dotDps: 24,
            isBeam: false,
            aoeRadius: 2.5 + slot.level * 0.35 + (slot.awakened ? 1.1 : 0),
            chainCount: 0,
            homing: 0,
            hasMolten: true,
            hasFrost: bulletTypes.includes('bullet_frost'),
            hasSplit: false,
            isSplitChild: false,
            isCrit,
            spriteKind: 'weapon_cannon',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_raijin_blade') {
        const targetEnemy =
          encounterSystem.enemies.find((e) => e.hp > 0 && e.z >= -44 && e.z <= -1.5) ?? null;
        const strikeTarget = targetEnemy
          ? { x: targetEnemy.x, z: targetEnemy.z }
          : bossSystem.activeBoss
            ? { x: bossSystem.activeBoss.x, z: bossSystem.activeBoss.z }
            : null;
        if (strikeTarget) {
          outcome.lightningTriggered = true;
          this.activeLightningStrikes.push({
            x: strikeTarget.x,
            z: strikeTarget.z,
            ttl: 0.28,
            maxTtl: 0.28,
          });
          if (targetEnemy) {
            targetEnemy.hp -= dmg;
            targetEnemy.hitFlash = 1.0;
            targetEnemy.hitBounce = 1.0;
            targetEnemy.slowTimer = Math.max(targetEnemy.slowTimer, 1.0);
            targetEnemy.slowRatio = Math.max(targetEnemy.slowRatio, 0.45);
          } else if (bossSystem.activeBoss) {
            bossSystem.applyDamage(strikeTarget.x, dmg, true);
          }
          const chainMax = (slot.awakened ? 6 : 3 + Math.floor(slot.level / 2));
          const nearby = encounterSystem.enemies
            .filter((e) => e.hp > 0 && (!targetEnemy || e.id !== targetEnemy.id))
            .map((e) => ({ e, d: Math.hypot(e.x - strikeTarget.x, e.z - strikeTarget.z) }))
            .filter((it) => it.d <= (slot.awakened ? 12 : 8.5))
            .sort((a, b) => a.d - b.d)
            .slice(0, chainMax);
          let prev = { x: strikeTarget.x, y: 1.1, z: strikeTarget.z };
          for (const item of nearby) {
            item.e.hp -= dmg * 0.65;
            item.e.hitFlash = 1.0;
            item.e.slowTimer = Math.max(item.e.slowTimer, 0.85);
            item.e.slowRatio = Math.max(item.e.slowRatio, 0.4);
            const end = { x: item.e.x, y: item.e.y + 0.9, z: item.e.z };
            outcome.lightningArcs.push({
              points: [
                prev,
                {
                  x: (prev.x + end.x) * 0.5 + (rng.next() - 0.5) * 0.8,
                  y: 1.4,
                  z: (prev.z + end.z) * 0.5,
                },
                end,
              ],
              color: '#7dd3fc',
            });
            prev = end;
          }
          outcome.particleBursts.push({
            x: strikeTarget.x,
            y: 1.1,
            z: strikeTarget.z,
            color: '#60a5fa',
            count: 8,
            speed: 7,
          });
          outcome.shotsFired++;
          outcome.mainWeaponFired = true;
        }
      } else if (slot.id === 'weapon_kusarigama') {
        const count = slot.awakened ? 2 : 1;
        const range = 15 + slot.level * 1.4;
        for (let i = 0; i < count; i++) {
          const ang = baseAimRad + (count === 2 ? (i === 0 ? -0.14 : 0.14) : 0);
          this.pushBullet({
            x: playerX,
            y: 0.95,
            z: -1.0 * captainScaleMult,
            vx: Math.sin(ang) * 52,
            vz: -Math.cos(ang) * 52,
            damage: dmg,
            remainingRange: range * 2,
            maxRange: range * 2,
            pierceLeft: 8,
            boomerang: true,
            boomerangReturned: false,
            color: '#c084fc',
            scale: 1.32 * sizeMul,
            hitWidthMul: 1.5,
            dotDps: 0,
            isBeam: false,
            aoeRadius: 0,
            chainCount: 0,
            homing: 0,
            hasMolten: bulletTypes.includes('bullet_molten'),
            hasFrost: bulletTypes.includes('bullet_frost'),
            hasSplit: false,
            isSplitChild: false,
            spinAngle: 0,
            spinSpeed: 16,
            isCrit,
            spriteKind: 'weapon_kusarigama',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_onibi_pool') {
        const target =
          encounterSystem.enemies.find((e) => e.hp > 0 && e.z >= -40 && e.z <= -3) ?? null;
        const pos = target
          ? { x: target.x, z: target.z }
          : bossSystem.activeBoss
            ? { x: bossSystem.activeBoss.x, z: bossSystem.activeBoss.z }
            : { x: playerX, z: -14 };
        if (this.activeFirePools.length >= 4) {
          this.activeFirePools.shift();
        }
        this.activeFirePools.push({
          x: pos.x,
          z: pos.z,
          radius: (2.2 + slot.level * 0.28 + (slot.awakened ? 0.9 : 0)) * (shogunWeaponMul > 1.5 ? 1.25 : 1.0),
          ttl: slot.awakened ? 4.8 : 3.6,
          maxTtl: slot.awakened ? 4.8 : 3.6,
          tickTimer: 0,
          dps: dmg * 2.2,
        });
        outcome.shockwaves.push({
          x: pos.x,
          z: pos.z,
          color: '#a855f7',
          maxRadius: 2.6,
        });
        outcome.shotsFired++;
      } else if (slot.id === 'weapon_ofuda') {
        const count = slot.awakened || slot.level >= 4 ? 7 : 5;
        const totalSpread = (slot.awakened ? 44 : 34) * (Math.PI / 180);
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1) - 0.5;
          const ang = baseAimRad + t * totalSpread;
          this.pushBullet({
            x: playerX,
            y: 0.94,
            z: -1.0 * captainScaleMult,
            vx: Math.sin(ang) * 62,
            vz: -Math.cos(ang) * 62,
            damage: dmg,
            remainingRange: maxRange,
            maxRange,
            pierceLeft:
              (feverActive ? 99 : slot.awakened ? 2 : 0) + relicPierce,
            color: '#fb7185',
            scale: 1.04 * sizeMul,
            hitWidthMul: 1.1,
            dotDps: 0,
            isBeam: false,
            aoeRadius: 0,
            chainCount: 0,
            homing: 0,
            hasMolten: bulletTypes.includes('bullet_molten'),
            hasFrost: bulletTypes.includes('bullet_frost'),
            hasSplit: false,
            isSplitChild: false,
            isCrit,
            hitSoundKind: 'slash',
            isAwakenedShot: slot.awakened,
            spriteKind: 'weapon_ofuda',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_odachi') {
        const count = slot.awakened ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const zShift = i * 1.1;
          this.pushBullet({
            x: playerX,
            y: 0.96,
            z: -1.15 * captainScaleMult - zShift,
            vx: Math.sin(baseAimRad) * 44,
            vz: -Math.cos(baseAimRad) * 44,
            damage: dmg,
            remainingRange: maxRange * 0.95,
            maxRange: maxRange * 0.95,
            pierceLeft: feverActive || slot.awakened ? 99 : 5 + slot.level + relicPierce,
            color: '#38bdf8',
            scale: 1.85 * sizeMul,
            hitWidthMul: 3.1 + slot.level * 0.18,
            dotDps: 0,
            isBeam: false,
            aoeRadius: 0,
            chainCount: 0,
            homing: 0,
            hasMolten: bulletTypes.includes('bullet_molten'),
            hasFrost: bulletTypes.includes('bullet_frost'),
            hasSplit: false,
            isSplitChild: false,
            isCrit,
            knockbackAdd: 0.25,
            hitSoundKind: 'slash',
            isAwakenedShot: slot.awakened,
            spriteKind: 'weapon_odachi',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_horokudama') {
        const count = (slot.awakened ? 2 : 1) + Math.min(2, extraPellets);
        for (let i = 0; i < count; i++) {
          const ang = baseAimRad + (count === 1 ? 0 : (i - (count - 1) / 2) * 0.18);
          this.pushBullet({
            x: playerX,
            y: 1.15,
            z: -0.9 * captainScaleMult,
            vx: Math.sin(ang) * 32,
            vz: -Math.cos(ang) * 32,
            damage: dmg * explosionMul,
            remainingRange: Math.min(maxRange, 28),
            maxRange: Math.min(maxRange, 28),
            pierceLeft: 0,
            color: '#fb923c',
            scale: 1.25 * sizeMul,
            hitWidthMul: 1.35,
            dotDps: (slot.awakened ? 32 : 14) * explosionMul,
            isBeam: false,
            aoeRadius: (2.6 + slot.level * 0.2) * areaMul,
            clusterBombs: slot.awakened ? 5 : 3,
            chainCount: 0,
            homing: 0,
            hasMolten: true,
            hasFrost: false,
            hasSplit: false,
            isSplitChild: false,
            spinAngle: 0,
            spinSpeed: 8,
            isCrit,
            hitSoundKind: 'explode',
            isAwakenedShot: slot.awakened,
            spriteKind: 'weapon_horokudama',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_tessen') {
        const count = (slot.awakened ? 5 : 3) + Math.min(2, extraPellets);
        const totalSpread = (slot.awakened ? 42 : 30) * (Math.PI / 180);
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0 : i / (count - 1) - 0.5;
          const ang = baseAimRad + t * totalSpread;
          this.pushBullet({
            x: playerX,
            y: 0.92,
            z: -1.0 * captainScaleMult,
            vx: Math.sin(ang) * 56,
            vz: -Math.cos(ang) * 56,
            damage: dmg,
            remainingRange: maxRange * 0.9,
            maxRange: maxRange * 0.9,
            pierceLeft: feverActive ? 99 : 2 + relicPierce + (slot.awakened ? 2 : 0),
            color: '#2dd4bf',
            scale: 1.2 * sizeMul,
            hitWidthMul: 1.5,
            dotDps: 0,
            isBeam: false,
            aoeRadius: 0,
            chainCount: 0,
            homing: 0,
            hasMolten: false,
            hasFrost: true,
            hasSplit: false,
            isSplitChild: false,
            knockbackAdd: slot.awakened ? 0.85 : 0.55,
            isCrit,
            hitSoundKind: 'slash',
            isAwakenedShot: slot.awakened,
            spriteKind: 'weapon_tessen',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_curse_flute') {
        const ringCount = slot.awakened ? 2 : 1;
        for (let i = 0; i < ringCount; i++) {
          this.pushBullet({
            x: playerX,
            y: 0.85,
            z: -1.2 * captainScaleMult - i * 1.4,
            vx: 0,
            vz: -36,
            damage: dmg * explosionMul,
            remainingRange: maxRange * 0.95,
            maxRange: maxRange * 0.95,
            pierceLeft: 99,
            color: '#c084fc',
            scale: 1.75 * sizeMul,
            hitWidthMul: 2.55,
            dotDps: (24 + slot.level * 5) * explosionMul,
            isBeam: false,
            aoeRadius: (2.0 + slot.level * 0.2) * areaMul,
            appliesVuln: true,
            chainCount: 0,
            homing: 0,
            hasMolten: false,
            hasFrost: true,
            hasSplit: false,
            isSplitChild: false,
            isCrit,
            hitSoundKind: 'impact',
            isAwakenedShot: slot.awakened,
            spriteKind: 'weapon_flute',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
      } else if (slot.id === 'weapon_kasha_wheel') {
        const count = slot.awakened ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const sideSign = i % 2 === 0 ? 1 : -1;
          const ang = baseAimRad + sideSign * (0.38 + (i > 0 ? 0.12 : 0));
          this.pushBullet({
            x: playerX,
            y: 0.82,
            z: -0.95 * captainScaleMult,
            vx: Math.sin(ang) * 48,
            vz: -Math.cos(ang) * 48,
            damage: dmg,
            remainingRange: maxRange * 1.35,
            maxRange: maxRange * 1.35,
            pierceLeft: feverActive || slot.awakened ? 99 : 6 + relicPierce,
            wallBounceLeft: slot.awakened ? 6 : 4,
            color: '#f97316',
            scale: 1.35 * sizeMul,
            hitWidthMul: 1.45,
            dotDps: 18 * explosionMul,
            isBeam: false,
            aoeRadius: 1.4 * areaMul,
            chainCount: 0,
            homing: 0,
            hasMolten: true,
            hasFrost: false,
            hasSplit: false,
            isSplitChild: false,
            spinAngle: 0,
            spinSpeed: 18,
            isCrit,
            hitSoundKind: 'explode',
            isAwakenedShot: slot.awakened,
            spriteKind: 'weapon_kasha',
            flightTime: 0,
          });
        }
        outcome.shotsFired++;
        outcome.mainWeaponFired = true;
      } else if (slot.id === 'weapon_kagura_bell') {
        const strikes = slot.awakened ? 3 : 1;
        const targets = encounterSystem.enemies
          .filter((e) => e.hp > 0 && e.z >= -42 && e.z <= -2)
          .sort((a, c) => c.hp - a.hp)
          .slice(0, strikes);
        const strikePoints =
          targets.length > 0
            ? targets.map((t) => ({ x: t.x, z: t.z }))
            : bossSystem.activeBoss
              ? [{ x: bossSystem.activeBoss.x, z: bossSystem.activeBoss.z }]
              : [{ x: playerX, z: -12 }];
        for (const sp of strikePoints) {
          this.activeLightningStrikes.push({
            x: sp.x,
            z: sp.z,
            ttl: 0.36,
            maxTtl: 0.36,
          });
          outcome.shockwaves.push({
            x: sp.x,
            z: sp.z,
            color: '#fde047',
            maxRadius: 3.1 * areaMul,
          });
          for (const enemy of encounterSystem.enemies) {
            if (enemy.hp <= 0) continue;
            if (Math.hypot(enemy.x - sp.x, enemy.z - sp.z) <= 2.9 * areaMul) {
              enemy.hp -= dmg * 1.15;
              enemy.hitBounce = 0.8;
              if ((enemy.hitFlashCooldown ?? 0) <= 0) {
                enemy.hitFlash = 0.72;
                enemy.hitFlashCooldown = 0.16;
              }
            }
          }
          if (
            bossSystem.activeBoss &&
            Math.hypot(bossSystem.activeBoss.x - sp.x, bossSystem.activeBoss.z - sp.z) <= 4.2
          ) {
            bossSystem.applyDamage(sp.x, dmg * 1.25, true);
          }
        }
        outcome.healFromKagura += slot.awakened ? 4 : 2;
        outcome.hitSounds.push('crit');
        outcome.shotsFired++;
      }
    }
  }

  private applyHitToEnemy(
    enemy: ActiveEnemy,
    b: ActiveBullet,
    encounterSystem: EncounterSystem,
    upgrades: UpgradeSystem,
    rng: SeededRandom,
    outcome: CombatUpdateOutcome
  ): void {
    const shieldMul = enemy.shielded ? 0.35 : 1.0;
    const vulnMul = (enemy.vulnTimer ?? 0) > 0 ? 1.35 : 1.0;
    const dealt = b.damage * shieldMul * vulnMul;
    enemy.hp -= dealt;
    if ((enemy.hitFlashCooldown ?? 0) <= 0) {
      enemy.hitFlash = 0.72;
      enemy.hitFlashCooldown = 0.16;
    }
    enemy.hitBounce = 1.0;

    if (enemy.kind !== 'barricade') {
      const kb =
        ((b.isBeam ? 0.11 : 0.14) + (b.knockbackAdd ?? 0)) *
        (enemy.isElite || enemy.kind === 'miniboss' || enemy.kind === 'shadow' ? 0.38 : 1.0);
      enemy.z = Math.max(-68, enemy.z - kb);
      if (b.vx !== 0 && !enemy.isElite) {
        enemy.x = Math.max(-4.5, Math.min(4.5, enemy.x + Math.sign(b.vx) * 0.08));
      }
    }

    outcome.hitSounds.push(b.isCrit ? 'crit' : b.hitSoundKind ?? 'impact');
    if (
      (b.isCrit && (enemy.isElite || enemy.kind === 'miniboss')) ||
      b.isAwakenedShot ||
      b.hitSoundKind === 'explode'
    ) {
      outcome.heavyHitTriggered = true;
    }

    if (outcome.floatingTexts.length < 14) {
      const showNormal = b.isCrit || b.isAwakenedShot || outcome.floatingTexts.length < 6;
      if (showNormal) {
        outcome.floatingTexts.push({
          x: enemy.x + (Math.abs(b.x - enemy.x) < 0.1 ? 0 : (b.x - enemy.x) * 0.4),
          y: enemy.y + (b.isCrit ? 1.55 : 1.25) * enemy.scale,
          z: enemy.z,
          text: b.isCrit ? `${Math.round(dealt)}!` : `${Math.round(dealt)}`,
          color: b.isCrit ? '#fb7185' : b.isAwakenedShot ? '#fde047' : '#f8fafc',
          scale: b.isCrit ? 1.22 : b.isAwakenedShot ? 1.05 : 0.84,
        });
      }
    }

    if (b.appliesVuln) {
      enemy.vulnTimer = 4.0;
    }

    if (b.hasMolten || b.dotDps > 0) {
      enemy.burnTimer = 3.0;
      enemy.burnDps = Math.max(enemy.burnDps, Math.max(22, b.dotDps));
    }
    if (b.hasFrost) {
      enemy.slowTimer = 2.5;
      enemy.slowRatio = 0.35;
    }

    outcome.particleBursts.push({
      x: b.x,
      y: 0.9,
      z: enemy.z,
      color: b.color,
      count: 5,
      speed: 5.0,
    });
    if (outcome.hitCrosses.length < 12) {
      outcome.hitCrosses.push({
        x: b.x,
        y: 0.95,
        z: enemy.z,
        color: b.isCrit ? '#fb7185' : '#fde047',
      });
    }

    // 範囲爆風＋焙烙玉の分裂連鎖爆弾
    if (b.aoeRadius > 0) {
      const cappedAoe = Math.min(3.2, b.aoeRadius);
      for (const other of encounterSystem.enemies) {
        if (other.id === enemy.id) continue;
        if (Math.hypot(other.x - enemy.x, other.z - enemy.z) <= cappedAoe) {
          other.hp -= b.damage * 0.55;
          other.hitBounce = 0.65;
          if ((other.hitFlashCooldown ?? 0) <= 0) {
            other.hitFlash = 0.65;
            other.hitFlashCooldown = 0.16;
          }
        }
      }
    }
    if (b.clusterBombs && b.clusterBombs > 0) {
      outcome.shockwaves.push({
        x: enemy.x,
        z: enemy.z,
        color: '#f97316',
        maxRadius: 2.8,
      });
      for (let ci = 0; ci < b.clusterBombs; ci++) {
        const ang = (ci * Math.PI * 2) / b.clusterBombs + 0.4;
        const bx = Math.max(-4.3, Math.min(4.3, enemy.x + Math.cos(ang) * 1.35));
        const bz = enemy.z + Math.sin(ang) * 1.35;
        outcome.particleBursts.push({
          x: bx,
          y: 0.8,
          z: bz,
          color: '#fb923c',
          count: 6,
          speed: 6.5,
        });
        for (const other of encounterSystem.enemies) {
          if (other.hp > 0 && Math.hypot(other.x - bx, other.z - bz) <= 1.65) {
            other.hp -= b.damage * 0.42;
            other.hitBounce = 0.7;
          }
        }
      }
    }

    // 既存弾種コアの連鎖放電
    if (b.chainCount > 0) {
      let chains = b.chainCount;
      for (const other of encounterSystem.enemies) {
        if (other.id === enemy.id || chains <= 0) continue;
        if (
          Math.abs(other.x - enemy.x) <= 2.4 &&
          Math.hypot(other.x - enemy.x, other.z - enemy.z) <= 2.6
        ) {
          other.hp -= b.damage * 0.45;
          other.hitFlash = 0.8;
          chains--;
        }
      }
    }

    // スキル1: チェーンライトニング（周囲3〜5体へギザギザ青白電撃アーク連鎖＋痺れ）
    const chainSkillLv = upgrades.state.rogueSkills.chain_lightning ?? 0;
    if (chainSkillLv > 0 && !b.isSplitChild) {
      this.chainHitCounter += 1;
      const triggerEvery = chainSkillLv >= 2 ? 2 : 3;
      if (this.chainHitCounter % triggerEvery === 0) {
        const maxTargets = Math.min(5, 2 + chainSkillLv);
        const candidates = encounterSystem.enemies
          .filter((o) => o.id !== enemy.id && o.hp > 0)
          .map((o) => ({ e: o, dist: Math.hypot(o.x - enemy.x, o.z - enemy.z) }))
          .filter((item) => item.dist <= 8.5)
          .sort((a, c) => a.dist - c.dist)
          .slice(0, maxTargets);

        if (candidates.length > 0) {
          outcome.lightningTriggered = true;
          let prevPos = { x: enemy.x, y: enemy.y + 0.9, z: enemy.z };
          const chainDmg = b.damage * (0.65 + chainSkillLv * 0.14);
          for (const item of candidates) {
            const target = item.e;
            target.hp -= chainDmg;
            target.hitFlash = 1.0;
            target.slowTimer = Math.max(target.slowTimer, 0.95);
            target.slowRatio = Math.max(target.slowRatio, 0.45);
            const endPos = { x: target.x, y: target.y + 0.9, z: target.z };

            const pts: Array<{ x: number; y: number; z: number }> = [];
            for (let s = 0; s <= 4; s++) {
              const t = s / 4;
              const jag = s === 0 || s === 4 ? 0 : (rng.next() - 0.5) * 0.85;
              const jagY = s === 0 || s === 4 ? 0 : (rng.next() - 0.5) * 0.45;
              pts.push({
                x: prevPos.x + (endPos.x - prevPos.x) * t + jag,
                y: prevPos.y + (endPos.y - prevPos.y) * t + jagY,
                z: prevPos.z + (endPos.z - prevPos.z) * t + jag * 0.35,
              });
            }
            outcome.lightningArcs.push({ points: pts, color: '#7dd3fc' });
            outcome.particleBursts.push({
              x: endPos.x,
              y: endPos.y,
              z: endPos.z,
              color: '#38bdf8',
              count: 4,
              speed: 5.5,
            });
            prevPos = endPos;
          }
        }
      }
    }

    // 既存弾種コアの分裂弾
    if (b.hasSplit && !b.isSplitChild) {
      for (const dir of [-1, 1]) {
        this.pushBullet({
          ...b,
          x: enemy.x + dir * 0.3,
          z: enemy.z - 0.3,
          vx: dir * 10,
          vz: -26,
          damage: b.damage * 0.45,
          remainingRange: 10,
          pierceLeft: 0,
          hitIds: new Set([enemy.id]),
          scale: 0.65,
          isSplitChild: true,
        });
      }
    }

    // スキル4: スプリット・リコシェ（命中時に2〜3方向へ高速分裂跳弾）
    const ricochetLv = upgrades.state.rogueSkills.split_ricochet ?? 0;
    if (ricochetLv > 0 && !b.isSplitChild && this.ricochetSpawnedThisFrame < 12) {
      const splitCount = ricochetLv >= 2 ? 3 : 2;
      const nearby = encounterSystem.enemies
        .filter((o) => o.id !== enemy.id && o.hp > 0)
        .map((o) => ({ e: o, d: Math.hypot(o.x - enemy.x, o.z - enemy.z) }))
        .filter((x) => x.d <= 14)
        .sort((a, c) => a.d - c.d);
      const speed = 58;
      for (let i = 0; i < splitCount; i++) {
        this.ricochetSpawnedThisFrame++;
        const target = nearby[i]?.e;
        let vx = 0;
        let vz = -speed;
        if (target) {
          const dx = target.x - enemy.x;
          const dz = target.z - enemy.z;
          const len = Math.max(0.1, Math.hypot(dx, dz));
          vx = (dx / len) * speed;
          vz = (dz / len) * speed;
        } else {
          const angleDeg =
            splitCount === 2 ? (i === 0 ? -32 : 32) : i === 0 ? -42 : i === 1 ? 0 : 42;
          const rad = (angleDeg * Math.PI) / 180;
          vx = Math.sin(rad) * speed;
          vz = -Math.cos(rad) * speed;
        }
        this.pushBullet({
          ...b,
          x: enemy.x,
          y: 0.9,
          z: enemy.z,
          vx,
          vz,
          damage: b.damage * (0.48 + ricochetLv * 0.08),
          remainingRange: 18,
          maxRange: 18,
          pierceLeft: ricochetLv >= 4 ? 1 : 0,
          hitIds: new Set([enemy.id]),
          color: i % 2 === 0 ? '#4ade80' : '#f472b6',
          scale: 0.85,
          hitWidthMul: 1.0,
          isBeam: true,
          isSplitChild: true,
          boomerang: false,
          helixAmp: 0,
        });
      }
    }
  }

  private updateRogueSkills(
    dt: number,
    playerX: number,
    captainScaleMult: number,
    stats: ReturnType<CombatSystem['computeStats']>,
    upgrades: UpgradeSystem,
    encounterSystem: EncounterSystem,
    bossSystem: BossSystem,
    rng: SeededRandom,
    outcome: CombatUpdateOutcome
  ): void {
    const baseSkillDmg = 26 * (stats.damagePct / 100);

    // スキル2: ホーミング・マイクロミサイル一斉射（8連装）
    const missileLv = upgrades.state.rogueSkills.homing_missiles ?? 0;
    if (missileLv > 0) {
      this.missileSalvoTimer -= dt;
      const hasTarget = encounterSystem.enemies.length > 0 || bossSystem.activeBoss !== null;
      if (this.missileSalvoTimer <= 0 && hasTarget) {
        this.missileSalvoTimer = Math.max(2.0, 3.8 - (missileLv - 1) * 0.4);
        const count = 8 + Math.min(4, missileLv - 1);
        const missileDmg = baseSkillDmg * (1.25 + (missileLv - 1) * 0.25);
        for (let i = 0; i < count; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const spread = 5.5 + (i % 4) * 2.1;
          const poolTargets = encounterSystem.enemies.filter((e) => e.hp > 0);
          const pickEnemy =
            poolTargets.length > 0 ? poolTargets[i % poolTargets.length] : null;
          this.activeMissiles.push({
            x: playerX + side * 0.48 * captainScaleMult,
            y: 1.45 * captainScaleMult,
            z: 0.15,
            vx: side * spread + (rng.next() - 0.5) * 1.6,
            vy: 9.5 + (i % 3) * 1.8,
            vz: -7.5 - (i % 4) * 1.6,
            age: 0,
            damage: missileDmg,
            targetId: pickEnemy ? pickEnemy.id : null,
            targetBoss: !pickEnemy && bossSystem.activeBoss !== null,
            color: i % 2 === 0 ? '#fb923c' : '#fde047',
          });
        }
        outcome.missilesLaunched = count;
      }
    }

    // 飛行中ミサイル更新
    if (this.activeMissiles.length > 0) {
      const nextMissiles: ActiveHomingMissile[] = [];
      for (const m of this.activeMissiles) {
        m.age += dt;
        let tx = m.x;
        let ty = 0.8;
        let tz = m.z - 12;
        let hasValidTarget = false;

        if (m.targetId !== null) {
          const found = encounterSystem.enemies.find((e) => e.id === m.targetId && e.hp > 0);
          if (found) {
            tx = found.x;
            ty = found.y + 0.8;
            tz = found.z;
            hasValidTarget = true;
          }
        }
        if (!hasValidTarget && encounterSystem.enemies.length > 0) {
          let best = encounterSystem.enemies[0];
          let bestD = Infinity;
          for (const e of encounterSystem.enemies) {
            const d = Math.hypot(e.x - m.x, e.z - m.z);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          m.targetId = best.id;
          tx = best.x;
          ty = best.y + 0.8;
          tz = best.z;
          hasValidTarget = true;
        } else if (!hasValidTarget && bossSystem.activeBoss) {
          m.targetBoss = true;
          tx = bossSystem.activeBoss.x;
          ty = 1.6;
          tz = bossSystem.activeBoss.z;
          hasValidTarget = true;
        }

        if (m.age < 0.28) {
          // 打ち上げ上昇フェーズ
          m.vy -= 12 * dt;
        } else if (hasValidTarget) {
          const dx = tx - m.x;
          const dy = ty - m.y;
          const dz = tz - m.z;
          const len = Math.max(0.1, Math.hypot(dx, dy, dz));
          const speed = 38;
          const steer = 10.5 * dt;
          m.vx += ((dx / len) * speed - m.vx) * Math.min(1, steer);
          m.vy += ((dy / len) * speed - m.vy) * Math.min(1, steer);
          m.vz += ((dz / len) * speed - m.vz) * Math.min(1, steer);
        }

        m.x += m.vx * dt;
        m.y = Math.max(0.2, m.y + m.vy * dt);
        m.z += m.vz * dt;

        const hitDist = hasValidTarget ? Math.hypot(tx - m.x, ty - m.y, tz - m.z) : 999;
        if (hitDist <= 1.55 || (m.age >= 0.35 && m.y <= 0.35)) {
          // 着弾範囲爆発
          for (const e of encounterSystem.enemies) {
            if (Math.hypot(e.x - m.x, e.z - m.z) <= 2.4) {
              e.hp -= m.damage;
              e.hitFlash = 1.0;
              e.hitBounce = 0.8;
            }
          }
          if (bossSystem.activeBoss && Math.hypot(bossSystem.activeBoss.x - m.x, bossSystem.activeBoss.z - m.z) <= 4.2) {
            bossSystem.applyDamage(m.x, m.damage * 0.9, true);
          }
          outcome.particleBursts.push({
            x: m.x,
            y: Math.max(0.6, m.y),
            z: m.z,
            color: '#fb923c',
            count: 7,
            speed: 6.5,
          });
          outcome.shockwaves.push({
            x: m.x,
            z: m.z,
            color: '#fb923c',
            maxRadius: 2.2,
          });
          continue;
        }
        if (m.age < 3.2 && m.z > -75 && m.z < 10) {
          nextMissiles.push(m);
        }
      }
      this.activeMissiles = nextMissiles;
    }

    // スキル3: オービタル・レーザー（最高HP敵へ垂直レーザー＋多段ヒット＋クレーター）
    const orbitalLv = upgrades.state.rogueSkills.orbital_laser ?? 0;
    if (orbitalLv > 0) {
      this.orbitalLaserTimer -= dt;
      if (this.orbitalLaserTimer <= 0) {
        let targetPos: { x: number; z: number } | null = null;
        if (encounterSystem.enemies.length > 0) {
          let highest = encounterSystem.enemies[0];
          for (const e of encounterSystem.enemies) {
            if (e.z >= -48 && e.z <= -2 && e.hp > highest.hp) {
              highest = e;
            }
          }
          if (highest.z >= -48 && highest.z <= -2) {
            targetPos = { x: highest.x, z: highest.z };
          }
        }
        if (!targetPos && bossSystem.activeBoss) {
          targetPos = { x: bossSystem.activeBoss.x, z: bossSystem.activeBoss.z };
        }
        if (targetPos) {
          this.orbitalLaserTimer = Math.max(2.6, 4.8 - (orbitalLv - 1) * 0.5);
          this.activeOrbitalLasers.push({
            x: targetPos.x,
            z: targetPos.z,
            radius: 2.4 + (orbitalLv - 1) * 0.25,
            life: 0,
            maxLife: 0.85,
            tickTimer: 0,
            damagePerTick: baseSkillDmg * (1.1 + (orbitalLv - 1) * 0.28),
            color: '#e879f9',
          });
          outcome.orbitalLaserFired = true;
          outcome.shockwaves.push({
            x: targetPos.x,
            z: targetPos.z,
            color: '#e879f9',
            maxRadius: 3.0,
          });
        }
      }
    }

    if (this.activeOrbitalLasers.length > 0) {
      const nextLasers: ActiveOrbitalLaser[] = [];
      for (const laser of this.activeOrbitalLasers) {
        laser.life += dt;
        laser.tickTimer -= dt;
        if (laser.tickTimer <= 0) {
          laser.tickTimer = 0.17;
          for (const e of encounterSystem.enemies) {
            if (Math.hypot(e.x - laser.x, e.z - laser.z) <= laser.radius) {
              e.hp -= laser.damagePerTick;
              e.hitFlash = 1.0;
              e.hitBounce = 0.7;
            }
          }
          if (
            bossSystem.activeBoss &&
            Math.hypot(bossSystem.activeBoss.x - laser.x, bossSystem.activeBoss.z - laser.z) <=
              laser.radius + 2.2
          ) {
            bossSystem.applyDamage(laser.x, laser.damagePerTick * 0.9, true);
          }
          outcome.particleBursts.push({
            x: laser.x,
            y: 0.5,
            z: laser.z,
            color: '#f0abfc',
            count: 6,
            speed: 7.5,
          });
        }
        if (laser.life < laser.maxLife) {
          nextLasers.push(laser);
        }
      }
      this.activeOrbitalLasers = nextLasers;
    }
  }

  getHomingMissileSnapshots(): HomingMissileSnapshot[] {
    return this.activeMissiles.map((m) => ({
      x: m.x,
      y: m.y,
      z: m.z,
      vx: m.vx,
      vy: m.vy,
      vz: m.vz,
      color: m.color,
    }));
  }

  getOrbitalLaserSnapshots(): OrbitalLaserSnapshot[] {
    return this.activeOrbitalLasers.map((l) => ({
      x: l.x,
      z: l.z,
      radius: l.radius,
      intensity: Math.max(0, 1 - l.life / l.maxLife),
      color: l.color,
    }));
  }

  private updateAutonomousUnits(
    dt: number,
    playerX: number,
    stats: ReturnType<CombatSystem['computeStats']>,
    upgrades: UpgradeSystem,
    encounterSystem: EncounterSystem,
    bossSystem: BossSystem
  ): void {
    const baseDmg = 18 * (stats.damagePct / 100);

    const laneTargetLimit = Math.abs(playerX) <= 0.5 ? 1.5 : 2.4;
    const findSameLaneTargetX = (): number => {
      let best: ActiveEnemy | null = null;
      let bestZ = -Infinity;
      for (const e of encounterSystem.enemies) {
        if (Math.abs(e.x - playerX) <= laneTargetLimit && e.z > bestZ) {
          bestZ = e.z;
          best = e;
        }
      }
      if (best) return best.x;
      if (bossSystem.activeBoss && Math.abs(bossSystem.activeBoss.x - playerX) <= 3.5) {
        return bossSystem.activeBoss.x;
      }
      return playerX;
    };

    for (const subId of upgrades.state.subweaponIds) {
      const def = EQUIPMENT_MAP[subId];
      if (!def) continue;
      const lv = upgrades.state.equipmentLevels[subId] ?? 1;
      const cd = Math.max(0.25, (def.combatParams.cooldownSec ?? 1.0) * (1 - (lv - 1) * 0.06));
      const next = (this.subCooldowns.get(subId) ?? 0) - dt;
      if (next <= 0) {
        this.subCooldowns.set(subId, cd);
        const dmg = baseDmg * (def.combatParams.damageMul ?? 1.2) * stats.subDamageMul * (1 + (lv - 1) * 0.18);
        const targetX = findSameLaneTargetX();
        this.pushBullet({
          x: playerX + (subId === 'sub_twin_bits' ? (Math.random() < 0.5 ? -1 : 1) * 1.1 : 0),
          y: 1.35,
          z: -0.3,
          vx: (targetX - playerX) * 1.35,
          vz: -48,
          damage: dmg,
          remainingRange: 55,
          maxRange: 55,
          pierceLeft: def.combatParams.pierce ?? 0,
          color: def.accentColor,
          scale: 1.05,
          hitWidthMul: 1.0,
          dotDps: 0,
          isBeam: def.modelShape === 'sub_drill',
          aoeRadius: Math.min(2.4, def.combatParams.aoeRadius ?? 0),
          chainCount: def.combatParams.chainCount ?? 0,
          homing: 0.35,
          hasMolten: false,
          hasFrost: (def.combatParams.slowRatio ?? 0) > 0,
          hasSplit: false,
          isSplitChild: true,
          flightTime: 0,
        });
      } else {
        this.subCooldowns.set(subId, next);
      }
    }

    for (const sumId of upgrades.state.summonIds) {
      const def = EQUIPMENT_MAP[sumId];
      if (!def) continue;
      const lv = upgrades.state.equipmentLevels[sumId] ?? 1;
      const cd = Math.max(0.3, (def.combatParams.cooldownSec ?? 1.2) * (1 - (lv - 1) * 0.05));
      const next = (this.summonCooldowns.get(sumId) ?? 0) - dt;
      if (next <= 0) {
        this.summonCooldowns.set(sumId, cd);
        const dmg =
          baseDmg * (def.combatParams.damageMul ?? 1.5) * stats.summonDamageMul * (1 + (lv - 1) * 0.2);
        const targetX = findSameLaneTargetX();
        this.pushBullet({
          x: playerX,
          y: 1.5,
          z: -2.0,
          vx: (targetX - playerX) * 1.1,
          vz: -48,
          damage: dmg,
          remainingRange: 58,
          maxRange: 58,
          pierceLeft: 1,
          color: def.accentColor,
          scale: 1.2,
          hitWidthMul: 1.0,
          dotDps: 0,
          isBeam: sumId === 'summon_nebula_drones',
          aoeRadius: Math.min(2.6, def.combatParams.aoeRadius ?? 0),
          chainCount: def.combatParams.chainCount ?? 0,
          homing: 0.38,
          hasMolten: sumId === 'summon_flame_wyvern',
          hasFrost: sumId === 'summon_frost_guard',
          hasSplit: false,
          isSplitChild: true,
          spriteKind: 'summon_orb',
          flightTime: 0,
        });
      } else {
        this.summonCooldowns.set(sumId, next);
      }
    }
  }

  triggerAreaBombardment(
    damage: number,
    encounterSystem: EncounterSystem,
    bossSystem: BossSystem
  ): { kills: Array<{ side: LaneSide; isElite: boolean; score: number; support: number }>; bursts: ParticleBurstEvent[] } {
    const bursts: ParticleBurstEvent[] = [];
    const kills: Array<{ side: LaneSide; isElite: boolean; score: number; support: number }> = [];

    const alive: ActiveEnemy[] = [];
    for (const enemy of encounterSystem.enemies) {
      enemy.hp -= damage;
      enemy.hitFlash = 1.0;
      if (enemy.hp <= 0) {
        this.combo += 1;
        this.comboTimer = this.comboMaxDuration;
        encounterSystem.waveKills += 1;
        kills.push({
          side: enemy.x < 0 ? 'left' : 'right',
          isElite: enemy.isElite,
          score: Math.round(enemy.scoreValue * this.getComboMultiplier()),
          support: 0,
        });
        bursts.push({
          x: enemy.x,
          y: 1.0,
          z: enemy.z,
          color: '#fb923c',
          count: 14,
          speed: 8.5,
        });
      } else {
        alive.push(enemy);
      }
    }
    encounterSystem.enemies = alive;

    if (bossSystem.activeBoss) {
      const b = bossSystem.activeBoss;
      const isBroken = b.brokenTimer > 0 || b.parts.every((p) => p.destroyed);
      const bossBombDamage = isBroken
        ? Math.max(damage * 1.6, b.maxHp * 0.55)
        : damage * 1.4;
      bossSystem.applyDamage(b.x, bossBombDamage, true);
      bursts.push({
        x: b.x,
        y: 2.0,
        z: b.z,
        color: '#facc15',
        count: 28,
        speed: 11,
      });
    }

    return { kills, bursts };
  }

  private findNarrowAimYaw(
    originX: number,
    originZ: number,
    maxRange: number,
    encounterSystem: EncounterSystem,
    gateSystem: GateSystem,
    bossSystem: BossSystem
  ): number {
    // 前方狭い扇形（±16°以内、かつ自機と同レーン〜中央付近の敵・赤門のみ）へ狙いを向ける
    const isSameLane = (tx: number): boolean => {
      if (Math.abs(tx - originX) > 2.2) return false;
      if (originX < -0.5) return tx <= 0.6;
      if (originX > 0.5) return tx >= -0.6;
      return Math.abs(tx - originX) <= 1.5;
    };

    let bestTarget: { x: number; z: number } | null = null;
    let bestZ = -Infinity;

    for (const g of gateSystem.gates) {
      if (g.passed) continue;
      const canShoot =
        g.isNegative ||
        (g.countUpMode && g.value < g.maxInvertedValue) ||
        (g.visualType === 'jackpot' && (g.jackpotStep ?? 0) < 4);
      if (!canShoot) continue;
      if (g.z <= -0.8 && g.z >= -maxRange && isSameLane(g.x) && g.z > bestZ) {
        bestZ = g.z;
        bestTarget = { x: g.x, z: g.z };
      }
    }

    for (const e of encounterSystem.enemies) {
      if (e.z <= -0.8 && e.z >= -maxRange && isSameLane(e.x) && e.z > bestZ) {
        bestZ = e.z;
        bestTarget = { x: e.x, z: e.z };
      }
    }

    if (bossSystem.activeBoss) {
      const boss = bossSystem.activeBoss;
      if (boss.z <= -0.8 && boss.z >= -maxRange && boss.z > bestZ) {
        const candidates: number[] = [];
        if (boss.weakPoint) candidates.push(boss.weakPoint.x);
        for (const p of boss.parts) {
          if (!p.destroyed) candidates.push(boss.x + p.offsetX);
        }
        candidates.push(boss.x);
        for (const tx of candidates) {
          if (isSameLane(tx)) {
            bestZ = boss.z;
            bestTarget = { x: tx, z: boss.z };
            break;
          }
        }
      }
    }

    if (!bestTarget) return 0;
    const rawRad = Math.atan2(bestTarget.x - originX, Math.max(1.0, originZ - bestTarget.z));
    const maxNarrowRad = (16 * Math.PI) / 180; // ±16°上限
    return Math.max(-maxNarrowRad, Math.min(maxNarrowRad, rawRad));
  }

  private pushBullet(
    bullet: Omit<ActiveBullet, 'hitIds'> & { hitIds?: Set<number> }
  ): void {
    if (this.bullets.length >= this.maxBullets) {
      this.bullets.shift();
    }
    this.bullets.push({
      ...bullet,
      hitIds: bullet.hitIds ?? new Set<number>(),
    });
  }

  getBulletSnapshots(): BulletSnapshotItem[] {
    return this.bullets.map((b) => ({
      x: b.x,
      y: b.y,
      z: b.z,
      vx: b.vx,
      vz: b.vz,
      color: b.color,
      scale: b.scale,
      widthScale: b.hitWidthMul > 1 ? b.hitWidthMul : undefined,
      isBeam: b.isBeam,
      spriteKind: b.spriteKind,
      spinAngle: b.spinAngle,
    }));
  }

  getOrbitBladeSnapshots(): Array<{
    x: number;
    y: number;
    z: number;
    angle: number;
    scale: number;
    awakened: boolean;
  }> {
    return this.activeOrbitBlades;
  }

  getFirePoolSnapshots(): Array<{
    x: number;
    z: number;
    radius: number;
    intensity: number;
  }> {
    return this.activeFirePools.map((p) => ({
      x: p.x,
      z: p.z,
      radius: p.radius,
      intensity: Math.max(0, Math.min(1, p.ttl / Math.max(0.1, p.maxTtl))),
    }));
  }

  getLightningStrikeSnapshots(): Array<{
    x: number;
    z: number;
    intensity: number;
  }> {
    return this.activeLightningStrikes.map((s) => ({
      x: s.x,
      z: s.z,
      intensity: Math.max(0, Math.min(1, s.ttl / Math.max(0.1, s.maxTtl))),
    }));
  }
}
