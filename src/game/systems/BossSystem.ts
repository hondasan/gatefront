import { getBossForEncounter } from '../data/bosses';
import type {
  BossDef,
  BossPartSnapshot,
  BossSnapshot,
  LaneSide,
} from '../data/types';
import { SeededRandom } from '../engine/Random';
import { DodgeSystem } from './DodgeSystem';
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

    // 先兆ギミック（次拍予告・黄色破線枠 ＋ 緑安全ライン誘導）
    if (boss.tier >= 2 && boss.z >= -21) {
      boss.premonitionTimer -= dt;
      if (boss.premonitionTimer <= 0) {
        boss.premonitionTimer = 6.5;
        const attackLeft = rng.next() < 0.5;
        dodgeSystem.spawnPremonitionLine(attackLeft ? -2.35 : 2.35, 4.4, 2.0);
        dodgeSystem.spawnRectHazard({
          x: attackLeft ? -2.35 : 2.35,
          z: 0,
          width: 4.4,
          length: 14,
          damage: 30 + boss.tier * 3,
          countdown: 2.0,
          armorPiercing: true,
        });
      }
    }

    // 第15段以降の必殺技（3.35秒予告・防御無効化不可・安全地帯回避必須）
    if (boss.tier >= 15) {
      boss.ultimateCooldown -= dt;
      if (boss.ultimateCooldown <= 0) {
        boss.ultimateCooldown = 14.0;
        const safeRight = rng.next() < 0.5;
        dodgeSystem.spawnRectHazard({
          x: safeRight ? -1.4 : 1.4,
          z: 0,
          width: 6.4,
          length: 16,
          damage: 9999,
          countdown: 3.35,
          armorPiercing: true,
          isUltimate: true,
        });
        outcome.guideText = 'ボス必殺技予告(3.35秒)! 緑の安全レーンへ即退避!';
      }
    }

    // 通常赤エリア攻撃（レーン掃射 ＋ プレイヤー狙い赤円攻撃を交互に発射）
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0 && boss.z >= -21) {
      boss.attackTimer = Math.max(1.25, 2.1 - boss.tier * 0.07);
      if (rng.next() < 0.5) {
        const laneX = rng.next() < 0.5 ? -2.35 : 2.35;
        dodgeSystem.spawnRectHazard({
          x: laneX,
          z: 0,
          width: 4.4,
          length: 12,
          damage: 26 + boss.tier * 4,
          countdown: 1.45,
          armorPiercing: boss.tier >= 2,
        });
      } else {
        dodgeSystem.spawnCircleHazard({
          x: Math.max(-4.0, Math.min(4.0, playerX)),
          z: 0,
          radius: 1.8,
          damage: 26 + boss.tier * 3,
          countdown: 1.25,
          armorPiercing: boss.tier >= 2,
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
