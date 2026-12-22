import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { BASEMAPS } from '../config/basemaps';
import { RARITY_CONFIG } from '../config/rarity';
import { CometFxEngine } from '../lib/cometFx';
import {
  createCirclePolygon,
  createGraticuleGeoJson,
  createGreatCircleArc,
  haversineKm,
} from '../lib/geo';
import type { AppPhase, BasemapId, GeoCard } from '../types/card';

interface GlobeStageProps {
  basemapId: BasemapId;
  activeCard: GeoCard | null;
  flyNonce: number;
  flightMode: 'full' | 'quick';
  phase: AppPhase;
  skipSignal: number;
  onFlightComplete: () => void;
  onTileWarning: (hasError: boolean) => void;
}

const TARGET_SOURCE_ID = 'terra-target-ring';
const TARGET_FILL_LAYER = 'terra-target-ring-fill';
const TARGET_LINE_LAYER = 'terra-target-ring-line';

const ARC_FULL_SOURCE = 'terra-arc-full';
const ARC_FULL_LAYER = 'terra-arc-full-line';
const ARC_COMET_SOURCE = 'terra-arc-comet';
const ARC_COMET_GLOW_LAYER = 'terra-arc-comet-glow';
const ARC_COMET_LINE_LAYER = 'terra-arc-comet-line';
const ARC_QUICK_DOT_SOURCE = 'terra-arc-quick-dot';
const ARC_QUICK_DOT_LAYER = 'terra-arc-quick-dot-circle';

const CLOUD_PUFFS = [
  { x: 18, y: 22, w: 58, h: 36, r: -14, delay: 0, dx: -18, dy: -16 },
  { x: 76, y: 18, w: 54, h: 34, r: 18, delay: 40, dx: 20, dy: -14 },
  { x: 46, y: 14, w: 62, h: 30, r: -6, delay: 20, dx: 4, dy: -22 },
  { x: 10, y: 54, w: 52, h: 40, r: 22, delay: 60, dx: -26, dy: 6 },
  { x: 86, y: 52, w: 56, h: 38, r: -20, delay: 30, dx: 26, dy: 8 },
  { x: 34, y: 44, w: 66, h: 42, r: 9, delay: 10, dx: -10, dy: -4 },
  { x: 64, y: 48, w: 64, h: 40, r: -11, delay: 50, dx: 12, dy: 4 },
  { x: 22, y: 78, w: 60, h: 34, r: -16, delay: 70, dx: -18, dy: 20 },
  { x: 74, y: 80, w: 58, h: 36, r: 14, delay: 80, dx: 18, dy: 22 },
  { x: 50, y: 72, w: 70, h: 38, r: 4, delay: 25, dx: 0, dy: 20 },
  { x: 42, y: 34, w: 46, h: 28, r: -24, delay: 90, dx: -6, dy: -10 },
  { x: 58, y: 60, w: 48, h: 30, r: 28, delay: 110, dx: 10, dy: 12 },
];

const GRATICULE_DATA = createGraticuleGeoJson(15);

function gentlePitch(rawPitch: number): number {
  return Math.max(8, Math.min(24, rawPitch));
}

function cometEase(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((((b - a) % 360) + 540) % 360) - 180;
  return a + diff * t;
}

function emptyFc(): GeoJSON.FeatureCollection {
  return { type: 'FeatureCollection', features: [] };
}

function buildStyle(basemapId: BasemapId): maplibregl.StyleSpecification {
  const cfg = BASEMAPS.find((b) => b.id === basemapId) ?? BASEMAPS[0];
  return {
    version: 8,
    name: cfg.label,
    projection: { type: 'globe' },
    sky: {
      'sky-color': '#040a18',
      'sky-horizon-blend': 0.68,
      'horizon-color': '#183b6b',
      'horizon-fog-blend': 0.78,
      'fog-color': '#0b1d36',
      'fog-ground-blend': 0.88,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 0.55, 14, 0.24],
    },
    sources: {
      'earth-base': {
        type: 'image',
        url: `${import.meta.env.BASE_URL}earth-base.jpg`,
        coordinates: [
          [-180, 85.0511],
          [180, 85.0511],
          [180, -85.0511],
          [-180, -85.0511],
        ],
      },
      graticule: {
        type: 'geojson',
        data: GRATICULE_DATA,
      },
      basemap: {
        type: 'raster',
        tiles: cfg.tiles,
        tileSize: 256,
        maxzoom: cfg.maxzoom,
        attribution: cfg.attribution,
      },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: {
          'background-color': '#0a1c36',
        },
      },
      // Always-loaded local Blue Marble Earth underneath so space flights always show a whole planet
      {
        id: 'earth-base-layer',
        type: 'raster',
        source: 'earth-base',
        paint: {
          'raster-opacity': 0.96,
          'raster-fade-duration': 0,
        },
      },
      {
        id: 'graticule-minor',
        type: 'line',
        source: 'graticule',
        filter: ['==', ['get', 'major'], 0],
        paint: {
          'line-color': '#7dd3fc',
          'line-opacity': 0.14,
          'line-width': 0.7,
        },
      },
      {
        id: 'graticule-major',
        type: 'line',
        source: 'graticule',
        filter: ['==', ['get', 'major'], 1],
        paint: {
          'line-color': '#bae6fd',
          'line-opacity': 0.28,
          'line-width': 1.1,
        },
      },
      {
        id: 'basemap-layer',
        type: 'raster',
        source: 'basemap',
        minzoom: 0,
        maxzoom: 22,
        paint: {
          // Always controlled explicitly so tiles NEVER peek out before clouds part during flight
          'raster-opacity': 0,
          'raster-opacity-transition': { duration: 420, delay: 0 },
          'raster-fade-duration': 0,
          'raster-saturation': cfg.isImagery ? 0.08 : -0.1,
          'raster-contrast': cfg.isImagery ? 0.06 : 0.04,
        },
      },
    ],
  };
}

function attachOverlayLayers(map: maplibregl.Map) {
  if (!map.getSource(TARGET_SOURCE_ID)) {
    map.addSource(TARGET_SOURCE_ID, { type: 'geojson', data: emptyFc() });
  }
  if (!map.getLayer(TARGET_FILL_LAYER)) {
    map.addLayer({
      id: TARGET_FILL_LAYER,
      type: 'fill',
      source: TARGET_SOURCE_ID,
      paint: { 'fill-color': '#38bdf8', 'fill-opacity': 0.08 },
    });
  }
  if (!map.getLayer(TARGET_LINE_LAYER)) {
    map.addLayer({
      id: TARGET_LINE_LAYER,
      type: 'line',
      source: TARGET_SOURCE_ID,
      paint: {
        'line-color': '#38bdf8',
        'line-width': 2,
        'line-opacity': 0.85,
        'line-dasharray': [3, 2],
      },
    });
  }

  if (!map.getSource(ARC_FULL_SOURCE)) {
    map.addSource(ARC_FULL_SOURCE, { type: 'geojson', data: emptyFc() });
  }
  if (!map.getLayer(ARC_FULL_LAYER)) {
    map.addLayer({
      id: ARC_FULL_LAYER,
      type: 'line',
      source: ARC_FULL_SOURCE,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#7dd3fc',
        'line-width': 1.4,
        'line-opacity': 0.34,
        'line-dasharray': [2, 3],
      },
    });
  }

  if (!map.getSource(ARC_COMET_SOURCE)) {
    map.addSource(ARC_COMET_SOURCE, { type: 'geojson', data: emptyFc() });
  }
  if (!map.getLayer(ARC_COMET_GLOW_LAYER)) {
    map.addLayer({
      id: ARC_COMET_GLOW_LAYER,
      type: 'line',
      source: ARC_COMET_SOURCE,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#38bdf8',
        'line-width': 10,
        'line-blur': 6,
        'line-opacity': 0.48,
      },
    });
  }
  if (!map.getLayer(ARC_COMET_LINE_LAYER)) {
    map.addLayer({
      id: ARC_COMET_LINE_LAYER,
      type: 'line',
      source: ARC_COMET_SOURCE,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ffffff',
        'line-width': 2.2,
        'line-opacity': 0.88,
      },
    });
  }
  if (!map.getSource(ARC_QUICK_DOT_SOURCE)) {
    map.addSource(ARC_QUICK_DOT_SOURCE, { type: 'geojson', data: emptyFc() });
  }
  if (!map.getLayer(ARC_QUICK_DOT_LAYER)) {
    map.addLayer({
      id: ARC_QUICK_DOT_LAYER,
      type: 'circle',
      source: ARC_QUICK_DOT_SOURCE,
      paint: {
        'circle-radius': 6,
        'circle-color': '#ffffff',
        'circle-stroke-width': 3,
        'circle-stroke-color': '#38bdf8',
        'circle-opacity': 0.92,
      },
    });
  }
}

export function GlobeStage({
  basemapId,
  activeCard,
  flyNonce,
  flightMode,
  phase,
  skipSignal,
  onFlightComplete,
  onTileWarning,
}: GlobeStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxEngineRef = useRef<CometFxEngine>(new CometFxEngine());
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const flightDoneRef = useRef(onFlightComplete);
  const lastCoordsRef = useRef<[number, number] | null>(null);
  const lastHeadingRef = useRef<number>(-0.35);
  const flightRafRef = useRef<number | null>(null);
  const tailFadeRafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const handledSkipRef = useRef<number>(0);
  const tileErrorCountRef = useRef(0);
  const [mapReady, setMapReady] = useState(false);
  const [cloudState, setCloudState] = useState<'clear' | 'dense' | 'parting'>('clear');

  flightDoneRef.current = onFlightComplete;

  const resizeFxCanvas = () => {
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
  };

  const clearFxCanvas = () => {
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const stopFlightLoop = (map?: maplibregl.Map | null, keepFullTrack = false, preserveFade = false) => {
    if (flightRafRef.current !== null) {
      cancelAnimationFrame(flightRafRef.current);
      flightRafRef.current = null;
    }
    if (!preserveFade && tailFadeRafRef.current !== null) {
      cancelAnimationFrame(tailFadeRafRef.current);
      tailFadeRafRef.current = null;
      fxEngineRef.current.reset();
      clearFxCanvas();
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (!map) return;
    if (!keepFullTrack) {
      (map.getSource(ARC_FULL_SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData(emptyFc());
    }
    (map.getSource(ARC_COMET_SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData(emptyFc());
    (map.getSource(ARC_QUICK_DOT_SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData(emptyFc());
  };

  const drainFxAfterLanding = (accentColor: string) => {
    const canvas = fxCanvasRef.current;
    const fx = fxEngineRef.current;
    if (tailFadeRafRef.current !== null) {
      cancelAnimationFrame(tailFadeRafRef.current);
      tailFadeRafRef.current = null;
    }
    if (!canvas || !fx.hasActiveParticles()) {
      clearFxCanvas();
      return;
    }

    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      resizeFxCanvas();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        fx.render(ctx, canvas.clientWidth, canvas.clientHeight, dt, null, accentColor);
      }
      if (fx.hasActiveParticles()) {
        tailFadeRafRef.current = requestAnimationFrame(step);
      } else {
        tailFadeRafRef.current = null;
        clearFxCanvas();
      }
    };
    tailFadeRafRef.current = requestAnimationFrame(step);
  };

  const clearTargetOverlay = (map: maplibregl.Map) => {
    (map.getSource(TARGET_SOURCE_ID) as maplibregl.GeoJSONSource | undefined)?.setData(emptyFc());
    markerRef.current?.remove();
    markerRef.current = null;
  };

  const showTargetOverlay = (map: maplibregl.Map, card: GeoCard) => {
    const rarityCfg = RARITY_CONFIG[card.rarity];
    const src = map.getSource(TARGET_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (src) {
      const feature = createCirclePolygon(card.coords, card.radiusKm ?? 8);
      src.setData({ type: 'FeatureCollection', features: [feature] });
    }
    if (map.getLayer(TARGET_FILL_LAYER)) {
      map.setPaintProperty(TARGET_FILL_LAYER, 'fill-color', rarityCfg.color);
    }
    if (map.getLayer(TARGET_LINE_LAYER)) {
      map.setPaintProperty(TARGET_LINE_LAYER, 'line-color', rarityCfg.color);
    }

    markerRef.current?.remove();
    const el = document.createElement('div');
    el.className = 'terra-beacon';
    el.style.setProperty('--beacon-color', rarityCfg.color);
    el.style.setProperty('--beacon-glow', rarityCfg.glow);
    const ringsHtml = Array.from({ length: rarityCfg.ringCount })
      .map((_, i) => `<span class="terra-beacon-ring" style="animation-delay:${i * 0.45}s"></span>`)
      .join('');
    el.innerHTML = `${ringsHtml}<span class="terra-beacon-core"></span>`;

    markerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat(card.coords)
      .addTo(map);
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildStyle(basemapId),
      center: [28, 12],
      zoom: 2.05,
      pitch: 0,
      bearing: 0,
      maxPitch: 75,
      attributionControl: { compact: true },
    });
    map.setPadding({ top: 24, bottom: 132, left: 0, right: 0 });

    const collapseAttribution = () => {
      const attribEl = containerRef.current?.querySelector('.maplibregl-ctrl-attrib');
      if (!attribEl) return;
      attribEl.classList.remove('maplibregl-compact-show');
      attribEl.removeAttribute('open');
    };
    collapseAttribution();
    map.once('load', collapseAttribution);

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true }),
      'bottom-left'
    );

    map.on('load', () => {
      attachOverlayLayers(map);
      setMapReady(true);
    });

    map.on('error', (e) => {
      const evt = e as { sourceId?: string; error?: unknown };
      if (evt.sourceId === 'basemap' || (evt.error && /tile|fetch|network/i.test(String(evt.error)))) {
        tileErrorCountRef.current += 1;
        if (tileErrorCountRef.current >= 4) {
          onTileWarning(true);
        }
      }
    });

    map.on('sourcedata', (e) => {
      if (e.sourceId === 'basemap' && e.isSourceLoaded) {
        tileErrorCountRef.current = 0;
        onTileWarning(false);
      }
    });

    const onResize = () => resizeFxCanvas();
    window.addEventListener('resize', onResize);
    resizeFxCanvas();

    mapRef.current = map;

    return () => {
      window.removeEventListener('resize', onResize);
      stopFlightLoop(map);
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || phase !== 'idle') return;

    // Return smoothly to full globe view when user clicks the brand logo to go home
    stopFlightLoop(map, false);
    clearTargetOverlay(map);
    setCloudState('clear');
    lastCoordsRef.current = null;
    if (map.getLayer('basemap-layer')) {
      map.setPaintProperty('basemap-layer', 'raster-opacity', 0);
    }
    const isDesktop = window.innerWidth >= 960;
    map.easeTo({
      center: [28, 12],
      zoom: isDesktop ? 2.05 : 1.3,
      pitch: 0,
      bearing: 0,
      padding: isDesktop
        ? { top: 24, bottom: 132, left: 0, right: 0 }
        : { top: 48, bottom: 150, left: 0, right: 0 },
      duration: 850,
    });

    let rafId = 0;
    let paused = false;
    const stopSpin = () => {
      paused = true;
    };
    map.on('pointerdown', stopSpin);
    map.on('wheel', stopSpin);

    const spinTimer = window.setTimeout(() => {
      const spin = () => {
        if (!paused) {
          const c = map.getCenter();
          map.jumpTo({ center: [c.lng + 0.045, c.lat] });
          rafId = requestAnimationFrame(spin);
        }
      };
      rafId = requestAnimationFrame(spin);
    }, 900);

    return () => {
      window.clearTimeout(spinTimer);
      cancelAnimationFrame(rafId);
      map.off('pointerdown', stopSpin);
      map.off('wheel', stopSpin);
    };
  }, [mapReady, phase]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    const currentCenter = map.getCenter();
    const currentZoom = map.getZoom();
    const currentPitch = map.getPitch();
    const currentBearing = map.getBearing();

    tileErrorCountRef.current = 0;
    onTileWarning(false);

    map.setStyle(buildStyle(basemapId));
    map.once('style.load', () => {
      attachOverlayLayers(map);
      map.jumpTo({
        center: currentCenter,
        zoom: currentZoom,
        pitch: currentPitch,
        bearing: currentBearing,
      });
      if (activeCard && phase !== 'flying') {
        showTargetOverlay(map, activeCard);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemapId]);

  /**
   * Unified single-clock animation:
   * Camera, Blue Marble backdrop, great-circle trail, and Canvas nitrogen-spark comet
   * all run on the EXACT same `t` (0 -> 1). Target beacon blooms only at touchdown!
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !activeCard || flyNonce === 0) return;

    if (phase !== 'flying') return;

    stopFlightLoop(map, false);
    clearTargetOverlay(map);
    fxEngineRef.current.reset();

    // Keep Esri tiles strictly hidden during the entire flight so only the seamless Blue Marble shows
    // until the clouds part once at touchdown (no premature pop-in or double flash!)
    if (map.getLayer('basemap-layer')) {
      map.setPaintProperty('basemap-layer', 'raster-opacity', 0);
    }

    const rarityCfg = RARITY_CONFIG[activeCard.rarity];
    const isDesktop = window.innerWidth >= 960;
    const center = map.getCenter();
    const startPt: [number, number] = lastCoordsRef.current ?? [center.lng, center.lat];
    const endPt: [number, number] = activeCard.coords;
    const arcCoords = createGreatCircleArc(startPt, endPt, 120);
    const totalSeg = arcCoords.length - 1;
    const distKm = haversineKm(startPt, endPt);

    const startZoom = map.getZoom();
    const endZoom = activeCard.zoom;
    const startPitch = map.getPitch();
    const endPitch = gentlePitch(activeCard.pitch);
    const startBearing = map.getBearing();
    const endBearing = activeCard.bearing;

    const isQuick = flightMode === 'quick';
    // If clicking the very same card in codex (< 2 km away), just refresh the beacon cleanly
    if (isQuick && distKm < 2) {
      lastCoordsRef.current = endPt;
      showTargetOverlay(map, activeCard);
      flightDoneRef.current();
      return;
    }

    const cruiseZoom = isQuick
      ? distKm > 5000 ? 2.4 : distKm > 1500 ? 3.5 : Math.max(2, Math.min(startZoom, endZoom) - 1.5)
      : distKm > 6000 ? 1.85 : distKm > 2500 ? 2.6 : distKm > 800 ? 3.8 : Math.min(startZoom, endZoom) - 1.4;

    const mobileBottomPad = Math.round(window.innerHeight * 0.52);
    const endPad = isDesktop
      ? { top: 64, bottom: 92, left: 24, right: 448 }
      : { top: 56, bottom: mobileBottomPad, left: 16, right: 16 };

    const flightDuration = isQuick ? 1400 : rarityCfg.flightMs + 1300;

    const fullSrc = map.getSource(ARC_FULL_SOURCE) as maplibregl.GeoJSONSource | undefined;
    const cometSrc = map.getSource(ARC_COMET_SOURCE) as maplibregl.GeoJSONSource | undefined;

    if (map.getLayer(ARC_FULL_LAYER)) {
      map.setPaintProperty(ARC_FULL_LAYER, 'line-color', rarityCfg.color);
    }
    if (map.getLayer(ARC_COMET_GLOW_LAYER)) {
      map.setPaintProperty(ARC_COMET_GLOW_LAYER, 'line-color', rarityCfg.color);
    }
    if (map.getLayer(ARC_QUICK_DOT_LAYER)) {
      map.setPaintProperty(ARC_QUICK_DOT_LAYER, 'circle-stroke-color', rarityCfg.color);
    }

    fullSrc?.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: arcCoords },
        },
      ],
    });

    let prevTime = performance.now();
    let elapsedMs = 0;
    const maxTailSeg = Math.max(8, Math.round(totalSeg * 0.24));
    let landed = false;
    let cloudsRaised = false;
    setCloudState('clear');

    // Reveal destination imagery cohesively ONCE as clouds part
    const revealBasemapTogether = () => {
      if (!map.getLayer('basemap-layer')) return;
      map.setPaintProperty('basemap-layer', 'raster-opacity', 1);
    };

    const finishArrival = () => {
      if (landed) return;
      landed = true;
      stopFlightLoop(map, true, true);
      lastCoordsRef.current = endPt;
      showTargetOverlay(map, activeCard);

      if (!isQuick) {
        try {
          const landPx = map.project(endPt);
          fxEngineRef.current.burst(landPx.x, landPx.y, rarityCfg.color);
          drainFxAfterLanding(rarityCfg.color);
        } catch (err) {
          console.warn('[100Terra] touchdown fx skipped:', err);
        }
      }

      // Immediately flip card/beacon, wait briefly for tiles if needed, then unveil ONCE as clouds part
      const partClouds = () => {
        revealBasemapTogether();
        setCloudState('parting');
        window.setTimeout(() => setCloudState('clear'), 1320);
      };

      if (map.getLayer('basemap-layer') && !map.areTilesLoaded()) {
        setCloudState('dense');
        const onReady = () => {
          if (map.areTilesLoaded()) {
            map.off('idle', onReady);
            partClouds();
          }
        };
        map.on('idle', onReady);
        window.setTimeout(() => {
          map.off('idle', onReady);
          partClouds();
        }, 550);
      } else {
        partClouds();
      }

      flightDoneRef.current();
    };

    // Absolute safety net: never let a throttled tab or unexpected MapLibre error freeze in "flying"
    settleTimerRef.current = window.setTimeout(() => {
      finishArrival();
    }, flightDuration + 600);

    const tick = (now: number) => {
      if (landed) return;
      try {
        // Clamp frame delta to max 60ms so mobile stalls/background pauses NEVER teleport 0% -> 100%
        const frameMs = Math.min(60, Math.max(8, now - prevTime));
        const dt = frameMs / 1000;
        prevTime = now;
        elapsedMs += frameMs;

        const raw = Math.min(1, elapsedMs / flightDuration);
        const t = cometEase(raw);

        // Smoothly sweep in left/right cloud banks as we plunge into close-up
        if (!cloudsRaised && raw >= 0.72 && !isQuick) {
          cloudsRaised = true;
          setCloudState('dense');
        }

        const fIdx = t * totalSeg;
        const idx0 = Math.floor(fIdx);
        const idx1 = Math.min(totalSeg, idx0 + 1);
        const frac = fIdx - idx0;
        const p0 = arcCoords[idx0];
        const p1 = arcCoords[idx1];
        // Wrap longitude safely across ±180° so the camera never jumps backward across the planet
        const headPt: [number, number] = [lerpAngle(p0[0], p1[0], frac), lerp(p0[1], p1[1], frac)];

        // Smooth parabolic orbital zoom curve
        const baseZoom = lerp(startZoom, endZoom, t);
        const liftWeight = Math.sin(raw * Math.PI);
        const dip = Math.max(0, Math.min(startZoom, endZoom) - cruiseZoom) * liftWeight;
        const currentZoom = Math.max(1.2, baseZoom - dip);

        map.jumpTo({
          center: headPt,
          zoom: currentZoom,
          pitch: lerp(startPitch, endPitch, t),
          bearing: lerpAngle(startBearing, endBearing, t),
          padding: endPad,
        });

        // Keep crisp glowing geodesic trail behind the thruster
        const tailLen = Math.max(1, Math.round(maxTailSeg * Math.sin(Math.min(1, raw) * Math.PI * 0.92)));
        const tailStart = Math.max(0, idx0 - tailLen);
        const tailCoords = [...arcCoords.slice(tailStart, idx0 + 1), headPt];

        if (tailCoords.length >= 2) {
          cometSrc?.setData({
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {},
                geometry: { type: 'LineString', coordinates: tailCoords },
              },
            ],
          });
        }
        if (isQuick) {
          (map.getSource(ARC_QUICK_DOT_SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData({
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {},
                geometry: { type: 'Point', coordinates: headPt },
              },
            ],
          });
        }

        const headPx = map.project(headPt);
        const tPrev = arcCoords[Math.max(0, idx0 - 1)];
        const tNext = arcCoords[Math.min(totalSeg, idx0 + 1)];
        const rawDLng = (((tNext[0] - tPrev[0]) % 360) + 540) % 360 - 180;
        const rawDLat = tNext[1] - tPrev[1];
        const mag = Math.hypot(rawDLng, rawDLat);
        let headingRad = lastHeadingRef.current;
        if (mag > 1e-6) {
          // Scale local tangent step inversely with zoom so aheadLocalPx is always ~15–25 px away
          // (avoids sub-pixel rounding flips when zoomed out to the full globe at zoom 1.5–2.5!)
          const step = Math.min(2.5, Math.max(0.03, 1.8 / Math.pow(2, Math.max(0, currentZoom - 1.5))));
          const aheadLocal: [number, number] = [
            headPt[0] + (rawDLng / mag) * step,
            Math.max(-84, Math.min(84, headPt[1] + (rawDLat / mag) * step)),
          ];
          const aheadLocalPx = map.project(aheadLocal);
          const dirDx = aheadLocalPx.x - headPx.x;
          const dirDy = aheadLocalPx.y - headPx.y;
          if (Math.hypot(dirDx, dirDy) > 1.0) {
            headingRad = Math.atan2(dirDy, dirDx);
            lastHeadingRef.current = headingRad;
          }
        }
        const speedNorm = Math.sin(raw * Math.PI);

        const canvas = fxCanvasRef.current;
        if (canvas && !isQuick) {
          resizeFxCanvas();
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            fxEngineRef.current.emit(headPx.x, headPx.y, headingRad, speedNorm, dt);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            fxEngineRef.current.render(
              ctx,
              canvas.clientWidth,
              canvas.clientHeight,
              dt,
              { x: headPx.x, y: headPx.y, headingRad, speedNorm },
              rarityCfg.color
            );
          }
        }

        if (raw < 1) {
          flightRafRef.current = requestAnimationFrame(tick);
        } else {
          flightRafRef.current = null;
          finishArrival();
        }
      } catch (err) {
        console.error('[100Terra] flight tick error, snapping to target:', err);
        map.jumpTo({
          center: endPt,
          zoom: endZoom,
          pitch: endPitch,
          bearing: endBearing,
          padding: endPad,
        });
        finishArrival();
      }
    };

    flightRafRef.current = requestAnimationFrame(tick);

    return () => {
      // Preserve the touchdown shockwave/spark fade-out when transitioning flying -> revealed
      stopFlightLoop(map, true, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, activeCard, flyNonce, phase]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !activeCard) return;
    const isDesktop = window.innerWidth >= 960;
    const mobileBottomPad = Math.round(window.innerHeight * 0.52);

    if (phase === 'roaming') {
      map.easeTo({
        padding: { top: 64, bottom: 92, left: 24, right: 24 },
        duration: 500,
      });
    } else if (phase === 'revealed') {
      map.easeTo({
        padding: isDesktop
          ? { top: 64, bottom: 92, left: 24, right: 448 }
          : { top: 56, bottom: mobileBottomPad, left: 16, right: 16 },
        duration: 450,
      });
    }
  }, [mapReady, phase, activeCard]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !activeCard || skipSignal === 0) return;
    // Only skip the single flight where the user actually clicked "跳过飞行"
    if (skipSignal <= handledSkipRef.current) return;
    handledSkipRef.current = skipSignal;

    const isDesktop = window.innerWidth >= 960;
    stopFlightLoop(map, true);
    fxEngineRef.current.reset();
    clearFxCanvas();
    setCloudState('clear');
    if (map.getLayer('basemap-layer')) {
      map.setPaintProperty('basemap-layer', 'raster-opacity', 1);
    }
    lastCoordsRef.current = activeCard.coords;
    map.stop();
    map.jumpTo({
      center: activeCard.coords,
      zoom: activeCard.zoom,
      pitch: gentlePitch(activeCard.pitch),
      bearing: activeCard.bearing,
      padding: isDesktop
        ? { top: 64, bottom: 92, left: 24, right: 448 }
        : { top: 64, bottom: 260, left: 20, right: 20 },
    });
    showTargetOverlay(map, activeCard);
    flightDoneRef.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, skipSignal, activeCard]);

  return (
    <div className={`globe-stage ${phase === 'flying' ? 'is-flying' : ''}`}>
      <div ref={containerRef} className="globe-canvas" />
      <canvas ref={fxCanvasRef} className="comet-fx-canvas" aria-hidden="true" />
      <div
        className={`cloud-field ${cloudState === 'dense' ? 'is-dense' : cloudState === 'parting' ? 'is-parting' : ''}`}
        aria-hidden="true"
      >
        {CLOUD_PUFFS.map((p, idx) => (
          <span
            key={idx}
            className="cloud-puff"
            style={
              {
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: `${p.w}vmax`,
                height: `${p.h}vmax`,
                '--puff-rot': `${p.r}deg`,
                '--puff-delay': `${p.delay}ms`,
                '--puff-dx': `${p.dx}vw`,
                '--puff-dy': `${p.dy}vh`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div className="globe-horizon-haze" aria-hidden="true" />
      <div className="globe-flight-mist" aria-hidden="true" />
      <div className="globe-vignette" />
      <div className="globe-grid-overlay" aria-hidden="true" />
    </div>
  );
}
