import type { BulletSpriteKind, SengokuWeaponId } from './types';

export interface SengokuWeaponDef {
  id: SengokuWeaponId;
  name: string;
  shortTag: string;
  description: string;
  unlockCost: number;
  accentColor: string;
  spriteKey: BulletSpriteKind;
  baseCooldownSec: number;
  baseDamageMul: number;
  awakeningName: string;
  awakeningDesc: string;
}

export const SENGOKU_WEAPONS: SengokuWeaponDef[] = [
  {
    id: 'weapon_katana_soyo',
    name: '名刀・蒼鷹',
    shortTag: '貫通斬撃波',
    description: '前方へ三日月型の黄金斬撃波を放ち、並んだ妖怪を一閃で貫通する初期名刀。',
    unlockCost: 0,
    accentColor: '#facc15',
    spriteKey: 'weapon_slash',
    baseCooldownSec: 0.42,
    baseDamageMul: 1.0,
    awakeningName: '蒼鷹天翔斬',
    awakeningDesc: '斬撃幅と貫通数が激増し、二連太刀波へ進化。',
  },
  {
    id: 'weapon_matchlock',
    name: '連装種子島',
    shortTag: '超高速直線弾',
    description: '超高速の黄金火縄弾を一点集中連射。硬い大鬼や深紅鳥居の浄化に絶大な威力を発揮。',
    unlockCost: 90,
    accentColor: '#fbbf24',
    spriteKey: 'weapon_matchlock',
    baseCooldownSec: 0.24,
    baseDamageMul: 0.78,
    awakeningName: '三段撃・金剛弾',
    awakeningDesc: '火縄三連斉射へ覚醒し、深紅鳥居を瞬時に浄化する。',
  },
  {
    id: 'weapon_hama_bow',
    name: '破魔ノ大弓',
    shortTag: '自動追尾光矢',
    description: '弧を描いて最寄りの妖怪へ自動追尾する白金光矢。敵の猛攻を回避しながら確実に仕留める。',
    unlockCost: 120,
    accentColor: '#fde68a',
    spriteKey: 'weapon_bow',
    baseCooldownSec: 0.56,
    baseDamageMul: 0.96,
    awakeningName: '神域追尾連矢',
    awakeningDesc: '同時発射矢数が増加し、弱点や大妖怪を執拗に撃ち抜く。',
  },
  {
    id: 'weapon_fuma_shuriken',
    name: '風魔手裏剣',
    shortTag: '回転跳弾カオス',
    description: '高速回転しながら飛翔し、命中するたびに近くの妖怪へ連続跳弾して陣を切り崩す。',
    unlockCost: 140,
    accentColor: '#38bdf8',
    spriteKey: 'weapon_shuriken',
    baseCooldownSec: 0.52,
    baseDamageMul: 0.85,
    awakeningName: '風魔八方車',
    awakeningDesc: '跳弾回数と回転刃径が倍増し、戦場を駆け巡る。',
  },
  {
    id: 'weapon_onibi_cannon',
    name: '鬼火大筒',
    shortTag: '紅蓮範囲爆破',
    description: '炎を纏った重量榴弾を撃ち込み、着弾点周囲の妖怪群を紅蓮の爆風で吹き飛ばす。',
    unlockCost: 170,
    accentColor: '#f97316',
    spriteKey: 'weapon_cannon',
    baseCooldownSec: 1.05,
    baseDamageMul: 1.85,
    awakeningName: '業火連装大筒',
    awakeningDesc: '爆破半径が拡大し、ツイン榴弾で一面を焼け野原にする。',
  },
  {
    id: 'weapon_naginata',
    name: '薙刀・旋風',
    shortTag: '周囲回転バリア',
    description: '将軍の周囲を旋回する青白の光刃を展開し、接近する影忍びや土蜘蛛を切り裂き弾き返す。',
    unlockCost: 160,
    accentColor: '#22d3ee',
    spriteKey: 'weapon_naginata',
    baseCooldownSec: 0.16,
    baseDamageMul: 0.58,
    awakeningName: '双龍旋風陣',
    awakeningDesc: '回転光刃が増え、外周まで薙ぎ払う鉄壁の刃となる。',
  },
  {
    id: 'weapon_raijin_blade',
    name: '雷神ノ太刀',
    shortTag: '頭上連鎖落雷',
    description: '敵の頭上へ真っ白な稲妻を落とし、周囲3〜5体の妖怪へ連鎖感電と足止めを与える。',
    unlockCost: 200,
    accentColor: '#60a5fa',
    spriteKey: 'weapon_lightning',
    baseCooldownSec: 0.92,
    baseDamageMul: 1.35,
    awakeningName: '天雷鳴神斬',
    awakeningDesc: '極太稲妻が二重落下し、連鎖範囲が全戦場へ広がる。',
  },
  {
    id: 'weapon_kusarigama',
    name: '鎖鎌・黒燕',
    shortTag: '貫通往復2ヒット',
    description: '紫電を帯びた鎌刃が敵を貫通して伸び、最長射程から手元へ戻る往復2ヒットを刻む。',
    unlockCost: 180,
    accentColor: '#c084fc',
    spriteKey: 'weapon_kusarigama',
    baseCooldownSec: 0.68,
    baseDamageMul: 1.05,
    awakeningName: '黒燕双舞鎌',
    awakeningDesc: '二振りの鎖鎌が交叉往復し、帰り刃の威力がさらに上昇。',
  },
  {
    id: 'weapon_onibi_pool',
    name: '妖術・鬼火の陣',
    shortTag: '設置継続ダメ＆減速',
    description: '敵集団の足元に紫蒼の妖炎陣を敷き、踏み込んだ妖怪へ継続ダメージと強力な足止めを付与。',
    unlockCost: 190,
    accentColor: '#a855f7',
    spriteKey: 'weapon_firepool',
    baseCooldownSec: 2.1,
    baseDamageMul: 0.65,
    awakeningName: '煉獄鬼火大陣',
    awakeningDesc: '設置陣の規模と燃焼威力が跳ね上がり、進軍を完全に封じる。',
  },
  {
    id: 'weapon_ofuda',
    name: '陰陽・式神札',
    shortTag: '5方向扇状霊符',
    description: '金縁の霊符を5方向へ扇状に放ち、左右レーンへのすり抜けと妖弓・影忍びの包囲を防ぐ。',
    unlockCost: 150,
    accentColor: '#fb7185',
    spriteKey: 'weapon_ofuda',
    baseCooldownSec: 0.58,
    baseDamageMul: 0.72,
    awakeningName: '五芒星封印札',
    awakeningDesc: '七方向広域霊符へと進化し、高会心で敵陣を焼き払う。',
  },
];

export const SENGOKU_WEAPON_MAP: Record<SengokuWeaponId, SengokuWeaponDef> = Object.fromEntries(
  SENGOKU_WEAPONS.map((w) => [w.id, w])
) as Record<SengokuWeaponId, SengokuWeaponDef>;

export const MAX_EQUIPPED_SENGOKU_WEAPONS = 6;
export const MAX_WEAPON_LEVEL = 5;
