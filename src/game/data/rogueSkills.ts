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
    name: '雷神の落雷',
    shortTag: '連鎖雷撃×3~5',
    description: '命中時に周囲3〜5体の妖怪へ青白い雷撃が連鎖し、追加斬撃と痺れ減速を付与。',
    accentColor: '#38bdf8',
  },
  {
    id: 'homing_missiles',
    name: '火矢一斉射',
    shortTag: '8連追尾火矢',
    description: '背部から8連装の追尾火矢が弧を描いて上空へ放たれ、妖怪や大絡繰へ自動爆撃。',
    accentColor: '#fb923c',
  },
  {
    id: 'orbital_laser',
    name: '天罰の光柱',
    shortTag: '神罰垂直照射',
    description: '最も体力の高い妖怪の頭上から極太の光柱が降り注ぎ、発光陣と多段斬撃を発生。',
    accentColor: '#e879f9',
  },
  {
    id: 'split_ricochet',
    name: '跳ね刃',
    shortTag: '高速分裂跳弾',
    description: '敵へ命中した金弾・太刀波が2〜3方向へ高速分裂し、周囲の妖怪へ連続跳弾する。',
    accentColor: '#4ade80',
  },
];

export const ROGUE_SKILL_MAP: Record<RogueSkillId, RogueSkillDef> = Object.fromEntries(
  ROGUE_SKILL_LIST.map((s) => [s.id, s])
) as Record<RogueSkillId, RogueSkillDef>;
