import type { GameSession, GameState, Player, Question } from '@/lib/types';
import { getStore, type DataStore } from '@/lib/store';
import { PLAY, progressForStep, readClimb, rulesFor } from '@/lib/gameplay';
import { clearSessionCache, getQuizBundle, getSessionSnapshot } from '@/lib/gameCache';

export interface StateOptions {
  playerId?: string | null;
  hostToken?: string | null;
}

/** Oyuncunun 3D sahnede kullanacağı ilerleme değeri (0..1). */
export function toPublicPlayer(player: Player) {
  const climb = readClimb(player.position3d);
  return {
    id: player.id,
    nickname: player.nickname,
    selectedSkin: player.selectedSkin,
    score: player.score,
    streak: player.streak,
    bestStreak: player.bestStreak,
    correctCount: player.correctCount,
    hintCount: Object.keys(player.hints ?? {}).length,
    progress: progressForStep(climb.step),
    step: climb.step,
    summit: climb.step >= PLAY.summitSteps,
  };
}

/**
 * Soruları zamanla otomatik ilerletir: her soru modun belirlediği süre kadar
 * ekranda kalır, sonra sıradaki gelir. Hesaplama mutlak olduğu için aynı anda
 * gelen istekler aynı sonucu üretir; çift ilerleme olmaz.
 */
async function advanceOnSchedule(
  session: GameSession,
  totalQuestions: number,
  store: DataStore,
): Promise<GameSession> {
  if (session.status !== 'active' || !session.questionStartedAt || totalQuestions === 0) {
    return session;
  }

  const started = new Date(session.questionStartedAt).getTime();
  if (!Number.isFinite(started)) return session;

  const perQuestionMs = rulesFor(session.gameMode).questionSeconds * 1000;
  const due = Math.floor((Date.now() - started) / perQuestionMs);
  if (due < 1) return session;

  const target = session.currentQuestionIndex + due;
  if (target >= totalQuestions) {
    await store.updateSession(session.id, { status: 'finished' });
    clearSessionCache(session.id);
    return { ...session, status: 'finished' };
  }

  const nextStartedAt = new Date(started + due * perQuestionMs).toISOString();
  await store.updateSession(session.id, {
    currentQuestionIndex: target,
    questionStartedAt: nextStartedAt,
  });
  clearSessionCache(session.id);
  return { ...session, currentQuestionIndex: target, questionStartedAt: nextStartedAt };
}

/**
 * Modun kazananını seçer: zirve yarışında en yüksek adım (eşitlikte puan),
 * diğer modlarda en yüksek puan (eşitlikte doğru sayısı, sonra adım).
 */
function pickWinner(players: Player[], mode: GameSession['gameMode']): Player | null {
  if (players.length === 0) return null;
  const rules = rulesFor(mode);
  return [...players].sort((a, b) => {
    if (rules.raceToSummit) {
      const stepDiff = readClimb(b.position3d).step - readClimb(a.position3d).step;
      if (stepDiff !== 0) return stepDiff;
    }
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return readClimb(b.position3d).step - readClimb(a.position3d).step;
  })[0];
}

export async function buildGameState(
  pin: string,
  options: StateOptions = {},
): Promise<{ state: GameState; hostToken: string } | null> {
  const store = getStore();
  const snapshot = await getSessionSnapshot(store, pin);
  if (!snapshot) return null;

  const { quiz, questions } = await getQuizBundle(store, snapshot.session.quizId);
  const session = await advanceOnSchedule(snapshot.session, questions.length, store);
  // Soru ilerlese de oyuncu listesi değişmez; önbellekteki listeyi kullanabiliriz.
  const players = snapshot.players;

  const isHost = Boolean(
    options.hostToken && session.hostToken && options.hostToken === session.hostToken,
  );

  const question: Question | null =
    session.status === 'waiting' ? null : (questions[session.currentQuestionIndex] ?? null);

  const me = options.playerId
    ? (players.find((p) => p.id === options.playerId) ?? null)
    : null;

  const winnerPlayer = session.status === 'finished' ? pickWinner(players, session.gameMode) : null;
  const rules = rulesFor(session.gameMode);

  // Öğrenme katmanı: cevap anahtarı yalnızca soruyu cevaplayan oyuncuya ve
  // öğretmene gider; kimse cevaplamadan doğru şık görünmez.
  const questionKey = String(session.currentQuestionIndex);
  const currentAnswers = question
    ? players
        .map((player) => player.answers[questionKey])
        .filter((value): value is number => typeof value === 'number')
    : [];
  const myAnswerIndex = me ? me.answers[questionKey] : undefined;

  const learning: GameState['learning'] = {
    hintPenalty: rules.hintPenalty,
    report:
      session.status === 'finished'
        ? questions.map((item, index) => {
            const key = String(index);
            const answered = players.filter((player) => player.answers[key] !== undefined);
            const correct = answered.filter(
              (player) => player.answers[key] === item.correctOptionIndex,
            );
            const mine = me?.answers[key];
            return {
              index,
              text: item.questionText,
              correctOptionIndex: item.correctOptionIndex,
              correctOption: item.options[item.correctOptionIndex] ?? '',
              explanation: item.explanation ?? null,
              answeredCount: answered.length,
              correctCount: correct.length,
              myAnswerIndex: mine === undefined ? null : mine,
              myCorrect: mine === undefined ? null : mine === item.correctOptionIndex,
            };
          })
        : [],
  };

  const state: GameState = {
    session: {
      id: session.id,
      pinCode: session.pinCode,
      title: quiz?.title ?? 'Yörünge Yarışması',
      subject: quiz?.subject ?? 'Genel',
      gameMode: session.gameMode,
      status: session.status,
      currentQuestionIndex: session.currentQuestionIndex,
      totalQuestions: questions.length,
      questionStartedAt: session.questionStartedAt,
      question: question
        ? {
            index: session.currentQuestionIndex,
            text: question.questionText,
            imageUrl: question.imageUrl,
            options: question.options,
            // Soru süresi modun kuralından gelir.
            timeLimit: rules.questionSeconds,
          }
        : null,
    },
    players: players.map(toPublicPlayer),
    me: me ? toPublicPlayer(me) : null,
    reveal:
      isHost && question
        ? {
            correctOptionIndex: question.correctOptionIndex,
            correctOption: question.options[question.correctOptionIndex] ?? '',
            explanation: question.explanation ?? null,
            answeredCount: currentAnswers.length,
            correctCount: currentAnswers.filter(
              (value) => value === question.correctOptionIndex,
            ).length,
          }
        : null,
    answerReveal:
      question && myAnswerIndex !== undefined
        ? {
            correctOptionIndex: question.correctOptionIndex,
            correctOption: question.options[question.correctOptionIndex] ?? '',
            explanation: question.explanation ?? null,
            myAnswerIndex,
          }
        : null,
    winner: winnerPlayer ? toPublicPlayer(winnerPlayer) : null,
    play: {
      questionSeconds: rules.questionSeconds,
      summitSteps: PLAY.summitSteps,
      maxEnergy: PLAY.maxEnergy,
    },
    learning,
  };

  return { state, hostToken: session.hostToken };
}
