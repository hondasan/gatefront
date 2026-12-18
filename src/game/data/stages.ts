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
    particleTheme: 'ember',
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
    particleTheme: 'sakura',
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
    id: 'snow_shirasagi_castle',
    index: 3,
    name: '肆ノ陣：氷雪の白鷺城',
    subtitle: '白銀の吹雪と氷姫の結界橋',
    minDistance: 2250,
    hasWater: true,
    particleTheme: 'snow',
    palette: {
      skyTop: '#0a192f',
      skyBottom: '#1e3a5f',
      fogColor: '#132a47',
      roadColor: '#1f293a',
      roadLineColor: '#7dd3fc',
      pylonColor: '#0369a1',
      cableColor: '#94a3b8',
      waterColor: '#082032',
      buildingColor: '#15253d',
      buildingEmissive: '#38bdf8',
      craneColor: '#0ea5e9',
      ambientColor: '#e0f2fe',
      sunColor: '#bae6fd',
    },
  },
  {
    id: 'misty_onigashima',
    index: 4,
    name: '伍ノ陣：霧の鬼ヶ島',
    subtitle: '深紫の妖霧と酒呑童子の宴',
    minDistance: 3000,
    hasWater: true,
    particleTheme: 'miasma',
    palette: {
      skyTop: '#160726',
      skyBottom: '#4a1259',
      fogColor: '#2a0b38',
      roadColor: '#241a2b',
      roadLineColor: '#e879f9',
      pylonColor: '#86198f',
      cableColor: '#6b21a8',
      waterColor: '#170624',
      buildingColor: '#1b0f29',
      buildingEmissive: '#c084fc',
      craneColor: '#a21caf',
      ambientColor: '#e9d5ff',
      sunColor: '#f472b6',
    },
  },
  {
    id: 'heavenly_crimson_gate',
    index: 5,
    name: '陸ノ陣：天界の紅蓮門',
    subtitle: '黄金雲海と雷鳴の大天狗殿',
    minDistance: 3750,
    hasWater: false,
    particleTheme: 'lightning',
    palette: {
      skyTop: '#1c1204',
      skyBottom: '#5c3409',
      fogColor: '#362107',
      roadColor: '#292218',
      roadLineColor: '#fde047',
      pylonColor: '#b45309',
      cableColor: '#d97706',
      waterColor: '#1f1404',
      buildingColor: '#241a0b',
      buildingEmissive: '#facc15',
      craneColor: '#dc2626',
      ambientColor: '#fef08a',
      sunColor: '#fde047',
    },
  },
  {
    id: 'endless_hyakki',
    index: 6,
    name: '終ノ陣：無限百鬼夜行',
    subtitle: '果てなき魔境の逢魔時',
    minDistance: 4500,
    hasWater: false,
    particleTheme: 'miasma',
    palette: {
      skyTop: '#0d061c',
      skyBottom: '#321048',
      fogColor: '#1f0b2e',
      roadColor: '#1c1824',
      roadLineColor: '#facc15',
      pylonColor: '#701a75',
      cableColor: '#9333ea',
      waterColor: '#12071f',
      buildingColor: '#150d26',
      buildingEmissive: '#fde047',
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
  const nextStage = STAGES[Math.min(STAGES.length - 1, currentIdx + 1)];
  if (currentIdx >= STAGES.length - 1) {
    return { stage, nextStage, blend: 0 };
  }
  const span = Math.max(1, nextStage.minDistance - stage.minDistance);
  const ratio = (distance - stage.minDistance) / span;
  const blend = ratio > 0.72 ? Math.min(1, (ratio - 0.72) / 0.28) : 0;
  return { stage, nextStage, blend };
}
