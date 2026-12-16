import { EQUIPMENT_MAP } from '../data/equipment';
import type {
  BulletSnapshotItem,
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
  flightTime: number;
}

export interface CombatUpdateOutcome {
  shotsFired: number;
  hits: number;
  kills: Array<{ side: LaneSide; isElite: boolean; score: number; support: number }>;
  gatesInverted: number;
  bossPartsBroken: string[];
  particleBursts: ParticleBurstEvent[];
  shockwaves: ShockwaveEvent[];
  hitCrosses: HitCrossEvent[];
  healFromMedic: number;
  armorFromRegen: number;
}

export class CombatSystem {
  readonly maxBullets = 300;
  readonly maxSoldiers = 24;

  bullets: ActiveBullet[] = [];
  soldiersCount = 0;
  private fireCooldown = 0;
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
    this.soldiersCount = Math.max(0, Math.min(this.maxSoldiers, soldiersCount));
    this.fireCooldown = 0;
    this.subCooldowns.clear();
    this.summonCooldowns.clear();
    this.combo = 0;
    this.comboTimer = 0;
    this.medicTimer = 0;
    this.armorRegenTimer = 0;
    this.lastAimYaw = 0;
  }

  addSoldiers(delta: number): void {
    this.soldiersCount = Math.max(0, Math.min(this.maxSoldiers, this.soldiersCount + delta));
  }

  getSoldierRank(): { rank: number; label: string } {
    if (this.soldiersCount <= 0) return { rank: 0, label: 'ソロ作戦' };
    if (this.soldiersCount < 12) return { rank: 0, label: 'ルーキー Lv0' };
    if (this.soldiersCount < 24) return { rank: 1, label: 'スカウト Lv1' };
    return { rank: 2, label: 'ヴァンガード Lv2' };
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
    rng: SeededRandom
  ): CombatUpdateOutcome {
    const outcome: CombatUpdateOutcome = {
      shotsFired: 0,
      hits: 0,
      kills: [],
      gatesInverted: 0,
      bossPartsBroken: [],
      particleBursts: [],
      shockwaves: [],
      hitCrosses: [],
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

    // 主武器＋部隊斉射（前方±45°オートエイム）
    const aimTarget = this.findAutoAimTarget(
      playerX,
      -0.7,
      stats.rangeValue + 20,
      encounterSystem,
      gateSystem,
      bossSystem
    );
    const baseAimRad = aimTarget
      ? Math.max(
          -Math.PI / 4,
          Math.min(Math.PI / 4, Math.atan2(aimTarget.x - playerX, Math.max(1.0, -0.7 - aimTarget.z)))
        )
      : 0;
    this.lastAimYaw = baseAimRad;

    this.fireCooldown -= dt;
    const shotsPerSec = 5.3 * (stats.fireRatePct / 100);
    if (this.fireCooldown <= 0) {
      this.fireCooldown = 1 / Math.max(1.2, shotsPerSec);
      const primaries = upgrades.state.primaryWeaponIds;
      const activePrimaryId = primaries[this.fusionIndex % primaries.length] ?? 'primary_blue_falcon';
      this.fusionIndex++;
      const activeDef = EQUIPMENT_MAP[activePrimaryId];

      const baseUnitDamage = 14.5 * (stats.damagePct / 100);
      const isCrit = rng.next() < stats.critChance;
      const critMul = isCrit ? 1.8 : 1.0;
      const bulletTypes = upgrades.state.bulletTypeIds;

      const count = stats.bulletsPerShot;
      const spreadDeg = activeDef?.combatParams.spreadDeg ?? 4;
      const bulletColor = isCrit
        ? '#fb7185'
        : activePrimaryId === 'primary_blue_falcon'
          ? '#fde047'
          : activeDef?.accentColor ?? '#fde047';
      const maxRange = stats.rangeValue + 24;
      const hitWidthMul = activeDef?.combatParams.hitWidthMul ?? 1.0;
      const dotDps = activeDef?.combatParams.dotDps ?? 0;

      for (let i = 0; i < count; i++) {
        const offset = count === 1 ? 0 : (i - (count - 1) / 2) * 0.28;
        const spreadOffset =
          count === 1
            ? ((rng.next() - 0.5) * spreadDeg * Math.PI) / 180
            : (((i - (count - 1) / 2) * Math.max(4, spreadDeg * 0.45)) * Math.PI) / 180;
        const angleRad = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, baseAimRad + spreadOffset));
        const speed = activeDef?.modelShape === 'sniper' ? 72 : 54;
        this.pushBullet({
          x: playerX + offset,
          y: 0.78,
          z: -0.7,
          vx: Math.sin(angleRad) * speed,
          vz: -Math.cos(angleRad) * speed,
          damage: baseUnitDamage * critMul,
          remainingRange: maxRange,
          maxRange,
          pierceLeft:
            (activeDef?.combatParams.pierce ?? 0) +
            (bulletTypes.includes('bullet_phase') ? 2 : 0),
          color: bulletColor,
          scale: isCrit ? 1.35 : 1.0,
          hitWidthMul,
          dotDps,
          isBeam:
            activeDef?.modelShape === 'beam' ||
            activeDef?.modelShape === 'railgun' ||
            activeDef?.modelShape === 'sniper' ||
            activeDef?.modelShape === 'helix',
          aoeRadius:
            (activeDef?.combatParams.aoeRadius ?? 0) +
            (isCrit && bulletTypes.includes('bullet_overload') ? 1.5 : 0),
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
          flightTime: 0,
        });
      }

      // 随伴兵士の射撃（最大24名、ターゲット方向へ自動追従）
      const soldierVolleys =
        this.soldiersCount === 0
          ? 0
          : Math.min(10, Math.max(1, Math.ceil(this.soldiersCount * 0.45)));
      const soldierRankBonus = 1 + this.getSoldierRank().rank * 0.25;
      for (let s = 0; s < soldierVolleys; s++) {
        const sx = playerX + ((s % 4) - 1.5) * 0.48;
        const sz = 0.75 + Math.floor(s / 4) * 0.62;
        const solAimRad = aimTarget
          ? Math.max(
              -Math.PI / 4,
              Math.min(
                Math.PI / 4,
                Math.atan2(aimTarget.x - sx, Math.max(1.0, sz - 0.5 - aimTarget.z))
              )
            )
          : baseAimRad;
        this.pushBullet({
          x: sx,
          y: 0.65,
          z: sz - 0.5,
          vx: Math.sin(solAimRad) * 50,
          vz: -Math.cos(solAimRad) * 50,
          damage: baseUnitDamage * 0.36 * soldierRankBonus,
          remainingRange: stats.rangeValue + 22,
          maxRange: stats.rangeValue + 22,
          pierceLeft: 0,
          color: '#fef08a',
          scale: 0.75,
          hitWidthMul: 1.0,
          dotDps: 0,
          isBeam: false,
          aoeRadius: 0,
          chainCount: 0,
          homing: 0,
          hasMolten: false,
          hasFrost: false,
          hasSplit: false,
          isSplitChild: false,
          flightTime: 0,
        });
      }
      outcome.shotsFired++;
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

      // 簡易ホーミング（最近接敵へ誘導）
      if (b.homing > 0 && encounterSystem.enemies.length > 0) {
        let nearest = encounterSystem.enemies[0];
        let bestDist = Infinity;
        for (const e of encounterSystem.enemies) {
          const d = (e.x - b.x) * (e.x - b.x) + (e.z - b.z) * (e.z - b.z);
          if (d < bestDist) {
            bestDist = d;
            nearest = e;
          }
        }
        const dx = nearest.x - b.x;
        b.vx += Math.sign(dx) * 38 * b.homing * dt;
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

      // 1) 赤ゲート＆カウントアップゲートへのヒット判定
      for (const gate of gateSystem.gates) {
        const canShootGate =
          gate.isNegative ||
          (gate.countUpMode && gate.value < gate.maxInvertedValue);
        if (
          canShootGate &&
          Math.abs(b.z - gate.z) <= 1.15 &&
          Math.abs(b.x - gate.x) <= gate.width * 0.48
        ) {
          const inverted = gateSystem.applyBulletHitToGate(gate, b.damage, gateInvertSpeedMul);
          outcome.hits++;
          outcome.particleBursts.push({
            x: b.x,
            y: 1.4,
            z: gate.z,
            color: inverted || !gate.isNegative ? '#38bdf8' : '#f87171',
            count: inverted ? 16 : 3,
            speed: inverted ? 8 : 4,
          });
          if (inverted) {
            outcome.gatesInverted++;
            outcome.shockwaves.push({
              x: gate.x,
              z: gate.z,
              color: '#38bdf8',
              maxRadius: 3.0,
            });
          }
          consumed = true;
          break;
        }
      }
      if (consumed) continue;

      // 2) ボスへのヒット判定
      if (bossSystem.activeBoss) {
        const boss = bossSystem.activeBoss;
        if (Math.abs(b.z - boss.z) <= 2.4 && Math.abs(b.x - boss.x) <= 4.0) {
          const res = bossSystem.applyDamage(b.x, b.damage, b.aoeRadius > 0);
          if (res.hit) {
            outcome.hits++;
            if (res.partBroken) outcome.bossPartsBroken.push(res.partBroken);
            outcome.particleBursts.push({
              x: b.x,
              y: 1.5,
              z: boss.z + 1.2,
              color: res.partBroken ? '#facc15' : '#fb923c',
              count: res.partBroken ? 18 : 4,
              speed: res.partBroken ? 9 : 4,
            });
            consumed = true;
          }
        }
      }
      if (consumed) continue;

      // 3) 一般敵へのヒット判定
      for (const enemy of encounterSystem.enemies) {
        if (b.hitIds.has(enemy.id)) continue;
        if (
          Math.abs(b.z - enemy.z) <= 1.15 * enemy.scale &&
          Math.abs(b.x - enemy.x) <= 0.85 * enemy.scale * b.hitWidthMul
        ) {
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

    // 撃破回収
    const aliveEnemies: ActiveEnemy[] = [];
    for (const enemy of encounterSystem.enemies) {
      if (enemy.hp <= 0) {
        const side: LaneSide = enemy.x < 0 ? 'left' : 'right';
        this.combo += 1;
        this.comboTimer = this.comboMaxDuration;
        encounterSystem.waveKills += 1;
        outcome.kills.push({
          side,
          isElite: enemy.isElite,
          score: Math.round(enemy.scoreValue * this.getComboMultiplier()),
          support: enemy.supportValue,
        });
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
    enemy.hp -= b.damage * shieldMul;
    enemy.hitFlash = 1.0;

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

    // 範囲爆風
    if (b.aoeRadius > 0) {
      for (const other of encounterSystem.enemies) {
        if (other.id === enemy.id) continue;
        if (Math.hypot(other.x - enemy.x, other.z - enemy.z) <= b.aoeRadius) {
          other.hp -= b.damage * 0.55;
          other.hitFlash = 0.8;
        }
      }
    }

    // 連鎖電撃
    if (b.chainCount > 0) {
      let chains = b.chainCount;
      for (const other of encounterSystem.enemies) {
        if (other.id === enemy.id || chains <= 0) continue;
        if (Math.hypot(other.x - enemy.x, other.z - enemy.z) <= 5.0) {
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

    for (const subId of upgrades.state.subweaponIds) {
      const def = EQUIPMENT_MAP[subId];
      if (!def) continue;
      const lv = upgrades.state.equipmentLevels[subId] ?? 1;
      const cd = Math.max(0.25, (def.combatParams.cooldownSec ?? 1.0) * (1 - (lv - 1) * 0.06));
      const next = (this.subCooldowns.get(subId) ?? 0) - dt;
      if (next <= 0) {
        this.subCooldowns.set(subId, cd);
        const dmg = baseDmg * (def.combatParams.damageMul ?? 1.2) * stats.subDamageMul * (1 + (lv - 1) * 0.18);
        const targetX = encounterSystem.enemies[0]?.x ?? bossSystem.activeBoss?.x ?? playerX;
        this.pushBullet({
          x: playerX + (subId === 'sub_twin_bits' ? (Math.random() < 0.5 ? -1 : 1) * 1.1 : 0),
          y: 1.35,
          z: -0.3,
          vx: (targetX - playerX) * 1.5,
          vz: -36,
          damage: dmg,
          remainingRange: 55,
          maxRange: 55,
          pierceLeft: def.combatParams.pierce ?? 0,
          color: def.accentColor,
          scale: 1.15,
          hitWidthMul: 1.0,
          dotDps: 0,
          isBeam: def.modelShape === 'sub_drill',
          aoeRadius: def.combatParams.aoeRadius ?? 0,
          chainCount: def.combatParams.chainCount ?? 0,
          homing: 0.6,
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
        this.pushBullet({
          x: playerX,
          y: 1.5,
          z: -2.0,
          vx: 0,
          vz: -38,
          damage: dmg,
          remainingRange: 58,
          maxRange: 58,
          pierceLeft: 1,
          color: def.accentColor,
          scale: 1.4,
          hitWidthMul: 1.0,
          dotDps: 0,
          isBeam: sumId === 'summon_nebula_drones',
          aoeRadius: def.combatParams.aoeRadius ?? 0,
          chainCount: def.combatParams.chainCount ?? 0,
          homing: 0.75,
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

  private findAutoAimTarget(
    originX: number,
    originZ: number,
    maxRange: number,
    encounterSystem: EncounterSystem,
    gateSystem: GateSystem,
    bossSystem: BossSystem
  ): { x: number; z: number } | null {
    // 1) 正面レーンの射撃可能な赤ゲート／カウントアップゲートを優先照準
    let bestGate: { x: number; z: number } | null = null;
    let bestGateZ = -Infinity;
    for (const g of gateSystem.gates) {
      if (g.passed) continue;
      const canShoot = g.isNegative || (g.countUpMode && g.value < g.maxInvertedValue);
      if (!canShoot) continue;
      if (g.z <= -1.0 && g.z >= -maxRange && Math.abs(g.x - originX) <= 2.25) {
        if (g.z > bestGateZ) {
          bestGateZ = g.z;
          bestGate = { x: g.x, z: g.z };
        }
      }
    }
    if (bestGate) return bestGate;

    // 2) ボス戦時は生存コアまたは弱点／本体を自動ロックオン
    if (bossSystem.activeBoss) {
      const boss = bossSystem.activeBoss;
      if (boss.weakPoint && Math.abs(boss.weakPoint.x - originX) <= 1.85) {
        return { x: boss.weakPoint.x, z: boss.weakPoint.z };
      }
      const aliveParts = boss.parts.filter((p) => !p.destroyed);
      if (aliveParts.length > 0) {
        let bestPartX = boss.x + aliveParts[0].offsetX;
        let bestDist = Math.abs(bestPartX - originX);
        for (let i = 1; i < aliveParts.length; i++) {
          const px = boss.x + aliveParts[i].offsetX;
          const d = Math.abs(px - originX);
          if (d < bestDist) {
            bestDist = d;
            bestPartX = px;
          }
        }
        return { x: bestPartX, z: boss.z };
      }
      return { x: boss.x, z: boss.z };
    }

    // 3) 前方 ±45° 扇状範囲から最寄りの敵を自動追尾
    let bestEnemy: { x: number; z: number } | null = null;
    let bestDistSq = Infinity;
    for (const e of encounterSystem.enemies) {
      if (e.z > -0.5 || e.z < -maxRange) continue;
      const dx = e.x - originX;
      const fwdDist = originZ - e.z;
      if (fwdDist <= 0.2) continue;
      if (Math.abs(dx) > fwdDist * 1.02) continue; // ±45°以内
      const dSq = dx * dx + fwdDist * fwdDist;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestEnemy = { x: e.x, z: e.z };
      }
    }
    return bestEnemy;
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
