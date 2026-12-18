import type { EquipmentCategory, SynergyDef } from './types';

/**
 * 全6系統から任意2系統が Lv2 以上に到達した際に自動発動する全15ペア戦国連携
 */
export const SYNERGY_LIST: SynergyDef[] = [
  {
    id: 'syn_primary_soldier',
    name: '一斉矢倉ノ陣',
    categories: ['primary', 'soldier'],
    tagLabel: '武×兵',
    description: '将軍と足軽隊の呼吸が合致し、部隊の攻撃速度 +15%・攻撃力 +10%。',
    bonus: { fireRateMul: 1.15, damageMul: 1.1 },
  },
  {
    id: 'syn_primary_bullet',
    name: '霊力極致ノ弾',
    categories: ['primary', 'bullet'],
    tagLabel: '武×霊',
    description: '属性霊力と主武器が共鳴し、全攻撃威力 +16%・会心率 +8%。',
    bonus: { damageMul: 1.16, critBonus: 0.08 },
  },
  {
    id: 'syn_primary_subweapon',
    name: '十字挟撃ノ術',
    categories: ['primary', 'subweapon'],
    tagLabel: '武×忍',
    description: '主武器の斬撃に合わせて脇差しが追撃。副武器威力 +28%・連射 +8%。',
    bonus: { subDamageMul: 1.28, fireRateMul: 1.08 },
  },
  {
    id: 'syn_primary_armor',
    name: '鉄壁反撃ノ陣',
    categories: ['primary', 'armor'],
    tagLabel: '武×鎧',
    description: '大鎧の重圧を刃へ転化し、攻撃力 +14%・見切り猶予 +0.06秒。',
    bonus: { damageMul: 1.14, dodgeBonusSec: 0.06 },
  },
  {
    id: 'syn_primary_summon',
    name: '陰陽神楽連携',
    categories: ['primary', 'summon'],
    tagLabel: '武×式',
    description: '将軍の号令に式神が呼応し、式神威力 +25%・千本火矢充填 +12%。',
    bonus: { summonDamageMul: 1.25, supportChargeMul: 1.12 },
  },
  {
    id: 'syn_soldier_bullet',
    name: '火薬霊矢補給',
    categories: ['soldier', 'bullet'],
    tagLabel: '兵×霊',
    description: '足軽の霊矢にも属性霊力が宿り、部隊攻撃力 +15%・連射 +10%。',
    bonus: { damageMul: 1.15, fireRateMul: 1.1 },
  },
  {
    id: 'syn_soldier_subweapon',
    name: '式神警戒ノ網',
    categories: ['soldier', 'subweapon'],
    tagLabel: '兵×忍',
    description: '左右の迎撃が冴え渡り、副武器威力 +22%・左右陣圧力上昇を緩和。',
    bonus: { subDamageMul: 1.22, pressureReliefMul: 1.2 },
  },
  {
    id: 'syn_soldier_armor',
    name: '鉄壁密集陣形',
    categories: ['soldier', 'armor'],
    tagLabel: '兵×鎧',
    description: '軍勢の固い守りにより、16秒ごとに装甲が1層自動修復される。',
    bonus: { armorRegenSec: 16, damageMul: 1.08 },
  },
  {
    id: 'syn_soldier_summon',
    name: '百鬼共闘戦線',
    categories: ['soldier', 'summon'],
    tagLabel: '兵×式',
    description: '足軽隊と式神が挟撃を組み、式神攻撃力 +24%・連射速度 +8%。',
    bonus: { summonDamageMul: 1.24, fireRateMul: 1.08 },
  },
  {
    id: 'syn_bullet_subweapon',
    name: '五属性追撃ノ法',
    categories: ['bullet', 'subweapon'],
    tagLabel: '霊×忍',
    description: '忍具・脇差しにも霊力が宿り、副武器威力 +30%・会心率 +6%。',
    bonus: { subDamageMul: 1.3, critBonus: 0.06 },
  },
  {
    id: 'syn_bullet_armor',
    name: '霊気還流大鎧',
    categories: ['bullet', 'armor'],
    tagLabel: '霊×鎧',
    description: '余剰霊気を鎧へ循環。千本火矢充填 +18%・攻撃力 +10%。',
    bonus: { supportChargeMul: 1.18, damageMul: 1.1 },
  },
  {
    id: 'syn_bullet_summon',
    name: '高密度鬼火核',
    categories: ['bullet', 'summon'],
    tagLabel: '霊×式',
    description: '式神の放つ鬼火が凝縮され、式神威力 +26%・会心率 +6%。',
    bonus: { summonDamageMul: 1.26, critBonus: 0.06 },
  },
  {
    id: 'syn_subweapon_armor',
    name: '疾風見切り護法',
    categories: ['subweapon', 'armor'],
    tagLabel: '忍×鎧',
    description: '回避機動と防衛が洗練され、見切り猶予 +0.08秒・左右陣圧力緩和。',
    bonus: { dodgeBonusSec: 0.08, pressureReliefMul: 1.25 },
  },
  {
    id: 'syn_subweapon_summon',
    name: '自動遊撃陰陽陣',
    categories: ['subweapon', 'summon'],
    tagLabel: '忍×式',
    description: '忍具と式神が連動し、副武器と式神の与ダメージ +22%。',
    bonus: { subDamageMul: 1.22, summonDamageMul: 1.22 },
  },
  {
    id: 'syn_armor_summon',
    name: '護国守護結界',
    categories: ['armor', 'summon'],
    tagLabel: '鎧×式',
    description: '守護式神が鎧を補強し、定期装甲修復(18秒)＋式神威力 +20%。',
    bonus: { armorRegenSec: 18, summonDamageMul: 1.2 },
  },
];

export const SYNERGY_MAP: Record<string, SynergyDef> = Object.fromEntries(
  SYNERGY_LIST.map((s) => [s.id, s])
);

export function evaluateActiveSynergies(
  categoryLevels: Record<EquipmentCategory, number>
): SynergyDef[] {
  return SYNERGY_LIST.filter(
    (syn) =>
      categoryLevels[syn.categories[0]] >= 2 && categoryLevels[syn.categories[1]] >= 2
  );
}
