import type { LaneSide } from '../data/types';

export interface LaneDefenseStatus {
  pressure: number; // 0..10
  crisisActive: boolean;
  crisisTimer: number; // 4.5 -> 0
  stayAccumSec: number; // 必要 1.0s
  minionKillsInCrisis: number; // 必要 3
  eliteKillsInCrisis: number; // 必要 1
  misstepTimer: number | null; // 失守発動後の 1.8s カウントダウン
}

export interface DefenseLaneUpdateResult {
  relievedSides: LaneSide[];
  misstepTriggeredSides: LaneSide[];
  counterAttackImpactSides: LaneSide[];
}

export class DefenseLaneSystem {
  readonly maxPressure = 10;
  readonly crisisDuration = 4.5;
  readonly misstepDelay = 1.8;

  left: LaneDefenseStatus;
  right: LaneDefenseStatus;

  constructor(leftPressure = 0, rightPressure = 0) {
    this.left = this.createLane(leftPressure);
    this.right = this.createLane(rightPressure);
  }

  private createLane(pressure: number): LaneDefenseStatus {
    const clamped = Math.max(0, Math.min(this.maxPressure, pressure));
    return {
      pressure: clamped,
      crisisActive: clamped >= this.maxPressure,
      crisisTimer: clamped >= this.maxPressure ? this.crisisDuration : 0,
      stayAccumSec: 0,
      minionKillsInCrisis: 0,
      eliteKillsInCrisis: 0,
      misstepTimer: null,
    };
  }

  getLane(side: LaneSide): LaneDefenseStatus {
    return side === 'left' ? this.left : this.right;
  }

  addLeakPressure(side: LaneSide, isElite: boolean, reliefMul: number = 1.0): boolean {
    const lane = this.getLane(side);
    if (lane.crisisActive) return false;

    const rawAdd = isElite ? 3 : 1;
    const add = reliefMul > 1.15 && !isElite ? 0.75 : rawAdd;
    lane.pressure = Math.min(this.maxPressure, Number((lane.pressure + add).toFixed(2)));
    if (lane.pressure >= this.maxPressure) {
      lane.pressure = this.maxPressure;
      lane.crisisActive = true;
      lane.crisisTimer = this.crisisDuration;
      lane.stayAccumSec = 0;
      lane.minionKillsInCrisis = 0;
      lane.eliteKillsInCrisis = 0;
      return true;
    }
    return false;
  }

  reducePressure(amount: number): void {
    for (const lane of [this.left, this.right]) {
      lane.pressure = Math.max(0, lane.pressure - amount);
      if (lane.pressure < this.maxPressure) {
        lane.crisisActive = false;
        lane.crisisTimer = 0;
      }
    }
  }

  recordEnemyKill(side: LaneSide, isElite: boolean): boolean {
    const lane = this.getLane(side);
    if (lane.crisisActive) {
      if (isElite) {
        lane.eliteKillsInCrisis += 1;
      } else {
        lane.minionKillsInCrisis += 1;
      }
      if (lane.eliteKillsInCrisis >= 1 || lane.minionKillsInCrisis >= 3) {
        this.relieveLane(lane);
        return true;
      }
      return false;
    }

    // 危機前なら少しずつ圧力を下げられる
    lane.pressure = Math.max(0, Number((lane.pressure - (isElite ? 1.5 : 0.25)).toFixed(2)));
    return false;
  }

  update(dt: number, playerX: number): DefenseLaneUpdateResult {
    const playerSide: LaneSide | null =
      playerX <= -0.75 ? 'left' : playerX >= 0.75 ? 'right' : null;
    const result: DefenseLaneUpdateResult = {
      relievedSides: [],
      misstepTriggeredSides: [],
      counterAttackImpactSides: [],
    };

    for (const side of ['left', 'right'] as const) {
      const lane = this.getLane(side);

      if (lane.crisisActive) {
        if (playerSide === side) {
          lane.stayAccumSec += dt;
          if (lane.stayAccumSec >= 1.0) {
            this.relieveLane(lane);
            result.relievedSides.push(side);
            continue;
          }
        }

        lane.crisisTimer -= dt;
        if (lane.crisisTimer <= 0) {
          // 解囲失敗 → 失守
          lane.crisisActive = false;
          lane.crisisTimer = 0;
          lane.pressure = 4;
          lane.misstepTimer = this.misstepDelay;
          result.misstepTriggeredSides.push(side);
          continue;
        }
      }

      if (lane.misstepTimer !== null) {
        lane.misstepTimer -= dt;
        if (lane.misstepTimer <= 0) {
          lane.misstepTimer = null;
          result.counterAttackImpactSides.push(side);
        }
      }
    }

    return result;
  }

  private relieveLane(lane: LaneDefenseStatus): void {
    lane.pressure = 0;
    lane.crisisActive = false;
    lane.crisisTimer = 0;
    lane.stayAccumSec = 0;
    lane.minionKillsInCrisis = 0;
    lane.eliteKillsInCrisis = 0;
  }
}
