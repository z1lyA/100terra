import {
  PITY_SR_THRESHOLD,
  PITY_SSR_THRESHOLD,
  RARITY_CONFIG,
  rarityRank,
} from '../config/rarity';
import type {
  DrawResultItem,
  GeoCard,
  Rarity,
  SaveState,
} from '../types/card';
import { haversineKm } from './geo';

function pickWeightedRarity(minRarity?: Rarity): Rarity {
  const minIdx = minRarity ? rarityRank(minRarity) : 0;
  const entries = (Object.keys(RARITY_CONFIG) as Rarity[]).filter(
    (r) => rarityRank(r) >= minIdx
  );
  const total = entries.reduce((sum, r) => sum + RARITY_CONFIG[r].weight, 0);
  let roll = Math.random() * total;
  for (const r of entries) {
    roll -= RARITY_CONFIG[r].weight;
    if (roll <= 0) return r;
  }
  return entries[entries.length - 1];
}

function pickCardByRarity(pool: GeoCard[], rarity: Rarity): GeoCard {
  const candidates = pool.filter((c) => c.rarity === rarity);
  if (candidates.length > 0) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  // Fallback to closest available rarity if a pack lacks a tier
  return pool[Math.floor(Math.random() * pool.length)];
}

export function performDraws(
  pool: GeoCard[],
  state: SaveState,
  count: number
): { results: DrawResultItem[]; nextState: SaveState } {
  let pitySr = state.pitySr;
  let pitySsr = state.pitySsr;
  let totalDraws = state.totalDraws;
  let totalDistanceKm = state.totalDistanceKm;
  let lastCoords = state.lastCoords;
  const unlocked = { ...state.unlocked };
  const history = [...state.history];

  const results: DrawResultItem[] = [];

  for (let i = 0; i < count; i++) {
    pitySr += 1;
    pitySsr += 1;
    totalDraws += 1;

    let minRarity: Rarity | undefined;
    let pityTriggered: 'SR+' | 'SSR+' | undefined;

    if (pitySsr >= PITY_SSR_THRESHOLD) {
      minRarity = 'SSR';
      pityTriggered = 'SSR+';
    } else if (pitySr >= PITY_SR_THRESHOLD) {
      minRarity = 'SR';
      pityTriggered = 'SR+';
    }

    const rolledRarity = pickWeightedRarity(minRarity);
    const card = pickCardByRarity(pool, rolledRarity);

    const rank = rarityRank(card.rarity);
    if (rank >= rarityRank('SSR')) {
      pitySsr = 0;
      pitySr = 0;
    } else if (rank >= rarityRank('SR')) {
      pitySr = 0;
    }

    const dist = lastCoords ? haversineKm(lastCoords, card.coords) : 0;
    totalDistanceKm += dist;
    lastCoords = card.coords;

    const prev = unlocked[card.id];
    const now = Date.now();
    const isNew = !prev;
    const newCount = prev ? prev.count + 1 : 1;

    unlocked[card.id] = {
      count: newCount,
      firstDrawnAt: prev ? prev.firstDrawnAt : now,
      lastDrawnAt: now,
    };

    history.unshift(card.id);
    if (history.length > 60) history.pop();

    results.push({
      card,
      isNew,
      newCount,
      distanceFromPrevKm: dist,
      pityTriggered,
    });
  }

  return {
    results,
    nextState: {
      ...state,
      unlocked,
      totalDraws,
      pitySr,
      pitySsr,
      totalDistanceKm,
      lastCoords,
      history,
    },
  };
}

export function pickHighlightResult(results: DrawResultItem[]): DrawResultItem {
  return results.reduce((best, cur) =>
    rarityRank(cur.card.rarity) > rarityRank(best.card.rarity) ? cur : best
  );
}
