import { useState } from 'react';
import { METRIC_META } from '../config/rarity';
import type { MetricKey, SixMetrics } from '../types/card';

interface RadarChartProps {
  metrics: SixMetrics;
  accentColor: string;
  compact?: boolean;
}

const KEYS: MetricKey[] = [
  'scale',
  'relief',
  'isolation',
  'extremity',
  'antiquity',
  'humanity',
];

export function RadarChart({ metrics, accentColor, compact = false }: RadarChartProps) {
  const [hovered, setHovered] = useState<MetricKey | null>(null);

  const cx = 112;
  const cy = 104;
  const radius = 64;

  const angleFor = (idx: number) => (-90 + idx * 60) * (Math.PI / 180);

  const pointAt = (idx: number, ratio: number) => {
    const a = angleFor(idx);
    return [cx + Math.cos(a) * radius * ratio, cy + Math.sin(a) * radius * ratio];
  };

  const gridLevels = [0.25, 0.5, 0.75, 1];

  const dataPoints = KEYS.map((k, i) => {
    const score = Math.max(4, Math.min(100, metrics[k].score));
    return pointAt(i, score / 100);
  });

  const polygonStr = dataPoints.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  const activeKey = hovered ?? KEYS[0];
  const activeItem = metrics[activeKey];
  const activeMeta = METRIC_META[activeKey];

  return (
    <div className={`radar-wrap ${compact ? 'is-compact' : ''}`}>
      <div className="radar-grid-layout">
        <svg
          viewBox="0 0 224 208"
          className="radar-svg"
          role="img"
          aria-label="六维地理属性雷达图"
        >
          {gridLevels.map((lv) => {
            const pts = KEYS.map((_, i) => pointAt(i, lv))
              .map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`)
              .join(' ');
            return (
              <polygon
                key={lv}
                points={pts}
                fill="none"
                stroke="rgba(148,163,184,0.2)"
                strokeWidth={lv === 1 ? 1.2 : 0.8}
              />
            );
          })}

          {KEYS.map((k, i) => {
            const [x2, y2] = pointAt(i, 1);
            return (
              <line
                key={k}
                x1={cx}
                y1={cy}
                x2={x2}
                y2={y2}
                stroke="rgba(148,163,184,0.2)"
                strokeWidth={0.8}
              />
            );
          })}

          <polygon
            points={polygonStr}
            fill={accentColor}
            fillOpacity={0.22}
            stroke={accentColor}
            strokeWidth={2}
            strokeLinejoin="round"
          />

          {KEYS.map((k, i) => {
            const [px, py] = dataPoints[i];
            const [lx, ly] = pointAt(i, 1.28);
            const isActive = k === activeKey;
            return (
              <g
                key={k}
                className="radar-axis"
                onMouseEnter={() => setHovered(k)}
                onClick={() => setHovered(k)}
              >
                <circle
                  cx={px}
                  cy={py}
                  r={isActive ? 4.6 : 3.2}
                  fill={accentColor}
                  stroke="#0f172a"
                  strokeWidth={1.4}
                />
                <circle cx={lx} cy={ly} r={16} fill="transparent" />
                <text
                  x={lx}
                  y={ly + 4}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={isActive ? 700 : 500}
                  fill={isActive ? '#f8fafc' : 'rgba(226,232,240,0.72)'}
                >
                  {METRIC_META[k].shortLabel}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="radar-metrics-list">
          {KEYS.map((k) => {
            const isActive = k === activeKey;
            return (
              <button
                key={k}
                type="button"
                className={`radar-metric-row ${isActive ? 'active' : ''}`}
                onMouseEnter={() => setHovered(k)}
                onClick={() => setHovered(k)}
              >
                <span className="radar-metric-name">{METRIC_META[k].shortLabel}</span>
                <span className="radar-metric-bar">
                  <span
                    className="radar-metric-fill"
                    style={{
                      width: `${Math.max(4, Math.min(100, metrics[k].score))}%`,
                      background: accentColor,
                    }}
                  />
                </span>
                <span className="radar-metric-num" style={isActive ? { color: accentColor } : undefined}>
                  {metrics[k].score}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="radar-detail">
        <span className="radar-detail-label">{activeMeta.label}</span>
        <span className="radar-detail-value">{activeItem.value}</span>
        <span className="radar-detail-source">({activeItem.source})</span>
      </div>
    </div>
  );
}
