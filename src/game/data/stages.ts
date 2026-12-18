import type { StageDef } from './types';

export const STAGE_ROTATION_STEP = 750;

export const STAGES: StageDef[] = [
  {
    id: 'vermilion_bridge',
    index: 0,
    name: '壱ノ陣：朱色の大橋',
    subtitle: '夕暮れ〜月夜の古戦場',
    minDistance: 0,
    hasWater: true,
    palette: {
      skyTop: '#0b1026',
      skyBottom: '#2d1c3d',
      fogColor: '#1e1633',
      roadColor: '#26232c',
      roadLineColor: '#fde047',
      pylonColor: '#b91c1c',
      cableColor: '#475569',
      waterColor: '#0c1830',
      buildingColor: '#161b2e',
      buildingEmissive: '#fb923c',
      craneColor: '#7f1d1d',
      ambientColor: '#94a3b8',
      sunColor: '#fdba74',
    },
  },
  {
    id: 'burning_castletown',
    index: 1,
    name: '弐ノ陣：燃える城下町',
    subtitle: '業火に包まれる炎上街道',
    minDistance: 750,
    hasWater: true,
    palette: {
      skyTop: '#1c0a0a',
      skyBottom: '#6b1d14',
      fogColor: '#3b1510',
      roadColor: '#271e1e',
      roadLineColor: '#fb923c',
      pylonColor: '#991b1b',
      cableColor: '#7c2d12',
      waterColor: '#2e120d',
      buildingColor: '#1f1210',
      buildingEmissive: '#f97316',
      craneColor: '#b91c1c',
      ambientColor: '#fca5a5',
      sunColor: '#fb923c',
    },
  },
  {
    id: 'moonlit_tenshukaku',
    index: 2,
    name: '参ノ陣：月夜の天守閣',
    subtitle: '蒼き満月と桜吹雪の本丸道',
    minDistance: 1500,
    hasWater: true,
    palette: {
      skyTop: '#060c1f',
      skyBottom: '#16284c',
      fogColor: '#111d3a',
      roadColor: '#1e2436',
      roadLineColor: '#93c5fd',
      pylonColor: '#1e3a8a',
      cableColor: '#64748b',
      waterColor: '#09152b',
      buildingColor: '#141e36',
      buildingEmissive: '#f472b6',
      craneColor: '#475569',
      ambientColor: '#bfdbfe',
      sunColor: '#bae6fd',
    },
  },
  {
    id: 'endless_hyakki',
    index: 3,
    name: '終ノ陣：無限百鬼夜行',
    subtitle: '果てなき魔境の逢魔時',
    minDistance: 2250,
    hasWater: false,
    palette: {
      skyTop: '#0d061c',
      skyBottom: '#321048',
      fogColor: '#1f0b2e',
      roadColor: '#1c1824',
      roadLineColor: '#e879f9',
      pylonColor: '#701a75',
      cableColor: '#9333ea',
      waterColor: '#12071f',
      buildingColor: '#150d26',
      buildingEmissive: '#c084fc',
      craneColor: '#581c87',
      ambientColor: '#d8b4fe',
      sunColor: '#f472b6',
    },
  },
];

export function getStageForDistance(distance: number): {
  stage: StageDef;
  nextStage: StageDef;
  blend: number;
} {
  let currentIdx = 0;
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (distance >= STAGES[i].minDistance) {
      currentIdx = i;
      break;
    }
  }
  const stage = STAGES[currentIdx];
  const nextStage = STAGES[(currentIdx + 1) % STAGES.length];
  const nextThreshold =
    currentIdx < STAGES.length - 1
      ? STAGES[currentIdx + 1].minDistance
      : STAGES[STAGES.length - 1].minDistance + STAGE_ROTATION_STEP;
  const distToNext = nextThreshold - distance;
  const blend = distToNext < 90 && distToNext >= 0 ? Math.max(0, Math.min(1, 1 - distToNext / 90)) : 0;
  return { stage, nextStage, blend };
}
