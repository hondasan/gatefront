import type { BossDef, BossId } from './types';

export const BOSS_DEFS: Record<BossId, BossDef> = {
  giant_claw: {
    id: 'giant_claw',
    name: '大絡繰・土蜘蛛',
    title: '六脚鋼鉄妖魔',
    baseHp: 17500,
    partBaseHp: 4000,
    leftPartName: '左結界盾コア',
    rightPartName: '右結界盾コア',
    bodyColor: '#991b1b',
    accentColor: '#1e293b',
    coreColor: '#facc15',
    scoreReward: 15000,
  },
  molten_dread: {
    id: 'molten_dread',
    name: '炎の大鬼大将',
    title: '獄炎重鎧大将軍',
    baseHp: 25500,
    partBaseHp: 5800,
    leftPartName: '左業火炉心',
    rightPartName: '右業火炉心',
    bodyColor: '#7f1d1d',
    accentColor: '#ea580c',
    coreColor: '#fde047',
    scoreReward: 26000,
  },
  azure_valkyrie: {
    id: 'azure_valkyrie',
    name: '妖狐・九尾',
    title: '月夜紅蓮妖狐神',
    baseHp: 34000,
    partBaseHp: 7400,
    leftPartName: '左狐火輪',
    rightPartName: '右狐火輪',
    bodyColor: '#f8fafc',
    accentColor: '#e11d48',
    coreColor: '#c084fc',
    scoreReward: 40000,
  },
};

export const BOSS_ORDER: BossId[] = ['giant_claw', 'molten_dread', 'azure_valkyrie'];

export function getBossForEncounter(bossKills: number): BossDef {
  const id = BOSS_ORDER[bossKills % BOSS_ORDER.length];
  return BOSS_DEFS[id];
}
