import type { EquipmentCategory, SynergyDef } from './types';

/**
 * 全6系統から任意2系統が Lv2 以上に到達した際に自動発動する全15ペア連携パッシブ
 */
export const SYNERGY_LIST: SynergyDef[] = [
  {
    id: 'syn_primary_soldier',
    name: '一斉フォーカス射撃',
    categories: ['primary', 'soldier'],
    tagLabel: '主×兵',
    description: '隊長と兵士の射撃リズムが同期し、部隊の連射速度 +15%・攻撃力 +10%。',
    bonus: { fireRateMul: 1.15, damageMul: 1.1 },
  },
  {
    id: 'syn_primary_bullet',
    name: 'オーバーチャージ弾',
    categories: ['primary', 'bullet'],
    tagLabel: '主×弾',
    description: '特殊弾頭と主武器の出力が共鳴し、全弾ダメージ +16%・会心率 +8%。',
    bonus: { damageMul: 1.16, critBonus: 0.08 },
  },
  {
    id: 'syn_primary_subweapon',
    name: 'クロスファイア照準',
    categories: ['primary', 'subweapon'],
    tagLabel: '主×副',
    description: '主武器の着弾点を副武器が自動補完。副武器ダメージ +28%・連射速度 +8%。',
    bonus: { subDamageMul: 1.28, fireRateMul: 1.08 },
  },
  {
    id: 'syn_primary_armor',
    name: 'フォートレス反撃リンク',
    categories: ['primary', 'armor'],
    tagLabel: '主×甲',
    description: '装甲エネルギーを砲身へ還流し、攻撃力 +14%・ジャスト回避猶予 +0.06秒。',
    bonus: { damageMul: 1.14, dodgeBonusSec: 0.06 },
  },
  {
    id: 'syn_primary_summon',
    name: 'タクティカルレーザー連携',
    categories: ['primary', 'summon'],
    tagLabel: '主×召',
    description: '指揮リンクにより召喚ユニットの攻撃出力 +25%・支援チャージ効率 +12%。',
    bonus: { summonDamageMul: 1.25, supportChargeMul: 1.12 },
  },
  {
    id: 'syn_soldier_bullet',
    name: '戦術弾薬サプライ',
    categories: ['soldier', 'bullet'],
    tagLabel: '兵×弾',
    description: '兵士にも特殊弾頭効果が安定伝達され、部隊攻撃力 +15%・連射速度 +10%。',
    bonus: { damageMul: 1.15, fireRateMul: 1.1 },
  },
  {
    id: 'syn_soldier_subweapon',
    name: 'オート警戒ドローン網',
    categories: ['soldier', 'subweapon'],
    tagLabel: '兵×副',
    description: '左右レーンの迎撃網が強化され、副武器威力 +22%・防衛圧力上昇を緩和。',
    bonus: { subDamageMul: 1.22, pressureReliefMul: 1.2 },
  },
  {
    id: 'syn_soldier_armor',
    name: 'アイアンスクラム陣形',
    categories: ['soldier', 'armor'],
    tagLabel: '兵×甲',
    description: '部隊全体の連携防御が向上し、定期装甲自動修復（16秒ごと）を得る。',
    bonus: { armorRegenSec: 16, damageMul: 1.08 },
  },
  {
    id: 'syn_soldier_summon',
    name: 'スクワッド協同戦線',
    categories: ['soldier', 'summon'],
    tagLabel: '兵×召',
    description: '歩兵と召喚ユニットが挟撃陣形を組み、召喚ダメージ +24%・連射速度 +8%。',
    bonus: { summonDamageMul: 1.24, fireRateMul: 1.08 },
  },
  {
    id: 'syn_bullet_subweapon',
    name: 'エレメント追撃モジュール',
    categories: ['bullet', 'subweapon'],
    tagLabel: '弾×副',
    description: '副武器の攻撃に弾種の属性威力が乗り、副武器威力 +30%・会心 +6%。',
    bonus: { subDamageMul: 1.3, critBonus: 0.06 },
  },
  {
    id: 'syn_bullet_armor',
    name: 'エネルギー還流アーマー',
    categories: ['bullet', 'armor'],
    tagLabel: '弾×甲',
    description: '余剰エネルギーを防御変換。支援チャージ速度 +18%・攻撃力 +10%。',
    bonus: { supportChargeMul: 1.18, damageMul: 1.1 },
  },
  {
    id: 'syn_bullet_summon',
    name: '高密度バレットコア',
    categories: ['bullet', 'summon'],
    tagLabel: '弾×召',
    description: '召喚ユニットにも高出力弾頭を搭載し、召喚ダメージ +26%・会心 +6%。',
    bonus: { summonDamageMul: 1.26, critBonus: 0.06 },
  },
  {
    id: 'syn_subweapon_armor',
    name: '迎撃リアクター防護',
    categories: ['subweapon', 'armor'],
    tagLabel: '副×甲',
    description: '防衛支援と回避機動が強化され、回避猶予 +0.08秒・防衛圧力上昇を緩和。',
    bonus: { dodgeBonusSec: 0.08, pressureReliefMul: 1.25 },
  },
  {
    id: 'syn_subweapon_summon',
    name: 'オートノマス・リンク',
    categories: ['subweapon', 'summon'],
    tagLabel: '副×召',
    description: '全無人ユニットが相互リンクし、副武器と召喚ユニットの与ダメージ +22%。',
    bonus: { subDamageMul: 1.22, summonDamageMul: 1.22 },
  },
  {
    id: 'syn_armor_summon',
    name: 'ガードリンク・プロトコル',
    categories: ['armor', 'summon'],
    tagLabel: '甲×召',
    description: '召喚エネルギーで外装を強化。18秒ごとに装甲再生＆支援チャージ +15%。',
    bonus: { armorRegenSec: 18, supportChargeMul: 1.15 },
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
      (categoryLevels[syn.categories[0]] ?? 0) >= 2 &&
      (categoryLevels[syn.categories[1]] ?? 0) >= 2
  );
}
