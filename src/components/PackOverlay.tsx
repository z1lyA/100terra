import { Sparkles, MapPin } from 'lucide-react';
import { RARITY_CONFIG } from '../config/rarity';
import { formatCoordPair } from '../lib/geo';
import type { DrawResultItem, GeoCard } from '../types/card';

interface ChargingOverlayProps {
  card: GeoCard;
}

export function ChargingOverlay({ card }: ChargingOverlayProps) {
  const rarity = RARITY_CONFIG[card.rarity];
  return (
    <div
      className="charging-overlay"
      style={
        {
          '--rarity-color': rarity.color,
          '--rarity-glow': rarity.glow,
        } as React.CSSProperties
      }
    >
      <div className="charging-ring outer" />
      <div className="charging-ring middle" />
      <div className="charging-core">
        <span className="charging-rarity">{card.rarity}</span>
        <span className="charging-sub">正在锁定全球坐标…</span>
      </div>
    </div>
  );
}

interface FlightHudProps {
  card: GeoCard;
  onSkip: () => void;
}

export function FlightHud({ card, onSkip }: FlightHudProps) {
  const rarity = RARITY_CONFIG[card.rarity];
  return (
    <div
      className="flight-hud"
      style={{ '--rarity-color': rarity.color } as React.CSSProperties}
    >
      <div className="flight-pill">
        <span className="flight-dot" />
        <span className="flight-label">
          轨道路线锁定 · {card.rarity} {rarity.zhLabel}
        </span>
        <span className="mono flight-coords">{formatCoordPair(card.coords)}</span>
      </div>
      <button type="button" className="skip-btn" onClick={onSkip}>
        跳过飞行
      </button>
    </div>
  );
}

interface MultiSummaryProps {
  results: DrawResultItem[];
  onFocusCard: (item: DrawResultItem) => void;
  onClose: () => void;
}

export function MultiSummary({ results, onFocusCard, onClose }: MultiSummaryProps) {
  return (
    <div className="multi-overlay" role="dialog" aria-label="五连抽战果">
      <div className="multi-panel">
        <div className="multi-header">
          <div>
            <h3>
              <Sparkles size={16} /> 本次五连探索报告
            </h3>
            <p>点击任意卡片即可驱动 3D 地球飞往对应坐标</p>
          </div>
          <button type="button" className="ghost-btn" onClick={onClose}>
            收起
          </button>
        </div>

        <div className="multi-grid">
          {results.map((item, idx) => {
            const rarity = RARITY_CONFIG[item.card.rarity];
            return (
              <button
                key={`${item.card.id}-${idx}`}
                type="button"
                className="multi-card"
                style={
                  {
                    '--rarity-color': rarity.color,
                    '--rarity-border': rarity.border,
                    '--rarity-tint': rarity.bgTint,
                  } as React.CSSProperties
                }
                onClick={() => onFocusCard(item)}
              >
                <div className="multi-card-top">
                  <span className="rarity-pill small">{item.card.rarity}</span>
                  {item.isNew ? (
                    <span className="new-dot">NEW</span>
                  ) : (
                    <span className="dup-dot">Lv.{item.newCount}</span>
                  )}
                </div>
                <div className="multi-card-name">{item.card.name}</div>
                <div className="multi-card-meta">
                  <MapPin size={11} /> {item.card.country}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
