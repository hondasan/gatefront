import type { StageMutatorDef } from './types';
import type { SeededRandom } from '../engine/Random';

export const STAGE_MUTATORS: StageMutatorDef[] = [
  {
    id: 'hyper_tempo',
    name: '超加速戦線',
    shortEffect: '連射 +25% / 敵速度 +15%',
    accentColor: '#38bdf8',
    fireRatePct: 25,
    enemySpeedMul: 1.15,
  },
  {
    id: 'mystery_surge',
    name: 'ミステリー多発地帯',
    shortEffect: '？ゲート出現 2倍 / 反転速度 +20%',
    accentColor: '#c084fc',
    mysteryRateMul: 2.0,
    gateInvertSpeedMul: 0.2,
  },
  {
    id: 'elite_bounty',
    name: '賞金首ゾーン',
    shortEffect: 'エリート増量 / 報酬＆支援 +40%',
    accentColor: '#fb923c',
    eliteRateMul: 1.75,
    scoreMul: 1.4,
    supportChargeMul: 1.4,
  },
  {
    id: 'overload_grid',
    name: '高圧プラズマ帯',
    shortEffect: '会心率 +15% / 敵耐久 +15%',
    accentColor: '#facc15',
    critBonus: 0.15,
    enemyHpMul: 1.15,
  },
  {
    id: 'golden_convoy',
    name: '黄金輸送ルート',
    shortEffect: '黄金ドローン頻度 2倍 / スコア +35%',
    accentColor: '#fde047',
    goldenDroneRateMul: 2.0,
    scoreMul: 1.35,
  },
  {
    id: 'glass_cannon',
    name: '極限火力戦',
    shortEffect: '攻撃力 +30% / 敵速度 +12%',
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
