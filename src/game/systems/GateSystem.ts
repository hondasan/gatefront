import { EQUIPMENT_LIST, EQUIPMENT_MAP } from '../data/equipment';
import { ROGUE_SKILL_LIST, ROGUE_SKILL_MAP } from '../data/rogueSkills';
import type { GateSnapshotItem, GateVisualType, RogueSkillId } from '../data/types';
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
  | 'support_charge'
  | 'damage'
  | 'range'
  | 'legion_damage'
  | 'tradeoff'
  | 'equip_primary'
  | 'equip_subweapon'
  | 'equip_summon'
  | 'equip_bullet'
  | 'equip_armor'
  | 'equip_soldier'
  | 'mystery'
  | 'rogue_skill';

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

const PHASE_DISTANCES = [56, 74, 64, 88] as const;

export class GateSystem {
  gates: ActiveGate[] = [];
  pendingGuardSpawns: PendingGuardSpawn[] = [];
  private nextGateId = 1;
  soloGatePassCount = 0;
  private spawnDistanceAccum = 0;
  private spawnPhase = 0;
  private spawnedPairCount = 0;
  private grantedStarterWeapon = false;
  private grantedStarterRogueSkill = false;
  bonusRewardPairsLeft = 0;

  reset(soloPassCount = 0): void {
    this.gates = [];
    this.pendingGuardSpawns = [];
    this.soloGatePassCount = soloPassCount;
    this.spawnDistanceAccum = 18;
    this.spawnPhase = 0;
    this.spawnedPairCount = 0;
    this.grantedStarterWeapon = false;
    this.grantedStarterRogueSkill = false;
    this.bonusRewardPairsLeft = 0;
  }

  queueBossRewardGates(count: number = 3): void {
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
    ownedPrimaryIds?: string[],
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
      this.spawnPair(tier, rng, -54, ownedPrimaryIds, mysteryRateMul, currentDistance);
    }
  }

  private spawnBossRewardPair(tier: number, rng: SeededRandom, z: number): void {
    const cats: Array<'subweapon' | 'summon' | 'armor' | 'bullet'> = [
      'subweapon',
      'summon',
      'armor',
      'bullet',
    ];
    const leftCat = rng.pick(cats);
    const rightCat = rng.pick(cats.filter((c) => c !== leftCat));
    const leftGate = this.createEquipmentGateForCategory(-2.35, z, tier, rng, leftCat);
    const rightGate = this.createEquipmentGateForCategory(2.35, z, tier, rng, rightCat);
    this.gates.push(leftGate, rightGate);
  }

  private createEquipmentGateForCategory(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom,
    cat: 'subweapon' | 'summon' | 'armor' | 'bullet'
  ): ActiveGate {
    const visualType: GateVisualType =
      cat === 'bullet'
        ? 'weapon'
        : cat === 'subweapon' || cat === 'armor'
          ? 'subweapon'
          : 'summon';
    const candidates = EQUIPMENT_LIST.filter((eq) => eq.category === cat);
    const chosen = rng.pick(candidates);
    const effectKind: GateEffectKind =
      cat === 'bullet'
        ? 'equip_bullet'
        : cat === 'subweapon'
          ? 'equip_subweapon'
          : cat === 'armor'
            ? 'equip_armor'
            : 'equip_summon';
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType,
      effectKind,
      value: 1,
      equipmentId: chosen.id,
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

  spawnPair(
    tier: number,
    rng: SeededRandom,
    z: number = -54,
    ownedPrimaryIds: string[] = ['primary_blue_falcon'],
    mysteryRateMul: number = 1.0,
    currentDistance: number = 120
  ): void {
    this.spawnedPairCount += 1;
    const phase = this.spawnPhase;
    const allowRed = currentDistance >= 100 || tier >= 2;
    const allowSkillAndMystery = currentDistance >= 220 || tier >= 2;

    // 序盤1〜2回目のゲートで必ず未所持の主武器鳥居を出現させる
    if (
      !this.grantedStarterWeapon &&
      (this.spawnedPairCount === 2 || (this.spawnedPairCount === 1 && rng.next() < 0.45))
    ) {
      this.grantedStarterWeapon = true;
      const weaponOnLeft = rng.next() < 0.5;
      const weaponGate = this.createPrimaryWeaponGate(
        weaponOnLeft ? -2.35 : 2.35,
        z,
        tier,
        rng,
        ownedPrimaryIds
      );
      const altGate = this.createRandomGate(
        weaponOnLeft ? 2.35 : -2.35,
        z,
        tier,
        rng,
        weaponGate.visualType,
        mysteryRateMul,
        allowRed,
        allowSkillAndMystery
      );
      this.gates.push(weaponOnLeft ? weaponGate : altGate, weaponOnLeft ? altGate : weaponGate);
      return;
    }

    // 中盤以降（220m〜）で奥義鳥居・妖鳥居を体験できるようにする
    if (allowSkillAndMystery && !this.grantedStarterRogueSkill) {
      this.grantedStarterRogueSkill = true;
      const skillOnLeft = rng.next() < 0.5;
      const skillGate = this.createRogueSkillGate(skillOnLeft ? -2.35 : 2.35, z, tier, rng);
      const altGate =
        rng.next() < 0.45
          ? this.createMysteryGate(skillOnLeft ? 2.35 : -2.35, z, tier)
          : this.createRandomGate(
              skillOnLeft ? 2.35 : -2.35,
              z,
              tier,
              rng,
              'skill',
              mysteryRateMul,
              allowRed,
              allowSkillAndMystery
            );
      this.gates.push(skillOnLeft ? skillGate : altGate, skillOnLeft ? altGate : skillGate);
      return;
    }

    // Phase 2: 護衛付き高報酬鳥居
    if (phase === 2) {
      const highOnLeft = rng.next() < 0.5;
      const highX = highOnLeft ? -2.35 : 2.35;
      const otherX = highOnLeft ? 2.35 : -2.35;
      const highGate = this.createHighRewardGate(highX, z, tier, rng);
      const otherGate = this.createRandomGate(
        otherX,
        z,
        tier,
        rng,
        highGate.visualType,
        mysteryRateMul,
        allowRed,
        allowSkillAndMystery
      );
      this.gates.push(highOnLeft ? highGate : otherGate, highOnLeft ? otherGate : highGate);
      this.pendingGuardSpawns.push({
        x: highX,
        z: z + 11,
        isElite: tier >= 2 && rng.next() < 0.5,
      });
      return;
    }

    // Phase 3: 戦術選択（100m以降は両赤浄化鳥居あり、100m未満は良鳥居2択）
    if (phase === 3) {
      if (allowRed && tier >= 2 && rng.next() < 0.48) {
        const leftRed = this.createRedCountUpGate(-2.35, z, tier, rng);
        const rightRed = this.createRedCountUpGate(2.35, z, tier, rng);
        this.gates.push(leftRed, rightRed);
        return;
      }
      const tradeOnLeft = rng.next() < 0.5;
      const tradeGate = this.createTradeoffGate(tradeOnLeft ? -2.35 : 2.35, z, tier, rng);
      const altGate = this.createSupportOrRecoveryGate(tradeOnLeft ? 2.35 : -2.35, z, tier, rng);
      this.gates.push(tradeOnLeft ? tradeGate : altGate, tradeOnLeft ? altGate : tradeGate);
      return;
    }

    const leftGate = this.createRandomGate(
      -2.35,
      z,
      tier,
      rng,
      undefined,
      mysteryRateMul,
      allowRed,
      allowSkillAndMystery
    );
    const rightGate = this.createRandomGate(
      2.35,
      z,
      tier,
      rng,
      leftGate.visualType,
      mysteryRateMul,
      allowRed,
      allowSkillAndMystery
    );
    this.gates.push(leftGate, rightGate);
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
      params.maxInvertedValue ?? (params.effectKind === 'soldiers' ? 3 : 20);

    const gate: ActiveGate = {
      id: this.nextGateId++,
      x: params.x,
      z: params.z,
      width: 3.6,
      visualType: params.visualType,
      effectKind: params.effectKind,
      value: params.value,
      equipmentId: params.equipmentId,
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
    const stepDamageCost = 36 + (tier - 1) * 14;

    if (rng.next() < 0.08) {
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
        maxInvertedValue: 2,
      };
    }

    const redPool: Array<{
      kind: 'soldiers' | 'fire_rate' | 'damage' | 'bullets';
      value: number;
      step: number;
      maxPos: number;
      countUp: boolean;
    }> = [
      { kind: 'soldiers', value: -rng.int(3, 4), step: 1, maxPos: 3, countUp: true },
      { kind: 'fire_rate', value: -15, step: 5, maxPos: 20, countUp: true },
      { kind: 'damage', value: -15, step: 5, maxPos: 20, countUp: true },
      { kind: 'bullets', value: -1, step: 1, maxPos: 1, countUp: false },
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
      countUpMode: pick.countUp,
      initialAbsValue: Math.max(1, Math.abs(pick.value)),
      stepValue: pick.step,
      stepDamageAccum: 0,
      stepDamageCost,
      maxInvertedValue: pick.maxPos,
    };
  }

  private createHighRewardGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom
  ): ActiveGate {
    const roll = rng.next();
    if (roll < 0.12) {
      return this.makePositiveGate(x, z, tier, 'blue', 'soldiers_mul', 2);
    }
    if (roll < 0.44) {
      return this.makePositiveGate(x, z, tier, 'green', 'armor_add', 1);
    }
    return this.createEquipmentGate(x, z, tier, rng);
  }

  private createSupportOrRecoveryGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom
  ): ActiveGate {
    const roll = rng.next();
    if (roll < 0.38) {
      return this.makePositiveGate(x, z, tier, 'green', 'hp_heal', 35);
    }
    if (roll < 0.72) {
      return this.makePositiveGate(x, z, tier, 'blue', 'support_charge', 40);
    }
    return this.makePositiveGate(x, z, tier, 'green', 'armor_add', 1);
  }

  private createTradeoffGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom
  ): ActiveGate {
    const presets: Array<{
      kind: 'damage' | 'bullets' | 'soldiers';
      value: number;
      secKind: NonNullable<ActiveGate['secondaryKind']>;
      secValue: number;
      visual: GateVisualType;
    }> = [
      { kind: 'damage', value: 35, secKind: 'fire_rate', secValue: -10, visual: 'green' },
      { kind: 'bullets', value: 1, secKind: 'soldiers', secValue: -2, visual: 'green' },
      { kind: 'soldiers', value: 4, secKind: 'damage', secValue: -12, visual: 'blue' },
      { kind: 'fire_rate', value: 30, secKind: 'damage', secValue: -10, visual: 'blue' } as never,
    ];
    const valid = presets.filter((p) => p.kind !== ('fire_rate' as never));
    const chosen = rng.pick(valid);
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType: chosen.visual,
      effectKind: 'tradeoff',
      value: chosen.value,
      isNegative: false,
      invertProgress: 0,
      invertHp: 95 + (tier - 1) * 38,
      inverted: false,
      passed: false,
      hitFlash: 0,
      countUpMode: false,
      initialAbsValue: Math.abs(chosen.value),
      stepValue: 1,
      stepDamageAccum: 0,
      stepDamageCost: 22,
      maxInvertedValue: chosen.value,
      secondaryKind: chosen.secKind,
      secondaryValue: chosen.secValue,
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

  private createPrimaryWeaponGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom,
    ownedPrimaryIds: string[]
  ): ActiveGate {
    const allPrimaries = EQUIPMENT_LIST.filter((eq) => eq.category === 'primary');
    const unowned = allPrimaries.filter((eq) => !ownedPrimaryIds.includes(eq.id));
    const chosen = rng.pick(unowned.length > 0 ? unowned : allPrimaries);
    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType: 'weapon',
      effectKind: 'equip_primary',
      value: 1,
      equipmentId: chosen.id,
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

  private createEquipmentGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom
  ): ActiveGate {
    const roll = rng.next();
    const visualType: GateVisualType =
      roll < 0.44 ? 'weapon' : roll < 0.74 ? 'subweapon' : 'summon';
    const cat =
      visualType === 'weapon'
        ? rng.next() < 0.7
          ? 'primary'
          : 'bullet'
        : visualType === 'subweapon'
          ? rng.next() < 0.75
            ? 'subweapon'
            : 'armor'
          : rng.next() < 0.75
            ? 'summon'
            : 'soldier';
    const candidates = EQUIPMENT_LIST.filter((eq) => eq.category === cat);
    const chosen = rng.pick(candidates);
    const effectKind: GateEffectKind =
      cat === 'primary'
        ? 'equip_primary'
        : cat === 'bullet'
          ? 'equip_bullet'
          : cat === 'subweapon'
            ? 'equip_subweapon'
            : cat === 'armor'
              ? 'equip_armor'
              : cat === 'summon'
                ? 'equip_summon'
                : 'equip_soldier';

    return {
      id: this.nextGateId++,
      x,
      z,
      width: 3.6,
      visualType,
      effectKind,
      value: 1,
      equipmentId: chosen.id,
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

  private createRandomGate(
    x: number,
    z: number,
    tier: number,
    rng: SeededRandom,
    avoidType?: GateVisualType,
    mysteryRateMul: number = 1.0,
    allowRed: boolean = true,
    allowSkillAndMystery: boolean = true
  ): ActiveGate {
    const roll = rng.next();
    let visualType: GateVisualType;

    const mysteryChance = allowSkillAndMystery ? Math.min(0.24, 0.08 * mysteryRateMul) : 0;
    if (allowSkillAndMystery && roll < mysteryChance && avoidType !== 'mystery') {
      return this.createMysteryGate(x, z, tier);
    }
    if (allowSkillAndMystery && roll < mysteryChance + 0.1 && avoidType !== 'skill') {
      return this.createRogueSkillGate(x, z, tier, rng);
    }
    if (roll < mysteryChance + 0.12 && avoidType !== 'jackpot') {
      return this.createJackpotGate(x, z, tier);
    }
    if (allowRed && roll < 0.44) {
      visualType = 'red';
    } else if (roll < 0.64) {
      visualType = 'blue';
    } else if (roll < 0.84) {
      visualType = 'green';
    } else if (roll < 0.91) {
      visualType = 'weapon';
    } else if (roll < 0.96) {
      visualType = 'subweapon';
    } else {
      visualType = 'summon';
    }

    if (avoidType === 'red' && visualType === 'red') {
      if (!(tier >= 2 && rng.next() < 0.25)) {
        visualType = rng.next() < 0.5 ? 'blue' : 'green';
      }
    }

    if (visualType === 'red') {
      return this.createRedCountUpGate(x, z, tier, rng);
    }

    if (visualType === 'blue') {
      const bluePool: Array<{ kind: GateEffectKind; value: number }> = [
        { kind: 'soldiers', value: rng.pick([3, 5]) },
        { kind: 'fire_rate', value: rng.pick([20, 22]) },
        { kind: 'support_charge', value: 35 },
      ];
      const pick = rng.pick(bluePool);
      return this.makePositiveGate(x, z, tier, 'blue', pick.kind, pick.value);
    }

    if (visualType === 'green') {
      const greenPool: Array<{ kind: GateEffectKind; value: number }> = [
        { kind: 'bullets', value: 1 },
        { kind: 'max_hp', value: 22 },
        { kind: 'hp_heal', value: 32 },
        { kind: 'armor_add', value: 1 },
        { kind: 'damage', value: 22 },
        { kind: 'range', value: 3 },
      ];
      const pick = rng.pick(greenPool);
      return this.makePositiveGate(x, z, tier, 'green', pick.kind, pick.value);
    }

    return this.createEquipmentGate(x, z, tier, rng);
  }

  /**
   * 赤ゲートへの射撃ダメージ蓄積処理
   * - countUpMode の数値ゲートは -4 → -3 → -2 → -1 → +1 → +2 のようにリアルタイムで増加
   * - 負から正へ反転した瞬間のみ true を返す
   */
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
            ? 'JACKPOT ×2!!'
            : `SLOT ${info.label}!`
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
          gate.visualType = gate.effectKind === 'damage' ? 'green' : 'blue';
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
        stepLabel = newlyInverted ? `${fmt(prevValue)} → ${fmt(gate.value)}!` : `${fmt(prevValue)} → ${fmt(gate.value)}`;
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
      gate.value = gate.effectKind === 'bullets_mul' ? 2 : Math.abs(gate.value);
      gate.visualType =
        gate.effectKind === 'bullets' ||
        gate.effectKind === 'bullets_mul' ||
        gate.effectKind === 'damage'
          ? 'green'
          : 'blue';
      return {
        inverted: true,
        stepped: true,
        prevValue,
        newValue: gate.value,
        stepLabel:
          gate.effectKind === 'bullets_mul' ? '弾数 ×2 反転!' : '弾数 +1 反転!',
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
        : gate.rogueSkillId
          ? labels.main
          : gate.effectKind === 'tradeoff'
            ? `${labels.main} ${labels.sub}`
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
      growthPointEarned: positive ? 1 : 0,
      armorRecoveredFromSolo: false,
    };

    if (gate.visualType === 'mystery' || gate.effectKind === 'rogue_skill') {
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
      case 'support_charge':
        outcome.supportChargeDelta = gate.value;
        break;
      case 'damage':
        outcome.damagePctDelta = gate.value;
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

    // ソロ作戦ボーナス：兵士0名＆主武器Lv5以上で強化ゲート6回（Lv8以上で4回）通過ごとに装甲+1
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
        top: '妖鳥居',
        main: '?',
        sub: '吉凶のランダム!',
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
        sub: stepIdx < JACKPOT_STEPS.length - 1 ? '撃って昇格!' : 'MAX!',
      };
    }
    if (gate.equipmentId && EQUIPMENT_MAP[gate.equipmentId]) {
      const eq = EQUIPMENT_MAP[gate.equipmentId];
      const top =
        eq.category === 'primary'
          ? '主武器'
          : eq.category === 'subweapon'
            ? '副武器'
            : eq.category === 'summon'
              ? '式神・傀儡'
              : eq.category === 'bullet'
                ? '霊弾コア'
                : eq.category === 'armor'
                  ? '大鎧'
                  : '兵種';
      return { top, main: eq.name, sub: eq.roleTag };
    }

    switch (gate.effectKind) {
      case 'soldiers':
        return {
          top: gate.inverted ? '足軽(浄化)' : '足軽隊',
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
          sub: gate.isNegative ? '未浄化 弾丸÷2' : '',
        };
      case 'bullets_mul':
        return {
          top: gate.inverted ? '弾数(浄化)' : '弾数',
          main: gate.isNegative ? '÷2' : '×2',
          sub: gate.isNegative ? '未浄化 弾丸÷2' : '',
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
          sub: '',
        };
      case 'damage':
        return {
          top: gate.inverted ? '攻撃力(浄化)' : '攻撃力',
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
            sub: `兵士${gate.secondaryValue ?? -2}`,
          };
        }
        return {
          top: '戦術交換',
          main: `兵士+${gate.value}`,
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
    if (best.visualType === 'mystery') {
      return {
        label: 'MYSTERY ?',
        before: 'ランダム',
        after: '何かが起きる!',
        positive: true,
      };
    }
    if (best.rogueSkillId && ROGUE_SKILL_MAP[best.rogueSkillId]) {
      const sk = ROGUE_SKILL_MAP[best.rogueSkillId];
      return {
        label: sk.name,
        before: '特殊スキル',
        after: '獲得 / LvUP',
        positive: true,
      };
    }
    if (best.visualType === 'jackpot') {
      const stepIdx = Math.max(0, Math.min(JACKPOT_STEPS.length - 1, best.jackpotStep ?? 0));
      const info = JACKPOT_STEPS[stepIdx];
      const next =
        info.mul > 1
          ? state.soldiersCount === 0
            ? info.mul
            : state.soldiersCount * info.mul
          : state.soldiersCount + info.add;
      return {
        label: '足軽(大吉)',
        before: `${state.soldiersCount} 人`,
        after: `${next} 人`,
        positive: true,
      };
    }
    if (best.equipmentId && EQUIPMENT_MAP[best.equipmentId]) {
      const eq = EQUIPMENT_MAP[best.equipmentId];
      return {
        label: eq.name,
        before: eq.roleTag,
        after: '装備獲得 / LvUP',
        positive: true,
      };
    }

    switch (best.effectKind) {
      case 'soldiers': {
        const next = Math.max(0, state.soldiersCount + best.value);
        return {
          label: '足軽',
          before: `${state.soldiersCount}`,
          after: `${next} 人`,
          positive,
        };
      }
      case 'soldiers_mul': {
        const next =
          state.soldiersCount === 0
            ? 2
            : state.soldiersCount * Math.max(2, best.value);
        return {
          label: '足軽倍増',
          before: `${state.soldiersCount} 人`,
          after: `${next} 人`,
          positive: true,
        };
      }
      case 'max_hp':
        return {
          label: '最大体力',
          before: `${state.maxHp}`,
          after: `${state.maxHp + best.value}`,
          positive,
        };
      case 'armor_add':
        return {
          label: '大鎧修復',
          before: '装甲',
          after: `+${best.value} 層`,
          positive: true,
        };
      case 'hp_heal':
        return {
          label: '体力回復',
          before: '現在体力',
          after: `+${best.value}% 回復`,
          positive: true,
        };
      case 'support_charge':
        return {
          label: '千本火矢',
          before: '必殺充填',
          after: `+${best.value}%`,
          positive: true,
        };
      case 'damage':
      case 'legion_damage':
        return {
          label: '攻撃力',
          before: `${state.damagePct}%`,
          after: `${Math.max(40, state.damagePct + best.value)}%`,
          positive,
        };
      case 'fire_rate':
        return {
          label: '連射速度',
          before: `${state.fireRatePct}%`,
          after: `${Math.max(45, state.fireRatePct + best.value)}%`,
          positive,
        };
      case 'bullets': {
        const next = best.isNegative
          ? Math.max(1, Math.floor(state.bulletsPerShot / 2))
          : state.bulletsPerShot + best.value;
        return {
          label: '弾数',
          before: `${state.bulletsPerShot}発`,
          after: `${next}発`,
          positive,
        };
      }
      case 'bullets_mul': {
        const next = best.isNegative
          ? Math.max(1, Math.floor(state.bulletsPerShot / 2))
          : Math.min(12, state.bulletsPerShot * Math.max(2, best.value));
        return {
          label: '弾数',
          before: `${state.bulletsPerShot}発`,
          after: `${next}発`,
          positive,
        };
      }
      case 'range':
        return {
          label: '射程',
          before: `${state.rangeValue}`,
          after: `${state.rangeValue + best.value}`,
          positive,
        };
      case 'airstrike':
        return {
          label: '自動空爆',
          before: '定期爆撃',
          after: '+1 機',
          positive: true,
        };
      case 'tradeoff': {
        const lbl = this.formatGateLabel(best);
        return {
          label: '戦術交換',
          before: lbl.main,
          after: lbl.sub,
          positive: true,
        };
      }
      default:
        return null;
    }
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
