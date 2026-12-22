import { BookOpen, Globe, Volume2, VolumeX } from 'lucide-react';
import { formatDistance } from '../lib/geo';
import type { SaveState } from '../types/card';

interface TopBarProps {
  muted: boolean;
  onToggleMute: () => void;
  save: SaveState;
  unlockedTotal: number;
  poolTotal: number;
  onOpenCodex: () => void;
  onGoHome: () => void;
}

export function TopBar({
  muted,
  onToggleMute,
  save,
  unlockedTotal,
  poolTotal,
  onOpenCodex,
  onGoHome,
}: TopBarProps) {
  return (
    <header className="top-bar">
      <button
        type="button"
        className="brand-group brand-btn"
        onClick={onGoHome}
        title="返回首页地球"
        aria-label="100Terra 地境抽卡，返回首页地球"
      >
        <div className="brand-mark">
          <Globe size={17} />
        </div>
        <div className="brand-text">
          <div className="brand-title">100Terra</div>
          <div className="brand-sub">地境抽卡</div>
        </div>
      </button>

      <div className="top-actions">
        <div className="stat-chip mileage-chip" title="累计地球大圆航程">
          <span className="mileage-label">里程 </span>
          <strong className="num">{formatDistance(save.totalDistanceKm)}</strong>
        </div>

        <button
          type="button"
          className="action-btn"
          onClick={onOpenCodex}
          title="打开图鉴"
        >
          <BookOpen size={15} />
          <span className="num">
            <span className="codex-label">图鉴 </span>
            {unlockedTotal}/{poolTotal}
          </span>
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onToggleMute}
          title={muted ? '开启音效' : '静音'}
          aria-label={muted ? '开启音效' : '静音'}
          aria-pressed={muted}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>
    </header>
  );
}
