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
}

export function TopBar({
  muted,
  onToggleMute,
  save,
  unlockedTotal,
  poolTotal,
  onOpenCodex,
}: TopBarProps) {
  return (
    <header className="top-bar">
      <div className="brand-group">
        <div className="brand-mark">
          <Globe size={18} />
        </div>
        <div>
          <div className="brand-title">100Terra</div>
          <div className="brand-sub">地境抽卡</div>
        </div>
      </div>

      <div className="top-actions">
        <div className="stat-chip hide-mobile" title="累计地球大圆航程">
          里程 <strong className="num">{formatDistance(save.totalDistanceKm)}</strong>
        </div>

        <button
          type="button"
          className="action-btn"
          onClick={onOpenCodex}
          title="打开图鉴"
        >
          <BookOpen size={15} />
          <span className="num">
            图鉴 {unlockedTotal}/{poolTotal}
          </span>
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onToggleMute}
          title={muted ? '开启音效' : '静音'}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>
    </header>
  );
}
