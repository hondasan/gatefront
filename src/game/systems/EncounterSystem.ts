import type {
  EnemySnapshotItem,
  EnemyVisualKind,
  EncounterNodeSnapshot,
  LaneSide,
  YokaiFactionId,
} from '../data/types';
import { SeededRandom } from '../engine/Random';

export const FACTION_INFOS: Record<
  YokaiFactionId,
  { id: YokaiFactionId; name: string; subtitle: string; accentColor: string }
> = {
  oni_assault: {
    id: 'oni_assault',
    name: '鬼の突撃隊',
    subtitle: '高速赤鬼 × 大盾鬼武者',
    accentColor: '#ef4444',
  },
  tsuchigumo_nest: {
    id: 'tsuchigumo_nest',
    name: '土蜘蛛の巣窟',
    subtitle: '蛇行妖魔 × 撃破時分裂',
    accentColor: '#a855f7',
  },
  archer_ninja: {
    id: 'archer_ninja',
    name: '妖弓＆影忍び隊',
    subtitle: '狙撃火矢 × 瞬歩影忍び',
    accentColor: '#38bdf8',
  },
  hyakki_lantern: {
    id: 'hyakki_lantern',
    name: '百鬼提灯隊',
    subtitle: '浮遊提灯 × 撃破時自爆誘爆',
    accentColor: '#fb923c',
  },
};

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
  guaranteeChest?: boolean;
  splitOnDeath?: boolean;
  explodeOnDeath?: boolean;
  teleportCooldown?: number;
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
  shieldBreakHold: number;
  attackCooldown: number;
  vulnTimer?: number;
  hitFlashCooldown?: number;
  chargeState?: 'idle' | 'telegraph' | 'rush';
  chargeTimer?: number;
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
  attackKind?: 'circle' | 'charge_lane' | 'bullet_fan' | 'slash_cross' | 'pool_zone';
  bulletKind?: 'firearrow' | 'fireball' | 'ice' | 'wind';
  poolKind?: 'fire' | 'poison' | 'ice';
  angle?: number;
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
  activeFactions: [YokaiFactionId, YokaiFactionId] = ['oni_assault', 'tsuchigumo_nest'];

  private nextEnemyId = 1;
  private nextNodeId = 1;
  private waveSpawnTimer = 0.8;
  private encounterTimer = 15;
  private goldenDroneTimer = 26;
  waveKills = 0;
  waveTarget = 30;

  reset(waveKills = 0, waveTarget = 30, rng?: SeededRandom): void {
    this.enemies = [];
    this.nodes = [];
    this.waveSpawnTimer = 0.65;
    this.encounterTimer = 14;
    this.goldenDroneTimer = 26;
    this.waveKills = waveKills;
    this.waveTarget = waveTarget;
    if (rng) {
      this.rollFactions(rng);
    }
  }

  rollFactions(rng: SeededRandom): [YokaiFactionId, YokaiFactionId] {
    const all: YokaiFactionId[] = [
      'oni_assault',
      'tsuchigumo_nest',
      'archer_ninja',
      'hyakki_lantern',
    ];
    const first = rng.pick(all);
    const second = rng.pick(all.filter((f) => f !== first));
    this.activeFactions = [first, second];
    return this.activeFactions;
  }

  spawnEnemy(
    params: Partial<ActiveEnemy> & { kind: EnemyVisualKind; x: number; z: number }
  ): ActiveEnemy {
    if (this.enemies.length >= 84) {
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
      y:
        params.y ??
        (params.kind === 'drone' || params.kind === 'golden_drone' || params.kind === 'lantern'
          ? 1.75
          : 0),
      z: params.z,
      vx: params.vx ?? 0,
      vz: params.vz ?? 7.8,
      hp: params.hp ?? maxHp,
      maxHp,
      isElite: params.isElite ?? false,
      mysteryReward: params.mysteryReward ?? false,
      guaranteeChest: params.guaranteeChest ?? false,
      splitOnDeath: params.splitOnDeath ?? false,
      explodeOnDeath: params.explodeOnDeath ?? params.kind === 'lantern',
      teleportCooldown: params.teleportCooldown ?? (params.kind === 'ninja' ? 1.85 : undefined),
      escapeTimer: params.escapeTimer,
      scoreValue: params.scoreValue ?? 120,
      supportValue: params.supportValue ?? 3.5,
      contactDamage: params.contactDamage ?? (params.kind === 'supply_box' ? 0 : 18),
      hitFlash: 0,
      hitBounce: 0,
      burnTimer: 0,
      burnDps: 0,
      slowTimer: 0,
      slowRatio: 0,
      scale: params.scale ?? 1.0,
      shielded: params.shielded ?? false,
      shieldBreakHold: 0,
      vulnTimer: 0,
      hitFlashCooldown: 0,
      chargeState: 'idle',
      chargeTimer: 0,
      attackCooldown:
        params.attackCooldown ??
        (params.kind === 'drone' ||
        params.kind === 'tank' ||
        params.kind === 'mech' ||
        params.kind === 'miniboss' ||
        params.kind === 'boar_oni' ||
        params.kind === 'onmyoji_yokai' ||
        params.kind === 'tengu_scout' ||
        params.kind === 'kasha_chariot'
          ? 1.65
          : 3.1),
    };
    this.enemies.push(enemy);
    return enemy;
  }

  spawnChest(x: number, z: number): void {
    this.nodes.push({
      id: this.nextNodeId++,
      kind: 'chest',
      x: Math.max(-4.1, Math.min(4.1, x)),
      z: Math.min(-4, Math.max(-46, z)),
      vx: 0,
      radius: 1.75,
      progress: 0,
      duration: 24,
      elapsed: 0,
      label: '千両箱',
    });
  }

  spawnOmikujiOni(tier: number, rng: SeededRandom): void {
    const hpScale = 1 + (tier - 1) * 0.45;
    this.spawnEnemy({
      kind: 'mech',
      x: rng.next() < 0.5 ? -1.8 : 1.8,
      z: -38,
      vz: 6.4,
      maxHp: Math.round(280 * hpScale),
      isElite: true,
      guaranteeChest: true,
      scoreValue: 800,
      supportValue: 18,
      contactDamage: 24 + tier * 3,
      scale: 1.5,
      attackCooldown: 1.7,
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
      maxHp: Math.round(160 + (tier - 1) * 85),
      isElite: true,
      guaranteeChest: true,
      escapeTimer: 9.5,
      scoreValue: 1500,
      supportValue: 30,
      contactDamage: 0,
      scale: 1.05,
    });
  }

  spawnMysteryAmbush(tier: number, rng: SeededRandom): void {
    this.spawnOmikujiOni(tier, rng);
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
      spawnRateMul?: number;
    }
  ): void {
    if (bossActive) return;

    const rateMul = options?.spawnRateMul ?? 1.0;
    this.waveSpawnTimer -= dt * rateMul;
    if (this.waveSpawnTimer <= 0) {
      // 150m〜300mで初期未強化を容赦なく押し切るテンポカーブ
      const baseInterval =
        distance < 90
          ? 2.05
          : distance < 180
            ? 1.72
            : distance < 320
              ? 1.48
              : 1.32;
      this.waveSpawnTimer = Math.max(0.95, baseInterval - Math.max(0, tier - 1) * 0.14);
      this.spawnWaveGroup(tier, rng, distance, options);
    }

    const goldenMul = options?.goldenDroneRateMul ?? 1.0;
    this.goldenDroneTimer -= dt * goldenMul;
    if (this.goldenDroneTimer <= 0) {
      this.goldenDroneTimer = 36;
      this.spawnGoldenDrone(tier, rng);
    }

    this.encounterTimer -= dt;
    if (this.encounterTimer <= 0) {
      this.encounterTimer = tier >= 6 ? 15.0 : 20.0;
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
    // 未強化の初期装備（DPS目安 ~50-65）に対し、180〜280mで押し負けるスケーリング
    const distScale =
      distance < 80
        ? 1.0
        : distance < 220
          ? 1.0 + (distance - 80) * 0.0062
          : 1.87 + (distance - 220) * 0.0045;
    const hpScale = distScale * (1 + (tier - 1) * 0.34) * hpMul;
    const laneCenter = rng.next() < 0.5 ? -2.35 : 2.35;
    const dualSide = distance >= 95;
    const roll = rng.next();

    const faction = rng.pick(this.activeFactions);

    if (roll < 0.36) {
      // 横列隊列（赤鬼・骸骨足軽）
      const rowXSlices = dualSide
        ? [-3.85, -2.7, -1.5, 1.5, 2.7, 3.85]
        : [-1.1, 0, 1.1].map((ox) => Math.max(-4.3, Math.min(4.3, laneCenter + ox)));
      const rows = distance >= 155 || tier >= 2 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < rowXSlices.length; c++) {
          const isSkeleton = (c + r) % 2 === 1;
          this.spawnEnemy({
            kind: isSkeleton ? 'shadow' : 'robot',
            x: rowXSlices[c] + rng.range(-0.12, 0.12),
            z: -56 - r * 2.0,
            vz: (faction === 'oni_assault' ? 8.6 : 7.8) + (tier - 1) * 0.16,
            maxHp: Math.round(24 * hpScale),
            scoreValue: 115,
            supportValue: 3.2,
            contactDamage: 16 + Math.floor(tier * 2.5),
            scale: 1.0,
            attackCooldown: 2.3 + (c % 3) * 0.65,
          });
        }
      }
    } else if (roll < 0.62) {
      // 勢力別の特徴的な中核ウェーブ
      if (faction === 'tsuchigumo_nest' && distance >= 110) {
        // 蛇行土蜘蛛（撃破時子蜘蛛分裂）
        const sides = dualSide ? [-2.4, 2.4] : [laneCenter];
        for (const sc of sides) {
          const count = dualSide ? 3 : 4;
          for (let i = 0; i < count; i++) {
            this.spawnEnemy({
              kind: 'spider',
              x: Math.max(-4.1, Math.min(4.1, sc + (i - (count - 1) / 2) * 0.85)),
              z: -56 - i * 1.25,
              vz: 8.6 + (tier - 1) * 0.18,
              maxHp: Math.round(22 * hpScale),
              splitOnDeath: true,
              scoreValue: 145,
              supportValue: 3.6,
              contactDamage: 16 + tier * 2,
              scale: 0.95,
            });
          }
        }
      } else if (faction === 'archer_ninja' && distance >= 110) {
        // 妖弓兵＋瞬間移動影忍び
        for (let i = 0; i < 2; i++) {
          this.spawnEnemy({
            kind: 'drone',
            x: i === 0 ? -3.2 : 3.2,
            y: 1.95,
            z: -54 - i * 2.0,
            vx: i === 0 ? 2.1 : -2.1,
            vz: 7.7,
            maxHp: Math.round(32 * hpScale),
            scoreValue: 170,
            supportValue: 4.0,
            contactDamage: 16 + tier * 2,
            scale: 0.98,
            attackCooldown: 1.45 + i * 0.6,
          });
        }
        for (const nx of [-2.3, 2.3]) {
          this.spawnEnemy({
            kind: 'ninja',
            x: nx,
            z: -55.5,
            vz: 9.1,
            teleportCooldown: 1.75,
            maxHp: Math.round(28 * hpScale),
            scoreValue: 195,
            supportValue: 4.5,
            contactDamage: 19 + tier * 2,
            scale: 1.0,
          });
        }
      } else if (faction === 'hyakki_lantern' && distance >= 100) {
        // 提灯お化け（撃破時自爆誘爆）
        const lxList = dualSide ? [-3.4, -1.6, 1.6, 3.4] : [-1.2, 0, 1.2].map((o) => laneCenter + o);
        for (let i = 0; i < lxList.length; i++) {
          this.spawnEnemy({
            kind: 'lantern',
            x: Math.max(-4.1, Math.min(4.1, lxList[i])),
            y: 1.65,
            z: -55 - (i % 2) * 1.8,
            vx: i % 2 === 0 ? 1.1 : -1.1,
            vz: 8.2,
            explodeOnDeath: true,
            maxHp: Math.round(26 * hpScale),
            scoreValue: 165,
            supportValue: 4.2,
            contactDamage: 18 + tier * 2,
            scale: 1.02,
          });
        }
      } else {
        // 鬼の突撃隊：赤鬼＋突進猪鬼＋鎌鼬挟み撃ち
        const rushXs = [-3.2, -1.4, 1.4, 3.2];
        for (let i = 0; i < rushXs.length; i++) {
          const useBoar = distance >= 90 && (i === 1 || i === 2);
          this.spawnEnemy({
            kind: useBoar ? 'boar_oni' : 'robot',
            x: rushXs[i],
            z: -56 - i * 0.9,
            vz: (useBoar ? 7.2 : 9.2) + (tier - 1) * 0.2,
            maxHp: Math.round((useBoar ? 38 : 24) * hpScale),
            scoreValue: useBoar ? 180 : 135,
            supportValue: useBoar ? 4.2 : 3.5,
            contactDamage: (useBoar ? 24 : 18) + tier * 2,
            scale: useBoar ? 1.12 : 1.02,
            attackCooldown: useBoar ? 1.55 : 2.8,
          });
        }
        if (distance >= 180) {
          for (const sx of [-4.0, 4.0]) {
            this.spawnEnemy({
              kind: 'kamaitachi',
              x: sx,
              z: -54,
              vx: sx < 0 ? 2.4 : -2.4,
              vz: 10.2,
              maxHp: Math.round(25 * hpScale),
              scoreValue: 165,
              supportValue: 3.8,
              contactDamage: 18 + tier * 2,
              scale: 0.98,
            });
          }
        }
      }
      // 中盤〜後半の特徴ある妖魔隊追加ウェーブ
      if (distance >= 150 && rng.next() < 0.52) {
        const sp = rng.next();
        if (sp < 0.34) {
          // 妖術師（滞空3WAY妖弾＆毒沼ゾーン）
          for (const ox of [-2.4, 2.4]) {
            this.spawnEnemy({
              kind: 'onmyoji_yokai',
              x: ox,
              y: 1.55,
              z: -55,
              vx: ox < 0 ? 1.6 : -1.6,
              vz: 6.8,
              maxHp: Math.round(34 * hpScale),
              scoreValue: 210,
              supportValue: 4.5,
              contactDamage: 16 + tier * 2,
              scale: 1.04,
              attackCooldown: 1.5,
            });
          }
        } else if (sp < 0.68) {
          // 天狗衆（斜めスイープ＋十字斬撃帯）＆火車（壁反射＋業火跡）
          this.spawnEnemy({
            kind: 'tengu_scout',
            x: rng.next() < 0.5 ? -3.4 : 3.4,
            y: 1.9,
            z: -54,
            vx: rng.next() < 0.5 ? 2.8 : -2.8,
            vz: 8.8,
            maxHp: Math.round(32 * hpScale),
            scoreValue: 200,
            supportValue: 4.4,
            contactDamage: 18 + tier * 2,
            scale: 1.05,
            attackCooldown: 1.6,
          });
          this.spawnEnemy({
            kind: 'kasha_chariot',
            x: laneCenter,
            z: -56,
            vx: laneCenter < 0 ? 4.2 : -4.2,
            vz: 9.2,
            maxHp: Math.round(44 * hpScale),
            scoreValue: 230,
            supportValue: 5.0,
            contactDamage: 22 + tier * 2,
            scale: 1.08,
            attackCooldown: 1.85,
          });
        } else {
          // 氷傀儡（高耐久＋撃破時氷結ゾーン）
          for (const ix of [-2.2, 2.2]) {
            this.spawnEnemy({
              kind: 'ice_golem',
              x: ix,
              z: -56,
              vz: 6.5,
              maxHp: Math.round(52 * hpScale),
              scoreValue: 220,
              supportValue: 4.8,
              contactDamage: 22 + tier * 2,
              scale: 1.15,
              attackCooldown: 1.9,
            });
          }
        }
      }
    } else if (roll < 0.80) {
      // 遠距離妖弓スウィープ + 前衛丸太
      this.spawnEnemy({
        kind: 'barricade',
        x: distance < 150 ? 0 : laneCenter,
        z: -56,
        vz: 7.8,
        maxHp: Math.round(58 * hpScale),
        scoreValue: 190,
        supportValue: 3.8,
        contactDamage: 18 + tier * 3,
        scale: 1.15,
      });
      const droneCount = distance >= 160 ? 3 : 2;
      for (let i = 0; i < droneCount; i++) {
        this.spawnEnemy({
          kind: 'drone',
          x: -3.4 + i * 3.1,
          y: 1.95,
          z: -55 - i * 1.8,
          vx: i % 2 === 0 ? 2.2 : -2.2,
          vz: 7.8,
          maxHp: Math.round(30 * hpScale),
          scoreValue: 165,
          supportValue: 4.0,
          contactDamage: 16 + tier * 2,
          scale: 0.95,
          attackCooldown: 1.55 + i * 0.55,
        });
      }
    } else {
      // 大盾の大鬼武者（165m以降解禁・未強化にとって壁になるエリート）
      const allowHeavy = distance >= 165 || tier >= 2;
      if (allowHeavy) {
        const isHeavyMech = rng.next() < 0.5;
        this.spawnEnemy({
          kind: isHeavyMech ? 'mech' : 'tank',
          x: laneCenter,
          z: -57,
          vz: isHeavyMech ? 7.2 : 7.6,
          maxHp: Math.round((isHeavyMech ? 240 : 175) * hpScale),
          isElite: true,
          scoreValue: isHeavyMech ? 580 : 450,
          supportValue: isHeavyMech ? 12 : 10,
          contactDamage: 24 + tier * 4,
          scale: isHeavyMech ? 1.5 : 1.32,
          attackCooldown: 1.45,
        });
        if (dualSide) {
          for (const ox of [-2.9, 2.9]) {
            this.spawnEnemy({
              kind: 'robot',
              x: ox,
              z: -58,
              vz: 8.2,
              maxHp: Math.round(28 * hpScale),
              scoreValue: 120,
              supportValue: 2.8,
              contactDamage: 16,
            });
          }
        }
      } else {
        for (const ox of [-2.4, 0, 2.4]) {
          this.spawnEnemy({
            kind: 'robot',
            x: ox,
            z: -56,
            vz: 8.4,
            maxHp: Math.round(24 * hpScale),
            scoreValue: 120,
            supportValue: 3.2,
            contactDamage: 16,
          });
        }
      }
    }

    // 赤い火薬樽
    if (rng.next() < 0.25) {
      this.spawnEnemy({
        kind: 'barrel',
        x: Math.max(-4.1, Math.min(4.1, laneCenter + 0.55)),
        z: -54.5,
        vz: 7.8,
        maxHp: Math.round(22 * hpScale),
        scoreValue: 180,
        supportValue: 5.5,
        contactDamage: 10,
        scale: 1.05,
      });
    }

    // 兵糧箱
    if (rng.next() < 0.20) {
      this.spawnEnemy({
        kind: 'supply_box',
        x: rng.next() < 0.5 ? -3.1 : 3.1,
        z: -53.5,
        vz: 7.8,
        maxHp: Math.round(22 * hpScale),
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
      this.spawnEnemy({
        kind: 'miniboss',
        x: rng.next() < 0.5 ? -2.1 : 2.1,
        z: -62,
        vz: 3.8,
        maxHp: Math.round(300 * (1 + tier * 0.25)),
        isElite: true,
        shielded: true,
        guaranteeChest: true,
        scoreValue: 850,
        supportValue: 16,
        contactDamage: 28 + tier * 2,
        scale: 1.65,
      });
      return;
    }

    if (roll < 0.68) {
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
        label: '兵糧投下陣',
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
          label: '霊光追従陣',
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
          label: '封印解除陣',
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
            label: '双陣兵糧',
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
            label: '双陣兵糧',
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
          label: '迅雷切替陣',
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
    distance: number = 0,
    magnetRangeMul: number = 1.0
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
      if (enemy.hitFlashCooldown && enemy.hitFlashCooldown > 0) {
        enemy.hitFlashCooldown = Math.max(0, enemy.hitFlashCooldown - dt);
      }
      if (enemy.vulnTimer && enemy.vulnTimer > 0) {
        enemy.vulnTimer = Math.max(0, enemy.vulnTimer - dt);
      }
      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 7);
      if (enemy.hitBounce > 0) enemy.hitBounce = Math.max(0, enemy.hitBounce - dt * 10);
      if (enemy.burnTimer > 0) {
        enemy.burnTimer = Math.max(0, enemy.burnTimer - dt);
        enemy.hp -= enemy.burnDps * dt;
      }
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer <= 0) enemy.slowRatio = 0;
      }

      if (enemy.kind === 'miniboss' && enemy.shielded) {
        outcome.activePrompt = '横移動で黄金印を0.5秒照準 → 結界破壊!';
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
          enemy.z -= 24 * dt;
          if (enemy.z < -68) continue;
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
        if (enemy.hp > 0) survivingEnemies.push(enemy);
        continue;
      }

      // 影忍び：一定間隔で自機寄りor逆レーンへ瞬間移動して距離を詰める
      if (enemy.kind === 'ninja' && enemy.z < -6 && enemy.z > -45) {
        enemy.teleportCooldown = (enemy.teleportCooldown ?? 1.8) - dt;
        if (enemy.teleportCooldown <= 0) {
          enemy.teleportCooldown = 1.9;
          const shift = enemy.x < playerX ? 1.85 : -1.85;
          enemy.x = Math.max(-4.1, Math.min(4.1, enemy.x + shift));
          enemy.z = Math.min(-3.5, enemy.z + 4.2);
          enemy.hitFlash = 0.6;
        }
      }

      if (enemy.kind === 'spider') {
        enemy.x = Math.max(
          -4.4,
          Math.min(4.4, enemy.baseX + Math.sin(enemy.age * 6.5 + enemy.id) * 1.15)
        );
      } else if (enemy.kind === 'lantern') {
        enemy.x = Math.max(
          -4.4,
          Math.min(4.4, enemy.x + enemy.vx * speedScale * dt + Math.sin(enemy.age * 4.2 + enemy.id) * 0.9 * dt)
        );
        if (Math.abs(enemy.x) >= 4.35) enemy.vx *= -1;
      } else if (enemy.kind === 'kamaitachi') {
        // 左右端から弧を描いて自機位置へ鋭く挟み込む
        const pull = Math.sign(playerX - enemy.x) * 2.8 * speedScale * dt;
        enemy.x = Math.max(-4.4, Math.min(4.4, enemy.x + enemy.vx * 0.4 * speedScale * dt + pull));
      } else if (enemy.kind === 'onmyoji_yokai' || enemy.kind === 'tengu_scout') {
        enemy.x = Math.max(-4.3, Math.min(4.3, enemy.x + enemy.vx * speedScale * dt));
        if (Math.abs(enemy.x) >= 4.25) enemy.vx *= -1;
      } else if (enemy.kind === 'kasha_chariot') {
        enemy.x = Math.max(-4.35, Math.min(4.35, enemy.x + enemy.vx * speedScale * dt));
        if (Math.abs(enemy.x) >= 4.3) enemy.vx *= -1;
      } else if (enemy.kind === 'boar_oni') {
        if (enemy.chargeState === 'telegraph') {
          enemy.chargeTimer = (enemy.chargeTimer ?? 0) - dt;
          if (enemy.chargeTimer <= 0) {
            enemy.chargeState = 'rush';
          }
        }
        enemy.x = Math.max(-4.4, Math.min(4.4, enemy.x + enemy.vx * speedScale * dt));
      } else {
        enemy.x = Math.max(-4.5, Math.min(4.5, enemy.x + enemy.vx * speedScale * dt));
        if (Math.abs(enemy.x) >= 4.45) enemy.vx *= -1;
      }

      if (enemy.kind === 'boar_oni') {
        const effVz =
          enemy.chargeState === 'rush'
            ? 24.0
            : enemy.chargeState === 'telegraph'
              ? 1.2
              : enemy.vz;
        enemy.z += effVz * speedScale * dt;
      } else {
        enemy.z += enemy.vz * speedScale * dt;
      }

      // 多彩な攻撃バリエーション（突進レーン / 扇状弾幕 / 十字斬撃帯 / 残留ゾーン / 赤円）
      const canShoot =
        enemy.kind === 'drone' ||
        enemy.kind === 'tank' ||
        enemy.kind === 'mech' ||
        enemy.kind === 'miniboss' ||
        enemy.kind === 'boar_oni' ||
        enemy.kind === 'onmyoji_yokai' ||
        enemy.kind === 'tengu_scout' ||
        enemy.kind === 'ice_golem' ||
        enemy.kind === 'kasha_chariot' ||
        (enemy.kind === 'robot' && (distance >= 140 || tier >= 2));
      if (
        canShoot &&
        enemy.z >= -42 &&
        enemy.z <= -9 &&
        outcome.enemyAttacks.length < 2
      ) {
        enemy.attackCooldown -= dt;
        if (enemy.attackCooldown <= 0) {
          enemy.attackCooldown = enemy.isElite ? 2.1 : 2.65;
          const baseDmg = (enemy.isElite ? 22 : 15) + (tier - 1) * 3;
          const ap = tier >= 2 && enemy.isElite;

          if (enemy.kind === 'boar_oni' && enemy.chargeState === 'idle') {
            enemy.chargeState = 'telegraph';
            enemy.chargeTimer = 1.25;
            outcome.enemyAttacks.push({
              attackKind: 'charge_lane',
              fromX: enemy.x,
              fromY: 0.9,
              fromZ: enemy.z,
              targetX: enemy.x,
              targetZ: 0,
              radius: 1.5,
              countdown: 1.25,
              damage: baseDmg + 6,
              armorPiercing: ap,
            });
          } else if (enemy.kind === 'onmyoji_yokai') {
            const usePool = (enemy.id + Math.floor(enemy.age)) % 2 === 1;
            outcome.enemyAttacks.push({
              attackKind: usePool ? 'pool_zone' : 'bullet_fan',
              bulletKind: 'fireball',
              poolKind: 'poison',
              fromX: enemy.x,
              fromY: 1.4,
              fromZ: enemy.z,
              targetX: Math.max(-4.1, Math.min(4.1, playerX)),
              targetZ: 0,
              radius: 1.65,
              countdown: 1.45,
              damage: baseDmg,
              armorPiercing: false,
            });
          } else if (enemy.kind === 'tengu_scout') {
            const useSlash = (enemy.id + Math.floor(enemy.age)) % 2 === 0;
            outcome.enemyAttacks.push({
              attackKind: useSlash ? 'slash_cross' : 'bullet_fan',
              bulletKind: 'wind',
              angle: useSlash ? (enemy.x < 0 ? 0.45 : -0.45) : 0,
              fromX: enemy.x,
              fromY: 1.7,
              fromZ: enemy.z,
              targetX: Math.max(-4.1, Math.min(4.1, playerX)),
              targetZ: 0,
              radius: 1.5,
              countdown: 1.35,
              damage: baseDmg,
              armorPiercing: false,
            });
          } else if (enemy.kind === 'ice_golem') {
            outcome.enemyAttacks.push({
              attackKind: 'bullet_fan',
              bulletKind: 'ice',
              fromX: enemy.x,
              fromY: 1.1,
              fromZ: enemy.z,
              targetX: Math.max(-4.1, Math.min(4.1, playerX)),
              targetZ: 0,
              radius: 1.4,
              countdown: 1.4,
              damage: baseDmg,
              armorPiercing: false,
            });
          } else if (enemy.kind === 'kasha_chariot') {
            outcome.enemyAttacks.push({
              attackKind: 'pool_zone',
              poolKind: 'fire',
              fromX: enemy.x,
              fromY: 0.7,
              fromZ: enemy.z,
              targetX: enemy.x,
              targetZ: 0,
              radius: 1.5,
              countdown: 1.2,
              damage: baseDmg,
              armorPiercing: false,
            });
          } else if (enemy.kind === 'drone' && (enemy.id + tier) % 2 === 0) {
            outcome.enemyAttacks.push({
              attackKind: 'bullet_fan',
              bulletKind: 'firearrow',
              fromX: enemy.x,
              fromY: enemy.y + 0.9 * enemy.scale,
              fromZ: enemy.z,
              targetX: Math.max(-4.1, Math.min(4.1, playerX)),
              targetZ: 0,
              radius: 1.45,
              countdown: 1.4,
              damage: baseDmg,
              armorPiercing: ap,
            });
          } else {
            outcome.enemyAttacks.push({
              attackKind: 'circle',
              fromX: enemy.x,
              fromY: enemy.y + 0.9 * enemy.scale,
              fromZ: enemy.z,
              targetX: Math.max(-4.1, Math.min(4.1, playerX)),
              targetZ: 0,
              radius: enemy.isElite ? 1.85 : 1.55,
              countdown: enemy.isElite
                ? tier <= 2
                  ? 1.55
                  : 1.25
                : tier <= 2
                  ? 1.65
                  : 1.35,
              damage: baseDmg,
              armorPiercing: ap,
            });
          }
        }
      }

      // 自機中心点接触判定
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

      // ライン抜け判定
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

    // 途中遭遇ノード・千両箱更新（マグネット吸引対応）
    const chestMagnetRadius = 2.65 * Math.max(1, magnetRangeMul);
    const survivingNodes: ActiveEncounterNode[] = [];
    for (const node of this.nodes) {
      node.elapsed += dt;

      if (node.kind === 'chest') {
        const dist = Math.hypot(playerX - node.x, node.z);
        if (dist <= chestMagnetRadius) {
          const dx = playerX - node.x;
          const dz = -node.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          node.x += (dx / len) * 16 * dt;
          node.z += (dz / len) * 16 * dt;
        } else {
          node.z += Math.max(3.8, scrollSpeed * 0.48) * dt;
        }
        if (Math.abs(node.x - playerX) <= 1.2 && Math.abs(node.z) <= 1.45) {
          outcome.chestPicked = true;
          continue;
        }
        if (node.z < 5.5) survivingNodes.push(node);
        continue;
      }

      if (node.kind === 'light_circle') {
        node.z = Math.min(-0.4, node.z + 5.5 * dt);
        node.x += node.vx * dt;
        if (node.x > 3.5 || node.x < -3.5) node.vx *= -1;
        outcome.activePrompt = '霊光円に追従して充填!';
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
        outcome.activePrompt = `迅雷切替 (${node.switchCount ?? 0}/3)`;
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
