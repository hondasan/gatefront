import { EQUIPMENT_MAP } from '../data/equipment';
import { ROGUE_SKILL_LIST, ROGUE_SKILL_MAP } from '../data/rogueSkills';
import type {
  DemonContractId,
  GateSnapshotItem,
  GateVisualType,
  RogueSkillId,
} from '../data/types';
import { SeededRandom } from '../engine/Random';

export type GateEffectKind =
  | 'soldiers'
  | 'soldiers_mul'
  | 'fire_rate'
  | 'airstrike'
  | 'bullets'
  | 'bullets_mul'
  | 'max_hp'
  | 'armor_add'
  | 'hp_heal'
  | 'armor_and_heal'
  | 'support_charge'
  | 'damage'
  | 'damage_half'
  | 'range'
  | 'legion_damage'
  | 'tradeoff'
  | 'equip_primary'
  | 'equip_subweapon'
  | 'equip_summon'
  | 'equip_bullet'
  | 'equip_armor'
  | 'equip_soldier'
  | 'demon_contract'
  | 'gold_summon'
  | 'gold_roulette'
  | 'gold_omikuji'
  | 'mystery'
  | 'rogue_skill';

export interface DemonContractInfo {
  id: DemonContractId;
  name: string;
  shortLabel: string;
  desc: string;
}

export const DEMON_CONTRACTS: Record<DemonContractId, DemonContractInfo> = {
  blood_festival: {
    id: 'blood_festival',
    name: '血祭りの儀',
    shortLabel: '湧き激増 × 宝箱3倍',
    desc: '20秒間、妖怪の湧きが激増する代わりに千両箱ドロップ率 3倍！',
  },
  golden_temptation: {
    id: 'golden_temptation',
    name: '黄金の誘惑',
    shortLabel: '敵速UP × 小判3倍',
    desc: '20秒間、妖怪が速くなる代わりに獲得小判 3倍！',
  },
  last_stand: {
    id: 'last_stand',
    name: '背水の陣',
    shortLabel: 'HP-25% × 攻撃+50%',
    desc: '現在体力の25%を代償に、全攻撃力 +50%！',
  },
  one_vs_thousand: {
    id: 'one_vs_thousand',
    name: '一騎当千',
    shortLabel: '足軽半減 × 将軍2倍',
    desc: '足軽が半減する代わりに将軍の攻撃力＆武器威力 2倍！',
  },
};

export interface ActiveGate {
  id: number;
  x: number;
  z: number;
  width: number;
  visualType: GateVisualType;
  effectKind: GateEffectKind;
  value: number;
  equipmentId?: string;
  rogueSkillId?: RogueSkillId;
  demonContractId?: DemonContractId;
  isNegative: boolean;
  invertProgress: number; // 0..1
  invertHp: number;
  inverted: boolean;
  passed: boolean;
  hitFlash: number;
  countUpMode: boolean;
  initialAbsValue: number;
  stepValue: number;
  stepDamageAccum: number;
  stepDamageCost: number;
  maxInvertedValue: number;
  secondaryKind?: 'soldiers' | 'fire_rate' | 'damage' | 'bullets';
  secondaryValue?: number;
  jackpotStep?: number;
}

export interface GatePassOutcome {
  positive: boolean;
  inverted: boolean;
  isJackpot?: boolean;
  label: string;
  soldiersDelta: number;
  soldiersMultiplier: number;
  fireRatePctDelta: number;
  airstrikeAdd: number;
  bulletsDelta: number;
  bulletsMultiplier: number;
  maxHpDelta: number;
  armorDelta: number;
  hpHealPct: number;
  supportChargeDelta: number;
  damagePctDelta: number;
  rangeDelta: number;
  legionDamagePctDelta: number;
  grantEquipmentId?: string;
  growthPointEarned: number;
  armorRecoveredFromSolo: boolean;
  isMystery?: boolean;
  grantRogueSkillId?: RogueSkillId;
  demonContractId?: DemonContractId;
  triggerRoulette?: boolean;
  isOmikuji?: boolean;
}

export interface PendingGuardSpawn {
  x: number;
  z: number;
  isElite: boolean;
}

export interface GateHitResult {
  inverted: boolean;
  stepped: boolean;
  prevValue: number;
  newValue: number;
  stepLabel: string | null;
}

const JACKPOT_STEPS = [
  { label: '+1', mul: 1, add: 1 },
  { label: '+2', mul: 1, add: 2 },
  { label: '+4', mul: 1, add: 4 },
  { label: '+6', mul: 1, add: 6 },
  { label: '×2', mul: 2, add: 0 },
] as const;

const PHASE_DISTANCES = [54, 72, 62, 86] as const;

const SHIKIGAMI_IDS = [
  'summon_mech_dog',
  'summon_falcon_gunship',
  'summon_titan_mech',
  'summon_frost_guard',
  'summon_flame_wyvern',
];

export class GateSystem {
  gates: ActiveGate[] = [];
  pendingGuardSpawns: PendingGuardSpawn[] = [];
  private nextGateId = 1;
  soloGatePassCount = 0;
  private spawnDistanceAccum = 0;
  private spawnPhase = 0;
  private spawnedPairCount = 0;
  bonusRewardPairsLeft = 0;

  reset(soloPassCount = 0): void {
    this.gates = [];
    this.pendingGuardSpawns = [];
    this.soloGatePassCount = soloPassCount;
    this.spawnDistanceAccum = 18;
    this.spawnPhase = 0;
    this.spawnedPairCount = 0;
    this.bonusRewardPairsLeft = 0;
  }

  queueBossRewardGates(count: number = 2): void {
    this.bonusRewardPairsLeft = Math.max(this.bonusRewardPairsLeft, count);
    this.spawnDistanceAccum = Math.max(this.spawnDistanceAccum, 18);
  }

  consumePendingGuards(): PendingGuardSpawn[] {
    if (this.pendingGuardSpawns.length === 0) return [];
    return this.pendingGuardSpawns.splice(0, this.pendingGuardSpawns.length);
  }

  updateSpawn(
    distanceDelta: number,
    tier: number,
    rng: SeededRandom,
    _ownedPrimaryIds?: string[],
    mysteryRateMul: number = 1.0,
    currentDistance: number = 120
  ): void {
    this.spawnDistanceAccum += distanceDelta;
    const threshold =
      this.bonusRewardPairsLeft > 0
        ? 26
        : PHASE_DISTANCES[this.spawnPhase % PHASE_DISTANCES.length];
    if (this.spawnDistanceAccum >= threshold) {
      this.spawnDistanceAccum = 0;
      if (this.bonusRewardPairsLeft > 0) {
        this.bonusRewardPairsLeft -= 1;
        this.spawnBossRewardPair(tier, rng, -54);
        return;
      }
      this.spawnPhase = (this.spawnPhase + 1) % PHASE_DISTANCES.length;
      this.spawnPair(tier, rng, -54, _ownedPrimaryIds, mysteryRateMul, currentDistance);
    }
  }

  private spawnBossRewardPair(tier: number, rng: SeededRandom, z: number): void {
    // 大妖怪討伐後：金鳥居（式神降臨 or 千両箱即発動）× 青鳥居（堅実回復・増援）
    const leftGate = this.createGoldShrineGate(-2.35, z, tier, rng, 'gold_summon');
    const rightGate = this.createGoldShrineGate(2.35, z, tier, rng, 'gold_roulette');
    this.gates.push(leftGate, rightGate);
  }

  spawnPair(
    tier: number,
    rng: SeededRandom,
    z: number = -54,
    _ownedPrimaryIds: string[] = [],
    mysteryRateMul: number = 1.0,
    currentDistance: number = 120
  ): void {
    this.spawnedPairCount += 1;
    const allowRed = currentDistance >= 100 || tier >= 2;
    const allowPurple = currentDistance >= 80 || tier >= 2;
    const goldChance = Math.min(0.28, 0.16 * mysteryRateMul);

    // パターン1: 金の神域鳥居（約16%）× 青の鳥居
    if (this.spawnedPairCount >= 2 && rng.next() < goldChance) {
      const goldOnLeft = rng.next() < 0.5;
      const goldGate = this.createGoldShrineGate(goldOnLeft ? -2.35 : 2.35, z, tier, rng);
      const blueGate = this.createBlueTacticalGate(goldOnLeft ? 2.35 : -2.35, z, tier, rng);
      this.gates.push(goldOnLeft ? goldGate : blueGate, goldOnLeft ? blueGate : goldGate);
      return;
    }

    // パターン2: 紫の妖魔契約（安全な青の反対側に配置して二択で悩ませる）
    if (allowPurple && rng.next() < 0.34) {
      const purpleOnLeft = rng.next() < 0.5;
      const purpleGate = this.createPurpleContractGate(purpleOnLeft ? -2.35 : 2.35, z, tier, rng);
      const blueGate = this.createBlueTacticalGate(purpleOnLeft ? 2.35 : -2.35, z, tier, rng);
      this.gates.push(
        purpleOnLeft ? purpleGate : blueGate,
        purpleOnLeft ? blueGate : purpleGate
      );
      if (rng.next() < 0.45) {
        this.pendingGuardSpawns.push({
          x: purpleOnLeft ? -2.35 : 2.35,
          z: z + 11,
          isElite: tier >= 2,
        });
      }
      return;
    }

    // パターン3: 100m以降の深紅の呪い鳥居（撃って浄化）× 青鳥居 or 両方深紅
    if (allowRed && rng.next() < 0.52) {
      const bothRed = tier >= 2 && rng.next() < 0.32;
      if (bothRed) {
        this.gates.push(
          this.createRedCountUpGate(-2.35, z, tier, rng),
          this.createRedCountUpGate(2.35, z, tier, rng)
        );
        return;
      }
      const redOnLeft = rng.next() < 0.5;
      const redGate = this.createRedCountUpGate(redOnLeft ? -2.35 : 2.35, z, tier, rng);
      const blueGate = this.createBlueTacticalGate(redOnLeft ? 2.35 : -2.35, z, tier, rng);
      this.gates.push(redOnLeft ? redGate : blueGate, redOnLeft ? blueGate : redGate);
      return;
    }

    // パターン4: 青の鳥居（王道・戦力）の2択（異なる効果）
    const blueEffects: Array<'soldiers' | 'fire_rate' | 'armor_and_heal' | 'support_charge'> = [
      'soldiers',
      'fire_rate',
      'armor_and_heal',
      'support_charge',
    ];
    const leftKind = rng.pick(blueEffects);
    const rightKind = rng.pick(blueEffects.filter((k) => k !== leftKind));
    this.gates.push(
      this.createBlueTacticalGate(-2.35, z, tier, rng, leftKind),
      this.createBlueTacticalGate(2.35, z, tier, rng, rightKind)
    );
  }

  createBlueTacticalGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom,
    explicitKind?: 'soldiers' | 'fire_rate' | 'armor_and_heal' | 'support_charge'
  ): ActiveGate {
    const kind =
      explicitKind ??
      rng.pick(['soldiers', 'fire_rate', 'armor_and_heal', 'support_charge'] as const);
    if (kind === 'soldiers') {
      return this.makePositiveGate(x, z, tier, 'blue', 'soldiers', rng.pick([2, 3]));
    }
    if (kind === 'fire_rate') {
      return this.makePositiveGate(x, z, tier, 'blue', 'fire_rate', 20);
    }
    if (kind === 'armor_and_heal') {
      return this.makePositiveGate(x, z, tier, 'blue', 'armor_and_heal', 1);
    }
    return this.makePositiveGate(x, z, tier, 'blue', 'support_charge', 45);
  }

  createPurpleContractGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom,
    explicitContract?: DemonContractId
  ): ActiveGate {
    const ids: DemonContractId[] = [
      'blood_festival',
      'golden_temptation',
      'last_stand',
      'one_vs_thousand',
    ];
    const contractId = explicitContract ?? rng.pick(ids);
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType: 'purple',
      effectKind: 'demon_contract',
      value: 1,
      demonContractId: contractId,
      isNegative: false,
      invertProgress: 0,
      invertHp: 95 + (tier - 1) * 35,
      inverted: false,
      passed: false,
      hitFlash: 0,
      countUpMode: false,
      initialAbsValue: 1,
      stepValue: 1,
      stepDamageAccum: 0,
      stepDamageCost: 22,
      maxInvertedValue: 1,
    };
  }

  createGoldShrineGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom,
    explicitKind?: 'gold_summon' | 'gold_roulette' | 'gold_omikuji'
  ): ActiveGate {
    const kind =
      explicitKind ??
      rng.pick(['gold_summon', 'gold_roulette', 'gold_omikuji'] as const);
    const summonId = kind === 'gold_summon' ? rng.pick(SHIKIGAMI_IDS) : undefined;
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType: 'gold',
      effectKind: kind,
      value: 1,
      equipmentId: summonId,
      isNegative: false,
      invertProgress: 0,
      invertHp: 95 + (tier - 1) * 35,
      inverted: false,
      passed: false,
      hitFlash: 0,
      countUpMode: false,
      initialAbsValue: 1,
      stepValue: 1,
      stepDamageAccum: 0,
      stepDamageCost: 22,
      maxInvertedValue: 1,
    };
  }

  createCustomGate(params: {
    x: number;
    z: number;
    visualType: GateVisualType;
    effectKind: GateEffectKind;
    value: number;
    isNegative?: boolean;
    invertHp?: number;
    equipmentId?: string;
    demonContractId?: DemonContractId;
    countUpMode?: boolean;
    stepValue?: number;
    stepDamageCost?: number;
    maxInvertedValue?: number;
    secondaryKind?: ActiveGate['secondaryKind'];
    secondaryValue?: number;
  }): ActiveGate {
    const absVal = Math.max(1, Math.abs(params.value));
    const countUpMode = Boolean(params.countUpMode);
    const stepValue = params.stepValue ?? (params.effectKind === 'soldiers' ? 1 : 5);
    const stepDamageCost = params.stepDamageCost ?? 22;
    const maxInvertedValue =
      params.maxInvertedValue ?? (params.effectKind === 'soldiers' ? 4 : 35);

    const gate: ActiveGate = {
      id: this.nextGateId++,
      x: params.x,
      z: params.z,
      width: 3.6,
      visualType: params.visualType,
      effectKind: params.effectKind,
      value: params.value,
      equipmentId: params.equipmentId,
      demonContractId: params.demonContractId,
      isNegative: Boolean(params.isNegative),
      invertProgress: 0,
      invertHp: params.invertHp ?? 45,
      inverted: false,
      passed: false,
      hitFlash: 0,
      countUpMode,
      initialAbsValue: absVal,
      stepValue,
      stepDamageAccum: 0,
      stepDamageCost,
      maxInvertedValue,
      secondaryKind: params.secondaryKind,
      secondaryValue: params.secondaryValue,
      jackpotStep: params.visualType === 'jackpot' ? 0 : undefined,
    };
    this.gates.push(gate);
    return gate;
  }

  createJackpotGate(x: number, z: number, tier: number): ActiveGate {
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType: 'jackpot',
      effectKind: 'soldiers',
      value: 1,
      isNegative: false,
      invertProgress: 0,
      invertHp: 135,
      inverted: false,
      passed: false,
      hitFlash: 0,
      countUpMode: true,
      initialAbsValue: 1,
      stepValue: 1,
      stepDamageAccum: 0,
      stepDamageCost: 34 + (tier - 1) * 12,
      maxInvertedValue: JACKPOT_STEPS.length - 1,
      jackpotStep: 0,
    };
  }

  private createRedCountUpGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom
  ): ActiveGate {
    const invertHp = 135 + (tier - 1) * 55;
    const stepDamageCost = 34 + (tier - 1) * 14;
    const roll = rng.next();

    if (roll < 0.25) {
      return {
        id: this.nextGateId++,
        x,
        z,
        width: 3.6,
        visualType: 'red',
        effectKind: 'bullets_mul',
        value: -2,
        isNegative: true,
        invertProgress: 0,
        invertHp: 145 + (tier - 1) * 55,
        inverted: false,
        passed: false,
        hitFlash: 0,
        countUpMode: false,
        initialAbsValue: 2,
        stepValue: 1,
        stepDamageAccum: 0,
        stepDamageCost,
        maxInvertedValue: 1,
      };
    }
    if (roll < 0.5) {
      return {
        id: this.nextGateId++,
        x,
        z,
        width: 3.6,
        visualType: 'red',
        effectKind: 'damage_half',
        value: -50,
        isNegative: true,
        invertProgress: 0,
        invertHp,
        inverted: false,
        passed: false,
        hitFlash: 0,
        countUpMode: false,
        initialAbsValue: 50,
        stepValue: 10,
        stepDamageAccum: 0,
        stepDamageCost,
        maxInvertedValue: 40,
      };
    }

    const redPool: Array<{
      kind: 'soldiers' | 'fire_rate' | 'damage';
      value: number;
      step: number;
      maxPos: number;
    }> = [
      { kind: 'soldiers', value: -3, step: 1, maxPos: 4 },
      { kind: 'fire_rate', value: -20, step: 5, maxPos: 35 },
      { kind: 'damage', value: -25, step: 5, maxPos: 40 },
    ];
    const pick = rng.pick(redPool);
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType: 'red',
      effectKind: pick.kind,
      value: pick.value,
      isNegative: true,
      invertProgress: 0,
      invertHp,
      inverted: false,
      passed: false,
      hitFlash: 0,
      countUpMode: true,
      initialAbsValue: Math.max(1, Math.abs(pick.value)),
      stepValue: pick.step,
      stepDamageAccum: 0,
      stepDamageCost,
      maxInvertedValue: pick.maxPos,
    };
  }

  private makePositiveGate(
    x: number,
    z: number,
    tier: number,
    visualType: GateVisualType,
    effectKind: GateEffectKind,
    value: number
  ): ActiveGate {
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType,
      effectKind,
      value,
      isNegative: false,
      invertProgress: 0,
      invertHp: 95 + (tier - 1) * 38,
      inverted: false,
      passed: false,
      hitFlash: 0,
      countUpMode: false,
      initialAbsValue: Math.max(1, Math.abs(value)),
      stepValue: 1,
      stepDamageAccum: 0,
      stepDamageCost: 22,
      maxInvertedValue: value,
    };
  }

  createMysteryGate(x: number, z: number, tier: number): ActiveGate {
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType: 'mystery',
      effectKind: 'mystery',
      value: 1,
      isNegative: false,
      invertProgress: 0,
      invertHp: 95 + (tier - 1) * 38,
      inverted: false,
      passed: false,
      hitFlash: 0,
      countUpMode: false,
      initialAbsValue: 1,
      stepValue: 1,
      stepDamageAccum: 0,
      stepDamageCost: 22,
      maxInvertedValue: 1,
    };
  }

  createRogueSkillGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom,
    explicitSkillId?: RogueSkillId
  ): ActiveGate {
    const skill = explicitSkillId
      ? ROGUE_SKILL_MAP[explicitSkillId]
      : rng.pick(ROGUE_SKILL_LIST);
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType: 'skill',
      effectKind: 'rogue_skill',
      value: 1,
      rogueSkillId: skill.id,
      isNegative: false,
      invertProgress: 0,
      invertHp: 95 + (tier - 1) * 38,
      inverted: false,
      passed: false,
      hitFlash: 0,
      countUpMode: false,
      initialAbsValue: 1,
      stepValue: 1,
      stepDamageAccum: 0,
      stepDamageCost: 22,
      maxInvertedValue: 1,
    };
  }

  applyBulletHitToGate(gate: ActiveGate, damage: number, invertSpeedMul: number = 1.0): boolean {
    return this.applyBulletHitToGateDetailed(gate, damage, invertSpeedMul).inverted;
  }

  applyBulletHitToGateDetailed(
    gate: ActiveGate,
    damage: number,
    invertSpeedMul: number = 1.0
  ): GateHitResult {
    const empty: GateHitResult = {
      inverted: false,
      stepped: false,
      prevValue: gate.value,
      newValue: gate.value,
      stepLabel: null,
    };
    if (gate.passed) return empty;

    if (gate.visualType === 'jackpot') {
      const prevStep = gate.jackpotStep ?? 0;
      const maxStep = JACKPOT_STEPS.length - 1;
      if (prevStep >= maxStep) return empty;

      gate.hitFlash = 1.0;
      gate.stepDamageAccum += damage * invertSpeedMul;
      const cost = Math.max(12, gate.stepDamageCost);
      let curStep = prevStep;
      let stepped = false;
      while (gate.stepDamageAccum >= cost && curStep < maxStep) {
        gate.stepDamageAccum -= cost;
        curStep += 1;
        stepped = true;
      }
      gate.jackpotStep = curStep;
      gate.invertProgress = curStep / maxStep;
      const info = JACKPOT_STEPS[curStep];
      gate.value = info.mul > 1 ? info.mul : info.add;

      return {
        inverted: false,
        stepped,
        prevValue: prevStep,
        newValue: curStep,
        stepLabel: stepped
          ? curStep === maxStep
            ? '大吉 ×2!!'
            : `昇格 ${info.label}!`
          : null,
      };
    }

    if (gate.countUpMode) {
      if (gate.value >= gate.maxInvertedValue && !gate.isNegative) return empty;
      gate.hitFlash = 1.0;
      gate.stepDamageAccum += damage * invertSpeedMul;
      const cost = Math.max(10, gate.stepDamageCost);
      const prevValue = gate.value;
      let newlyInverted = false;
      let stepped = false;

      while (gate.stepDamageAccum >= cost && gate.value < gate.maxInvertedValue) {
        gate.stepDamageAccum -= cost;
        stepped = true;
        const wasNeg = gate.value < 0;
        let nextVal = gate.value + gate.stepValue;
        if (wasNeg && nextVal >= 0) {
          nextVal = nextVal === 0 ? gate.stepValue : nextVal;
        }
        gate.value = Math.min(gate.maxInvertedValue, nextVal);
        if (wasNeg && gate.value > 0) {
          gate.isNegative = false;
          gate.inverted = true;
          gate.invertProgress = 1;
          gate.visualType = 'gold';
          newlyInverted = true;
        }
      }

      if (gate.isNegative) {
        const ratioRemaining = Math.abs(gate.value) / Math.max(1, gate.initialAbsValue);
        gate.invertProgress = Math.max(
          0.08,
          Math.min(0.95, 1 - ratioRemaining + (gate.stepDamageAccum / cost) * 0.15)
        );
      }

      let stepLabel: string | null = null;
      if (stepped && gate.value !== prevValue) {
        const fmt = (v: number) => (v >= 0 ? `+${v}` : `${v}`);
        stepLabel = newlyInverted ? `浄化 ${fmt(gate.value)}!` : `${fmt(prevValue)} → ${fmt(gate.value)}`;
      }
      return {
        inverted: newlyInverted,
        stepped,
        prevValue,
        newValue: gate.value,
        stepLabel,
      };
    }

    if (!gate.isNegative || gate.inverted) return empty;
    const prevValue = gate.value;
    gate.hitFlash = 1.0;
    gate.invertProgress = Math.min(
      1,
      gate.invertProgress + (damage * invertSpeedMul) / Math.max(12, gate.invertHp)
    );
    if (gate.invertProgress >= 1) {
      gate.inverted = true;
      gate.isNegative = false;
      if (gate.effectKind === 'damage_half') {
        gate.effectKind = 'damage';
        gate.value = 40;
      } else if (gate.effectKind === 'bullets_mul') {
        gate.value = 1;
        gate.effectKind = 'bullets';
      } else {
        gate.value = Math.abs(gate.value);
      }
      gate.visualType = 'gold';
      return {
        inverted: true,
        stepped: true,
        prevValue,
        newValue: gate.value,
        stepLabel: gate.effectKind === 'damage' ? '浄化 攻撃+40%!' : '浄化 弾数+1!',
      };
    }
    return empty;
  }

  advanceAndCheckPass(
    scrollSpeed: number,
    dt: number,
    playerX: number,
    context: { isSolo: boolean; primaryMaxLevel: number }
  ): GatePassOutcome[] {
    const outcomes: GatePassOutcome[] = [];
    const remaining: ActiveGate[] = [];

    for (const gate of this.gates) {
      if (gate.hitFlash > 0) {
        gate.hitFlash = Math.max(0, gate.hitFlash - dt * 5.5);
      }
      const prevZ = gate.z;
      gate.z += scrollSpeed * dt;

      if (!gate.passed && prevZ < 0 && gate.z >= 0) {
        if (Math.abs(playerX - gate.x) <= gate.width * 0.52) {
          gate.passed = true;
          outcomes.push(this.resolveGatePass(gate, context));
        }
      }

      if (gate.z < 10) {
        remaining.push(gate);
      }
    }

    this.gates = remaining;
    return outcomes;
  }

  private resolveGatePass(
    gate: ActiveGate,
    context: { isSolo: boolean; primaryMaxLevel: number }
  ): GatePassOutcome {
    const positive = !gate.isNegative;
    const labels = this.formatGateLabel(gate);
    const outcome: GatePassOutcome = {
      positive,
      inverted: gate.inverted,
      isJackpot: gate.visualType === 'jackpot',
      isMystery: gate.visualType === 'mystery',
      label: gate.equipmentId
        ? labels.main
        : gate.demonContractId
          ? labels.main
          : gate.rogueSkillId
            ? labels.main
            : `${labels.top} ${labels.main}`,
      soldiersDelta: 0,
      soldiersMultiplier: 1,
      fireRatePctDelta: 0,
      airstrikeAdd: 0,
      bulletsDelta: 0,
      bulletsMultiplier: 1,
      maxHpDelta: 0,
      armorDelta: 0,
      hpHealPct: 0,
      supportChargeDelta: 0,
      damagePctDelta: 0,
      rangeDelta: 0,
      legionDamagePctDelta: 0,
      grantEquipmentId: gate.equipmentId,
      grantRogueSkillId: gate.rogueSkillId,
      demonContractId: gate.demonContractId,
      triggerRoulette: gate.effectKind === 'gold_roulette',
      isOmikuji: gate.effectKind === 'gold_omikuji',
      growthPointEarned: positive ? 1 : 0,
      armorRecoveredFromSolo: false,
    };

    if (
      gate.visualType === 'mystery' ||
      gate.effectKind === 'rogue_skill' ||
      gate.effectKind === 'demon_contract' ||
      gate.effectKind === 'gold_summon' ||
      gate.effectKind === 'gold_roulette' ||
      gate.effectKind === 'gold_omikuji'
    ) {
      return outcome;
    }

    if (gate.visualType === 'jackpot') {
      const stepIdx = Math.max(0, Math.min(JACKPOT_STEPS.length - 1, gate.jackpotStep ?? 0));
      const info = JACKPOT_STEPS[stepIdx];
      if (info.mul > 1) {
        outcome.soldiersMultiplier = info.mul;
      } else {
        outcome.soldiersDelta = info.add;
      }
      return outcome;
    }

    switch (gate.effectKind) {
      case 'soldiers':
        outcome.soldiersDelta = gate.value;
        break;
      case 'soldiers_mul':
        outcome.soldiersMultiplier = Math.max(2, gate.value);
        break;
      case 'fire_rate':
        outcome.fireRatePctDelta = gate.value;
        break;
      case 'airstrike':
        outcome.airstrikeAdd = gate.value;
        break;
      case 'bullets':
        outcome.bulletsDelta = gate.value;
        break;
      case 'bullets_mul':
        if (gate.isNegative) {
          outcome.bulletsDelta = -1;
        } else {
          outcome.bulletsMultiplier = Math.max(2, gate.value);
        }
        break;
      case 'max_hp':
        outcome.maxHpDelta = gate.value;
        break;
      case 'armor_add':
        outcome.armorDelta = gate.value;
        break;
      case 'hp_heal':
        outcome.hpHealPct = gate.value;
        break;
      case 'armor_and_heal':
        outcome.armorDelta = 1;
        outcome.hpHealPct = 28;
        break;
      case 'support_charge':
        outcome.supportChargeDelta = gate.value;
        break;
      case 'damage':
        outcome.damagePctDelta = gate.value;
        break;
      case 'damage_half':
        outcome.damagePctDelta = -45;
        break;
      case 'range':
        outcome.rangeDelta = gate.value;
        break;
      case 'legion_damage':
        outcome.legionDamagePctDelta = gate.value;
        break;
      case 'tradeoff': {
        if (gate.secondaryKind === 'fire_rate') {
          outcome.damagePctDelta = gate.value;
          outcome.fireRatePctDelta = gate.secondaryValue ?? -10;
        } else if (gate.secondaryKind === 'soldiers') {
          outcome.bulletsDelta = gate.value;
          outcome.soldiersDelta = gate.secondaryValue ?? -2;
        } else if (gate.secondaryKind === 'damage') {
          outcome.soldiersDelta = gate.value;
          outcome.damagePctDelta = gate.secondaryValue ?? -12;
        }
        break;
      }
      default:
        break;
    }

    if (positive && context.isSolo && context.primaryMaxLevel >= 5) {
      this.soloGatePassCount += 1;
      const threshold = context.primaryMaxLevel >= 8 ? 4 : 6;
      if (this.soloGatePassCount % threshold === 0) {
        outcome.armorRecoveredFromSolo = true;
      }
    }

    return outcome;
  }

  formatGateLabel(gate: ActiveGate): { top: string; main: string; sub: string } {
    if (gate.visualType === 'mystery') {
      return {
        top: '神域鳥居',
        main: '？',
        sub: '吉凶おみくじ',
      };
    }
    if (gate.effectKind === 'gold_omikuji') {
      return {
        top: '神域おみくじ',
        main: '？',
        sub: '大吉か凶か!',
      };
    }
    if (gate.effectKind === 'gold_roulette') {
      return {
        top: '神域褒美',
        main: '千両箱',
        sub: '即ルーレット!',
      };
    }
    if (gate.effectKind === 'gold_summon' && gate.equipmentId && EQUIPMENT_MAP[gate.equipmentId]) {
      const eq = EQUIPMENT_MAP[gate.equipmentId];
      return {
        top: '式神降臨',
        main: eq.name,
        sub: eq.shortDesc.slice(0, 12),
      };
    }
    if (gate.demonContractId && DEMON_CONTRACTS[gate.demonContractId]) {
      const c = DEMON_CONTRACTS[gate.demonContractId];
      return {
        top: '妖魔ノ契約',
        main: c.name,
        sub: c.shortLabel,
      };
    }
    if (gate.rogueSkillId && ROGUE_SKILL_MAP[gate.rogueSkillId]) {
      const sk = ROGUE_SKILL_MAP[gate.rogueSkillId];
      return {
        top: '奥義鳥居',
        main: sk.name,
        sub: sk.shortTag,
      };
    }
    if (gate.visualType === 'jackpot') {
      const stepIdx = Math.max(0, Math.min(JACKPOT_STEPS.length - 1, gate.jackpotStep ?? 0));
      const info = JACKPOT_STEPS[stepIdx];
      return {
        top: '大吉鳥居',
        main: info.label,
        sub: stepIdx < JACKPOT_STEPS.length - 1 ? '撃って昇格!' : '極!',
      };
    }
    if (gate.equipmentId && EQUIPMENT_MAP[gate.equipmentId]) {
      const eq = EQUIPMENT_MAP[gate.equipmentId];
      return { top: '神域召喚', main: eq.name, sub: eq.roleTag };
    }

    switch (gate.effectKind) {
      case 'soldiers':
        return {
          top: gate.inverted ? '足軽(浄化)' : '足軽増員',
          main: gate.value >= 0 ? `+${gate.value}` : `${gate.value}`,
          sub: gate.isNegative ? '撃って浄化!' : '',
        };
      case 'soldiers_mul':
        return {
          top: '足軽倍増',
          main: `×${Math.max(2, gate.value)}`,
          sub: '',
        };
      case 'fire_rate':
        return {
          top: gate.inverted ? '連射(浄化)' : '連射速度',
          main: gate.value >= 0 ? `+${gate.value}%` : `${gate.value}%`,
          sub: gate.isNegative ? '撃って浄化!' : '',
        };
      case 'airstrike':
        return {
          top: '自動火矢',
          main: `+${gate.value}`,
          sub: '',
        };
      case 'bullets':
        return {
          top: gate.inverted ? '弾数(浄化)' : '弾数',
          main: gate.isNegative ? '÷2' : `+${gate.value}`,
          sub: gate.isNegative ? '撃って浄化!' : '',
        };
      case 'bullets_mul':
        return {
          top: gate.inverted ? '弾数(浄化)' : '呪い弾数',
          main: gate.isNegative ? '÷2' : `+1`,
          sub: gate.isNegative ? '未浄化 弾÷2' : '浄化完了!',
        };
      case 'damage_half':
        return {
          top: '呪い火力',
          main: '÷2',
          sub: '撃って浄化!',
        };
      case 'max_hp':
        return {
          top: '最大体力',
          main: `+${gate.value}`,
          sub: '',
        };
      case 'armor_add':
        return {
          top: '大鎧修復',
          main: `+${gate.value}`,
          sub: '',
        };
      case 'armor_and_heal':
        return {
          top: '鎧と薬',
          main: '鎧+1&癒',
          sub: '体力回復28%',
        };
      case 'hp_heal':
        return {
          top: '体力回復',
          main: `+${gate.value}%`,
          sub: '',
        };
      case 'support_charge':
        return {
          top: '千本火矢',
          main: `+${gate.value}%`,
          sub: '必殺充填',
        };
      case 'damage':
        return {
          top: gate.inverted ? '攻撃(浄化)' : '攻撃力',
          main: gate.value >= 0 ? `+${gate.value}%` : `${gate.value}%`,
          sub: gate.isNegative ? '撃って浄化!' : '',
        };
      case 'range':
        return {
          top: '射程',
          main: `+${gate.value}`,
          sub: '',
        };
      case 'legion_damage':
        return {
          top: '足軽火力',
          main: `+${gate.value}%`,
          sub: '',
        };
      case 'tradeoff': {
        if (gate.secondaryKind === 'fire_rate') {
          return {
            top: '戦術交換',
            main: `攻撃+${gate.value}%`,
            sub: `連射${gate.secondaryValue ?? -10}%`,
          };
        }
        if (gate.secondaryKind === 'soldiers') {
          return {
            top: '戦術交換',
            main: `弾数+${gate.value}`,
            sub: `足軽${gate.secondaryValue ?? -2}`,
          };
        }
        return {
          top: '戦術交換',
          main: `足軽+${gate.value}`,
          sub: `攻撃${gate.secondaryValue ?? -12}%`,
        };
      }
      default:
        return { top: '強化', main: '+1', sub: '' };
    }
  }

  getUpcomingGatePreview(
    playerX: number,
    state: {
      soldiersCount: number;
      maxHp: number;
      damagePct: number;
      fireRatePct: number;
      bulletsPerShot: number;
      rangeValue: number;
    }
  ): { label: string; before: string; after: string; positive: boolean } | null {
    let best: ActiveGate | null = null;
    for (const gate of this.gates) {
      if (gate.passed || gate.z < -20 || gate.z > -0.3) continue;
      if (Math.abs(playerX - gate.x) <= gate.width * 0.55) {
        if (!best || gate.z > best.z) best = gate;
      }
    }
    if (!best) return null;

    const positive = !best.isNegative;
    if (best.demonContractId && DEMON_CONTRACTS[best.demonContractId]) {
      const c = DEMON_CONTRACTS[best.demonContractId];
      return {
        label: `妖魔契約: ${c.name}`,
        before: '危険',
        after: c.shortLabel,
        positive: true,
      };
    }
    if (best.effectKind === 'gold_roulette') {
      return {
        label: '金鳥居',
        before: '千両箱',
        after: 'ルーレット即発動!',
        positive: true,
      };
    }
    if (best.effectKind === 'gold_omikuji' || best.visualType === 'mystery') {
      return {
        label: '神域おみくじ',
        before: '？',
        after: '大吉 or 大鬼出現!',
        positive: true,
      };
    }
    if (best.effectKind === 'gold_summon' && best.equipmentId && EQUIPMENT_MAP[best.equipmentId]) {
      const eq = EQUIPMENT_MAP[best.equipmentId];
      return {
        label: '式神降臨',
        before: eq.name,
        after: '即召喚!',
        positive: true,
      };
    }
    if (best.effectKind === 'armor_and_heal') {
      return {
        label: '青鳥居',
        before: '守り',
        after: '装甲+1 & 体力28%回復',
        positive: true,
      };
    }
    if (best.effectKind === 'damage_half') {
      return {
        label: '呪い火力',
        before: `${state.damagePct}%`,
        after: `${Math.round(state.damagePct * 0.55)}%`,
        positive: false,
      };
    }
    if (best.effectKind === 'soldiers') {
      return {
        label: '足軽',
        before: `${state.soldiersCount}人`,
        after: `${Math.max(0, state.soldiersCount + best.value)}人`,
        positive,
      };
    }
    if (best.effectKind === 'fire_rate') {
      return {
        label: '連射速度',
        before: `${state.fireRatePct}%`,
        after: `${Math.max(45, state.fireRatePct + best.value)}%`,
        positive,
      };
    }
    if (best.effectKind === 'damage') {
      return {
        label: '攻撃力',
        before: `${state.damagePct}%`,
        after: `${Math.max(40, state.damagePct + best.value)}%`,
        positive,
      };
    }
    if (best.effectKind === 'support_charge') {
      return {
        label: '千本火矢',
        before: '必殺ゲージ',
        after: `+${best.value}%`,
        positive: true,
      };
    }
    if (best.effectKind === 'bullets' || best.effectKind === 'bullets_mul') {
      const next = best.isNegative
        ? Math.max(1, Math.floor(state.bulletsPerShot / 2))
        : state.bulletsPerShot + Math.max(1, best.value);
      return {
        label: '弾数',
        before: `${state.bulletsPerShot}発`,
        after: `${next}発`,
        positive,
      };
    }
    const lbl = this.formatGateLabel(best);
    return {
      label: lbl.top,
      before: lbl.main,
      after: lbl.sub || '発動',
      positive,
    };
  }

  getSnapshots(): GateSnapshotItem[] {
    return this.gates.map((g) => {
      const labels = this.formatGateLabel(g);
      return {
        id: g.id,
        x: g.x,
        z: g.z,
        width: g.width,
        visualType: g.visualType,
        labelTop: labels.top,
        labelMain: labels.main,
        labelSub: labels.sub,
        invertProgress: g.invertProgress,
        inverted: g.inverted,
        passed: g.passed,
        hitFlash: g.hitFlash,
      };
    });
  }
}
