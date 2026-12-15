/**
 * Oyun mekaniği sabitleri ve tırmanma yardımcıları.
 *
 * Oyun artık yalnızca soru-cevap değil: her oyuncu kulede tırmanır.
 * Doğru cevap büyük bir sıçrama kazandırır, yanlış cevap birkaç basamak
 * kaybettirir, "zıpla" düğmesi ise nefes (enerji) harcayarak küçük
 * basamaklar tırmandırır. Zirveye ilk ulaşan oyunu kazanır.
 *
 * Bu dosya sunucu ve tarayıcı tarafında birlikte kullanılır; Node API'si yok.
 */

import { GAME_MODES, type GameMode, type ModeRules } from '@/lib/modes';

export const PLAY = {
  /** Her sorunun ekranda kaldığı süre — yeni soru otomatik gelir. */
  questionSeconds: 15,
  /** Zirveye ulaşmak için gereken basamak sayısı. */
  summitSteps: 40,
  /** Doğru cevabın kazandırdığı basamak. */
  stepsPerCorrect: 8,
  /** Soruyu yarı sürede doğru bilenin ekstra basamağı. */
  fastStepBonus: 2,
  /** Yanlış cevapta geri kayılan basamak. */
  fallSteps: 3,
  /** Bir zıplayışın kazandırdığı basamak. */
  hopSteps: 1,
  /** Aynı anda biriktirilebilecek nefes. */
  maxEnergy: 4,
  /** Nefesin yenilenme süresi (ms). */
  energyRegenMs: 3000,
  /** Doğru cevabın geri kazandırdığı nefes. */
  energyPerCorrect: 2,
} as const;

/**
 * Her modun öğretici kuralı — tek kaynak lib/modes.ts.
 *
 * Oyun, soruyu doğru cevaplamayı kazandırır: mod farkı kuralı, süreyi ve
 * sahnedeki ilerlemeyi değiştirir. Metinler arayüzde (ana sayfa, oyuncu odası,
 * öğretmen paneli) aynı yerden okunur.
 */
export interface ModeGuideEntry {
  icon: string;
  name: string;
  focus: string;
  rule: string;
  learn: string;
}

export const MODE_GUIDE = Object.fromEntries(
  Object.values(GAME_MODES).map((mode) => [
    mode.key,
    {
      icon: mode.icon,
      name: mode.label,
      focus: mode.focus,
      rule: mode.rules.rule,
      learn: mode.rules.learn,
    },
  ]),
) as Record<GameMode, ModeGuideEntry>;

/** Bir modun kuralları (bilinmeyen modda kule kuralları). */
export function rulesFor(mode: GameMode | string | null | undefined): ModeRules {
  return GAME_MODES[(mode as GameMode) ?? 'tower']?.rules ?? GAME_MODES.tower.rules;
}

/** Bir modun soru süresi (saniye). */
export function modeSeconds(mode: GameMode | string | null | undefined): number {
  return rulesFor(mode).questionSeconds;
}

/**
 * Modun kuralına göre sıralama: zirve yarışında önce adım, diğer modlarda önce
 * puan; eşitlikte doğru sayısı ve adım karşılaştırılır. Sıralamayı sunucudaki
 * kazanan seçimiyle aynı kurallara bağlar.
 */
export function sortPlayersForMode<
  T extends { step: number; score: number; correctCount: number },
>(players: T[], mode: GameMode | string | null | undefined): T[] {
  const rules = rulesFor(mode);
  return [...players].sort((a, b) => {
    if (rules.raceToSummit && b.step !== a.step) return b.step - a.step;
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return b.step - a.step;
  });
}


/** Öğrenme katmanının ortak kuralları. */
export const LEARNING = {
  /** İpucu, iki yanlış seçeneği eler ve doğru cevap puanından bu kadar düşer. */
  hintPenalty: 30,
  /** İpucu kullanılan doğru cevapta hızlı cevap basamağı verilmez. */
  hintRemovesFastBonus: true,
} as const;

export interface Climb {
  step: number;
  energy: number;
  energyAt: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Basamaktan 0..1 arası ilerleme. */
export function progressForStep(step: number): number {
  return clamp(step / PLAY.summitSteps, 0, 1);
}

/** Kayıtlı position3d alanını güvenli bir tırmanma durumuna çevirir. */
export function readClimb(position:
  | { progress?: number; step?: number; energy?: number; energyAt?: number }
  | null
  | undefined): Climb {
  const now = Date.now();
  const rawStep = Number(position?.step);
  // Eski kayıtlarda yalnızca progress vardı; ondan basamak türet.
  const fallbackStep = Math.round(clamp(Number(position?.progress) || 0, 0, 1) * PLAY.summitSteps);
  const step = Number.isFinite(rawStep) ? Math.round(rawStep) : fallbackStep;
  const energy = Number.isFinite(Number(position?.energy))
    ? Number(position?.energy)
    : PLAY.maxEnergy;
  const energyAt = Number.isFinite(Number(position?.energyAt))
    ? Number(position?.energyAt)
    : now;
  return {
    step: clamp(step, 0, PLAY.summitSteps),
    energy: clamp(energy, 0, PLAY.maxEnergy),
    energyAt,
  };
}

/** Zamana göre nefesi yeniler. */
export function refillEnergy(climb: Climb, now = Date.now()): Climb {
  const gained = Math.floor(Math.max(0, now - climb.energyAt) / PLAY.energyRegenMs);
  if (gained <= 0) return climb;
  return {
    step: climb.step,
    energy: Math.min(PLAY.maxEnergy, climb.energy + gained),
    energyAt: climb.energyAt + gained * PLAY.energyRegenMs,
  };
}

/** Kaydedilecek position3d alanı. */
export function climbPosition(climb: Climb): {
  progress: number;
  step: number;
  energy: number;
  energyAt: number;
} {
  return {
    progress: progressForStep(climb.step),
    step: climb.step,
    energy: climb.energy,
    energyAt: climb.energyAt,
  };
}
