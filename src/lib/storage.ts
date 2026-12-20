import type { SaveState } from '../types/card';

const STORAGE_KEY = '100terra_save_v1';

export function createInitialSave(): SaveState {
  return {
    version: 1,
    unlocked: {},
    totalDraws: 0,
    pitySr: 0,
    pitySsr: 0,
    totalDistanceKm: 0,
    lastCoords: null,
    history: [],
  };
}

export function loadSaveState(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    if (!parsed || typeof parsed !== 'object') return createInitialSave();
    return {
      version: 1,
      unlocked: parsed.unlocked ?? {},
      totalDraws: parsed.totalDraws ?? 0,
      pitySr: parsed.pitySr ?? 0,
      pitySsr: parsed.pitySsr ?? 0,
      totalDistanceKm: parsed.totalDistanceKm ?? 0,
      lastCoords: Array.isArray(parsed.lastCoords) ? parsed.lastCoords : null,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return createInitialSave();
  }
}

export function persistSaveState(state: SaveState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSharedCardIdFromUrl(): string | null {
  try {
    const url = new URL(window.location.href);
    return url.searchParams.get('card');
  } catch {
    return null;
  }
}

export function buildShareUrl(cardId: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('card', cardId);
  return url.toString();
}
