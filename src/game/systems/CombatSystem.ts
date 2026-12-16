import { EQUIPMENT_MAP } from '../data/equipment';
import type {
  BulletSnapshotItem,
  FloatingTextEvent,
  HitCrossEvent,
  LaneSide,
  ParticleBurstEvent,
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
  killedPositions: Array<{ x: number; z: number; isElite: boolean; isBarrel: boolean }>;
  healFromMedic: number;
  armorFromRegen: number;
}

export class CombatSystem {
  readonly maxBullets = 420;

  bullets: ActiveBullet[] = [];
  soldiersCount = 0;
  private fireCooldown = 0;
  private soldierStaggerTimer = 0;
  private soldierFireCursor = 0;
  private subCooldowns = new Map<string, number>();
  private summonCooldowns = new Map<string, number>();

  combo = 0;
  comboTimer = 0;
  readonly comboMaxDuration = 4.2;

  private medicTimer = 0;
  private armorRegenTimer = 0;
  private fusionIndex = 0;
  lastAimYaw = 0;

  reset(soldiersCount = 0): void {
    this.bullets = [];
    this.soldiersCount = Math.max(0, soldiersCount);
    this.fireCooldown = 0;
    this.soldierStaggerTimer = 0;
    this.soldierFireCursor = 0;
    this.subCooldowns.clear();
    this.summonCooldowns.clear();
    this.combo = 0;
    this.comboTimer = 0;
    this.medicTimer = 0;
    this.armorRegenTimer = 0;
    this.lastAimYaw = 0;
  }

  addSoldiers(delta: number): void {
    this.soldiersCount = Math.max(0, this.soldiersCount + delta);
  }

  getSoldierRank(): { rank: number; label: string } {
    if (this.soldiersCount <= 0) return { rank: 0, label: 'ソロ作戦' };
    if (this.soldiersCount < 10) return { rank: 0, label: 'ルーキー部隊' };
    if (this.soldiersCount < 50) return { rank: 1, label: 'ゴールド精鋭隊' };
    if (this.soldiersCount < 100) return { rank: 2, label: 'ヴァンガード軍団' };
    if (this.soldiersCount < 300) return { rank: 3, label: 'ミニメック軍団' };
    return { rank: 4, label: 'アルティメット艦隊' };
  }

  getVisualSquad(
    playerX: number,
    soldierTypeId: string
  ): Array<{ x: number; z: number; rank: number; typeId: string; tier: 'normal' | 'elite' | 'mech' }> {
    const total = this.soldiersCount;
    if (total <= 0) return [];

    const mechCount = Math.min(6, Math.floor(total / 100));
    const remAfterMech = total - mechCount * 100;
    const eliteCount = Math.min(12, Math.floor(remAfterMech / 10));
    const remNormal = remAfterMech % 10;
    const normalCount = Math.min(Math.max(0, 32 - mechCount - eliteCount), remNormal);

    const rank = this.getSoldierRank().rank;
    const list: Array<{
      x: number;
      z: number;
      rank: number;
      typeId: string;
      tier: 'normal' | 'elite' | 'mech';
    }> = [];

    // 兵士の密集横隊フォーメーション（自機すぐ後ろに横幅±1.15以内・1列4〜5人・sz = 0.95 + row * 0.65）
    const appendCompactRows = (
      startIndex: number,
      count: number,
      tier: 'normal' | 'elite' | 'mech'
    ): number => {
      const colsPerRow = tier === 'mech' ? 4 : 5;
      const colSpacing = tier === 'mech' ? 0.68 : 0.48;
      for (let i = 0; i < count; i++) {
        const slot = startIndex + i;
        const row = Math.floor(slot / colsPerRow);
        const col = slot % colsPerRow;
        const rowSize = Math.min(colsPerRow, count - (slot - startIndex - col));
        const offsetX = Math.max(-1.15, Math.min(1.15, (col - (rowSize - 1) / 2) * colSpacing));
        list.push({
          x: Math.max(-4.4, Math.min(4.4, playerX + offsetX)),
          z: 0.95 + row * 0.65,
          rank,
          typeId: soldierTypeId,
          tier,
        });
      }
      return Math.ceil((startIndex + count) / colsPerRow) * colsPerRow;
    };

    let rowCursor = 0;
    if (mechCount > 0) {
      for (let i = 0; i < mechCount; i++) {
        const row = Math.floor(i / 4);
        const col = i % 4;
        const rowSize = Math.min(4, mechCount - row * 4);
        const offsetX = Math.max(-1.15, Math.min(1.15, (col - (rowSize - 1) / 2) * 0.68));
        list.push({
          x: Math.max(-4.4, Math.min(4.4, playerX + offsetX)),
          z: 0.95 + row * 0.65,
          rank,
          typeId: soldierTypeId,
          tier: 'mech',
        });
      }
      rowCursor = Math.ceil(mechCount / 4) * 5;
    }

    if (eliteCount > 0) {
      for (let i = 0; i < eliteCount; i++) {
        const row = Math.floor(rowCursor / 5) + Math.floor(i / 5);
        const col = i % 5;
        const rowCount = Math.min(5, eliteCount - Math.floor(i / 5) * 5);
        const offsetX = Math.max(-1.15, Math.min(1.15, (col - (rowCount - 1) / 2) * 0.5));
        list.push({
          x: Math.max(-4.4, Math.min(4.4, playerX + offsetX)),
          z: 0.95 + row * 0.65,
          rank,
          typeId: soldierTypeId,
          tier: 'elite',
        });
      }
      rowCursor += Math.ceil(eliteCount / 5) * 5;
    }

    if (normalCount > 0) {
      const baseRow = Math.floor(rowCursor / 5);
      for (let i = 0; i < normalCount; i++) {
        const row = baseRow + Math.floor(i / 5);
        const col = i % 5;
        const rowCount = Math.min(5, normalCount - Math.floor(i / 5) * 5);
        const offsetX = Math.max(-1.15, Math.min(1.15, (col - (rowCount - 1) / 2) * 0.48));
        list.push({
          x: Math.max(-4.4, Math.min(4.4, playerX + offsetX)),
          z: 0.95 + row * 0.65,
          rank,
          typeId: soldierTypeId,
          tier: 'normal',
        });
      }
    }

    void appendCompactRows;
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

    let dmgMul =
      (params.baseDamagePct / 100) *
      (1 + params.bonusDamagePct / 100) *
      (leadDef?.combatParams.damageMul ?? 1.0) *
      (1 + (leadLv - 1) * 0.14);

    // 異種主武器融合ボーナス
    if (primaries.length > 1) {
      dmgMul *= 1 + (primaries.length - 1) * 0.12;
    }

    let fireRateMul =
      (1 + params.bonusFireRatePct / 100) *
      (leadDef?.combatParams.fireRateMul ?? 1.0) *
      (1 + (leadLv - 1) * 0.04);

    let range = 18 + params.bonusRange + (leadDef?.combatParams.rangeAdd ?? 0);
    let critChance = 0.05 + (leadDef?.combatParams.critBonus ?? 0);
    let damageReduceRatio = 0;
    let moveSpeedMul = 1.0;
    let dodgeGraceBonus = 0;
    let subDamageMul = 1.0;
    let summonDamageMul = 1.0;
    let supportChargeMul = 1.0;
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
    feverActive: boolean = false
  ): CombatUpdateOutcome {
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
      healFromMedic: 0,
      armorFromRegen: 0,
    };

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

    this.fireCooldown -= dt;
    const shotsPerSec = 5.3 * (stats.fireRatePct / 100);
    const baseUnitDamage = 14.5 * (stats.damagePct / 100);
    const bulletTypes = upgrades.state.bulletTypeIds;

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
      const rainbowPalette = ['#facc15', '#38bdf8', '#f472b6', '#4ade80'];
      const awakeScaleMul =
        awakeTier === 3 ? 1.35 : awakeTier === 2 ? 1.2 : awakeTier === 1 ? 1.1 : 1.0;
      const awakePierceAdd = awakeTier;
      const awakeAoeAdd = awakeTier >= 3 ? 1.4 : awakeTier >= 2 ? 0.8 : 0;

      const bulletColor = feverActive
        ? rainbowPalette[this.fusionIndex % rainbowPalette.length]
        : awakeTier >= 3
          ? rainbowPalette[this.fusionIndex % rainbowPalette.length]
          : awakeTier === 2
            ? '#facc15'
            : isCrit
              ? '#fb923c'
              : awakeTier === 1
                ? '#22d3ee'
                : activePrimaryId === 'primary_blue_falcon'
                  ? '#fde047'
                  : activeDef?.accentColor ?? '#fde047';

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
        this.pushBullet({
          x: playerX + offset,
          y: 0.88,
          z: -1.05,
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

    // 随伴兵士のスタガー連射弾幕（横隊位置から発射・火力0.20係数）
    if (this.soldiersCount > 0) {
      const activeShooters = Math.min(18, this.soldiersCount);
      const overflowMul = this.soldiersCount > 18 ? this.soldiersCount / 18 : 1.0;
      const poolBusy = this.bullets.length >= 280;
      const poolMul = poolBusy ? 1.5 : 1.0;
      const compMul = overflowMul * poolMul;

      const volleyCycle = 1 / Math.max(1.2, shotsPerSec);
      const staggerInterval = Math.max(0.022, (volleyCycle / activeShooters) * poolMul);
      const soldierRankBonus = 1 + this.getSoldierRank().rank * 0.12;
      const mechSlots = Math.min(6, Math.floor(this.soldiersCount / 100));
      const eliteSlots = Math.min(12, Math.floor(this.soldiersCount / 10));

      const baseSoldierColor = bulletTypes.includes('bullet_overload')
        ? '#fb923c'
        : bulletTypes.includes('bullet_molten')
          ? '#fb923c'
          : bulletTypes.includes('bullet_frost')
            ? '#67e8f9'
            : bulletTypes.includes('bullet_chain')
              ? '#c084fc'
              : bulletTypes.includes('bullet_phase')
                ? '#38bdf8'
                : bulletTypes.includes('bullet_split')
                  ? '#4ade80'
                  : '#fde047';

      this.soldierStaggerTimer = Math.max(
        -staggerInterval * 3,
        this.soldierStaggerTimer - dt
      );
      let firedThisFrame = 0;
      while (this.soldierStaggerTimer <= 0 && firedThisFrame < 4) {
        this.soldierStaggerTimer += staggerInterval;
        firedThisFrame++;
        const idx = this.soldierFireCursor++ % activeShooters;
        const isMechShot = idx < mechSlots;
        const isEliteShot = !isMechShot && idx < eliteSlots;

        const row = Math.floor(idx / 5);
        const col = idx % 5;
        const offsetX = Math.max(-1.12, Math.min(1.12, (col - 2) * 0.52));
        const sx = Math.max(-4.5, Math.min(4.5, playerX + offsetX));
        const sz = 0.95 + row * 0.65 - 0.55;
        const jitter = (rng.next() - 0.5) * 0.04;
        const shotAngle = baseAimRad * 0.8 + jitter;

        const basePierce =
          (bulletTypes.includes('bullet_phase') ? 1 : 0) +
          (isMechShot ? 2 : isEliteShot ? 1 : 0) +
          (compMul >= 3 ? 1 : 0);
        const shotColor = feverActive
          ? '#facc15'
          : isMechShot
            ? '#38bdf8'
            : isEliteShot
              ? '#facc15'
              : baseSoldierColor;
        const shotScale =
          (isMechShot ? 1.25 : isEliteShot ? 1.0 : 0.78) *
          Math.min(1.3, 1 + Math.max(0, compMul - 1) * 0.06);

        this.pushBullet({
          x: sx,
          y: isMechShot ? 0.92 : 0.74,
          z: sz,
          vx: Math.sin(shotAngle) * 78,
          vz: -Math.cos(shotAngle) * 78,
          damage:
            baseUnitDamage *
            0.2 *
            soldierRankBonus *
            compMul *
            (isMechShot ? 1.35 : isEliteShot ? 1.15 : 1.0),
          remainingRange: stats.rangeValue + 22,
          maxRange: stats.rangeValue + 22,
          pierceLeft: feverActive ? Math.max(basePierce, 99) : basePierce,
          color: shotColor,
          scale: shotScale,
          hitWidthMul: isMechShot ? 1.2 : 1.0,
          dotDps: bulletTypes.includes('bullet_molten') ? 16 : 0,
          isBeam: isMechShot || isEliteShot,
          aoeRadius: isMechShot ? 1.2 : 0,
          chainCount: bulletTypes.includes('bullet_chain') ? 1 : 0,
          homing: 0,
          hasMolten: bulletTypes.includes('bullet_molten'),
          hasFrost: bulletTypes.includes('bullet_frost'),
          hasSplit: false,
          isSplitChild: false,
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

    // 弾丸移動とヒット判定
    const survivingBullets: ActiveBullet[] = [];
    for (const b of this.bullets) {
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

      const stepX = b.vx * dt;
      const stepZ = b.vz * dt;
      b.x += stepX;
      b.z += stepZ;
      b.remainingRange -= Math.hypot(stepX, stepZ);

      if (b.remainingRange <= 0 || b.z < -78 || b.z > 4 || Math.abs(b.x) > 7.5) {
        continue;
      }

      let consumed = false;

      // 手前（Zが大きい側）から順にゲート・ボス・敵の当たり判定を解決
      let hitGate: (typeof gateSystem.gates)[number] | null = null;
      for (const gate of gateSystem.gates) {
        const canShootGate =
          gate.isNegative ||
          (gate.countUpMode && gate.value < gate.maxInvertedValue) ||
          (gate.visualType === 'jackpot' && (gate.jackpotStep ?? 0) < 4);
        if (
          canShootGate &&
          Math.abs(b.z - gate.z) <= 1.15 &&
          Math.abs(b.x - gate.x) <= gate.width * 0.48
        ) {
          if (!hitGate || gate.z > hitGate.z) {
            hitGate = gate;
          }
        }
      }

      const activeBoss = bossSystem.activeBoss;
      const bossInRange =
        activeBoss &&
        Math.abs(b.z - activeBoss.z) <= 2.4 &&
        Math.abs(b.x - activeBoss.x) <= 4.0
          ? activeBoss
          : null;

      let hitEnemies: ActiveEnemy[] | null = null;
      for (const enemy of encounterSystem.enemies) {
        if (b.hitIds.has(enemy.id)) continue;
        if (
          Math.abs(b.z - enemy.z) <= 1.15 * enemy.scale &&
          Math.abs(b.x - enemy.x) <= 0.85 * enemy.scale * b.hitWidthMul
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
              b.damage,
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
              if (res.partBroken) outcome.bossPartsBroken.push(res.partBroken);
              if (b.isCrit && outcome.floatingTexts.length < 6) {
                outcome.floatingTexts.push({
                  x: b.x,
                  y: 2.1,
                  z: boss.z + 1.1,
                  text: `${Math.round(b.damage)}!`,
                  color: '#fb7185',
                  scale: 1.2,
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
          this.applyHitToEnemy(enemy, b, encounterSystem, outcome);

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

    // 撃破回収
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
        });
        if (enemy.isElite && outcome.floatingTexts.length < 8) {
          outcome.floatingTexts.push({
            x: enemy.x,
            y: 1.85,
            z: enemy.z,
            text: `ELITE +${killScore}`,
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
    encounterSystem.enemies = aliveEnemies;
    this.bullets = survivingBullets;

    return outcome;
  }

  private applyHitToEnemy(
    enemy: ActiveEnemy,
    b: ActiveBullet,
    encounterSystem: EncounterSystem,
    outcome: CombatUpdateOutcome
  ): void {
    const shieldMul = enemy.shielded ? 0.35 : 1.0;
    const dealt = b.damage * shieldMul;
    enemy.hp -= dealt;
    enemy.hitFlash = 1.0;
    enemy.hitBounce = 1.0;

    if (enemy.kind !== 'barricade') {
      const kb =
        (b.isBeam ? 0.1 : 0.12) *
        (enemy.isElite || enemy.kind === 'miniboss' || enemy.kind === 'shadow' ? 0.35 : 1.0);
      enemy.z = Math.max(-68, enemy.z - kb);
    }

    if (b.isCrit && outcome.floatingTexts.length < 6) {
      outcome.floatingTexts.push({
        x: enemy.x + (Math.abs(b.x - enemy.x) < 0.1 ? 0 : (b.x - enemy.x) * 0.4),
        y: enemy.y + 1.5 * enemy.scale,
        z: enemy.z,
        text: `${Math.round(dealt)}!`,
        color: '#fb7185',
        scale: 1.15,
      });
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
      count: 4,
      speed: 4.5,
    });
    if (outcome.hitCrosses.length < 10) {
      outcome.hitCrosses.push({
        x: b.x,
        y: 0.95,
        z: enemy.z,
        color: '#fde047',
      });
    }

    // 範囲爆風（同レーン優先・半径2.8以内）
    if (b.aoeRadius > 0) {
      const cappedAoe = Math.min(2.8, b.aoeRadius);
      for (const other of encounterSystem.enemies) {
        if (other.id === enemy.id) continue;
        if (Math.hypot(other.x - enemy.x, other.z - enemy.z) <= cappedAoe) {
          other.hp -= b.damage * 0.55;
          other.hitFlash = 0.8;
        }
      }
    }

    // 連鎖電撃（同レーン優先・半径2.6以内）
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

    // 分裂弾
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
      bossSystem.applyDamage(bossSystem.activeBoss.x, damage * 1.4, true);
      bursts.push({
        x: bossSystem.activeBoss.x,
        y: 2.0,
        z: bossSystem.activeBoss.z,
        color: '#facc15',
        count: 24,
        speed: 10,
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
    }));
  }
}
