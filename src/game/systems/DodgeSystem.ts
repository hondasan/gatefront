import type {
  EnemyBulletSnapshot,
  HazardPoolSnapshot,
  HazardSnapshotItem,
  LaneSide,
} from '../data/types';

export const TACTICAL_LANE_COUNT = 6;
export const TACTICAL_LANE_WIDTH = 1.55;
export const TACTICAL_RED_WIDTH = 1.48;

export function getTacticalLaneX(laneIndex: number): number {
  return -3.875 + laneIndex * TACTICAL_LANE_WIDTH;
}

export interface ActiveHazard {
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
  damage: number;
  countdown: number;
  maxCountdown: number;
  armorPiercing: boolean;
  isUltimate: boolean;
  playerWasInside: boolean;
  justDodgeChecked: boolean;
  side?: LaneSide;
  angle?: number;
  spawnPoolOnImpact?: 'fire' | 'poison' | 'ice';
}

export interface ActiveHazardPool {
  id: number;
  x: number;
  z: number;
  radius: number;
  poolKind: 'fire' | 'poison' | 'ice';
  ttl: number;
  maxTtl: number;
  tickTimer: number;
  damagePerTick: number;
}

export interface ActiveEnemyBullet {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  armorPiercing: boolean;
  kind: 'firearrow' | 'fireball' | 'ice' | 'wind';
  homing: number;
  nearMissChecked: boolean;
}

export interface DodgeUpdateResult {
  justDodges: number;
  normalDodges: number;
  overdriveTriggered: boolean;
  damageTaken: number;
  armorBroken: number;
  wasHit: boolean;
  hitByUltimate: boolean;
  inIceSlow: boolean;
  safeGuideText: string | null;
  impacts: Array<{
    x: number;
    z: number;
    width: number;
    length: number;
    kind:
      | 'red_rect'
      | 'red_circle'
      | 'ultimate'
      | 'charge_lane'
      | 'slash_cross'
      | 'hazard_pool';
    isUltimate: boolean;
  }>;
}

export class DodgeSystem {
  readonly playerHitRadius = 0.36;
  readonly baseJustDodgeWindow = 0.48;

  hazards: ActiveHazard[] = [];
  hazardPools: ActiveHazardPool[] = [];
  enemyBullets: ActiveEnemyBullet[] = [];
  private nextHazardId = 1;

  dodgeStreak = 0;
  overdriveTimer = 0;
  recentHitTimer = 0;
  recentHitStacks = 0;

  spawnRectHazard(params: {
    x: number;
    z?: number;
    width: number;
    length: number;
    damage: number;
    countdown: number;
    armorPiercing?: boolean;
    isUltimate?: boolean;
    side?: LaneSide;
    withSafeLane?: boolean;
    kind?: 'red_rect' | 'ultimate' | 'charge_lane' | 'slash_cross';
    angle?: number;
    spawnPoolOnImpact?: 'fire' | 'poison' | 'ice';
  }): number {
    const id = this.nextHazardId++;
    const resolvedKind = params.kind ?? (params.isUltimate ? 'ultimate' : 'red_rect');
    this.hazards.push({
      id,
      kind: resolvedKind,
      x: params.x,
      z: params.z ?? 0,
      width: params.width,
      length: params.length,
      damage: params.damage,
      countdown: params.countdown,
      maxCountdown: params.countdown,
      armorPiercing: Boolean(params.armorPiercing || params.isUltimate),
      isUltimate: Boolean(params.isUltimate),
      playerWasInside: false,
      justDodgeChecked: false,
      side: params.side,
      angle: params.angle,
      spawnPoolOnImpact: params.spawnPoolOnImpact,
    });

    const shouldSpawnSafe =
      params.withSafeLane ??
      (resolvedKind !== 'charge_lane' &&
        resolvedKind !== 'slash_cross' &&
        Math.abs(params.x) >= 0.8 &&
        params.width >= 3.0);
    if (shouldSpawnSafe) {
      const safeX = params.x < 0 ? (params.isUltimate ? 3.2 : 2.4) : params.isUltimate ? -3.2 : -2.4;
      const safeW = params.isUltimate ? 2.6 : 4.2;
      this.hazards.push({
        id: this.nextHazardId++,
        kind: 'safe_lane',
        x: safeX,
        z: params.z ?? 0,
        width: safeW,
        length: params.length,
        damage: 0,
        countdown: params.countdown,
        maxCountdown: params.countdown,
        armorPiercing: false,
        isUltimate: false,
        playerWasInside: false,
        justDodgeChecked: false,
        side: safeX < 0 ? 'left' : 'right',
      });
    }
    return id;
  }

  spawnCircleHazard(params: {
    x: number;
    z?: number;
    radius: number;
    damage: number;
    countdown: number;
    armorPiercing?: boolean;
    spawnPoolOnImpact?: 'fire' | 'poison' | 'ice';
  }): number {
    const id = this.nextHazardId++;
    this.hazards.push({
      id,
      kind: 'red_circle',
      x: params.x,
      z: params.z ?? 0,
      width: params.radius * 2,
      length: params.radius * 2,
      damage: params.damage,
      countdown: params.countdown,
      maxCountdown: params.countdown,
      armorPiercing: Boolean(params.armorPiercing),
      isUltimate: false,
      playerWasInside: false,
      justDodgeChecked: false,
      spawnPoolOnImpact: params.spawnPoolOnImpact,
    });
    return id;
  }

  spawnHazardPool(params: {
    x: number;
    z?: number;
    radius?: number;
    poolKind: 'fire' | 'poison' | 'ice';
    duration?: number;
    damagePerTick?: number;
  }): void {
    if (this.hazardPools.length >= 10) {
      this.hazardPools.shift();
    }
    const duration = params.duration ?? 3.8;
    this.hazardPools.push({
      id: this.nextHazardId++,
      x: Math.max(-4.3, Math.min(4.3, params.x)),
      z: params.z ?? 0,
      radius: params.radius ?? 1.45,
      poolKind: params.poolKind,
      ttl: duration,
      maxTtl: duration,
      tickTimer: 0.15,
      damagePerTick: params.damagePerTick ?? 7,
    });
  }

  spawnEnemyBullet(params: {
    x: number;
    y?: number;
    z: number;
    vx: number;
    vz: number;
    radius?: number;
    damage?: number;
    armorPiercing?: boolean;
    kind: 'firearrow' | 'fireball' | 'ice' | 'wind';
    homing?: number;
  }): void {
    if (this.enemyBullets.length >= 64) {
      this.enemyBullets.shift();
    }
    this.enemyBullets.push({
      id: this.nextHazardId++,
      x: params.x,
      y: params.y ?? 0.9,
      z: params.z,
      vx: params.vx,
      vz: params.vz,
      radius: params.radius ?? 0.34,
      damage: params.damage ?? 12,
      armorPiercing: Boolean(params.armorPiercing),
      kind: params.kind,
      homing: params.homing ?? 0,
      nearMissChecked: false,
    });
  }

  spawnSafeLane(params: {
    x: number;
    z?: number;
    width: number;
    length: number;
    countdown: number;
    side?: LaneSide;
  }): number {
    const id = this.nextHazardId++;
    this.hazards.push({
      id,
      kind: 'safe_lane',
      x: params.x,
      z: params.z ?? 0,
      width: params.width,
      length: params.length,
      damage: 0,
      countdown: params.countdown,
      maxCountdown: params.countdown,
      armorPiercing: false,
      isUltimate: false,
      playerWasInside: false,
      justDodgeChecked: false,
      side: params.side ?? (params.x < 0 ? 'left' : 'right'),
    });
    return id;
  }

  spawnPremonitionLine(x: number, width: number, duration: number): void {
    const id = this.nextHazardId++;
    this.hazards.push({
      id,
      kind: 'premonition_line',
      x,
      z: 0,
      width,
      length: 14,
      damage: 0,
      countdown: duration,
      maxCountdown: duration,
      armorPiercing: false,
      isUltimate: false,
      playerWasInside: false,
      justDodgeChecked: false,
    });
  }

  getEscapeDirection(playerX: number, h: ActiveHazard): -1 | 1 {
    let nearestSafeX: number | null = null;
    let bestDist = Infinity;
    for (const s of this.hazards) {
      if (s.kind !== 'safe_lane' || s.countdown <= 0) continue;
      const d = Math.abs(s.x - playerX);
      if (d < bestDist) {
        bestDist = d;
        nearestSafeX = s.x;
      }
    }
    if (nearestSafeX !== null) {
      return nearestSafeX >= playerX ? 1 : -1;
    }

    if ((h.kind === 'red_rect' || h.kind === 'ultimate') && Math.abs(h.x) >= 0.8 && h.width >= 3.0) {
      return h.x > 0 ? -1 : 1;
    }
    if (h.x > 2.8) return -1;
    if (h.x < -2.8) return 1;
    return h.x <= playerX ? 1 : -1;
  }

  isPointInsideHazard(playerX: number, playerZ: number, h: ActiveHazard): boolean {
    if (h.kind === 'safe_lane' || h.kind === 'premonition_line' || h.kind === 'hazard_pool') {
      return false;
    }
    if (h.kind === 'red_circle') {
      const r = h.width * 0.5;
      const dx = playerX - h.x;
      const dz = playerZ - h.z;
      return dx * dx + dz * dz <= (r + this.playerHitRadius * 0.25) ** 2;
    }
    if (h.kind === 'slash_cross' && h.angle) {
      const dx = playerX - h.x;
      const dz = playerZ - h.z;
      const c = Math.cos(-h.angle);
      const s = Math.sin(-h.angle);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      return (
        Math.abs(lx) <= h.width * 0.5 + this.playerHitRadius * 0.2 &&
        Math.abs(lz) <= h.length * 0.5 + this.playerHitRadius * 0.2
      );
    }
    const halfW = h.width * 0.5;
    const halfL = h.length * 0.5;
    return (
      Math.abs(playerX - h.x) <= halfW + this.playerHitRadius * 0.2 &&
      Math.abs(playerZ - h.z) <= halfL + this.playerHitRadius * 0.2
    );
  }

  update(
    dt: number,
    playerX: number,
    options: {
      dodgeGraceBonus: number;
      overdriveDurationBonus: number;
      armor: number;
      damageReduceRatio: number;
      isSolo: boolean;
      maxHp: number;
      tier?: number;
    }
  ): DodgeUpdateResult {
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }
    if (this.recentHitTimer > 0) {
      this.recentHitTimer = Math.max(0, this.recentHitTimer - dt);
      if (this.recentHitTimer <= 0) {
        this.recentHitStacks = 0;
      }
    }

    const result: DodgeUpdateResult = {
      justDodges: 0,
      normalDodges: 0,
      overdriveTriggered: false,
      damageTaken: 0,
      armorBroken: 0,
      wasHit: false,
      hitByUltimate: false,
      inIceSlow: false,
      safeGuideText: null,
      impacts: [],
    };

    const windowThreshold = this.baseJustDodgeWindow + options.dodgeGraceBonus;
    let remainingArmor = options.armor;
    const surviving: ActiveHazard[] = [];

    for (const h of this.hazards) {
      h.countdown -= dt;

      const isDangerKind =
        h.kind === 'red_rect' ||
        h.kind === 'red_circle' ||
        h.kind === 'ultimate' ||
        h.kind === 'charge_lane' ||
        h.kind === 'slash_cross';

      if (isDangerKind) {
        const inside = this.isPointInsideHazard(playerX, 0, h);
        if (inside) {
          h.playerWasInside = true;
          const dir = this.getEscapeDirection(playerX, h);
          const dirLabel = dir > 0 ? '右へ →' : '← 左へ';
          const tag = h.isUltimate
            ? '必殺予告'
            : h.kind === 'charge_lane'
              ? '突進警告'
              : h.kind === 'slash_cross'
                ? '斬撃帯'
                : '危険';
          result.safeGuideText = `${tag} ${Math.max(0, h.countdown).toFixed(1)}s ${dirLabel}`;
        } else if (
          h.playerWasInside &&
          !h.justDodgeChecked &&
          h.countdown > 0 &&
          h.countdown <= windowThreshold
        ) {
          h.justDodgeChecked = true;
          result.justDodges += 1;
          this.dodgeStreak += 1;
          if (this.dodgeStreak >= 3) {
            this.dodgeStreak = 0;
            this.overdriveTimer = 6.0 + options.overdriveDurationBonus;
            result.overdriveTriggered = true;
          }
        }
      }

      if (h.countdown > 0) {
        surviving.push(h);
        continue;
      }

      if (isDangerKind) {
        result.impacts.push({
          x: h.x,
          z: h.z,
          width: h.width,
          length: h.length,
          kind: h.kind as DodgeUpdateResult['impacts'][number]['kind'],
          isUltimate: h.isUltimate,
        });
      }

      if (h.spawnPoolOnImpact) {
        this.spawnHazardPool({
          x: h.x,
          z: h.z,
          radius: Math.max(1.2, Math.min(2.2, h.width * 0.45)),
          poolKind: h.spawnPoolOnImpact,
          duration: 3.8,
          damagePerTick: Math.max(5, Math.round(h.damage * 0.35)),
        });
      }

      if (h.damage > 0 && this.isPointInsideHazard(playerX, 0, h)) {
        const hitOutcome = this.applyIncomingHit({
          rawDamage: h.damage,
          armorPiercing: h.armorPiercing,
          isUltimate: h.isUltimate,
          armor: remainingArmor,
          damageReduceRatio: options.damageReduceRatio,
          isSolo: options.isSolo,
          maxHp: options.maxHp,
          tier: options.tier,
        });
        remainingArmor = Math.max(0, remainingArmor - hitOutcome.armorConsumed);
        result.armorBroken += hitOutcome.armorConsumed;
        result.damageTaken += hitOutcome.hpDamage;
        result.wasHit = true;
        if (h.isUltimate) result.hitByUltimate = true;
      } else if (isDangerKind && h.playerWasInside && !h.justDodgeChecked) {
        result.normalDodges += 1;
      }
    }
    this.hazards = surviving;

    // 残留業火・毒沼・氷結ゾーン更新
    const survivingPools: ActiveHazardPool[] = [];
    for (const p of this.hazardPools) {
      p.ttl -= dt;
      if (p.ttl <= 0) continue;
      survivingPools.push(p);

      const dist = Math.hypot(playerX - p.x, p.z);
      if (dist <= p.radius + this.playerHitRadius * 0.4) {
        if (p.poolKind === 'ice') {
          result.inIceSlow = true;
        }
        p.tickTimer -= dt;
        if (p.tickTimer <= 0) {
          p.tickTimer = 0.48;
          const hitOutcome = this.applyIncomingHit({
            rawDamage: p.damagePerTick,
            armorPiercing: false,
            isUltimate: false,
            armor: remainingArmor,
            damageReduceRatio: options.damageReduceRatio,
            isSolo: options.isSolo,
            maxHp: options.maxHp,
            tier: options.tier,
          });
          remainingArmor = Math.max(0, remainingArmor - hitOutcome.armorConsumed);
          result.armorBroken += hitOutcome.armorConsumed;
          result.damageTaken += hitOutcome.hpDamage;
          result.wasHit = true;
        }
      }
    }
    this.hazardPools = survivingPools;

    // 見て避ける実体敵弾幕更新
    const survivingBullets: ActiveEnemyBullet[] = [];
    for (const eb of this.enemyBullets) {
      if (eb.homing > 0 && eb.z < -0.5) {
        const dx = playerX - eb.x;
        eb.vx += Math.sign(dx) * eb.homing * dt;
        eb.vx = Math.max(-4.5, Math.min(4.5, eb.vx));
      }
      eb.x += eb.vx * dt;
      eb.z += eb.vz * dt;
      if (eb.z > 3.5 || eb.z < -70 || Math.abs(eb.x) > 6.5) continue;

      const dist = Math.hypot(eb.x - playerX, eb.z);
      if (dist <= eb.radius + this.playerHitRadius) {
        const hitOutcome = this.applyIncomingHit({
          rawDamage: eb.damage,
          armorPiercing: eb.armorPiercing,
          isUltimate: false,
          armor: remainingArmor,
          damageReduceRatio: options.damageReduceRatio,
          isSolo: options.isSolo,
          maxHp: options.maxHp,
          tier: options.tier,
        });
        remainingArmor = Math.max(0, remainingArmor - hitOutcome.armorConsumed);
        result.armorBroken += hitOutcome.armorConsumed;
        result.damageTaken += hitOutcome.hpDamage;
        result.wasHit = true;
        continue;
      }

      if (!eb.nearMissChecked && eb.z >= -0.6 && eb.z <= 0.6 && dist <= eb.radius + this.playerHitRadius + 0.55) {
        eb.nearMissChecked = true;
        result.justDodges += 1;
        this.dodgeStreak += 1;
        if (this.dodgeStreak >= 3) {
          this.dodgeStreak = 0;
          this.overdriveTimer = 6.0 + options.overdriveDurationBonus;
          result.overdriveTriggered = true;
        }
      }
      survivingBullets.push(eb);
    }
    this.enemyBullets = survivingBullets;

    return result;
  }

  applyIncomingHit(params: {
    rawDamage: number;
    armorPiercing: boolean;
    isUltimate: boolean;
    armor: number;
    damageReduceRatio: number;
    isSolo: boolean;
    maxHp: number;
    tier?: number;
  }): { hpDamage: number; armorConsumed: number } {
    this.dodgeStreak = 0;

    // 連続被弾ペナルティ（3.5秒以内の連続被弾で段階増、序盤 Tier1〜2 は大幅緩和）
    const isEarlyTier = params.tier !== undefined && params.tier <= 2;
    const maxStacks = isEarlyTier ? 2 : 4;
    const perStack = isEarlyTier ? 0.1 : 0.22;
    const penaltyMul = 1 + Math.min(maxStacks, this.recentHitStacks) * perStack;
    this.recentHitStacks = Math.min(maxStacks, this.recentHitStacks + 1);
    this.recentHitTimer = 3.5;

    if (params.isUltimate) {
      return { hpDamage: Math.max(params.rawDamage, params.maxHp * 2), armorConsumed: 0 };
    }

    if (!params.armorPiercing && params.armor > 0) {
      return { hpDamage: 0, armorConsumed: 1 };
    }

    let dmg = params.rawDamage * penaltyMul * Math.max(0.25, 1 - params.damageReduceRatio);
    if (params.armorPiercing && params.armor > 0) {
      dmg *= 0.62;
    }

    let hpDamage = Math.max(1, Math.round(dmg));
    if (params.isSolo) {
      const cap = Math.ceil(params.maxHp * 0.8);
      hpDamage = Math.min(hpDamage, cap);
    }

    return {
      hpDamage,
      armorConsumed: params.armorPiercing && params.armor > 0 ? 1 : 0,
    };
  }

  getSnapshots(): HazardSnapshotItem[] {
    return this.hazards.map((h) => ({
      id: h.id,
      kind: h.kind,
      x: h.x,
      z: h.z,
      width: h.width,
      length: h.length,
      countdown: h.countdown,
      maxCountdown: h.maxCountdown,
      armorPiercing: h.armorPiercing,
      side: h.side,
      angle: h.angle,
    }));
  }

  getHazardPoolSnapshots(): HazardPoolSnapshot[] {
    return this.hazardPools.map((p) => ({
      x: p.x,
      z: p.z,
      radius: p.radius,
      poolKind: p.poolKind,
      ratio: Math.max(0, Math.min(1, p.ttl / p.maxTtl)),
    }));
  }

  getEnemyBulletSnapshots(): EnemyBulletSnapshot[] {
    return this.enemyBullets.map((b) => ({
      x: b.x,
      y: b.y,
      z: b.z,
      vx: b.vx,
      vz: b.vz,
      radius: b.radius,
      kind: b.kind,
    }));
  }
}
