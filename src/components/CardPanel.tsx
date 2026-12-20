import { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  EyeOff,
  LayoutGrid,
  MapPin,
  Share2,
  Sparkles,
} from 'lucide-react';
import { RARITY_CONFIG } from '../config/rarity';
import { formatCoordPair, formatDistance } from '../lib/geo';
import { buildShareUrl } from '../lib/storage';
import type { GeoCard } from '../types/card';
import { RadarChart } from './RadarChart';

interface SlideControls {
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onShowSummary: () => void;
}

interface CardPanelProps {
  card: GeoCard;
  isNew: boolean;
  ownedCount: number;
  distanceFromPrevKm: number;
  pityTriggered?: 'SR+' | 'SSR+';
  slideControls?: SlideControls;
  onEnterRoaming: () => void;
}

export function CardPanel({
  card,
  isNew,
  ownedCount,
  distanceFromPrevKm,
  pityTriggered,
  slideControls,
  onEnterRoaming,
}: CardPanelProps) {
  const [imgSrcIndex, setImgSrcIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const rarity = RARITY_CONFIG[card.rarity];

  // Always try local bundled photo first (zero latency, no Wikimedia ORB block), then remote URL fallback
  const candidates = [
    ...(card.pack === 'wonders' ? [`${import.meta.env.BASE_URL}photos/${card.id}.jpg`] : []),
    ...(card.photoUrl ? [card.photoUrl] : []),
  ];
  const currentImgSrc = candidates[imgSrcIndex];

  useEffect(() => {
    setImgSrcIndex(0);
    setCopied(false);
  }, [card.id]);

  const handleShare = async () => {
    const url = buildShareUrl(card.id);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('复制分享链接，好友打开即可直飞该坐标：', url);
    }
  };

  return (
    <aside
      className={`card-panel rarity-${card.rarity.toLowerCase()}`}
      style={
        {
          '--rarity-color': rarity.color,
          '--rarity-glow': rarity.glow,
          '--rarity-border': rarity.border,
          '--rarity-tint': rarity.bgTint,
        } as React.CSSProperties
      }
      aria-label={`${card.name} 地理卡片`}
    >
      <div className="card-shimmer" aria-hidden="true" />

      <div className="card-header">
        <div className="card-badges">
          <span className="rarity-pill">
            {card.rarity} · {rarity.zhLabel}
          </span>
          {isNew ? (
            <span className="status-pill is-new">NEW</span>
          ) : (
            <span className="status-pill is-dup">Lv.{ownedCount}</span>
          )}
          {pityTriggered && (
            <span className="status-pill is-pity">
              <Sparkles size={10} /> {pityTriggered}
            </span>
          )}
        </div>

        <button
          type="button"
          className="icon-btn small"
          onClick={onEnterRoaming}
          title="收起卡片，自由漫游底图"
        >
          <EyeOff size={14} />
        </button>
      </div>

      {slideControls && (
        <div className="slide-bar">
          <button
            type="button"
            className="slide-nav-btn"
            disabled={slideControls.index <= 0}
            onClick={slideControls.onPrev}
            title="上一张"
          >
            <ChevronLeft size={14} /> 上一张
          </button>

          <div className="slide-progress">
            {Array.from({ length: slideControls.total }).map((_, idx) => (
              <span
                key={idx}
                className={`slide-dot ${idx === slideControls.index ? 'active' : idx < slideControls.index ? 'done' : ''}`}
              />
            ))}
            <span className="slide-count mono">
              {slideControls.index + 1}/{slideControls.total}
            </span>
          </div>

          {slideControls.index < slideControls.total - 1 ? (
            <button
              type="button"
              className="slide-nav-btn next"
              onClick={slideControls.onNext}
              title="下一张"
            >
              下一张 <ChevronRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              className="slide-nav-btn summary"
              onClick={slideControls.onShowSummary}
              title="查看五连总览"
            >
              <LayoutGrid size={13} /> 总览
            </button>
          )}
        </div>
      )}

      <div className="card-hero">
        {currentImgSrc ? (
          <>
            <img
              src={currentImgSrc}
              alt={card.name}
              className="card-hero-img"
              referrerPolicy="no-referrer"
              onError={() => setImgSrcIndex((i) => i + 1)}
            />
            {card.photoCredit && (
              <span className="card-hero-credit">{card.photoCredit}</span>
            )}
          </>
        ) : (
          <div className="card-hero-fallback">
            <Compass size={22} />
            <div>
              <strong>太空遥感视角已铺开</strong>
              <span>{card.englishName} · {card.category}</span>
            </div>
          </div>
        )}
        <div className="card-hero-gradient" />
        <div className="card-title-overlay">
          <div className="card-region">
            <MapPin size={11} /> {card.country} · {card.region}
          </div>
          <h2 className="card-title">{card.name}</h2>
          <div className="card-en">{card.englishName}</div>
        </div>
      </div>

      <div className="card-body">
        <p className="card-tagline">“{card.tagline}”</p>
        <p className="card-desc">{card.description}</p>

        <div className="card-meta-row">
          <span className="meta-chip mono">{formatCoordPair(card.coords)}</span>
          <span className="meta-chip">
            <Clock size={10} /> {card.timeRange.label}
          </span>
          {distanceFromPrevKm > 0 && (
            <span className="meta-chip accent">+{formatDistance(distanceFromPrevKm)}</span>
          )}
        </div>

        <RadarChart metrics={card.metrics} accentColor={rarity.color} compact />

        <div className="card-footer">
          <span className="card-source">来源：{card.dataSource}</span>
          <button type="button" className="share-btn" onClick={handleShare}>
            {copied ? <Check size={13} /> : <Share2 size={13} />}
            {copied ? '已复制' : '分享坐标'}
          </button>
        </div>
      </div>
    </aside>
  );
}
