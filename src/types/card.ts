export type Rarity = 'N' | 'R' | 'SR' | 'SSR' | 'UR';

export type PackId = 'wonders' | 'live';

export type BasemapId = 'eox' | 'esri' | 'esri-topo' | 'carto-dark' | 'osm';

export type MetricKey =
  | 'scale'
  | 'relief'
  | 'isolation'
  | 'extremity'
  | 'antiquity'
  | 'humanity';

export interface MetricItem {
  /** Normalized score 0-100 for radar visualization */
  score: number;
  /** Human-readable physical/factual value */
  value: string;
  /** Data source attribution */
  source: string;
}

export type SixMetrics = Record<MetricKey, MetricItem>;

export interface TimeRange {
  /** Start year (negative for BCE, e.g. -50000000 for 50 Ma) or ISO date string for live events */
  start: string;
  /** End year or 'present' */
  end: string;
  label: string;
}

export interface GeoCard {
  id: string;
  pack: PackId;
  name: string;
  englishName: string;
  region: string;
  country: string;
  category: string;
  rarity: Rarity;
  /** [longitude, latitude] in WGS84 */
  coords: [number, number];
  /** Default camera zoom for the satellite stage */
  zoom: number;
  /** Default pitch (0 = nadir, up to 65 for dramatic terrain view) */
  pitch: number;
  /** Default bearing in degrees */
  bearing: number;
  /** Visual tagline shown under the title */
  tagline: string;
  /** Concise factual description */
  description: string;
  /** Short tags for quick scanning */
  tags: string[];
  /** Six normalized + traceable metrics */
  metrics: SixMetrics;
  /** Ground-level photo URL (Wikimedia Commons / open license); graceful fallback if unavailable */
  photoUrl?: string;
  /** Photo attribution */
  photoCredit?: string;
  /** Optional bounding box highlight radius in km */
  radiusKm?: number;
  /** Reserved for future historical events DLC and live events */
  timeRange: TimeRange;
  /** Primary card data source */
  dataSource: string;
}

export interface UnlockedRecord {
  count: number;
  firstDrawnAt: number;
  lastDrawnAt: number;
}

export interface SaveState {
  version: number;
  unlocked: Record<string, UnlockedRecord>;
  totalDraws: number;
  pitySr: number;
  pitySsr: number;
  totalDistanceKm: number;
  lastCoords: [number, number] | null;
  history: string[];
}

export interface DrawResultItem {
  card: GeoCard;
  isNew: boolean;
  newCount: number;
  distanceFromPrevKm: number;
  pityTriggered?: 'SR+' | 'SSR+';
}

export type AppPhase =
  | 'idle'
  | 'charging'
  | 'flying'
  | 'revealed'
  | 'multi-summary'
  | 'roaming';
