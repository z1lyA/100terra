import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Lock, MapPin, RotateCcw, Compass } from 'lucide-react';
import { RARITY_CONFIG, RARITY_ORDER } from '../config/rarity';
import { formatDistance } from '../lib/geo';
import type { GeoCard, Rarity, SaveState } from '../types/card';

interface CodexDrawerProps {
  open: boolean;
  cards: GeoCard[];
  save: SaveState;
  onClose: () => void;
  onSelectCard: (card: GeoCard) => void;
  onResetSave: () => void;
}

function CodexCardTile({
  card,
  ownedCount,
  onSelect,
}: {
  card: GeoCard;
  ownedCount: number;
  onSelect: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const rarity = RARITY_CONFIG[card.rarity];
  const isUnlocked = ownedCount > 0;
  const imgSrc =
    card.pack === 'wonders'
      ? `${import.meta.env.BASE_URL}photos/${card.id}.jpg`
      : card.photoUrl;

  return (
    <button
      type="button"
      disabled={!isUnlocked}
      className={`codex-card ${isUnlocked ? 'unlocked' : 'locked'}`}
      style={
        {
          '--rarity-color': rarity.color,
          '--rarity-border': rarity.border,
          '--rarity-tint': rarity.bgTint,
        } as React.CSSProperties
      }
      onClick={() => {
        if (isUnlocked) onSelect();
      }}
    >
      <div className="codex-card-media">
        {isUnlocked && imgSrc && !imgFailed ? (
          <img
            src={imgSrc}
            alt={card.name}
            className="codex-card-img"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        ) : isUnlocked ? (
          <div className="codex-card-fallback">
            <Compass size={20} />
          </div>
        ) : (
          <div className="codex-card-locked-bg">
            <Lock size={18} />
          </div>
        )}
        <div className="codex-card-shade" />

        <div className="codex-card-top">
          <span className="rarity-pill small">{card.rarity}</span>
          {isUnlocked && <span className="codex-card-lv">Lv.{ownedCount}</span>}
        </div>
      </div>

      <div className="codex-card-info">
        <div className="codex-card-name">
          {isUnlocked ? card.name : '未探索坐标'}
        </div>
        <div className="codex-card-sub">
          {isUnlocked ? (
            <>
              <MapPin size={10} /> {card.country} · {card.category}
            </>
          ) : (
            '抽中后解锁实景'
          )}
        </div>
      </div>
    </button>
  );
}

export function CodexDrawer({
  open,
  cards,
  save,
  onClose,
  onSelectCard,
  onResetSave,
}: CodexDrawerProps) {
  const [filter, setFilter] = useState<'ALL' | Rarity>('ALL');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmingReset(false);
      return;
    }
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  const unlockedCount = useMemo(
    () => cards.filter((c) => Boolean(save.unlocked[c.id])).length,
    [cards, save.unlocked]
  );

  const visibleCards = useMemo(
    () => (filter === 'ALL' ? cards : cards.filter((c) => c.rarity === filter)),
    [cards, filter]
  );

  if (!open) return null;

  return (
    <div
      className="codex-modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="100Terra 探索图鉴"
    >
      <div className="codex-modal" onClick={(e) => e.stopPropagation()}>
        <div className="codex-header">
          <div>
            <h2>100Terra 探索图鉴</h2>
            <p>
              已发现 <strong>{unlockedCount}</strong> / {cards.length} 处坐标 · 累计航程{' '}
              <strong>{formatDistance(save.totalDistanceKm)}</strong>
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="关闭图鉴"
          >
            <X size={18} />
          </button>
        </div>

        <div className="codex-filters">
          <button
            type="button"
            className={`filter-pill ${filter === 'ALL' ? 'active' : ''}`}
            onClick={() => setFilter('ALL')}
          >
            全部 ({cards.length})
          </button>
          {RARITY_ORDER.map((r) => (
            <button
              key={r}
              type="button"
              className={`filter-pill ${filter === r ? 'active' : ''}`}
              style={
                filter === r
                  ? {
                      borderColor: RARITY_CONFIG[r].color,
                      color: RARITY_CONFIG[r].color,
                    }
                  : undefined
              }
              onClick={() => setFilter(r)}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="codex-grid">
          {visibleCards.map((card) => (
            <CodexCardTile
              key={card.id}
              card={card}
              ownedCount={save.unlocked[card.id]?.count ?? 0}
              onSelect={() => {
                onSelectCard(card);
                onClose();
              }}
            />
          ))}
        </div>

        <div className="codex-footer">
          <span className="codex-footer-hint">点击已解锁卡片即可飞往对应坐标</span>
          <div className="reset-actions">
            {confirmingReset ? (
              <>
                <button
                  type="button"
                  className="reset-btn confirm"
                  onClick={() => {
                    onResetSave();
                    setConfirmingReset(false);
                  }}
                >
                  确认清空
                </button>
                <button
                  type="button"
                  className="reset-btn cancel"
                  onClick={() => setConfirmingReset(false)}
                >
                  取消
                </button>
              </>
            ) : (
              <button
                type="button"
                className="reset-btn"
                onClick={() => setConfirmingReset(true)}
              >
                <RotateCcw size={13} /> 重置存档
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
