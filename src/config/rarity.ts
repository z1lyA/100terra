import type { MetricKey, Rarity } from '../types/card';

export interface RarityConfig {
  id: Rarity;
  label: string;
  zhLabel: string;
  weight: number;
  color: string;
  glow: string;
  border: string;
  bgTint: string;
  /** Charge duration before launch (ms) */
  chargeMs: number;
  /** Camera flight duration (ms) */
  flightMs: number;
  /** Flight curve factor (higher = pull further into space) */
  curve: number;
  /** Flight speed */
  speed: number;
  /** Extra cinematic rings on target */
  ringCount: number;
  /** Ambient screen vignette intensity */
  dramaLevel: number;
}

export const RARITY_ORDER: Rarity[] = ['N', 'R', 'SR', 'SSR', 'UR'];

export const RARITY_CONFIG: Record<Rarity, RarityConfig> = {
  N: {
    id: 'N',
    label: 'COMMON',
    zhLabel: '地景',
    weight: 42,
    color: '#94a3b8',
    glow: 'rgba(148, 163, 184, 0.35)',
    border: 'rgba(148, 163, 184, 0.45)',
    bgTint: 'rgba(148, 163, 184, 0.12)',
    chargeMs: 420,
    flightMs: 2000,
    curve: 1.25,
    speed: 1.3,
    ringCount: 1,
    dramaLevel: 0,
  },
  R: {
    id: 'R',
    label: 'RARE',
    zhLabel: '奇观',
    weight: 30,
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.48)',
    border: 'rgba(56, 189, 248, 0.6)',
    bgTint: 'rgba(56, 189, 248, 0.12)',
    chargeMs: 600,
    flightMs: 2400,
    curve: 1.45,
    speed: 1.2,
    ringCount: 2,
    dramaLevel: 1,
  },
  SR: {
    id: 'SR',
    label: 'SUPER RARE',
    zhLabel: '瑰宝',
    weight: 18,
    color: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.58)',
    border: 'rgba(167, 139, 250, 0.72)',
    bgTint: 'rgba(167, 139, 250, 0.14)',
    chargeMs: 850,
    flightMs: 2800,
    curve: 1.65,
    speed: 1.05,
    ringCount: 2,
    dramaLevel: 2,
  },
  SSR: {
    id: 'SSR',
    label: 'EPIC',
    zhLabel: '秘境',
    weight: 8,
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.65)',
    border: 'rgba(251, 191, 36, 0.85)',
    bgTint: 'rgba(251, 191, 36, 0.15)',
    chargeMs: 1150,
    flightMs: 3300,
    curve: 1.9,
    speed: 0.92,
    ringCount: 3,
    dramaLevel: 3,
  },
  UR: {
    id: 'UR',
    label: 'ULTRA RARE',
    zhLabel: '神迹',
    weight: 2,
    color: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.78)',
    border: 'rgba(251, 191, 36, 0.95)',
    bgTint: 'rgba(251, 113, 133, 0.18)',
    chargeMs: 1450,
    flightMs: 3800,
    curve: 2.15,
    speed: 0.82,
    ringCount: 4,
    dramaLevel: 4,
  },
};

export const PITY_SR_THRESHOLD = 10;
export const PITY_SSR_THRESHOLD = 35;

export const METRIC_META: Record<
  MetricKey,
  { label: string; shortLabel: string; desc: string }
> = {
  scale: {
    label: '空间尺度',
    shortLabel: '尺度',
    desc: '覆盖面积、长度或体量规模',
  },
  relief: {
    label: '垂直落差',
    shortLabel: '落差',
    desc: '相对高差、海拔高度或深度',
  },
  isolation: {
    label: '地理孤立',
    shortLabel: '孤立',
    desc: '距最近大城市或交通干线的偏远程度',
  },
  extremity: {
    label: '环境极端',
    shortLabel: '极端',
    desc: '温差、干旱、辐射、风速或地质活跃度',
  },
  antiquity: {
    label: '年代跨度',
    shortLabel: '年代',
    desc: '地质形成时代或事件延续时长',
  },
  humanity: {
    label: '人文印记',
    shortLabel: '人文',
    desc: '人类活动、历史叙事与文明影响度',
  },
};

export function rarityRank(r: Rarity): number {
  return RARITY_ORDER.indexOf(r);
}
