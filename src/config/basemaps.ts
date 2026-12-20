import type { BasemapId } from '../types/card';

export interface BasemapConfig {
  id: BasemapId;
  label: string;
  shortLabel: string;
  description: string;
  tiles: string[];
  maxzoom: number;
  attribution: string;
  isImagery: boolean;
}

/**
 * Configurable basemap layer.
 * Default starts with Esri World Imagery (no API key, widely accessible);
 * users can switch instantly if a source is slow on their network.
 */
export const BASEMAPS: BasemapConfig[] = [
  {
    id: 'esri',
    label: 'Esri 卫星影像',
    shortLabel: '卫星影像',
    description: '高分辨率全球卫星遥感底图（免 Key）',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ],
    maxzoom: 18,
    attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics',
    isImagery: true,
  },
  {
    id: 'esri-topo',
    label: 'Esri 地形晕渲',
    shortLabel: '地形图',
    description: '等高线与地形地貌晕渲（适合山脉/峡谷）',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    ],
    maxzoom: 18,
    attribution: 'Tiles © Esri — World Topo Map',
    isImagery: false,
  },
  {
    id: 'carto-dark',
    label: '暗夜矢量底图',
    shortLabel: '暗夜底图',
    description: '极简深色科技底图（备用/弱网极速）',
    tiles: [
      'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
    ],
    maxzoom: 19,
    attribution: '© OpenStreetMap contributors © CARTO',
    isImagery: false,
  },
  {
    id: 'osm',
    label: 'OpenStreetMap',
    shortLabel: 'OSM 地图',
    description: '开源街道与地理标注底图',
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    maxzoom: 18,
    attribution: '© OpenStreetMap contributors',
    isImagery: false,
  },
];

export const DEFAULT_BASEMAP_ID: BasemapId = 'esri';
