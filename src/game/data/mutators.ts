import type { StageMutatorDef } from './types';
import type { SeededRandom } from '../engine/Random';

export const STAGE_MUTATORS: StageMutatorDef[] = [
  {
    id: 'hyper_tempo',
    name: '疾風迅雷ノ陣',
    shortEffect: '連射 +25% / 妖怪速度 +15%',
    accentColor: '#38bdf8',
    fireRatePct: 25,
    enemySpeedMul: 1.15,
  },
  {
    id: 'mystery_surge',
    name: '妖気渦巻ク参道',
    shortEffect: '妖鳥居 2倍 / 浄化速度 +20%',
    accentColor: '#c084fc',
    mysteryRateMul: 2.0,
    gateInvertSpeedMul: 0.2,
  },
  {
    id: 'elite_bounty',
    name: '鬼武者討伐令',
    shortEffect: '強敵増量 / 戦果＆必殺充填 +40%',
    accentColor: '#fb923c',
    eliteRateMul: 1.75,
    scoreMul: 1.4,
    supportChargeMul: 1.4,
  },
  {
    id: 'overload_grid',
    name: '会心一撃ノ刻',
    shortEffect: '会心率 +15% / 妖怪体力 +15%',
    accentColor: '#facc15',
    critBonus: 0.15,
    enemyHpMul: 1.15,
  },
  {
    id: 'golden_convoy',
    name: '黄金宝船襲来',
    shortEffect: '宝船頻度 2倍 / 戦果 +35%',
    accentColor: '#fde047',
    goldenDroneRateMul: 2.0,
    scoreMul: 1.35,
  },
  {
    id: 'glass_cannon',
    name: '背水捨身ノ陣',
    shortEffect: '攻撃力 +30% / 妖怪速度 +12%',
    accentColor: '#f43f5e',
    damagePct: 30,
    enemySpeedMul: 1.12,
  },
];

export const MUTATOR_MAP: Record<string, StageMutatorDef> = Object.fromEntries(
  STAGE_MUTATORS.map((m) => [m.id, m])
);

export function pickRandomMutator(rng: SeededRandom, excludeId?: string): StageMutatorDef {
  const pool = excludeId ? STAGE_MUTATORS.filter((m) => m.id !== excludeId) : STAGE_MUTATORS;
  return rng.pick(pool.length > 0 ? pool : STAGE_MUTATORS);
}
