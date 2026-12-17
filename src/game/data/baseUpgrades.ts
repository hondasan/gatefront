import type { BaseUpgradeDef, BaseUpgradeLevels } from './types';

export const BASE_UPGRADES: BaseUpgradeDef[] = [
  {
    id: 'startBullets',
    name: '初期弾数',
    description: '出撃時の1トリガーあたり発射弾数を増加します。',
    unit: '発',
    maxLevel: 2,
    baseValueLabel: '1 発',
    baseNumericValue: 1,
    levels: [
      { level: 1, cost: 175, valueLabel: '2 発', numericValue: 2 },
      { level: 2, cost: 420, valueLabel: '3 発', numericValue: 3 },
    ],
  },
  {
    id: 'captainHp',
    name: '将軍体力',
    description: '将軍の基礎最大体力を恒久的に引き上げます。',
    unit: '点',
    maxLevel: 3,
    baseValueLabel: '100 点',
    baseNumericValue: 100,
    levels: [
      { level: 1, cost: 55, valueLabel: '112 点', numericValue: 112 },
      { level: 2, cost: 120, valueLabel: '126 点', numericValue: 126 },
      { level: 3, cost: 240, valueLabel: '142 点', numericValue: 142 },
    ],
  },
  {
    id: 'baseDamage',
    name: '基礎攻撃力',
    description: '自軍全体の基本攻撃倍率を強化します。',
    unit: '%',
    maxLevel: 3,
    baseValueLabel: '100%',
    baseNumericValue: 100,
    levels: [
      { level: 1, cost: 55, valueLabel: '108%', numericValue: 108 },
      { level: 2, cost: 120, valueLabel: '118%', numericValue: 118 },
      { level: 3, cost: 240, valueLabel: '130%', numericValue: 130 },
    ],
  },
  {
    id: 'startArmor',
    name: '初期装甲',
    description: '出撃時に所持している装甲スロット数を増やします。',
    unit: '層',
    maxLevel: 2,
    baseValueLabel: '0 層',
    baseNumericValue: 0,
    levels: [
      { level: 1, cost: 80, valueLabel: '1 層', numericValue: 1 },
      { level: 2, cost: 200, valueLabel: '2 層', numericValue: 2 },
    ],
  },
  {
    id: 'supportCharge',
    name: '千本火矢充填',
    description: '出撃直後の必殺「千本火矢の雨」初期充填率を高めます。',
    unit: '%',
    maxLevel: 3,
    baseValueLabel: '15%',
    baseNumericValue: 15,
    levels: [
      { level: 1, cost: 55, valueLabel: '27%', numericValue: 27 },
      { level: 2, cost: 120, valueLabel: '40%', numericValue: 40 },
      { level: 3, cost: 240, valueLabel: '55%', numericValue: 55 },
    ],
  },
];

export function getBaseUpgradeValue(
  id: keyof BaseUpgradeLevels,
  level: number
): number {
  const def = BASE_UPGRADES.find((item) => item.id === id);
  if (!def) return 0;
  if (level <= 0) return def.baseNumericValue;
  const clamped = Math.min(level, def.maxLevel);
  return def.levels[clamped - 1]?.numericValue ?? def.baseNumericValue;
}

export function getBaseUpgradeCost(
  id: keyof BaseUpgradeLevels,
  currentLevel: number
): number | null {
  const def = BASE_UPGRADES.find((item) => item.id === id);
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.levels[currentLevel]?.cost ?? null;
}
