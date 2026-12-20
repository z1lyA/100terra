import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Layers,
  LayoutGrid,
  Sparkles,
} from 'lucide-react';
import type { AppPhase } from '../types/card';

interface SlideDockState {
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onShowSummary: () => void;
  onExitSlideshow: () => void;
}

interface BottomDockProps {
  phase: AppPhase;
  hasActiveCard: boolean;
  hasMultiResults: boolean;
  slide?: SlideDockState;
  onDrawOne: () => void;
  onDrawFive: () => void;
  onRestoreCard: () => void;
  onToggleMulti: () => void;
}

export function BottomDock({
  phase,
  hasActiveCard,
  hasMultiResults,
  slide,
  onDrawOne,
  onDrawFive,
  onRestoreCard,
  onToggleMulti,
}: BottomDockProps) {
  const busy = phase === 'charging' || phase === 'flying';

  if (slide && (phase === 'revealed' || phase === 'roaming')) {
    const isLast = slide.index >= slide.total - 1;
    return (
      <div className="bottom-dock">
        <button
          type="button"
          className="dock-secondary"
          disabled={slide.index <= 0}
          onClick={slide.onPrev}
        >
          <ChevronLeft size={16} /> 上一张
        </button>

        {isLast ? (
          <>
            <button
              type="button"
              className="dock-primary"
              onClick={slide.onShowSummary}
            >
              <LayoutGrid size={16} />
              查看五连总览 ({slide.total}/{slide.total})
            </button>
            <button
              type="button"
              className="dock-secondary"
              onClick={slide.onExitSlideshow}
              title="结束播放，返回抽卡按钮"
            >
              <Compass size={15} /> 继续抽卡
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="dock-primary"
              onClick={slide.onNext}
            >
              下一张 ({slide.index + 2}/{slide.total})
              <ChevronRight size={17} />
            </button>
            <button
              type="button"
              className="dock-secondary"
              onClick={slide.onShowSummary}
              title="跳过剩余卡片，直接看全部五张"
            >
              <Layers size={15} /> 总览
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="bottom-dock">
      {phase === 'roaming' && hasActiveCard && (
        <button type="button" className="dock-secondary" onClick={onRestoreCard}>
          <Eye size={15} /> 展开卡片
        </button>
      )}

      {hasMultiResults && phase !== 'multi-summary' && !busy && (
        <button type="button" className="dock-secondary" onClick={onToggleMulti}>
          <Layers size={15} /> 五连战果
        </button>
      )}

      <button
        type="button"
        className="dock-primary"
        disabled={busy}
        onClick={onDrawOne}
      >
        <Compass size={17} />
        {phase === 'idle' ? '开启第一包' : '再抽 1 张'}
      </button>

      <button
        type="button"
        className="dock-multi"
        disabled={busy}
        onClick={onDrawFive}
      >
        <Sparkles size={16} />
        五连抽
      </button>
    </div>
  );
}
