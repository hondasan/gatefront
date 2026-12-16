import type { RogueSkillId } from './types';

export interface RogueSkillDef {
  id: RogueSkillId;
  name: string;
  shortTag: string;
  description: string;
  accentColor: string;
}

export const ROGUE_SKILL_LIST: RogueSkillDef[] = [
  {
    id: 'chain_lightning',
    name: 'チェーンライトニング',
    shortTag: '連鎖電撃×3~5',
    description: '命中時に周囲3〜5体の敵へ青白い電撃が連鎖し、追加ダメージと痺れ減速を付与。',
    accentColor: '#38bdf8',
  },
  {
    id: 'homing_missiles',
    name: 'マイクロミサイル斉射',
    shortTag: '8連追尾弾幕',
    description: '背部から8連装ミサイルが弧を描いて上空へ飛び出し、敵やボスへ自動追尾爆撃。',
    accentColor: '#fb923c',
  },
  {
    id: 'orbital_laser',
    name: 'オービタルレーザー',
    shortTag: '衛星軌道照射',
    description: '最もHPが高い敵の頭上から極太レーザーが降り注ぎ、発光クレーターと多段ヒットを発生。',
    accentColor: '#e879f9',
  },
  {
    id: 'split_ricochet',
    name: 'スプリットリコシェ',
    shortTag: '高速分裂跳弾',
    description: '敵へ命中した主武器弾が2〜3方向に高速分裂し、周囲の敵へ連続跳弾する。',
    accentColor: '#4ade80',
  },
];

export const ROGUE_SKILL_MAP: Record<RogueSkillId, RogueSkillDef> = Object.fromEntries(
  ROGUE_SKILL_LIST.map((s) => [s.id, s])
) as Record<RogueSkillId, RogueSkillDef>;
