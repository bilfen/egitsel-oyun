import { NextRequest } from 'next/server';
import { errorJson, json, preflight } from '@/lib/api';
import { getStore } from '@/lib/store';
import { currentAccountId } from '@/lib/auth';
import { buildGameState } from '@/lib/game';
import { calculateScore } from '@/lib/scoring';
import { clearSessionCache, getQuizBundle } from '@/lib/gameCache';
import {
  LEARNING,
  PLAY,
  climbPosition,
  progressForStep,
  readClimb,
  refillEnergy,
  rulesFor,
} from '@/lib/gameplay';
import type { SessionStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

export function OPTIONS() {
  return preflight();
}

/** Lobideki / oyundaki güncel durum. */
export async function GET(request: NextRequest, { params }: { params: { pin: string } }) {
  const playerId = request.nextUrl.searchParams.get('playerId');
  const hostToken = request.nextUrl.searchParams.get('hostToken');

  const result = await buildGameState(params.pin, { playerId, hostToken });
  if (!result) return errorJson('Bu PIN ile aktif bir oyun bulunamadı.', 404);
  return json(result.state);
}

interface ActionBody {
  action?: string;
  nickname?: string;
  skin?: string;
  playerId?: string;
  optionIndex?: number;
  hostToken?: string;
}

export async function POST(request: NextRequest, { params }: { params: { pin: string } }) {
  let body: ActionBody;
  try {
    body = (await request.json()) as ActionBody;
  } catch {
    return errorJson('Geçersiz istek gövdesi.');
  }

  const store = getStore();
  const session = await store.getSessionByPin(params.pin);
  if (!session) return errorJson('Bu PIN ile aktif bir oyun bulunamadı.', 404);

  const { questions } = await getQuizBundle(store, session.quizId);
  const isHost = Boolean(body.hostToken && body.hostToken === session.hostToken);

  switch (body.action) {
    /* ---------------------------- Öğrenci katılımı --------------------------- */
    case 'join': {
      if (session.status === 'finished') return errorJson('Bu oyun sona erdi.', 409);
      if (session.status === 'active') return errorJson('Oyun başladı, yeni oyuncu alınmıyor.', 409);

      const nickname = String(body.nickname ?? '').trim();
      if (nickname.length < 1 || nickname.length > 24) {
        return errorJson('Takma ad 1-24 karakter olmalı.');
      }

      const players = await store.getPlayers(session.id);
      if (players.length >= 60) return errorJson('Oda dolu (en fazla 60 oyuncu).', 409);
      if (players.some((p) => p.nickname.toLowerCase() === nickname.toLowerCase())) {
        return errorJson('Bu takma ad bu odada kullanılıyor.', 409);
      }

      const skin = String(body.skin ?? 'astro');
      try {
        const player = await store.addPlayer(session.id, nickname, skin, currentAccountId());
        clearSessionCache(session.id);
        return json({ playerId: player.id, nickname: player.nickname, skin: player.selectedSkin }, 201);
      } catch (error) {
        return errorJson(error instanceof Error ? error.message : 'Oyuncu eklenemedi.', 500);
      }
    }

    /* ------------------------------ Oyunu başlat ---------------------------- */
    case 'start': {
      if (!isHost) return errorJson('Bu işlem için ev sahibi yetkisi gerekiyor.', 403);
      if (session.status !== 'waiting') return errorJson('Oyun zaten başlatıldı.', 409);
      if (questions.length === 0) return errorJson('Bu testte soru yok.', 409);

      await store.updateSession(session.id, {
        status: 'active' as SessionStatus,
        currentQuestionIndex: 0,
        questionStartedAt: new Date().toISOString(),
      });
      clearSessionCache(session.id);
      break;
    }

    /* --------------------------- Sonraki soru ------------------------------- */
    case 'next': {
      if (!isHost) return errorJson('Bu işlem için ev sahibi yetkisi gerekiyor.', 403);
      if (session.status !== 'active') return errorJson('Oyun aktif değil.', 409);

      const nextIndex = session.currentQuestionIndex + 1;
      if (nextIndex >= questions.length) {
        await store.updateSession(session.id, { status: 'finished' as SessionStatus });
      } else {
        await store.updateSession(session.id, {
          currentQuestionIndex: nextIndex,
          questionStartedAt: new Date().toISOString(),
        });
      }
      clearSessionCache(session.id);
      break;
    }

    /* ------------------------------ Oyunu bitir ----------------------------- */
    case 'finish': {
      if (!isHost) return errorJson('Bu işlem için ev sahibi yetkisi gerekiyor.', 403);
      await store.updateSession(session.id, { status: 'finished' as SessionStatus });
      clearSessionCache(session.id);
      break;
    }

    /* -------------------------------- Cevap --------------------------------- */
    case 'answer': {
      if (session.status !== 'active') return errorJson('Oyun aktif değil.', 409);

      const question = questions[session.currentQuestionIndex];
      if (!question) return errorJson('Geçerli soru bulunamadı.', 409);

      const player = body.playerId ? await store.getPlayer(body.playerId) : null;
      if (!player || player.sessionId !== session.id) {
        return errorJson('Oyuncu bulunamadı.', 404);
      }

      const questionKey = String(session.currentQuestionIndex);
      if (player.answers[questionKey] !== undefined) {
        return errorJson('Bu soruya zaten cevap verdin.', 409);
      }

      const optionIndex = Number(body.optionIndex);
      if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= question.options.length) {
        return errorJson('Geçersiz seçenek.', 400);
      }

      const rules = rulesFor(session.gameMode);
      const now = Date.now();
      const limitSec = rules.questionSeconds;
      const startedAt = session.questionStartedAt ? new Date(session.questionStartedAt).getTime() : now;
      const elapsedMs = Math.max(0, now - startedAt);
      const graceMs = 1200;
      if (elapsedMs > limitSec * 1000 + graceMs) {
        return errorJson('Süre doldu.', 409);
      }

      const correct = optionIndex === question.correctOptionIndex;
      // İpucu isteyen oyuncu puan kesintisi öder ve hızlı cevap basamağı alamaz.
      const usedHint = Boolean(player.hints?.[questionKey]);
      const { gained, nextStreak } = calculateScore({
        correct,
        elapsedMs,
        timeLimitSec: limitSec,
        currentStreak: player.streak,
        rules,
      });
      const finalGained = usedHint ? Math.max(0, gained - rules.hintPenalty) : gained;

      // Doğru cevap büyük sıçrama, yanlış cevap modun kuralına göre gerileme.
      const climb = refillEnergy(readClimb(player.position3d), now);
      const fast = elapsedMs <= (limitSec * 1000) / 2;
      const reward =
        rules.stepsCorrect +
        (fast && !(usedHint && LEARNING.hintRemovesFastBonus) ? rules.fastBonus : 0);
      const nextStep = correct
        ? Math.min(PLAY.summitSteps, climb.step + reward)
        : Math.max(0, climb.step - rules.fallSteps);
      const nextEnergy = correct
        ? Math.min(PLAY.maxEnergy, climb.energy + PLAY.energyPerCorrect)
        : climb.energy;

      const score = player.score + finalGained;
      const answers = { ...player.answers, [questionKey]: optionIndex };

      await store.updatePlayer(player.id, {
        score,
        correctCount: player.correctCount + (correct ? 1 : 0),
        streak: nextStreak,
        bestStreak: Math.max(player.bestStreak, nextStreak),
        answers,
        position3d: climbPosition({ step: nextStep, energy: nextEnergy, energyAt: now }),
      });

      const reached = nextStep >= PLAY.summitSteps;
      const summit = reached && rules.raceToSummit;
      if (summit) {
        await store.updateSession(session.id, { status: 'finished' as SessionStatus });
      }
      clearSessionCache(session.id);

      return json({
        correct,
        correctOptionIndex: question.correctOptionIndex,
        correctOption: question.options[question.correctOptionIndex] ?? '',
        explanation: question.explanation ?? null,
        usedHint,
        gained: finalGained,
        score,
        streak: nextStreak,
        speedMs: elapsedMs,
        step: nextStep,
        progress: progressForStep(nextStep),
        energy: nextEnergy,
        summit,
      });
    }

    /* ------------------------------ İpucu iste ------------------------------- */
    case 'hint': {
      if (session.status !== 'active') return errorJson('Oyun aktif değil.', 409);

      const question = questions[session.currentQuestionIndex];
      if (!question) return errorJson('Geçerli soru bulunamadı.', 409);

      const player = body.playerId ? await store.getPlayer(body.playerId) : null;
      if (!player || player.sessionId !== session.id) {
        return errorJson('Oyuncu bulunamadı.', 404);
      }

      const rules = rulesFor(session.gameMode);
      if (!rules.hintEnabled) {
        return errorJson('Bu modda ipucu kapalı: soruyu kendi bilginle yanıtla.', 409);
      }

      const questionKey = String(session.currentQuestionIndex);
      if (player.answers[questionKey] !== undefined) {
        return errorJson('Bu soruya cevap verdin, ipucu artık gerekmez.', 409);
      }

      // İki yanlış seçenek elenir. Seçim oyuncuya göre sabittir: aynı oyuncu
      // ipucunu tekrar istemek zorunda kalmaz, sayfa yenilenince de aynı sonuç gelir.
      const wrongIndexes = question.options
        .map((_, index) => index)
        .filter((index) => index !== question.correctOptionIndex);
      const seed = `${player.id}:${questionKey}`;
      let hash = 0;
      for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
      const eliminated = [
        wrongIndexes[hash % wrongIndexes.length],
        wrongIndexes[(hash + 1) % wrongIndexes.length],
      ];

      const alreadyUsed = Boolean(player.hints?.[questionKey]);
      if (!alreadyUsed) {
        await store.updatePlayer(player.id, {
          hints: { ...(player.hints ?? {}), [questionKey]: true },
        });
        clearSessionCache(session.id);
      }

      return json({
        eliminated: [...new Set(eliminated)],
        hint: question.hint ?? null,
        penalty: rules.hintPenalty,
        alreadyUsed,
      });
    }

    /* --------------------------- Tekrar turu (yanlışlar) ---------------------- */
    case 'repeat': {
      if (!isHost) return errorJson('Bu işlem için ev sahibi yetkisi gerekiyor.', 403);

      const players = await store.getPlayers(session.id);
      const missed = questions.filter((question, index) => {
        const key = String(index);
        return players.some((player) => {
          const answer = player.answers[key];
          return answer !== undefined && answer !== question.correctOptionIndex;
        });
      });

      if (missed.length === 0) {
        return errorJson('Tekrar edilecek yanlış yok: sınıf tüm soruları doğru bildi. 🎉', 409);
      }

      const { quiz } = await getQuizBundle(store, session.quizId);

      try {
        const created = await store.createQuizWithSession({
          // Tekrar oyunu ayrı bir kopya test olarak açılır; demo öğretmeni kullanılır.
          teacherEmail: 'tekrar@tubitak.local',
          title: `Tekrar Turu · ${quiz?.title ?? 'Yarışma'}`,
          subject: quiz?.subject ?? 'Genel',
          difficulty: quiz?.difficulty ?? 'medium',
          gameMode: session.gameMode,
          questions: missed.map((question) => ({
            questionText: question.questionText,
            imageUrl: question.imageUrl,
            options: question.options,
            correctOptionIndex: question.correctOptionIndex,
            timeLimit: question.timeLimit,
            explanation: question.explanation ?? null,
            hint: question.hint ?? null,
          })),
        });
        return json({
          pinCode: created.pinCode,
          hostToken: created.hostToken,
          questionCount: missed.length,
        }, 201);
      } catch (error) {
        return errorJson(
          error instanceof Error ? error.message : 'Tekrar turu açılamadı.',
          500,
        );
      }
    }

    /* --------------------------- Parkur: zıplama ---------------------------- */
    case 'hop': {
      if (session.status !== 'active') return errorJson('Oyun aktif değil.', 409);

      const hopRules = rulesFor(session.gameMode);
      if (!hopRules.hopEnabled) {
        return errorJson('Bu modda zıplama kapalı: ilerleme yalnızca doğru cevaplarla gelir.', 409);
      }

      const player = body.playerId ? await store.getPlayer(body.playerId) : null;
      if (!player || player.sessionId !== session.id) {
        return errorJson('Oyuncu bulunamadı.', 404);
      }

      const now = Date.now();
      const climb = refillEnergy(readClimb(player.position3d), now);
      if (climb.energy < 1) {
        return errorJson('Nefesin yetmedi, biraz bekle.', 429);
      }

      const nextStep = Math.min(PLAY.summitSteps, climb.step + PLAY.hopSteps);
      const energy = climb.energy - 1;

      await store.updatePlayer(player.id, {
        position3d: climbPosition({ step: nextStep, energy, energyAt: now }),
      });

      const summit = nextStep >= PLAY.summitSteps && hopRules.raceToSummit;
      if (summit) {
        await store.updateSession(session.id, { status: 'finished' as SessionStatus });
      }
      clearSessionCache(session.id);

      return json({
        step: nextStep,
        progress: progressForStep(nextStep),
        energy,
        summit,
        summitSteps: PLAY.summitSteps,
      });
    }

    default:
      return errorJson('Bilinmeyen işlem.', 400);
  }

  const result = await buildGameState(params.pin, {
    playerId: body.playerId ?? null,
    hostToken: body.hostToken ?? null,
  });
  return json(result?.state ?? { ok: true });
}
