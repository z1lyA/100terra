/**
 * Great-circle distance using the Haversine formula (WGS84 mean radius).
 */
export function haversineKm(
  a: [number, number],
  b: [number, number]
): number {
  const R = 6371.0088;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatCoordPair(coords: [number, number]): string {
  const [lng, lat] = coords;
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${latDir}, ${Math.abs(lng).toFixed(4)}°${lngDir}`;
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 1000) return `${Math.round(km)} km`;
  return `${Math.round(km).toLocaleString('en-US')} km`;
}

/**
 * Generates a GeoJSON polygon approximating a circle on the ellipsoid
 * for subtle target highlight rings on the 3D globe.
 */
export function createCirclePolygon(
  center: [number, number],
  radiusKm: number,
  steps = 64
): GeoJSON.Feature<GeoJSON.Polygon> {
  const [lng, lat] = center;
  const ring: [number, number][] = [];
  const latRad = (lat * Math.PI) / 180;
  const kmPerDegLat = 110.574;
  const kmPerDegLng = Math.max(10, 111.32 * Math.cos(latRad));

  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const dLng = (Math.cos(theta) * radiusKm) / kmPerDegLng;
    const dLat = (Math.sin(theta) * radiusKm) / kmPerDegLat;
    ring.push([lng + dLng, Math.max(-85, Math.min(85, lat + dLat))]);
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [ring],
    },
  };
}

/**
 * Generates a clean global graticule (latitude/longitude grid lines)
 * used as an intentional orbital fallback canvas underneath raster satellite tiles.
 */
export function createGraticuleGeoJson(
  stepDeg = 15
): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const features: GeoJSON.Feature<GeoJSON.LineString>[] = [];

  for (let lat = -75; lat <= 75; lat += stepDeg) {
    const coords: [number, number][] = [];
    for (let lng = -180; lng <= 180; lng += 5) {
      coords.push([lng, lat]);
    }
    features.push({
      type: 'Feature',
      properties: { major: lat === 0 ? 1 : 0 },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }

  for (let lng = -180; lng < 180; lng += stepDeg) {
    const coords: [number, number][] = [];
    for (let lat = -85; lat <= 85; lat += 5) {
      coords.push([lng, lat]);
    }
    features.push({
      type: 'Feature',
      properties: { major: lng === 0 ? 1 : 0 },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }

  return { type: 'FeatureCollection', features };
}

function lngLatToTile(lng: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return [((x % n) + n) % n, Math.max(0, Math.min(n - 1, y))];
}

/**
 * Returns Web Mercator tile URLs around a target coordinate to prewarm
 * the browser cache during the charging suspense phase.
 */
export function getTilePrewarmUrls(
  template: string,
  coords: [number, number],
  zoom: number,
  maxzoom = 18
): string[] {
  const urls: string[] = [];
  const zMain = Math.max(2, Math.min(maxzoom, Math.round(zoom)));
  const zParent = Math.max(1, zMain - 2);
  const [lng, lat] = coords;

  const addGrid = (z: number, radius: number) => {
    const n = 2 ** z;
    const [cx, cy] = lngLatToTile(lng, lat, z);
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        const tx = (((cx + dx) % n) + n) % n;
        const ty = cy + dy;
        if (ty < 0 || ty >= n) continue;
        urls.push(
          template
            .replace('{z}', String(z))
            .replace('{x}', String(tx))
            .replace('{y}', String(ty))
        );
      }
    }
  };

  addGrid(zParent, 1);
  addGrid(Math.max(1, zMain - 1), 1);
  addGrid(zMain, 2);
  return urls;
}

/**
 * Computes a great-circle arc between two [lng, lat] points using spherical linear interpolation (slerp).
 * Returns an array of [lng, lat] coordinates along the shortest geodesic on the sphere.
 */
export function createGreatCircleArc(
  from: [number, number],
  to: [number, number],
  segments = 96
): [number, number][] {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;

  const lat1 = toRad(from[1]);
  const lon1 = toRad(from[0]);
  const lat2 = toRad(to[1]);
  const lon2 = toRad(to[0]);

  const toVec = (lat: number, lon: number): [number, number, number] => [
    Math.cos(lat) * Math.cos(lon),
    Math.cos(lat) * Math.sin(lon),
    Math.sin(lat),
  ];

  const v1 = toVec(lat1, lon1);
  const v2 = toVec(lat2, lon2);
  const dot = Math.max(-1, Math.min(1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]));
  const omega = Math.acos(dot);

  if (omega < 1e-4) return [from, to];

  const sinOmega = Math.sin(omega);
  const pts: [number, number][] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = Math.sin((1 - t) * omega) / sinOmega;
    const b = Math.sin(t * omega) / sinOmega;
    const x = a * v1[0] + b * v2[0];
    const y = a * v1[1] + b * v2[1];
    const z = a * v1[2] + b * v2[2];
    const lat = toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)));
    const lon = toDeg(Math.atan2(y, x));
    pts.push([lon, lat]);
  }

  return pts;
}

const prewarmCache = new Set<string>();

/**
 * Prewarms target tiles using fetch() so they land directly in the same HTTP cache slot
 * that MapLibre GL's raster worker fetches from (instead of mismatched CORS Image cache).
 */
export function prewarmTiles(urls: string[]) {
  if (typeof window === 'undefined') return;
  for (const url of urls) {
    if (prewarmCache.has(url)) continue;
    prewarmCache.add(url);
    void fetch(url, { priority: 'high' } as RequestInit)
      .then((res) => (res.ok ? res.blob() : null))
      .catch(() => {
        prewarmCache.delete(url);
      });
  }
}
