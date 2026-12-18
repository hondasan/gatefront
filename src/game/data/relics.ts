import type { RelicId, SengokuWeaponId } from './types';

export interface RelicDef {
  id: RelicId;
  name: string;
  shortEffect: string;
  description: string;
  accentColor: string;
  synergyWeapons: [SengokuWeaponId, SengokuWeaponId];
  perLevel: {
    damagePct?: number;
    fireRatePct?: number;
    critPct?: number;
    critDmgPct?: number;
    areaScalePct?: number;
    pierceBonusEvery2Lv?: boolean;
    kobanPct?: number;
    moveSpeedPct?: number;
    dodgeGraceSec?: number;
    supportChargePct?: number;
    hpRegenPerSec?: number;
    explosionDotPct?: number;
  };
}

export const RELICS: RelicDef[] = [
  {
    id: 'relic_magatama',
    name: '蒼玉の勾玉',
    shortEffect: '攻撃力 +10%/Lv',
    description: '古の霊力を宿す勾玉。全武器の攻撃力を底上げし、名刀・大太刀の極限奥義を解放する。',
    accentColor: '#38bdf8',
    synergyWeapons: ['weapon_katana_soyo', 'weapon_odachi'],
    perLevel: { damagePct: 10 },
  },
  {
    id: 'relic_tengu_fan',
    name: '風神の団扇',
    shortEffect: '連射速度 +9%/Lv',
    description: '疾風を起こす天狗の団扇。攻撃速度を高め、種子島・鉄扇の超連射奥義を解放する。',
    accentColor: '#2dd4bf',
    synergyWeapons: ['weapon_matchlock', 'weapon_tessen'],
    perLevel: { fireRatePct: 9 },
  },
  {
    id: 'relic_fox_mask',
    name: '妖狐の面',
    shortEffect: '会心率 +6%・威力 +15%/Lv',
    description: '急所を射抜く白狐の仮面。会心率と会心威力を高め、破魔大弓・鎖鎌の奥義を解放する。',
    accentColor: '#fb7185',
    synergyWeapons: ['weapon_hama_bow', 'weapon_kusarigama'],
    perLevel: { critPct: 6, critDmgPct: 15 },
  },
  {
    id: 'relic_thunder_drum',
    name: '雷神の巴太鼓',
    shortEffect: '弾サイズ・範囲 +10%/Lv',
    description: '轟音を響かせる雷太鼓。弾の大きさと攻撃範囲を広げ、雷神太刀・鬼火大筒を覚醒させる。',
    accentColor: '#facc15',
    synergyWeapons: ['weapon_raijin_blade', 'weapon_onibi_cannon'],
    perLevel: { areaScalePct: 10 },
  },
  {
    id: 'relic_prayer_beads',
    name: '金剛数珠',
    shortEffect: '小判 +12%/Lv・貫通強化',
    description: '功徳を積む霊数珠。小判収入を増やし、Lv2/4ごとに貫通跳弾+1。手裏剣・式神札の鍵。',
    accentColor: '#fbbf24',
    synergyWeapons: ['weapon_fuma_shuriken', 'weapon_ofuda'],
    perLevel: { kobanPct: 12, pierceBonusEvery2Lv: true },
  },
  {
    id: 'relic_demon_horn',
    name: '修羅の鬼角',
    shortEffect: '移動 +7%・見切り猶予UP',
    description: '鬼神の脚力を授ける角。移動速度と見切り回避猶予を伸ばし、薙刀・火車輪を覚醒させる。',
    accentColor: '#f97316',
    synergyWeapons: ['weapon_naginata', 'weapon_kasha_wheel'],
    perLevel: { moveSpeedPct: 7, dodgeGraceSec: 0.05 },
  },
  {
    id: 'relic_spirit_bell',
    name: '鎮魂の鈴',
    shortEffect: '必殺充填 +14%・自動回復',
    description: '神霊を鎮める金鈴。千本火矢の溜まりを早め毎秒HP回復。神楽鈴・鬼火の陣の奥義の鍵。',
    accentColor: '#a855f7',
    synergyWeapons: ['weapon_kagura_bell', 'weapon_onibi_pool'],
    perLevel: { supportChargePct: 14, hpRegenPerSec: 1.2 },
  },
  {
    id: 'relic_gunpowder_scroll',
    name: '秘伝火薬巻物',
    shortEffect: '爆破・呪い威力 +16%/Lv',
    description: '戦国の爆薬秘伝書。範囲爆破と継続呪いダメージを増幅し、焙烙玉・呪詛笛を覚醒させる。',
    accentColor: '#ef4444',
    synergyWeapons: ['weapon_horokudama', 'weapon_curse_flute'],
    perLevel: { explosionDotPct: 16 },
  },
];

export const RELIC_MAP: Record<RelicId, RelicDef> = Object.fromEntries(
  RELICS.map((r) => [r.id, r])
) as Record<RelicId, RelicDef>;

export const MAX_EQUIPPED_RELICS = 6;
export const MAX_RELIC_LEVEL = 5;
