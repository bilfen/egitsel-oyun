/**
 * Öğrencinin kişisel gelişim kaydı — tarayıcıda (localStorage) tutulur.
 * Sunucu veritabanı olmadan da öğrenci kendi rekorunu ve son oyunlarını görür.
 */

import type { GameMode } from '@/lib/modes';

export interface SavedGameResult {
  gameId: string;
  mode: GameMode;
  title: string;
  subject: string;
  score: number;
  correct: number;
  answered: number;
  total: number;
  bestStreak: number;
  date: string;
}

export interface SaveSummary {
  /** Bu oyun kişisel en iyi puanı geçti mi? */
  isRecord: boolean;
  previousBest: number;
  personalBest: number;
  gamesPlayed: number;
}

const STORAGE_KEY = 'tubitak:progress:v1';
const MAX_HISTORY = 30;

export function readProgress(): SavedGameResult[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedGameResult =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as SavedGameResult).gameId === 'string' &&
        typeof (item as SavedGameResult).score === 'number',
    );
  } catch {
    return [];
  }
}

/** Oyun sonucunu kaydeder; aynı oyun kimliği ikinci kez eklenmez. */
export function saveGameResult(entry: SavedGameResult): SaveSummary {
  const history = readProgress().filter((item) => item.gameId !== entry.gameId);
  const previousBest = history.reduce((max, item) => Math.max(max, item.score), 0);
  const personalBest = Math.max(previousBest, entry.score);
  const next = [...history, entry].slice(-MAX_HISTORY);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Depolama kapalıysa oyun akışı bozulmaz.
    }
  }

  return {
    isRecord: entry.score > previousBest,
    previousBest,
    personalBest,
    gamesPlayed: next.length,
  };
}
