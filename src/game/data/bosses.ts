import type { BossDef, BossId } from './types';

export const BOSS_DEFS: Record<BossId, BossDef> = {
  giant_claw: {
    id: 'giant_claw',
    name: '大絡繰・土蜘蛛',
    title: '六脚鋼鉄妖魔',
    baseHp: 16500,
    partBaseHp: 3800,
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
    baseHp: 22500,
    partBaseHp: 5200,
    leftPartName: '左業火炉心',
    rightPartName: '右業火炉心',
    bodyColor: '#7f1d1d',
    accentColor: '#ea580c',
    coreColor: '#fde047',
    scoreReward: 24000,
  },
  azure_valkyrie: {
    id: 'azure_valkyrie',
    name: '蒼天・大天狗絡繰',
    title: '疾風双翼神機',
    baseHp: 29000,
    partBaseHp: 6500,
    leftPartName: '左風神翼コア',
    rightPartName: '右雷神翼コア',
    bodyColor: '#1e3a8a',
    accentColor: '#38bdf8',
    coreColor: '#f43f5e',
    scoreReward: 36000,
  },
};

export const BOSS_ORDER: BossId[] = ['giant_claw', 'molten_dread', 'azure_valkyrie'];

export function getBossForEncounter(bossKills: number): BossDef {
  const id = BOSS_ORDER[bossKills % BOSS_ORDER.length];
  return BOSS_DEFS[id];
}
