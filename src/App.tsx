import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomDock } from './components/BottomDock';
import { CardPanel } from './components/CardPanel';
import { CodexDrawer } from './components/CodexDrawer';
import { GlobeStage } from './components/GlobeStage';
import { ChargingOverlay, FlightHud, MultiSummary } from './components/PackOverlay';
import { TopBar } from './components/TopBar';
import { BASEMAPS, DEFAULT_BASEMAP_ID } from './config/basemaps';
import { RARITY_CONFIG } from './config/rarity';
import { WONDER_CARDS } from './data/cards';
import { EXTRA_WONDER_CARDS } from './data/cards-extra';
import { terraAudio } from './lib/audio';
import { performDraws } from './lib/gacha';
import { getTilePrewarmUrls, prewarmTiles } from './lib/geo';
import {
  createInitialSave,
  getSharedCardIdFromUrl,
  loadSaveState,
  persistSaveState,
} from './lib/storage';
import type {
  AppPhase,
  BasemapId,
  DrawResultItem,
  GeoCard,
  SaveState,
} from './types/card';

export function App() {
  const basemapId: BasemapId = DEFAULT_BASEMAP_ID;
  const [save, setSave] = useState<SaveState>(() => loadSaveState());
  const [phase, setPhase] = useState<AppPhase>('idle');
  const [activeResult, setActiveResult] = useState<DrawResultItem | null>(null);
  const [multiResults, setMultiResults] = useState<DrawResultItem[]>([]);
  const [slideIndex, setSlideIndex] = useState<number | null>(null);
  const [flyNonce, setFlyNonce] = useState(0);
  const [flightMode, setFlightMode] = useState<'full' | 'quick'>('full');
  const [skipSignal, setSkipSignal] = useState(0);
  const [codexOpen, setCodexOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [, setTileWarning] = useState(false);

  const chargeTimerRef = useRef<number | null>(null);

  const allCards = useMemo(() => [...WONDER_CARDS, ...EXTRA_WONDER_CARDS], []);
  const currentPool = allCards;

  const unlockedInPool = useMemo(
    () => currentPool.filter((c) => Boolean(save.unlocked[c.id])).length,
    [currentPool, save.unlocked]
  );

  useEffect(() => {
    persistSaveState(save);
  }, [save]);

  useEffect(() => {
    terraAudio.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    return () => {
      if (chargeTimerRef.current) window.clearTimeout(chargeTimerRef.current);
    };
  }, []);

  const warmCardTiles = useCallback(
    (card: GeoCard) => {
      const cfg = BASEMAPS.find((b) => b.id === basemapId) ?? BASEMAPS[0];
      if (!cfg.tiles[0]) return;
      const urls = getTilePrewarmUrls(cfg.tiles[0], card.coords, card.zoom, cfg.maxzoom);
      prewarmTiles(urls);
    },
    [basemapId]
  );

  const launchFlightFor = useCallback(
    (result: DrawResultItem, withCharge: boolean, mode: 'full' | 'quick' = 'full') => {
      if (chargeTimerRef.current) window.clearTimeout(chargeTimerRef.current);
      setActiveResult(result);
      setFlightMode(mode);

      // Solution B: immediately prewarm target & parent zoom tiles during charging/launch
      warmCardTiles(result.card);

      if (!withCharge) {
        setPhase('flying');
        setFlyNonce((n) => n + 1);
        terraAudio.playLockPing();
        return;
      }

      const cfg = RARITY_CONFIG[result.card.rarity];
      setPhase('charging');
      terraAudio.playCharge(result.card.rarity);

      chargeTimerRef.current = window.setTimeout(() => {
        setPhase('flying');
        setFlyNonce((n) => n + 1);
        terraAudio.playLockPing();
      }, cfg.chargeMs);
    },
    [warmCardTiles]
  );

  // Support URL direct fly-to sharing (?card=ur-richat)
  useEffect(() => {
    const sharedId = getSharedCardIdFromUrl();
    if (!sharedId) return;
    const found = allCards.find((c) => c.id === sharedId);
    if (!found) return;
    const record = save.unlocked[found.id];
    const sharedResult: DrawResultItem = {
      card: found,
      isNew: !record,
      newCount: record ? record.count : 0,
      distanceFromPrevKm: 0,
    };
    const t = window.setTimeout(() => {
      launchFlightFor(sharedResult, false, 'quick');
    }, 550);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDraw = useCallback(
    (count: number) => {
      terraAudio.playClick();
      const { results, nextState } = performDraws(currentPool, save, count);
      setSave(nextState);

      if (count === 1) {
        setMultiResults([]);
        setSlideIndex(null);
        launchFlightFor(results[0], true);
      } else {
        // Slide-show sequential reveal: start at card 1/5 and step through in order
        setMultiResults(results);
        setSlideIndex(0);
        // Prewarm the 2nd card quietly too
        if (results[1]) warmCardTiles(results[1].card);
        launchFlightFor(results[0], true);
      }
    },
    [currentPool, save, launchFlightFor, warmCardTiles]
  );

  const handleSlideStep = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= multiResults.length) return;
      terraAudio.playClick();
      setSlideIndex(nextIdx);
      const next = multiResults[nextIdx];
      if (multiResults[nextIdx + 1]) {
        warmCardTiles(multiResults[nextIdx + 1].card);
      }
      launchFlightFor(next, true);
    },
    [multiResults, launchFlightFor, warmCardTiles]
  );

  // Keyboard shortcuts during 5-pull slideshow: ArrowRight/Space -> next, ArrowLeft -> prev
  useEffect(() => {
    if (slideIndex === null || multiResults.length <= 1 || phase !== 'revealed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        if (slideIndex < multiResults.length - 1) {
          handleSlideStep(slideIndex + 1);
        } else {
          setPhase('multi-summary');
        }
      } else if (e.key === 'ArrowLeft' && slideIndex > 0) {
        e.preventDefault();
        handleSlideStep(slideIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slideIndex, multiResults.length, phase, handleSlideStep]);

  const handleFlightComplete = useCallback(() => {
    setPhase((prev) => {
      if (prev === 'flying' && activeResult) {
        terraAudio.playReveal(activeResult.card.rarity);
        return 'revealed';
      }
      return prev;
    });
  }, [activeResult]);

  const handleSelectCodexCard = useCallback(
    (card: GeoCard) => {
      terraAudio.playClick();
      const record = save.unlocked[card.id];
      const item: DrawResultItem = {
        card,
        isNew: false,
        newCount: record?.count ?? 1,
        distanceFromPrevKm: 0,
      };
      launchFlightFor(item, false, 'quick');
    },
    [save.unlocked, launchFlightFor]
  );

  const handleResetSave = useCallback(() => {
    const fresh = createInitialSave();
    setSave(fresh);
    persistSaveState(fresh);
    setMultiResults([]);
    setSlideIndex(null);
    setActiveResult(null);
    setPhase('idle');
  }, []);

  return (
    <main className={`app-shell phase-${phase}`}>
      <GlobeStage
        basemapId={basemapId}
        activeCard={activeResult?.card ?? null}
        flyNonce={flyNonce}
        flightMode={flightMode}
        phase={phase}
        skipSignal={skipSignal}
        onFlightComplete={handleFlightComplete}
        onTileWarning={setTileWarning}
      />

      <TopBar
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        save={save}
        unlockedTotal={unlockedInPool}
        poolTotal={currentPool.length}
        onOpenCodex={() => {
          terraAudio.playClick();
          setCodexOpen(true);
        }}
        onGoHome={() => {
          terraAudio.playClick();
          setSlideIndex(null);
          setMultiResults([]);
          setActiveResult(null);
          setPhase('idle');
        }}
      />

      {phase === 'idle' && (
        <section className="hero-prompt" aria-label="欢迎引导">
          <div className="hero-kicker">
            EARTH WONDERS · 100 CURATED COORDINATES
          </div>
          <h1>让地球随机把你带到下一处坐标</h1>
          <p>
            每一次开包，3D 卫星舞台都将越过大气层俯冲锁定一个真实经纬度。
            双重视角对比、可溯源六维雷达，记录你的大圆探索里程。
          </p>
        </section>
      )}

      {phase === 'charging' && activeResult && (
        <ChargingOverlay card={activeResult.card} />
      )}

      {phase === 'flying' && activeResult && (
        <FlightHud
          card={activeResult.card}
          onSkip={() => setSkipSignal((n) => n + 1)}
        />
      )}

      {phase === 'revealed' && activeResult && (
        <CardPanel
          card={activeResult.card}
          isNew={activeResult.isNew}
          ownedCount={activeResult.newCount}
          distanceFromPrevKm={activeResult.distanceFromPrevKm}
          pityTriggered={activeResult.pityTriggered}
          slideControls={
            slideIndex !== null && multiResults.length > 1
              ? {
                  index: slideIndex,
                  total: multiResults.length,
                  onPrev: () => handleSlideStep(slideIndex - 1),
                  onNext: () => handleSlideStep(slideIndex + 1),
                  onShowSummary: () => setPhase('multi-summary'),
                }
              : undefined
          }
          onEnterRoaming={() => setPhase('roaming')}
        />
      )}

      {phase === 'multi-summary' && multiResults.length > 0 && (
        <MultiSummary
          results={multiResults}
          onFocusCard={(item) => {
            terraAudio.playClick();
            const idx = multiResults.indexOf(item);
            setSlideIndex(idx >= 0 ? idx : null);
            launchFlightFor(item, false);
          }}
          onClose={() => {
            setSlideIndex(null);
            setPhase(activeResult ? 'revealed' : 'idle');
          }}
        />
      )}

      <BottomDock
        phase={phase}
        hasActiveCard={Boolean(activeResult)}
        hasMultiResults={multiResults.length > 0}
        slide={
          slideIndex !== null && multiResults.length > 1
            ? {
                index: slideIndex,
                total: multiResults.length,
                onPrev: () => handleSlideStep(slideIndex - 1),
                onNext: () => handleSlideStep(slideIndex + 1),
                onShowSummary: () => setPhase('multi-summary'),
                onExitSlideshow: () => {
                  terraAudio.playClick();
                  setSlideIndex(null);
                  setPhase('revealed');
                },
              }
            : undefined
        }
        onDrawOne={() => handleDraw(1)}
        onDrawFive={() => handleDraw(5)}
        onRestoreCard={() => setPhase('revealed')}
        onToggleMulti={() => setPhase('multi-summary')}
      />

      <CodexDrawer
        open={codexOpen}
        cards={allCards}
        save={save}
        onClose={() => setCodexOpen(false)}
        onSelectCard={handleSelectCodexCard}
        onResetSave={handleResetSave}
      />
    </main>
  );
}

export default App;
