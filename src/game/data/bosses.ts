import type { BossDef, BossId } from './types';

export const BOSS_DEFS: Record<BossId, BossDef> = {
  giant_claw: {
    id: 'giant_claw',
    name: 'アイアンクロー要塞',
    title: '重装甲6脚要塞メカ',
    baseHp: 16500,
    partBaseHp: 3800,
    leftPartName: '左クローコア',
    rightPartName: '右クローコア',
    bodyColor: '#c2410c',
    accentColor: '#334155',
    coreColor: '#facc15',
    scoreReward: 15000,
  },
  molten_dread: {
    id: 'molten_dread',
    name: 'マグマドレッド戦車',
    title: '重装甲ドリル採掘戦車',
    baseHp: 22500,
    partBaseHp: 5200,
    leftPartName: '左マグマ炉心',
    rightPartName: '右マグマ炉心',
    bodyColor: '#991b1b',
    accentColor: '#f97316',
    coreColor: '#fde047',
    scoreReward: 24000,
  },
  azure_valkyrie: {
    id: 'azure_valkyrie',
    name: 'ヴァルキリー要塞機',
    title: '高機動ステルス双翼機',
    baseHp: 29000,
    partBaseHp: 6500,
    leftPartName: '左ウイングポッド',
    rightPartName: '右ウイングポッド',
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
