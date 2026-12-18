import { SENGOKU_WEAPON_MAP } from './sengokuWeapons';
import type { BaseUpgradeDef, BaseUpgradeLevels, GatefrontSaveData, SengokuWeaponId } from './types';

export const BASE_UPGRADES: BaseUpgradeDef[] = [
  {
    id: 'baseDamage',
    name: '腕力',
    description: '全武器・足軽・式神の攻撃力を底上げする。',
    unit: '%',
    maxLevel: 5,
    baseValueLabel: '100%',
    baseNumericValue: 100,
    levels: [
      { level: 1, cost: 40, valueLabel: '110%', numericValue: 110 },
      { level: 2, cost: 80, valueLabel: '120%', numericValue: 120 },
      { level: 3, cost: 130, valueLabel: '130%', numericValue: 130 },
      { level: 4, cost: 200, valueLabel: '140%', numericValue: 140 },
      { level: 5, cost: 290, valueLabel: '150%', numericValue: 150 },
    ],
  },
  {
    id: 'captainHp',
    name: '生命',
    description: '将軍の初期最大体力を上昇させる。',
    unit: 'HP',
    maxLevel: 5,
    baseValueLabel: '100',
    baseNumericValue: 100,
    levels: [
      { level: 1, cost: 35, valueLabel: '115', numericValue: 115 },
      { level: 2, cost: 70, valueLabel: '130', numericValue: 130 },
      { level: 3, cost: 120, valueLabel: '145', numericValue: 145 },
      { level: 4, cost: 185, valueLabel: '160', numericValue: 160 },
      { level: 5, cost: 260, valueLabel: '175', numericValue: 175 },
    ],
  },
  {
    id: 'startArmor',
    name: '大鎧',
    description: '出陣直後の初期装甲層数を増やす。',
    unit: '層',
    maxLevel: 4,
    baseValueLabel: '1層',
    baseNumericValue: 1,
    levels: [
      { level: 1, cost: 55, valueLabel: '2層', numericValue: 2 },
      { level: 2, cost: 115, valueLabel: '3層', numericValue: 3 },
      { level: 3, cost: 190, valueLabel: '4層', numericValue: 4 },
      { level: 4, cost: 280, valueLabel: '5層', numericValue: 5 },
    ],
  },
  {
    id: 'fireRate',
    name: '早駆け',
    description: '全装備の攻撃頻度・連射速度を恒久強化する。',
    unit: '%',
    maxLevel: 5,
    baseValueLabel: '+0%',
    baseNumericValue: 0,
    levels: [
      { level: 1, cost: 45, valueLabel: '+8%', numericValue: 8 },
      { level: 2, cost: 90, valueLabel: '+16%', numericValue: 16 },
      { level: 3, cost: 145, valueLabel: '+24%', numericValue: 24 },
      { level: 4, cost: 215, valueLabel: '+32%', numericValue: 32 },
      { level: 5, cost: 300, valueLabel: '+40%', numericValue: 40 },
    ],
  },
  {
    id: 'moveSpeed',
    name: '神速',
    description: '左右の陣移動速度を速め、赤帯回避を安定させる。',
    unit: '%',
    maxLevel: 4,
    baseValueLabel: '100%',
    baseNumericValue: 100,
    levels: [
      { level: 1, cost: 40, valueLabel: '108%', numericValue: 108 },
      { level: 2, cost: 85, valueLabel: '116%', numericValue: 116 },
      { level: 3, cost: 140, valueLabel: '124%', numericValue: 124 },
      { level: 4, cost: 210, valueLabel: '132%', numericValue: 132 },
    ],
  },
  {
    id: 'critRate',
    name: '会心',
    description: '会心の一撃（威力2倍）発生率を引き上げる。',
    unit: '%',
    maxLevel: 5,
    baseValueLabel: '5%',
    baseNumericValue: 5,
    levels: [
      { level: 1, cost: 45, valueLabel: '11%', numericValue: 11 },
      { level: 2, cost: 90, valueLabel: '17%', numericValue: 17 },
      { level: 3, cost: 145, valueLabel: '23%', numericValue: 23 },
      { level: 4, cost: 215, valueLabel: '29%', numericValue: 29 },
      { level: 5, cost: 295, valueLabel: '35%', numericValue: 35 },
    ],
  },
  {
    id: 'startSoldiers',
    name: '初期足軽',
    description: '出陣直後から足軽隊を随伴させて霊矢援護を得る。',
    unit: '人',
    maxLevel: 4,
    baseValueLabel: '0人',
    baseNumericValue: 0,
    levels: [
      { level: 1, cost: 70, valueLabel: '1人', numericValue: 1 },
      { level: 2, cost: 140, valueLabel: '2人', numericValue: 2 },
      { level: 3, cost: 220, valueLabel: '3人', numericValue: 3 },
      { level: 4, cost: 320, valueLabel: '4人', numericValue: 4 },
    ],
  },
  {
    id: 'startBullets',
    name: '初期弾数',
    description: '開始時の将軍基本弾数を増やす。',
    unit: '発',
    maxLevel: 3,
    baseValueLabel: '1発',
    baseNumericValue: 1,
    levels: [
      { level: 1, cost: 95, valueLabel: '2発', numericValue: 2 },
      { level: 2, cost: 210, valueLabel: '3発', numericValue: 3 },
      { level: 3, cost: 360, valueLabel: '4発', numericValue: 4 },
    ],
  },
  {
    id: 'supportCharge',
    name: '必殺充填',
    description: '必殺「千本火矢の雨」のゲージ蓄積速度を高める。',
    unit: '%',
    maxLevel: 4,
    baseValueLabel: '100%',
    baseNumericValue: 100,
    levels: [
      { level: 1, cost: 45, valueLabel: '115%', numericValue: 115 },
      { level: 2, cost: 95, valueLabel: '130%', numericValue: 130 },
      { level: 3, cost: 155, valueLabel: '145%', numericValue: 145 },
      { level: 4, cost: 230, valueLabel: '160%', numericValue: 160 },
    ],
  },
  {
    id: 'kobanGain',
    name: '小判増量',
    description: '妖怪撃破時に落ちる小判の獲得量を増やす。',
    unit: '%',
    maxLevel: 5,
    baseValueLabel: '100%',
    baseNumericValue: 100,
    levels: [
      { level: 1, cost: 40, valueLabel: '120%', numericValue: 120 },
      { level: 2, cost: 80, valueLabel: '140%', numericValue: 140 },
      { level: 3, cost: 135, valueLabel: '160%', numericValue: 160 },
      { level: 4, cost: 205, valueLabel: '180%', numericValue: 180 },
      { level: 5, cost: 290, valueLabel: '200%', numericValue: 200 },
    ],
  },
  {
    id: 'kobanMagnet',
    name: '小判吸引',
    description: '小判と千両箱の自動吸引回収範囲を広げる。',
    unit: '%',
    maxLevel: 4,
    baseValueLabel: '100%',
    baseNumericValue: 100,
    levels: [
      { level: 1, cost: 35, valueLabel: '125%', numericValue: 125 },
      { level: 2, cost: 75, valueLabel: '150%', numericValue: 150 },
      { level: 3, cost: 130, valueLabel: '175%', numericValue: 175 },
      { level: 4, cost: 200, valueLabel: '200%', numericValue: 200 },
    ],
  },
  {
    id: 'chestLuck',
    name: '千両箱運',
    description: '千両箱の落下率と3連・5連大当たり発生率を上げる。',
    unit: '%',
    maxLevel: 4,
    baseValueLabel: '+0%',
    baseNumericValue: 0,
    levels: [
      { level: 1, cost: 60, valueLabel: '+20%', numericValue: 20 },
      { level: 2, cost: 125, valueLabel: '+40%', numericValue: 40 },
      { level: 3, cost: 200, valueLabel: '+60%', numericValue: 60 },
      { level: 4, cost: 300, valueLabel: '+80%', numericValue: 80 },
    ],
  },
  {
    id: 'phoenixTalisman',
    name: '不死鳥の護符',
    description: '致命傷を受けた際、1出陣につき回数分 HP50%＋無敵で蘇生。',
    unit: '回',
    maxLevel: 3,
    baseValueLabel: '0回',
    baseNumericValue: 0,
    levels: [
      { level: 1, cost: 140, valueLabel: '1回', numericValue: 1 },
      { level: 2, cost: 280, valueLabel: '2回', numericValue: 2 },
      { level: 3, cost: 450, valueLabel: '3回', numericValue: 3 },
    ],
  },
];

export const BASE_UPGRADE_MAP: Record<keyof BaseUpgradeLevels, BaseUpgradeDef> = Object.fromEntries(
  BASE_UPGRADES.map((u) => [u.id, u])
) as Record<keyof BaseUpgradeLevels, BaseUpgradeDef>;

export function getBaseUpgradeCost(
  id: keyof BaseUpgradeLevels,
  currentLevel: number
): number | null {
  const def = BASE_UPGRADE_MAP[id];
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.levels[currentLevel]?.cost ?? null;
}

export function getBaseUpgradeValue(
  id: keyof BaseUpgradeLevels,
  currentLevel: number
): number {
  const def = BASE_UPGRADE_MAP[id];
  if (!def || currentLevel <= 0) return def.baseNumericValue;
  const clamped = Math.min(currentLevel, def.maxLevel);
  return def.levels[clamped - 1]?.numericValue ?? def.baseNumericValue;
}

export function computeTotalSpentKoban(
  levels: BaseUpgradeLevels,
  unlockedWeapons: SengokuWeaponId[]
): number {
  let total = 0;
  for (const def of BASE_UPGRADES) {
    const lv = Math.max(0, Math.min(def.maxLevel, levels[def.id] ?? 0));
    for (let i = 0; i < lv; i++) {
      total += def.levels[i]?.cost ?? 0;
    }
  }
  for (const wid of unlockedWeapons) {
    if (wid === 'weapon_katana_soyo') continue;
    total += SENGOKU_WEAPON_MAP[wid]?.unlockCost ?? 0;
  }
  return total;
}

export function hasAnyAffordableUpgrade(save: GatefrontSaveData): boolean {
  const koban = save.profile.points;
  for (const def of BASE_UPGRADES) {
    const cost = getBaseUpgradeCost(def.id, save.baseUpgrades[def.id] ?? 0);
    if (cost !== null && koban >= cost) return true;
  }
  for (const wid of Object.keys(SENGOKU_WEAPON_MAP) as SengokuWeaponId[]) {
    if (save.unlockedWeapons.includes(wid)) continue;
    if (koban >= SENGOKU_WEAPON_MAP[wid].unlockCost) return true;
  }
  return false;
}
