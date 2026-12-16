import type { HazardSnapshotItem, LaneSide } from '../data/types';

export const TACTICAL_LANE_COUNT = 6;
export const TACTICAL_LANE_WIDTH = 1.55;
export const TACTICAL_RED_WIDTH = 1.48;

export function getTacticalLaneX(laneIndex: number): number {
  return -3.875 + laneIndex * TACTICAL_LANE_WIDTH;
}

export interface ActiveHazard {
  id: number;
  kind: 'red_rect' | 'red_circle' | 'safe_lane' | 'premonition_line' | 'ultimate';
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
}

export interface DodgeUpdateResult {
  justDodges: number;
  normalDodges: number;
  overdriveTriggered: boolean;
  damageTaken: number;
  armorBroken: number;
  wasHit: boolean;
  hitByUltimate: boolean;
  safeGuideText: string | null;
  impacts: Array<{
    x: number;
    z: number;
    width: number;
    length: number;
    kind: 'red_rect' | 'red_circle' | 'ultimate';
    isUltimate: boolean;
  }>;
}

export class DodgeSystem {
  readonly playerHitRadius = 0.36;
  readonly baseJustDodgeWindow = 0.48;

  hazards: ActiveHazard[] = [];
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
  }): number {
    const id = this.nextHazardId++;
    this.hazards.push({
      id,
      kind: params.isUltimate ? 'ultimate' : 'red_rect',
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
    });

    const shouldSpawnSafe =
      params.withSafeLane ?? (Math.abs(params.x) >= 0.8 && params.width >= 3.0);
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
    });
    return id;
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
    if (h.kind === 'safe_lane' || h.kind === 'premonition_line') return false;
    if (h.kind === 'red_circle') {
      const r = h.width * 0.5;
      const dx = playerX - h.x;
      const dz = playerZ - h.z;
      return dx * dx + dz * dz <= (r + this.playerHitRadius * 0.25) ** 2;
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
      safeGuideText: null,
      impacts: [],
    };

    const windowThreshold = this.baseJustDodgeWindow + options.dodgeGraceBonus;
    let remainingArmor = options.armor;
    const surviving: ActiveHazard[] = [];

    for (const h of this.hazards) {
      h.countdown -= dt;

      if (h.kind === 'red_rect' || h.kind === 'red_circle' || h.kind === 'ultimate') {
        const inside = this.isPointInsideHazard(playerX, 0, h);
        if (inside) {
          h.playerWasInside = true;
          const dir = this.getEscapeDirection(playerX, h);
          const dirLabel = dir > 0 ? '右へ →' : '← 左へ';
          result.safeGuideText = `${h.isUltimate ? '必殺予告' : '危険'} ${Math.max(0, h.countdown).toFixed(1)}s ${dirLabel}`;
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

      // 着弾判定
      if (h.kind === 'red_rect' || h.kind === 'red_circle' || h.kind === 'ultimate') {
        result.impacts.push({
          x: h.x,
          z: h.z,
          width: h.width,
          length: h.length,
          kind: h.kind,
          isUltimate: h.isUltimate,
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
      } else if (
        (h.kind === 'red_rect' || h.kind === 'red_circle' || h.kind === 'ultimate') &&
        h.playerWasInside &&
        !h.justDodgeChecked
      ) {
        result.normalDodges += 1;
      }
    }

    this.hazards = surviving;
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
      // 第15段以降の必殺技：装甲・軽減・独行上限いずれも無効化の即死級攻撃
      return { hpDamage: Math.max(params.rawDamage, params.maxHp * 2), armorConsumed: 0 };
    }

    if (!params.armorPiercing && params.armor > 0) {
      // 通常攻撃は装甲1層消費で無効化
      return { hpDamage: 0, armorConsumed: 1 };
    }

    let dmg = params.rawDamage * penaltyMul * Math.max(0.25, 1 - params.damageReduceRatio);
    if (params.armorPiercing && params.armor > 0) {
      // 破甲重撃は装甲消費で軽減のみ（完全無効化不可）
      dmg *= 0.62;
    }

    let hpDamage = Math.max(1, Math.round(dmg));
    if (params.isSolo) {
      // 独行救済：必殺技以外の単発被ダメ上限は最大HPの80%（切り上げ）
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
    }));
  }
}
