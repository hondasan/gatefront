import type {
  EnemySnapshotItem,
  EnemyVisualKind,
  EncounterNodeSnapshot,
  LaneSide,
} from '../data/types';
import { SeededRandom } from '../engine/Random';

export interface ActiveEnemy {
  id: number;
  kind: EnemyVisualKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  isElite: boolean;
  scoreValue: number;
  supportValue: number;
  contactDamage: number;
  hitFlash: number;
  hitBounce: number;
  burnTimer: number;
  burnDps: number;
  slowTimer: number;
  slowRatio: number;
  scale: number;
  shielded: boolean;
  shieldBreakHold: number; // 0 -> 0.5s
  attackCooldown: number;
}

export type MiniChallengeKind =
  | 'dual_supply'
  | 'chase_light'
  | 'decode_pad'
  | 'rapid_switch';

export interface ActiveEncounterNode {
  id: number;
  kind: EncounterNodeSnapshot['kind'];
  challengeKind?: MiniChallengeKind;
  x: number;
  z: number;
  vx: number;
  radius: number;
  progress: number;
  duration: number;
  elapsed: number;
  label: string;
  targetSwitchSide?: LaneSide;
  switchCount?: number;
}

export interface EnemyAttackEvent {
  fromX: number;
  fromY: number;
  fromZ: number;
  targetX: number;
  targetZ: number;
  radius: number;
  countdown: number;
  damage: number;
  armorPiercing: boolean;
}

export interface EncounterUpdateOutcome {
  leakedEnemies: Array<{ side: LaneSide; isElite: boolean }>;
  contactHits: Array<{ damage: number; armorPiercing: boolean }>;
  enemyAttacks: EnemyAttackEvent[];
  supplyTicks: number;
  challengeCompletedBonus: number;
  chestPicked: boolean;
  minibossShieldBroken: boolean;
  activePrompt: string | null;
}

export class EncounterSystem {
  enemies: ActiveEnemy[] = [];
  nodes: ActiveEncounterNode[] = [];

  private nextEnemyId = 1;
  private nextNodeId = 1;
  private waveSpawnTimer = 0.8;
  private encounterTimer = 14;
  waveKills = 0;
  waveTarget = 30;

  reset(waveKills = 0, waveTarget = 30): void {
    this.enemies = [];
    this.nodes = [];
    this.waveSpawnTimer = 0.7;
    this.encounterTimer = 13;
    this.waveKills = waveKills;
    this.waveTarget = waveTarget;
  }

  spawnEnemy(params: Partial<ActiveEnemy> & { kind: EnemyVisualKind; x: number; z: number }): ActiveEnemy {
    if (this.enemies.length >= 80) {
      // プール上限80：最も古い非ボス雑魚を置き換える
      const idx = this.enemies.findIndex((e) => e.kind !== 'miniboss' && e.kind !== 'shadow');
      if (idx >= 0) this.enemies.splice(idx, 1);
    }
    const maxHp = params.maxHp ?? 40;
    const enemy: ActiveEnemy = {
      id: this.nextEnemyId++,
      kind: params.kind,
      x: params.x,
      y: params.y ?? (params.kind === 'drone' ? 1.5 : 0),
      z: params.z,
      vx: params.vx ?? 0,
      vz: params.vz ?? 7.0,
      hp: params.hp ?? maxHp,
      maxHp,
      isElite: params.isElite ?? false,
      scoreValue: params.scoreValue ?? 120,
      supportValue: params.supportValue ?? 3.5,
      contactDamage: params.contactDamage ?? 16,
      hitFlash: 0,
      hitBounce: 0,
      burnTimer: 0,
      burnDps: 0,
      slowTimer: 0,
      slowRatio: 0,
      scale: params.scale ?? 1.0,
      shielded: params.shielded ?? false,
      shieldBreakHold: 0,
      attackCooldown:
        params.attackCooldown ??
        (params.kind === 'drone' || params.kind === 'tank' || params.kind === 'mech' || params.kind === 'miniboss'
          ? 1.7
          : 3.4),
    };
    this.enemies.push(enemy);
    return enemy;
  }

  spawnChest(x: number, z: number): void {
    this.nodes.push({
      id: this.nextNodeId++,
      kind: 'chest',
      x,
      z,
      vx: 0,
      radius: 1.5,
      progress: 0,
      duration: 20,
      elapsed: 0,
      label: 'ゴールド宝箱',
    });
  }

  updateSpawning(
    dt: number,
    tier: number,
    bossActive: boolean,
    rng: SeededRandom
  ): void {
    if (bossActive) return;

    this.waveSpawnTimer -= dt;
    if (this.waveSpawnTimer <= 0) {
      this.waveSpawnTimer = Math.max(0.95, (tier <= 2 ? 2.2 : 2.45) - (tier - 1) * 0.22);
      this.spawnWaveGroup(tier, rng);
    }

    // 第6段以降の途中遭遇・ミニ挑戦
    this.encounterTimer -= dt;
    if (this.encounterTimer <= 0) {
      this.encounterTimer = tier >= 6 ? 15.0 : 19.0;
      this.spawnRandomEncounter(tier, rng);
    }
  }

  private spawnWaveGroup(tier: number, rng: SeededRandom): void {
    const hpScale = tier === 1 ? 1.0 : 1 + (tier - 1) * 0.4 + Math.max(0, tier - 3) * 0.18;
    const laneCenter = rng.next() < 0.5 ? -2.2 : 2.2;
    const roll = rng.next();

    if (roll < 0.44) {
      // 赤人型ロボット兵隊列（序盤は爽快に大群を一掃できるバランス）
      const count = tier === 1 ? rng.int(4, 6) : rng.int(5, 8);
      for (let i = 0; i < count; i++) {
        const offsetX = ((i % 3) - 1) * 0.92 + rng.range(-0.16, 0.16);
        const offsetZ = Math.floor(i / 3) * -1.55;
        this.spawnEnemy({
          kind: 'robot',
          x: Math.max(-4.3, Math.min(4.3, laneCenter + offsetX)),
          z: -56 + offsetZ,
          vz: 8.8 + (tier - 1) * 0.14,
          maxHp: Math.round((tier === 1 ? 21 : tier === 2 ? 27 : 36) * hpScale),
          scoreValue: 115,
          supportValue: 2.8,
          contactDamage: tier <= 2 ? 12 + tier * 2 : 16 + tier * 3,
          scale: 1.0,
          attackCooldown: 3.0 + (i % 3) * 0.8,
        });
      }
    } else if (roll < 0.64) {
      // 紫小型クモ群
      const count = tier === 1 ? rng.int(4, 5) : rng.int(5, 6);
      for (let i = 0; i < count; i++) {
        this.spawnEnemy({
          kind: 'spider',
          x: Math.max(-4.3, Math.min(4.3, laneCenter + (i - 2) * 0.78)),
          z: -58 - i * 0.95,
          vx: rng.range(-0.6, 0.6),
          vz: (tier === 1 ? 9.8 : 10.4) + (tier - 1) * 0.15,
          maxHp: Math.round((tier === 1 ? 15 : tier === 2 ? 20 : 26) * hpScale),
          scoreValue: 135,
          supportValue: 3.0,
          contactDamage: tier <= 2 ? 11 + tier * 2 : 14 + tier * 3,
          scale: 0.85,
        });
      }
    } else if (roll < 0.78) {
      // 飛行航空機ドローン
      const startLeft = rng.next() < 0.5;
      const droneCount = tier >= 3 ? 3 : 2;
      for (let i = 0; i < droneCount; i++) {
        this.spawnEnemy({
          kind: 'drone',
          x: startLeft ? -4.1 + i * 1.1 : 4.1 - i * 1.1,
          y: 1.6,
          z: -56 - i * 2.2,
          vx: startLeft ? 1.2 : -1.2,
          vz: tier === 1 ? 8.6 : 9.2,
          maxHp: Math.round((tier === 1 ? 30 : tier === 2 ? 38 : 48) * hpScale),
          scoreValue: 165,
          supportValue: 3.5,
          contactDamage: tier <= 2 ? 12 + tier * 2 : 16 + tier * 3,
          scale: 0.95,
          attackCooldown: (tier === 1 ? 2.8 : 1.7) + i * 0.7,
        });
      }
    } else if (roll < 0.89 || tier === 1) {
      // 警戒縞バリケード + 後続ロボ（Tier 1は大型エリート戦車の代わりに登場）
      this.spawnEnemy({
        kind: 'barricade',
        x: laneCenter,
        z: -58,
        vz: 9.2,
        maxHp: Math.round((tier === 1 ? 58 : tier === 2 ? 78 : 95) * hpScale),
        scoreValue: 185,
        supportValue: 3.0,
        contactDamage: tier <= 2 ? 14 : 22 + tier * 3,
        scale: 1.15,
      });
      this.spawnEnemy({
        kind: 'robot',
        x: -laneCenter,
        z: -60,
        vz: 9.0,
        maxHp: Math.round((tier === 1 ? 20 : 34) * hpScale),
        scoreValue: 120,
        supportValue: 2.8,
        contactDamage: tier <= 2 ? 12 + tier * 2 : 16 + tier * 3,
        attackCooldown: 2.8,
      });
    } else {
      // 250m (Tier 2) 以降からエリート枠：橙ローラー戦車 / 大型赤多脚メカ
      const isHeavyMech = rng.next() < 0.45;
      this.spawnEnemy({
        kind: isHeavyMech ? 'mech' : 'tank',
        x: laneCenter,
        z: -58,
        vz: isHeavyMech ? 8.0 : 8.4,
        maxHp: Math.round((isHeavyMech ? 240 : 175) * hpScale),
        isElite: true,
        scoreValue: isHeavyMech ? 580 : 450,
        supportValue: isHeavyMech ? 12 : 10,
        contactDamage: tier <= 2 ? 20 : 28 + tier * 4,
        scale: isHeavyMech ? 1.55 : 1.35,
        attackCooldown: tier <= 2 ? 1.9 : 1.4,
      });
    }

    // 約28%の確率で赤い爆発ドラム缶を1〜2個ウェーブ内に混在させる
    if (rng.next() < 0.28) {
      const barrelCount = tier >= 2 && rng.next() < 0.45 ? 2 : 1;
      for (let b = 0; b < barrelCount; b++) {
        this.spawnEnemy({
          kind: 'barrel',
          x: Math.max(-4.1, Math.min(4.1, laneCenter + (b === 0 ? 0.55 : -1.45))),
          z: -55.5 - b * 2.1,
          vz: 9.0,
          maxHp: Math.round((tier === 1 ? 24 : 34) * hpScale),
          scoreValue: 180,
          supportValue: 5,
          contactDamage: 10,
          scale: 1.05,
        });
      }
    }
  }

  private spawnRandomEncounter(tier: number, rng: SeededRandom): void {
    const roll = rng.next();
    if (tier >= 6 && roll < 0.35) {
      // 小ボス・シールドブレイク（金色マーク0.5秒横位置照準でシールド粉砕）
      this.spawnEnemy({
        kind: 'miniboss',
        x: rng.next() < 0.5 ? -2.1 : 2.1,
        z: -62,
        vz: 3.8,
        maxHp: Math.round(280 * (1 + tier * 0.25)),
        isElite: true,
        shielded: true,
        scoreValue: 850,
        supportValue: 16,
        contactDamage: 28 + tier * 2,
        scale: 1.65,
      });
      return;
    }

    if (roll < 0.65) {
      // 補給エアドロップ（金色円滞在）
      this.nodes.push({
        id: this.nextNodeId++,
        kind: 'supply_circle',
        x: rng.range(-2.8, 2.8),
        z: -48,
        vx: 0,
        radius: 1.65,
        progress: 0,
        duration: 8.0,
        elapsed: 0,
        label: '補給エアドロップ',
      });
      return;
    }

    if (tier >= 6) {
      const challenges: MiniChallengeKind[] = [
        'dual_supply',
        'chase_light',
        'decode_pad',
        'rapid_switch',
      ];
      const ch = rng.pick(challenges);
      if (ch === 'chase_light') {
        this.nodes.push({
          id: this.nextNodeId++,
          kind: 'light_circle',
          challengeKind: ch,
          x: -2.2,
          z: -12,
          vx: 1.8,
          radius: 1.5,
          progress: 0,
          duration: 6.5,
          elapsed: 0,
          label: 'チェイススポット',
        });
      } else if (ch === 'decode_pad') {
        this.nodes.push({
          id: this.nextNodeId++,
          kind: 'decode_pad',
          challengeKind: ch,
          x: rng.next() < 0.5 ? -2.2 : 2.2,
          z: -24,
          vx: 0,
          radius: 1.55,
          progress: 0,
          duration: 6.0,
          elapsed: 0,
          label: 'ハッキングパッド',
        });
      } else if (ch === 'dual_supply') {
        this.nodes.push(
          {
            id: this.nextNodeId++,
            kind: 'supply_circle',
            challengeKind: ch,
            x: -2.3,
            z: -36,
            vx: 0,
            radius: 1.5,
            progress: 0,
            duration: 8.0,
            elapsed: 0,
            label: 'ダブル補給',
          },
          {
            id: this.nextNodeId++,
            kind: 'supply_circle',
            challengeKind: ch,
            x: 2.3,
            z: -36,
            vx: 0,
            radius: 1.5,
            progress: 0,
            duration: 8.0,
            elapsed: 0,
            label: 'ダブル補給',
          }
        );
      } else {
        this.nodes.push({
          id: this.nextNodeId++,
          kind: 'gold_star',
          challengeKind: ch,
          x: 2.3,
          z: -8,
          vx: 0,
          radius: 1.5,
          progress: 0,
          duration: 6.5,
          elapsed: 0,
          label: 'クイックスイッチ',
          targetSwitchSide: 'right',
          switchCount: 0,
        });
      }
    }
  }

  update(
    dt: number,
    playerX: number,
    tier: number,
    scrollSpeed: number
  ): EncounterUpdateOutcome {
    const outcome: EncounterUpdateOutcome = {
      leakedEnemies: [],
      contactHits: [],
      enemyAttacks: [],
      supplyTicks: 0,
      challengeCompletedBonus: 0,
      chestPicked: false,
      minibossShieldBroken: false,
      activePrompt: null,
    };

    const survivingEnemies: ActiveEnemy[] = [];
    for (const enemy of this.enemies) {
      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 6);
      if (enemy.hitBounce > 0) enemy.hitBounce = Math.max(0, enemy.hitBounce - dt * 10);
      if (enemy.burnTimer > 0) {
        enemy.burnTimer = Math.max(0, enemy.burnTimer - dt);
        enemy.hp -= enemy.burnDps * dt;
      }
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer <= 0) enemy.slowRatio = 0;
      }

      // 中ボス・シールドブレイク判定（横位置照準 0.5秒でシールド破壊）
      if (enemy.kind === 'miniboss' && enemy.shielded) {
        outcome.activePrompt = '横移動でゴールドマークを0.5秒ロックオン → シールド破壊!';
        if (Math.abs(playerX - enemy.x) <= 1.2) {
          enemy.shieldBreakHold += dt;
          if (enemy.shieldBreakHold >= 0.5) {
            enemy.shielded = false;
            enemy.hp = Math.max(1, enemy.hp * 0.72);
            outcome.minibossShieldBroken = true;
          }
        } else {
          enemy.shieldBreakHold = Math.max(0, enemy.shieldBreakHold - dt * 0.5);
        }
      }

      const speedScale = 1 - enemy.slowRatio;
      enemy.x = Math.max(-4.5, Math.min(4.5, enemy.x + enemy.vx * speedScale * dt));
      if (Math.abs(enemy.x) >= 4.45) enemy.vx *= -1;
      enemy.z += enemy.vz * speedScale * dt;

      // 道中の敵による赤円・赤エリア射撃（通常ロボは初ボス撃破後の tier >= 4 から解禁）
      const canShoot =
        enemy.kind === 'drone' ||
        enemy.kind === 'tank' ||
        enemy.kind === 'mech' ||
        enemy.kind === 'miniboss' ||
        (enemy.kind === 'robot' && tier >= 4);
      if (
        canShoot &&
        enemy.z >= -42 &&
        enemy.z <= -10 &&
        outcome.enemyAttacks.length === 0
      ) {
        enemy.attackCooldown -= dt;
        if (enemy.attackCooldown <= 0) {
          enemy.attackCooldown = enemy.isElite ? 2.6 : 3.8;
          outcome.enemyAttacks.push({
            fromX: enemy.x,
            fromY: enemy.y + 0.9 * enemy.scale,
            fromZ: enemy.z,
            targetX: Math.max(-4.1, Math.min(4.1, playerX)),
            targetZ: 0,
            radius: enemy.isElite ? 1.8 : 1.55,
            countdown: enemy.isElite
              ? tier <= 2
                ? 1.75
                : 1.35
              : tier <= 2
                ? 1.9
                : 1.45,
            damage:
              (enemy.isElite ? (tier <= 2 ? 16 : 22) : tier <= 2 ? 9 : 15) +
              (tier - 1) * 3,
            armorPiercing: tier >= 2 && enemy.isElite,
          });
        }
      }

      // 自機中心点接触判定
      if (Math.abs(enemy.z) <= 0.85 && Math.abs(enemy.x - playerX) <= 0.72 * enemy.scale) {
        outcome.contactHits.push({
          damage: enemy.contactDamage,
          armorPiercing: tier >= 2 && enemy.isElite,
        });
        continue;
      }

      // ライン抜け判定
      if (enemy.z >= 4.2) {
        if (enemy.kind !== 'barricade' && enemy.kind !== 'barrel') {
          outcome.leakedEnemies.push({
            side: enemy.x < 0 ? 'left' : 'right',
            isElite: enemy.isElite,
          });
        }
        continue;
      }

      if (enemy.hp > 0) {
        survivingEnemies.push(enemy);
      }
    }
    this.enemies = survivingEnemies;

    // 途中遭遇ノード・宝箱更新
    const survivingNodes: ActiveEncounterNode[] = [];
    for (const node of this.nodes) {
      node.elapsed += dt;

      if (node.kind === 'chest') {
        node.z += Math.max(3.5, scrollSpeed * 0.45) * dt;
        // ボス宝箱は自動吸引レンジ広め（またはZ=0通過で拾取）
        if (Math.abs(node.x - playerX) <= node.radius && Math.abs(node.z) <= 1.8) {
          outcome.chestPicked = true;
          continue;
        }
        if (node.z < 5.5) survivingNodes.push(node);
        continue;
      }

      if (node.kind === 'light_circle') {
        // プレイヤー横で左右往復する光円
        node.z = Math.min(-0.4, node.z + 5.5 * dt);
        node.x += node.vx * dt;
        if (node.x > 3.5 || node.x < -3.5) node.vx *= -1;
        outcome.activePrompt = '光るスポットに追従してエネルギーチャージ!';
        if (Math.abs(playerX - node.x) <= node.radius && Math.abs(node.z) <= 2.2) {
          node.progress = Math.min(1, node.progress + dt / 1.4);
          if (node.progress >= 1) {
            outcome.challengeCompletedBonus += 800;
            outcome.supplyTicks += 2;
            continue;
          }
        }
        if (node.elapsed < node.duration) survivingNodes.push(node);
        continue;
      }

      if (node.kind === 'gold_star' && node.challengeKind === 'rapid_switch') {
        node.z = -1.2;
        const targetX = node.targetSwitchSide === 'right' ? 2.4 : -2.4;
        node.x = targetX;
        outcome.activePrompt = `高速スイッチ (${node.switchCount ?? 0}/3)`;
        if (Math.abs(playerX - targetX) <= 1.35) {
          node.switchCount = (node.switchCount ?? 0) + 1;
          node.progress = (node.switchCount ?? 0) / 3;
          node.targetSwitchSide = node.targetSwitchSide === 'right' ? 'left' : 'right';
          if ((node.switchCount ?? 0) >= 3) {
            outcome.challengeCompletedBonus += 950;
            outcome.supplyTicks += 2;
            continue;
          }
        }
        if (node.elapsed < node.duration) survivingNodes.push(node);
        continue;
      }

      // 補給円・解読パッド
      node.z += scrollSpeed * 0.68 * dt;
      if (Math.abs(node.z) <= 1.9 && Math.abs(playerX - node.x) <= node.radius) {
        node.progress = Math.min(1, node.progress + dt / 0.45);
        if (node.progress >= 1) {
          outcome.supplyTicks += 1;
          outcome.challengeCompletedBonus += node.kind === 'decode_pad' ? 600 : 250;
          continue;
        }
      }
      if (node.z < 5.5 && node.elapsed < node.duration) {
        survivingNodes.push(node);
      }
    }
    this.nodes = survivingNodes;

    return outcome;
  }

  getEnemySnapshots(): EnemySnapshotItem[] {
    return this.enemies.map((e) => ({
      id: e.id,
      kind: e.kind,
      x: e.x,
      y: e.y,
      z: e.z,
      hpRatio: Math.max(0, Math.min(1, e.hp / e.maxHp)),
      hitFlash: e.hitFlash,
      hitBounce: e.hitBounce,
      scale: e.scale,
      shielded: e.shielded,
    }));
  }

  getNodeSnapshots(): EncounterNodeSnapshot[] {
    return this.nodes.map((n) => ({
      id: n.id,
      kind: n.kind,
      x: n.x,
      z: n.z,
      radius: n.radius,
      progress: n.progress,
      label: n.label,
    }));
  }
}
