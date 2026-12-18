import { getBossForEncounter } from '../data/bosses';
import type {
  BossDef,
  BossPartSnapshot,
  BossSnapshot,
  LaneSide,
} from '../data/types';
import { SeededRandom } from '../engine/Random';
import {
  DodgeSystem,
  TACTICAL_LANE_COUNT,
  TACTICAL_RED_WIDTH,
  getTacticalLaneX,
} from './DodgeSystem';
import { EncounterSystem } from './EncounterSystem';

export interface ActiveBossPart {
  side: LaneSide;
  name: string;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  offsetX: number;
}

export interface BossWeakPoint {
  x: number;
  z: number;
  holdSec: number;
  remainingSec: number;
}

export interface ActiveBoss {
  def: BossDef;
  tier: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  parts: [ActiveBossPart, ActiveBossPart];
  brokenTimer: number; // シールド瓦解状態残り秒数
  hitFlash: number;
  hitFlashCooldown: number;
  dyingTimer: number;
  deathExplosionStep: number;
  attackTimer: number;
  weakPoint: BossWeakPoint | null;
  weakPointCooldown: number;
  shadowSpawned: boolean;
  ultimateCooldown: number;
  premonitionTimer: number;
  movePhase: number;
  patternIndex: number;
  pendingSecondBeat: {
    lanes: number[];
    timer: number;
    damage: number;
    armorPiercing: boolean;
  } | null;
  pendingWaveStrikes: Array<{
    lane: number;
    delay: number;
    damage: number;
    armorPiercing: boolean;
  }>;
}

export interface BossUpdateOutcome {
  defeated: boolean;
  deathStarted: boolean;
  deathExplosions: Array<{ x: number; y: number; z: number }>;
  scoreReward: number;
  partBrokenEvents: string[];
  weakPointBroken: boolean;
  guideText: string;
}

export class BossSystem {
  activeBoss: ActiveBoss | null = null;

  spawnBoss(bossKills: number, tier: number): ActiveBoss {
    const def = getBossForEncounter(bossKills);
    const scale = 1 + bossKills * 0.65 + Math.max(0, tier - 1) * 0.22;
    const maxHp = Math.round(def.baseHp * scale);
    const partMaxHp = Math.round(def.partBaseHp * scale);

    this.activeBoss = {
      def,
      tier,
      x: 0,
      z: -36,
      hp: maxHp,
      maxHp,
      parts: [
        {
          side: 'left',
          name: def.leftPartName,
          hp: partMaxHp,
          maxHp: partMaxHp,
          destroyed: false,
          offsetX: -2.55,
        },
        {
          side: 'right',
          name: def.rightPartName,
          hp: partMaxHp,
          maxHp: partMaxHp,
          destroyed: false,
          offsetX: 2.55,
        },
      ],
      brokenTimer: 0,
      hitFlash: 0,
      hitFlashCooldown: 0,
      dyingTimer: 0,
      deathExplosionStep: 0,
      attackTimer: 2.6,
      weakPoint: null,
      weakPointCooldown: 4.5,
      shadowSpawned: false,
      ultimateCooldown: 8.5,
      premonitionTimer: 4.0,
      movePhase: 0,
      patternIndex: 0,
      pendingSecondBeat: null,
      pendingWaveStrikes: [],
    };
    return this.activeBoss;
  }

  applyDamage(
    bulletX: number,
    rawDamage: number,
    isAoE: boolean = false
  ): {
    hit: boolean;
    partBroken: string | null;
    shieldsRemaining: number;
  } {
    const boss = this.activeBoss;
    if (!boss || boss.dyingTimer > 0) {
      return { hit: false, partBroken: null, shieldsRemaining: 0 };
    }

    if (boss.hitFlashCooldown <= 0) {
      boss.hitFlash = 1.0;
      boss.hitFlashCooldown = 0.18;
    }

    // 生きている部位（シールドコア）に横位置が近ければ部位へ優先ダメージ
    // ただしシールド崩壊中／両コア破壊後の AoE（火力支援など）は本体へ直撃させる
    const aliveParts = boss.parts.filter((p) => !p.destroyed);
    const bypassPartsForAoE = isAoE && (boss.brokenTimer > 0 || aliveParts.length === 0);
    let targetPart: ActiveBossPart | null = null;
    if (!bypassPartsForAoE) {
      for (const part of aliveParts) {
        const partWorldX = boss.x + part.offsetX;
        if (Math.abs(bulletX - partWorldX) <= 1.35 || isAoE) {
          targetPart = part;
          break;
        }
      }
    }

    let partBroken: string | null = null;
    if (targetPart) {
      targetPart.hp -= rawDamage;
      // 部位を殴りつつ本体にも15%通す（コア生存中は85%カット）
      boss.hp -= rawDamage * 0.15;
      if (targetPart.hp <= 0) {
        targetPart.hp = 0;
        targetPart.destroyed = true;
        partBroken = targetPart.name;
        boss.brokenTimer = Math.max(boss.brokenTimer, 6.5);
        boss.hp -= boss.maxHp * 0.08;
      }
    } else {
      // コアが残っている間は本体ダメージ85%カット、崩壊中／両コア破壊後は1.6倍
      const isWeakExposed = boss.brokenTimer > 0 || aliveParts.length === 0;
      const bodyMul = isWeakExposed ? 1.6 : 0.15;
      boss.hp -= rawDamage * bodyMul;
    }

    const shieldsRemaining = boss.parts.filter((p) => !p.destroyed).length;
    return { hit: true, partBroken, shieldsRemaining };
  }

  update(
    dt: number,
    playerX: number,
    dodgeSystem: DodgeSystem,
    encounterSystem: EncounterSystem,
    rng: SeededRandom
  ): BossUpdateOutcome {
    const boss = this.activeBoss;
    if (!boss) {
      return {
        defeated: false,
        deathStarted: false,
        deathExplosions: [],
        scoreReward: 0,
        partBrokenEvents: [],
        weakPointBroken: false,
        guideText: '',
      };
    }

    const outcome: BossUpdateOutcome = {
      defeated: false,
      deathStarted: false,
      deathExplosions: [],
      scoreReward: 0,
      partBrokenEvents: [],
      weakPointBroken: false,
      guideText: '',
    };

    if (boss.hitFlashCooldown > 0) boss.hitFlashCooldown = Math.max(0, boss.hitFlashCooldown - dt);
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 20);
    if (boss.brokenTimer > 0) boss.brokenTimer = Math.max(0, boss.brokenTimer - dt);

    // オーバーキル連続爆破フィニッシュ中（0.65秒・4連爆）
    if (boss.dyingTimer > 0) {
      boss.dyingTimer = Math.max(0, boss.dyingTimer - dt);
      const elapsed = 0.65 - boss.dyingTimer;
      const thresholds = [0.14, 0.30, 0.46, 0.60];
      while (
        boss.deathExplosionStep < thresholds.length &&
        elapsed >= thresholds[boss.deathExplosionStep]
      ) {
        boss.deathExplosionStep += 1;
        outcome.deathExplosions.push({
          x: boss.x + (rng.next() - 0.5) * 4.4,
          y: 1.0 + rng.next() * 1.8,
          z: boss.z + (rng.next() - 0.5) * 2.4,
        });
      }
      outcome.guideText = 'OVERKILL!! ボス撃破連爆中!';
      if (boss.dyingTimer <= 0) {
        const reward = Math.round(boss.def.scoreReward * (1 + (boss.tier - 1) * 0.2));
        encounterSystem.spawnChest(Math.max(-3, Math.min(3, boss.x)), -16);
        this.activeBoss = null;
        return {
          defeated: true,
          deathStarted: false,
          deathExplosions: outcome.deathExplosions,
          scoreReward: reward,
          partBrokenEvents: outcome.partBrokenEvents,
          weakPointBroken: false,
          guideText: 'ボス撃破! ゴールド宝箱を回収せよ!',
        };
      }
      return outcome;
    }

    // ボス登場〜ホバー移動
    if (boss.z < -20) {
      boss.z = Math.min(-20, boss.z + 11 * dt);
    } else {
      boss.movePhase += dt * 0.9;
      boss.x = Math.sin(boss.movePhase) * 1.45;
    }

    // ガイドメッセージ構築
    const aliveParts = boss.parts.filter((p) => !p.destroyed);
    if (boss.brokenTimer > 0) {
      outcome.guideText = 'シールド崩壊・与ダメージUP! 本体へ集中砲火!';
    } else if (aliveParts.length > 0) {
      outcome.guideText = '左右移動で左右のオレンジ・コアを狙い撃て';
    } else {
      outcome.guideText = '両コア破壊完了! 一気に本体を撃破せよ!';
    }

    // 金色弱点照準（約0.5秒合わせると大ダメージ）
    if (boss.weakPoint) {
      boss.weakPoint.remainingSec -= dt;
      outcome.guideText = 'ゴールド弱点出現! 0.5秒ロックオンで大ダメージ!';
      if (Math.abs(playerX - boss.weakPoint.x) <= 1.25) {
        boss.weakPoint.holdSec += dt;
        if (boss.weakPoint.holdSec >= 0.5) {
          boss.hp -= Math.max(240, boss.maxHp * 0.12);
          if (boss.hitFlashCooldown <= 0) {
            boss.hitFlash = 1.0;
            boss.hitFlashCooldown = 0.18;
          }
          boss.weakPoint = null;
          outcome.weakPointBroken = true;
        }
      }
      if (boss.weakPoint && boss.weakPoint.remainingSec <= 0) {
        boss.weakPoint = null;
      }
    } else {
      boss.weakPointCooldown -= dt;
      if (boss.weakPointCooldown <= 0 && boss.z >= -21) {
        boss.weakPointCooldown = 6.5;
        boss.weakPoint = {
          x: rng.next() < 0.5 ? -2.2 : 2.2,
          z: -16,
          holdSec: 0,
          remainingSec: 4.2,
        };
      }
    }

    // ファントム分身フェーズ（HP 50%以下で1回出現）
    if (!boss.shadowSpawned && boss.hp > 0 && boss.hp <= boss.maxHp * 0.5) {
      boss.shadowSpawned = true;
      encounterSystem.spawnEnemy({
        kind: 'shadow',
        x: playerX >= 0 ? -2.2 : 2.2,
        z: -24,
        vz: 2.2,
        maxHp: Math.round(boss.maxHp * 0.18),
        isElite: true,
        scoreValue: 1400,
        supportValue: 18,
        contactDamage: 28,
        scale: 1.35,
      });
      outcome.guideText = 'ファントム分身出現! 優先撃破で反撃チャンス!';
    }

    // 交互レーン2拍コンボの2拍目発動
    if (boss.pendingSecondBeat) {
      boss.pendingSecondBeat.timer -= dt;
      if (boss.pendingSecondBeat.timer <= 0) {
        const beat = boss.pendingSecondBeat;
        boss.pendingSecondBeat = null;
        const beatSet = new Set(beat.lanes);
        for (let lane = 0; lane < TACTICAL_LANE_COUNT; lane++) {
          const x = getTacticalLaneX(lane);
          if (beatSet.has(lane)) {
            dodgeSystem.spawnRectHazard({
              x,
              z: 0,
              width: TACTICAL_RED_WIDTH,
              length: 14,
              damage: beat.damage,
              countdown: 1.35,
              armorPiercing: beat.armorPiercing,
              withSafeLane: false,
            });
          } else {
            dodgeSystem.spawnSafeLane({
              x,
              z: 0,
              width: TACTICAL_RED_WIDTH,
              length: 14,
              countdown: 1.35,
            });
          }
        }
      }
    }

    // 時間差ウェーブ掃射の順次着火
    if (boss.pendingWaveStrikes.length > 0) {
      const nextWaves: typeof boss.pendingWaveStrikes = [];
      for (const w of boss.pendingWaveStrikes) {
        w.delay -= dt;
        if (w.delay <= 0) {
          dodgeSystem.spawnRectHazard({
            x: getTacticalLaneX(w.lane),
            z: 0,
            width: TACTICAL_RED_WIDTH,
            length: 14,
            damage: w.damage,
            countdown: 1.25,
            armorPiercing: w.armorPiercing,
            withSafeLane: false,
          });
        } else {
          nextWaves.push(w);
        }
      }
      boss.pendingWaveStrikes = nextWaves;
    }

    // 第15段以降の必殺技（6分割中5レーン赤帯＋1レーン緑安全地帯・3.35秒予告）
    if (boss.tier >= 15) {
      boss.ultimateCooldown -= dt;
      if (boss.ultimateCooldown <= 0) {
        boss.ultimateCooldown = 14.0;
        const safeLane = rng.int(0, TACTICAL_LANE_COUNT - 1);
        dodgeSystem.spawnSafeLane({
          x: getTacticalLaneX(safeLane),
          z: 0,
          width: TACTICAL_RED_WIDTH,
          length: 16,
          countdown: 3.35,
        });
        for (let lane = 0; lane < TACTICAL_LANE_COUNT; lane++) {
          if (lane === safeLane) continue;
          dodgeSystem.spawnRectHazard({
            x: getTacticalLaneX(lane),
            z: 0,
            width: TACTICAL_RED_WIDTH,
            length: 16,
            damage: 9999,
            countdown: 3.35,
            armorPiercing: true,
            isUltimate: true,
            withSafeLane: false,
          });
        }
        outcome.guideText = '必殺予告 3.3s 緑レーンへ!';
      }
    }

    // 6分割タクティカルレーン攻撃ローテーション
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0 && boss.z >= -21) {
      boss.attackTimer = Math.max(1.85, 2.55 - boss.tier * 0.06);
      const hpLow = boss.hp <= boss.maxHp * 0.5;
      const patternCount = hpLow ? 4 : 3;
      const pattern = boss.patternIndex % patternCount;
      boss.patternIndex += 1;

      const dmg = 26 + boss.tier * 4;
      const ap = boss.tier >= 2;

      // ボス固有の追加攻撃（丸避け＋レーン避けだけで終わらせない立体攻撃）
      const bossId = boss.def.id;
      if (bossId === 'molten_dread') {
        dodgeSystem.spawnHazardPool({
          x: playerX,
          z: 0,
          radius: 1.65,
          poolKind: 'fire',
          duration: 3.6,
          damagePerTick: 9,
        });
      } else if (bossId === 'azure_valkyrie') {
        for (const vx of [-3.2, 0, 3.2]) {
          dodgeSystem.spawnEnemyBullet({
            x: boss.x,
            y: 1.6,
            z: boss.z + 1.5,
            vx,
            vz: 14.5,
            damage: Math.round(dmg * 0.6),
            kind: 'fireball',
            homing: 1.6,
          });
        }
      } else if (bossId === 'yukionna') {
        dodgeSystem.spawnRectHazard({
          x: playerX,
          z: 0,
          width: 1.6,
          length: 14,
          damage: Math.round(dmg * 0.85),
          countdown: 1.45,
          armorPiercing: ap,
          withSafeLane: false,
          kind: 'slash_cross',
          angle: boss.patternIndex % 2 === 0 ? 0.5 : -0.5,
          spawnPoolOnImpact: 'ice',
        });
        for (const vx of [-2.4, 2.4]) {
          dodgeSystem.spawnEnemyBullet({
            x: boss.x + Math.sign(vx) * 1.4,
            y: 1.5,
            z: boss.z + 1.2,
            vx,
            vz: 15.5,
            damage: Math.round(dmg * 0.55),
            kind: 'ice',
          });
        }
      } else if (bossId === 'shuten_doji') {
        dodgeSystem.spawnRectHazard({
          x: playerX,
          z: 0,
          width: 2.35,
          length: 14,
          damage: Math.round(dmg * 1.05),
          countdown: 1.45,
          armorPiercing: ap,
          withSafeLane: false,
          kind: 'charge_lane',
          spawnPoolOnImpact: 'poison',
        });
      } else if (bossId === 'daitengu') {
        for (const vx of [-3.8, -1.3, 1.3, 3.8]) {
          dodgeSystem.spawnEnemyBullet({
            x: boss.x,
            y: 1.75,
            z: boss.z + 1.4,
            vx,
            vz: 17.0,
            damage: Math.round(dmg * 0.62),
            kind: 'wind',
          });
        }
      }

      if (pattern === 0) {
        // 1. 安全スロット絞り込み（4〜5レーン赤帯＋1〜2レーン緑安全）
        const safeCount = boss.tier >= 3 && rng.next() < 0.65 ? 1 : 2;
        const safeSet = new Set<number>();
        while (safeSet.size < safeCount) {
          safeSet.add(rng.int(0, TACTICAL_LANE_COUNT - 1));
        }
        for (let lane = 0; lane < TACTICAL_LANE_COUNT; lane++) {
          const x = getTacticalLaneX(lane);
          if (safeSet.has(lane)) {
            dodgeSystem.spawnSafeLane({
              x,
              z: 0,
              width: TACTICAL_RED_WIDTH,
              length: 14,
              countdown: 1.55,
            });
          } else {
            dodgeSystem.spawnRectHazard({
              x,
              z: 0,
              width: TACTICAL_RED_WIDTH,
              length: 14,
              damage: dmg,
              countdown: 1.55,
              armorPiercing: ap,
              withSafeLane: false,
            });
          }
        }
      } else if (pattern === 1) {
        // 2. 交互レーン2拍コンボ（1拍目偶数赤・奇数緑+黄破線予告 → 2拍目奇数赤）
        for (let lane = 0; lane < TACTICAL_LANE_COUNT; lane++) {
          const x = getTacticalLaneX(lane);
          if (lane % 2 === 0) {
            dodgeSystem.spawnRectHazard({
              x,
              z: 0,
              width: TACTICAL_RED_WIDTH,
              length: 14,
              damage: dmg,
              countdown: 1.45,
              armorPiercing: ap,
              withSafeLane: false,
            });
          } else {
            dodgeSystem.spawnSafeLane({
              x,
              z: 0,
              width: TACTICAL_RED_WIDTH,
              length: 14,
              countdown: 1.45,
            });
            dodgeSystem.spawnPremonitionLine(x, TACTICAL_RED_WIDTH, 1.45);
          }
        }
        boss.pendingSecondBeat = {
          lanes: [1, 3, 5],
          timer: 1.48,
          damage: dmg,
          armorPiercing: ap,
        };
      } else if (pattern === 2) {
        // 3. 中央封鎖 / 両端封鎖
        const blockCenter = rng.next() < 0.5;
        const safeSet = blockCenter ? new Set([0, 5]) : new Set([2, 3]);
        for (let lane = 0; lane < TACTICAL_LANE_COUNT; lane++) {
          const x = getTacticalLaneX(lane);
          if (safeSet.has(lane)) {
            dodgeSystem.spawnSafeLane({
              x,
              z: 0,
              width: TACTICAL_RED_WIDTH,
              length: 14,
              countdown: 1.5,
            });
          } else {
            dodgeSystem.spawnRectHazard({
              x,
              z: 0,
              width: TACTICAL_RED_WIDTH,
              length: 14,
              damage: dmg,
              countdown: 1.5,
              armorPiercing: ap,
              withSafeLane: false,
            });
          }
        }
      } else {
        // 4. 時間差ウェーブ掃射（HP50%以下：0.22秒ずつズラして掃射）
        const leftToRight = rng.next() < 0.5;
        const safeLane = leftToRight ? 5 : 0;
        const order = leftToRight ? [0, 1, 2, 3, 4] : [5, 4, 3, 2, 1];
        dodgeSystem.spawnSafeLane({
          x: getTacticalLaneX(safeLane),
          z: 0,
          width: TACTICAL_RED_WIDTH,
          length: 14,
          countdown: 1.25 + 4 * 0.22,
        });
        order.forEach((lane, idx) => {
          if (idx === 0) {
            dodgeSystem.spawnRectHazard({
              x: getTacticalLaneX(lane),
              z: 0,
              width: TACTICAL_RED_WIDTH,
              length: 14,
              damage: dmg,
              countdown: 1.25,
              armorPiercing: ap,
              withSafeLane: false,
            });
          } else {
            boss.pendingWaveStrikes.push({
              lane,
              delay: idx * 0.22,
              damage: dmg,
              armorPiercing: ap,
            });
          }
        });
      }
    }

    // 撃破判定（即消滅せず0.65秒のオーバーキル連続爆破フェーズへ突入）
    if (boss.hp <= 0) {
      boss.hp = 0;
      boss.dyingTimer = 0.65;
      boss.deathExplosionStep = 0;
      boss.weakPoint = null;
      outcome.deathStarted = true;
      outcome.deathExplosions.push({
        x: boss.x,
        y: 1.8,
        z: boss.z + 0.8,
      });
      outcome.guideText = 'OVERKILL!! ボス撃破連爆中!';
      return outcome;
    }

    return outcome;
  }

  getSnapshot(): BossSnapshot | null {
    const b = this.activeBoss;
    if (!b) return null;

    const parts: BossPartSnapshot[] = b.parts.map((p) => ({
      side: p.side,
      name: p.name,
      hpRatio: Math.max(0, Math.min(1, p.hp / p.maxHp)),
      destroyed: p.destroyed,
      x: b.x + p.offsetX,
      z: b.z + 1.5,
      highlighted: !p.destroyed,
    }));

    const attackCharge =
      b.z >= -21 && b.attackTimer <= 0.75
        ? Math.max(0, Math.min(1, 1 - b.attackTimer / 0.75))
        : 0;

    return {
      id: b.def.id,
      name: b.def.name,
      x: b.x,
      z: b.z,
      hpRatio: Math.max(0, Math.min(1, b.hp / b.maxHp)),
      shieldsRemaining: parts.filter((p) => !p.destroyed).length,
      brokenState: b.brokenTimer > 0,
      hitFlash: b.hitFlash,
      attackCharge,
      dyingProgress:
        b.dyingTimer > 0
          ? Math.max(0, Math.min(1, (0.65 - b.dyingTimer) / 0.65))
          : undefined,
      weakPoint: b.weakPoint
        ? {
            x: b.weakPoint.x,
            z: b.weakPoint.z,
            progress: Math.max(0, Math.min(1, b.weakPoint.holdSec / 0.5)),
          }
        : null,
      parts,
    };
  }
}
