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
  baseX: number;
  age: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  isElite: boolean;
  mysteryReward?: boolean;
  escapeTimer?: number;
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
  private goldenDroneTimer = 24;
  waveKills = 0;
  waveTarget = 30;

  reset(waveKills = 0, waveTarget = 30): void {
    this.enemies = [];
    this.nodes = [];
    this.waveSpawnTimer = 0.7;
    this.encounterTimer = 13;
    this.goldenDroneTimer = 24;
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
      baseX: params.x,
      age: 0,
      y: params.y ?? (params.kind === 'drone' || params.kind === 'golden_drone' ? 1.95 : 0),
      z: params.z,
      vx: params.vx ?? 0,
      vz: params.vz ?? 7.0,
      hp: params.hp ?? maxHp,
      maxHp,
      isElite: params.isElite ?? false,
      mysteryReward: params.mysteryReward ?? false,
      escapeTimer: params.escapeTimer,
      scoreValue: params.scoreValue ?? 120,
      supportValue: params.supportValue ?? 3.5,
      contactDamage: params.contactDamage ?? (params.kind === 'supply_box' ? 0 : 16),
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

  spawnGoldenDrone(tier: number, rng: SeededRandom): ActiveEnemy {
    const startX = rng.next() < 0.5 ? -3.4 : 3.4;
    return this.spawnEnemy({
      kind: 'golden_drone',
      x: startX,
      y: 2.1,
      z: -40,
      vx: startX < 0 ? 4.6 : -4.6,
      vz: 11.5,
      maxHp: Math.round((145 + (tier - 1) * 75) * 1.0),
      isElite: true,
      escapeTimer: 9.5,
      scoreValue: 1500,
      supportValue: 30,
      contactDamage: 0,
      scale: 1.05,
    });
  }

  spawnMysteryAmbush(tier: number, rng: SeededRandom): void {
    const hpScale = 1 + (tier - 1) * 0.42;
    this.spawnEnemy({
      kind: 'tank',
      x: rng.next() < 0.5 ? -2.2 : 2.2,
      z: -42,
      vz: 6.2,
      maxHp: Math.round(165 * hpScale),
      isElite: true,
      mysteryReward: true,
      scoreValue: 550,
      supportValue: 14,
      contactDamage: 22 + tier * 2,
      scale: 1.32,
      attackCooldown: 1.8,
    });
    for (const ox of [-3.1, 0, 3.1]) {
      this.spawnEnemy({
        kind: 'robot',
        x: ox,
        z: -44,
        vz: 7.1,
        maxHp: Math.round(42 * hpScale),
        isElite: true,
        mysteryReward: true,
        scoreValue: 220,
        supportValue: 5,
        contactDamage: 15 + tier * 2,
        scale: 1.1,
      });
    }
  }

  updateSpawning(
    dt: number,
    tier: number,
    bossActive: boolean,
    rng: SeededRandom,
    distance: number = 0,
    options?: {
      enemySpeedMul?: number;
      enemyHpMul?: number;
      eliteRateMul?: number;
      goldenDroneRateMul?: number;
    }
  ): void {
    if (bossActive) return;

    this.waveSpawnTimer -= dt;
    if (this.waveSpawnTimer <= 0) {
      this.waveSpawnTimer = Math.max(1.05, (tier <= 2 ? 2.05 : 2.3) - (tier - 1) * 0.2);
      this.spawnWaveGroup(tier, rng, distance, options);
    }

    // 逃走する黄金輸送ドローン
    const goldenMul = options?.goldenDroneRateMul ?? 1.0;
    this.goldenDroneTimer -= dt * goldenMul;
    if (this.goldenDroneTimer <= 0) {
      this.goldenDroneTimer = 36;
      this.spawnGoldenDrone(tier, rng);
    }

    // 第6段以降の途中遭遇・ミニ挑戦
    this.encounterTimer -= dt;
    if (this.encounterTimer <= 0) {
      this.encounterTimer = tier >= 6 ? 15.0 : 19.0;
      this.spawnRandomEncounter(tier, rng);
    }
  }

  private spawnWaveGroup(
    tier: number,
    rng: SeededRandom,
    distance: number = 0,
    options?: {
      enemySpeedMul?: number;
      enemyHpMul?: number;
      eliteRateMul?: number;
    }
  ): void {
    const hpMul = options?.enemyHpMul ?? 1.0;
    const hpScale =
      (tier === 1 ? 1.0 : 1 + (tier - 1) * 0.4 + Math.max(0, tier - 3) * 0.18) * hpMul;
    const laneCenter = rng.next() < 0.5 ? -2.35 : 2.35;
    const dualSide = distance >= 100;
    const roll = rng.next();
    const eliteBonusThreshold = (options?.eliteRateMul ?? 1.0) > 1.2 && tier >= 2 ? 0.22 : 0.9;

    // 0〜200m：赤鬼・提灯お化け・丸太障害物・火薬樽・金色兵糧箱
    // 200m〜：紫の土蜘蛛・妖弓兵（火矢射撃）・大盾の大鬼武者解禁
    const allowSpider = distance >= 200 || tier >= 2;
    const allowHeavyOni = distance >= 230 || tier >= 2;

    if (roll < 0.44) {
      // 横一列の赤鬼・骸骨足軽隊列
      const rowXSlices = dualSide
        ? [-3.8, -2.6, -1.5, 1.5, 2.6, 3.8]
        : [-1.1, 0, 1.1].map((ox) => Math.max(-4.3, Math.min(4.3, laneCenter + ox)));
      const rows = tier >= 2 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < rowXSlices.length; c++) {
          this.spawnEnemy({
            kind: 'robot',
            x: rowXSlices[c] + rng.range(-0.12, 0.12),
            z: -56 - r * 1.9,
            vz: 7.4 + (tier - 1) * 0.12,
            maxHp: Math.round((tier === 1 ? 21 : tier === 2 ? 28 : 36) * hpScale),
            scoreValue: 115,
            supportValue: 3.4,
            contactDamage: tier <= 2 ? 12 + tier * 2 : 16 + tier * 3,
            scale: 1.0,
            attackCooldown: 2.8 + (c % 3) * 0.75,
          });
        }
      }
    } else if (roll < 0.66 && allowSpider) {
      // 200m以降：紫の土蜘蛛（クモ型妖怪）群
      const sides = dualSide ? [-2.4, 2.4] : [laneCenter];
      for (const sc of sides) {
        const count = dualSide ? 3 : tier === 1 ? 4 : 5;
        for (let i = 0; i < count; i++) {
          this.spawnEnemy({
            kind: 'spider',
            x: Math.max(-4.1, Math.min(4.1, sc + (i - (count - 1) / 2) * 0.85)),
            z: -57 - i * 1.15,
            vx: 0,
            vz: (tier === 1 ? 8.2 : 8.8) + (tier - 1) * 0.14,
            maxHp: Math.round((tier === 1 ? 18 : tier === 2 ? 24 : 30) * hpScale),
            scoreValue: 140,
            supportValue: 3.6,
            contactDamage: tier <= 2 ? 12 + tier * 2 : 15 + tier * 3,
            scale: 0.9,
          });
        }
      }
    } else if (roll < 0.80) {
      // 提灯お化け／妖弓兵（スウィープ飛行）
      const startLeft = rng.next() < 0.5;
      const droneCount = tier >= 3 ? 3 : 2;
      for (let i = 0; i < droneCount; i++) {
        this.spawnEnemy({
          kind: 'drone',
          x: startLeft ? -3.9 + i * 1.3 : 3.9 - i * 1.3,
          y: 1.95,
          z: -55 - i * 2.4,
          vx: startLeft ? 2.2 : -2.2,
          vz: tier === 1 ? 7.4 : 7.8,
          maxHp: Math.round((tier === 1 ? 26 : tier === 2 ? 36 : 46) * hpScale),
          scoreValue: 165,
          supportValue: 4.0,
          contactDamage: tier <= 2 ? 14 : 18 + tier * 3,
          scale: 0.95,
          attackCooldown: (tier === 1 ? 2.1 : 1.6) + i * 0.65,
        });
      }
      if (dualSide) {
        for (const ox of [-3.3, -2.0, 2.0, 3.3]) {
          this.spawnEnemy({
            kind: 'robot',
            x: ox,
            z: -56.5,
            vz: 7.4,
            maxHp: Math.round((tier === 1 ? 20 : 28) * hpScale),
            scoreValue: 115,
            supportValue: 3.0,
            contactDamage: 14,
          });
        }
      }
    } else if ((roll < 0.91 && eliteBonusThreshold > 0.5) || !allowHeavyOni) {
      // 中央で回転する丸太障害物 + 後続赤鬼
      this.spawnEnemy({
        kind: 'barricade',
        x: distance < 160 ? 0 : laneCenter,
        z: -57,
        vz: 7.8,
        maxHp: Math.round((tier === 1 ? 52 : tier === 2 ? 75 : 92) * hpScale),
        scoreValue: 185,
        supportValue: 3.5,
        contactDamage: tier <= 2 ? 15 : 22 + tier * 3,
        scale: 1.15,
      });
      const sideXs = dualSide ? [-3.4, -2.2, 2.2, 3.4] : [-laneCenter];
      for (const sx of sideXs) {
        this.spawnEnemy({
          kind: 'robot',
          x: sx,
          z: -59,
          vz: 7.6,
          maxHp: Math.round((tier === 1 ? 20 : 32) * hpScale),
          scoreValue: 120,
          supportValue: 3.2,
          contactDamage: tier <= 2 ? 12 + tier * 2 : 16 + tier * 3,
          attackCooldown: 2.7,
        });
      }
    } else {
      // 大盾を構えた大鬼武者（エリート）
      const isHeavyMech = rng.next() < 0.45;
      this.spawnEnemy({
        kind: isHeavyMech ? 'mech' : 'tank',
        x: laneCenter,
        z: -57,
        vz: isHeavyMech ? 6.8 : 7.2,
        maxHp: Math.round((isHeavyMech ? 240 : 175) * hpScale),
        isElite: true,
        scoreValue: isHeavyMech ? 580 : 450,
        supportValue: isHeavyMech ? 12 : 10,
        contactDamage: tier <= 2 ? 20 : 28 + tier * 4,
        scale: isHeavyMech ? 1.55 : 1.35,
        attackCooldown: tier <= 2 ? 1.9 : 1.4,
      });
      if (dualSide) {
        for (const ox of [-2.9, 2.9]) {
          this.spawnEnemy({
            kind: 'robot',
            x: ox,
            z: -58,
            vz: 7.5,
            maxHp: Math.round(28 * hpScale),
            scoreValue: 120,
            supportValue: 2.8,
            contactDamage: 16,
          });
        }
      }
    }

    // 赤い火薬樽（破壊で爆発）
    if (rng.next() < 0.25) {
      const barrelCount = tier >= 2 && rng.next() < 0.4 ? 2 : 1;
      for (let b = 0; b < barrelCount; b++) {
        this.spawnEnemy({
          kind: 'barrel',
          x: Math.max(-4.1, Math.min(4.1, laneCenter + (b === 0 ? 0.55 : -1.45))),
          z: -54.5 - b * 2.1,
          vz: 7.8,
          maxHp: Math.round((tier === 1 ? 22 : 32) * hpScale),
          scoreValue: 180,
          supportValue: 5.5,
          contactDamage: 10,
          scale: 1.05,
        });
      }
    }

    // 青い紋の付いた金色の兵糧箱（破壊で体力/大鎧補給）
    if (rng.next() < 0.22) {
      this.spawnEnemy({
        kind: 'supply_box',
        x: rng.next() < 0.5 ? -3.1 : 3.1,
        z: -53.5,
        vz: 7.8,
        maxHp: Math.round((tier === 1 ? 20 : 30) * hpScale),
        scoreValue: 220,
        supportValue: 6.0,
        contactDamage: 0,
        scale: 1.05,
      });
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
    scrollSpeed: number,
    enemySpeedMul: number = 1.0,
    distance: number = 0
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

      const speedScale = (1 - enemy.slowRatio) * enemySpeedMul;
      enemy.age += dt;
      if (enemy.kind === 'golden_drone') {
        enemy.escapeTimer = (enemy.escapeTimer ?? 9.5) - dt;
        if (enemy.escapeTimer <= 0) {
          // 逃走タイムアウト：高速で後方へ飛び去る
          enemy.z -= 24 * dt;
          if (enemy.z < -68) {
            continue;
          }
        } else {
          if (enemy.z < -20) {
            enemy.z = Math.min(-18.5, enemy.z + enemy.vz * speedScale * dt);
          } else {
            enemy.z = -18.5 + Math.sin(enemy.age * 2.8) * 2.4;
          }
          enemy.x = Math.max(
            -4.25,
            Math.min(4.25, enemy.x + enemy.vx * speedScale * dt + Math.cos(enemy.age * 6) * 2.2 * dt)
          );
          if (Math.abs(enemy.x) >= 4.2) enemy.vx *= -1;
        }
        if (enemy.hp > 0) {
          survivingEnemies.push(enemy);
        }
        continue;
      }

      if (enemy.kind === 'spider') {
        enemy.x = Math.max(
          -4.4,
          Math.min(4.4, enemy.baseX + Math.sin(enemy.age * 6.5 + enemy.id) * 1.1)
        );
      } else {
        enemy.x = Math.max(-4.5, Math.min(4.5, enemy.x + enemy.vx * speedScale * dt));
        if (Math.abs(enemy.x) >= 4.45) enemy.vx *= -1;
      }
      enemy.z += enemy.vz * speedScale * dt;

      // 200m以降の妖弓兵（drone/robot）や大鬼武者による赤エリア火矢射撃
      const canShoot =
        enemy.kind === 'drone' ||
        enemy.kind === 'tank' ||
        enemy.kind === 'mech' ||
        enemy.kind === 'miniboss' ||
        (enemy.kind === 'robot' && (distance >= 200 || tier >= 2));
      if (
        canShoot &&
        enemy.z >= -42 &&
        enemy.z <= -10 &&
        outcome.enemyAttacks.length === 0
      ) {
        enemy.attackCooldown -= dt;
        if (enemy.attackCooldown <= 0) {
          enemy.attackCooldown = enemy.isElite ? 2.5 : 3.2;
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
                ? 1.75
                : 1.4,
            damage:
              (enemy.isElite ? (tier <= 2 ? 18 : 22) : tier <= 2 ? 14 : 17) +
              (tier - 1) * 3,
            armorPiercing: tier >= 2 && enemy.isElite,
          });
        }
      }

      // 自機中心点接触判定（兵糧箱は接触ダメージなし）
      if (
        enemy.kind !== 'supply_box' &&
        Math.abs(enemy.z) <= 0.85 &&
        Math.abs(enemy.x - playerX) <= 0.72 * enemy.scale
      ) {
        outcome.contactHits.push({
          damage: enemy.contactDamage,
          armorPiercing: tier >= 2 && enemy.isElite,
        });
        continue;
      }

      // ライン抜け判定（z=+2.6 通過で左右陣漏れ加算、丸太・火薬樽・兵糧箱は除外）
      if (enemy.z >= 2.6) {
        if (enemy.kind !== 'barricade' && enemy.kind !== 'barrel' && enemy.kind !== 'supply_box') {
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
