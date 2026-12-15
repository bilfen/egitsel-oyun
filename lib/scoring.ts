import { isGameMode, modeRules } from '@/lib/modes';
import type { Difficulty, GameMode, Player, Question } from '@/lib/types';

/** Puanlama sabitleri — tamamen bilgi, hız ve seriye dayalıdır. */
export const SCORING = {
  baseCorrect: 100,
  /** Doğru cevabın hız bonusu en fazla bu kadar puan ekler. */
  maxSpeedBonus: 100,
  /** Her ardışık doğru için eklenen puan (en fazla 5 seri sayılır). */
  streakBonusPerStep: 20,
  maxStreakSteps: 5,
} as const;

export interface ScoreRules {
  baseCorrect: number;
  maxSpeedBonus: number;
  streakBonusPerStep: number;
  maxStreakSteps: number;
}

/**
 * Sunucu tarafı puanlama. Rastgelelik yoktur: aynı cevap + aynı süre
 * her zaman aynı puanı üretir. Kurallar verilmezse varsayılan SCORING kullanılır.
 */
export function calculateScore(params: {
  correct: boolean;
  elapsedMs: number;
  timeLimitSec: number;
  currentStreak: number;
  rules?: ScoreRules;
}): { gained: number; streak: number; nextStreak: number } {
  const { correct, elapsedMs, timeLimitSec, currentStreak } = params;
  const rules = params.rules ?? SCORING;

  if (!correct) {
    return { gained: 0, streak: currentStreak, nextStreak: 0 };
  }

  const limitMs = Math.max(1, timeLimitSec * 1000);
  const remainingRatio = Math.max(0, Math.min(1, (limitMs - elapsedMs) / limitMs));
  const speedBonus = Math.round(rules.maxSpeedBonus * remainingRatio);
  const streakSteps = Math.min(currentStreak, rules.maxStreakSteps);
  const streakBonus = streakSteps * rules.streakBonusPerStep;

  return {
    gained: rules.baseCorrect + speedBonus + streakBonus,
    streak: currentStreak + 1,
    nextStreak: currentStreak + 1,
  };
}

/** Supabase satırlarını uygulama tiplerine çevirir. */
export function mapQuestionRow(row: {
  id: string;
  quiz_id: string;
  question_text: string;
  image_url: string | null;
  options: unknown;
  correct_option_index: number;
  time_limit: number;
  explanation?: string | null;
  hint?: string | null;
}): Question {
  return {
    id: row.id,
    quizId: row.quiz_id,
    questionText: row.question_text,
    imageUrl: row.image_url ?? null,
    options: Array.isArray(row.options) ? (row.options as string[]) : [],
    correctOptionIndex: row.correct_option_index,
    timeLimit: row.time_limit,
    explanation: row.explanation ?? null,
    hint: row.hint ?? null,
  };
}

export function mapPlayerRow(row: {
  id: string;
  session_id: string;
  nickname: string;
  selected_skin: string;
  score: number;
  correct_count: number;
  streak: number;
  best_streak: number;
  position_3d: unknown;
  answers: unknown;
  hints?: unknown;
  joined_at: string;
}): Player {
  const pos = (row.position_3d ?? {}) as {
    progress?: number;
    step?: number;
    energy?: number;
    energyAt?: number;
  };
  return {
    id: row.id,
    sessionId: row.session_id,
    nickname: row.nickname,
    selectedSkin: row.selected_skin,
    score: row.score,
    correctCount: row.correct_count,
    streak: row.streak,
    bestStreak: row.best_streak,
    position3d: {
      progress: Number(pos.progress ?? 0),
      step: Number(pos.step ?? 0),
      ...(Number.isFinite(Number(pos.energy)) ? { energy: Number(pos.energy) } : {}),
      ...(Number.isFinite(Number(pos.energyAt)) ? { energyAt: Number(pos.energyAt) } : {}),
    },
    answers: (row.answers ?? {}) as Record<string, number>,
    hints: (row.hints ?? {}) as Record<string, boolean>,
    joinedAt: row.joined_at,
  };
}

export function assertDifficulty(value: unknown): Difficulty {
  return value === 'easy' || value === 'medium' || value === 'hard' ? value : 'medium';
}

export function assertGameMode(value: unknown): GameMode {
  return isGameMode(value) ? value : 'tower';
}

/** Bir modun puanlama kuralları. */
export function scoreRulesFor(mode: GameMode | string | null | undefined): ScoreRules {
  return modeRules(mode);
}
