'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { GameScene } from '@/components/three/GameScene';
import { KnowledgeCard } from '@/components/game/KnowledgeCard';
import { useGameState } from '@/lib/useGameState';
import { useCountdown } from '@/lib/useCountdown';
import { getSkin } from '@/lib/skins';
import { readJson } from '@/lib/readJson';
import { LEARNING, PLAY, modeSeconds, refillEnergy, rulesFor, sortPlayersForMode } from '@/lib/gameplay';
import { badgesFor, modeInfo } from '@/lib/modes';
import { readProgress, saveGameResult, type SaveSummary, type SavedGameResult } from '@/lib/progress';
import type { AnswerResult } from '@/lib/types';

interface StoredPlayer {
  playerId: string;
  nickname: string;
  skin: string;
}

/** Kahoot tarzı dört cevap rengi: A kırmızı, B mavi, C altın, D yeşil. */
const ANSWER_TONES = ['bg-answer-a', 'bg-answer-b', 'bg-answer-c', 'bg-answer-d'];

export function PlayerRoom({ pin, hostToken }: { pin: string; hostToken?: string }) {
  const [stored, setStored] = useState<StoredPlayer | null>(null);
  const [checked, setChecked] = useState(false);
  const [answer, setAnswer] = useState<AnswerResult | null>(null);
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [hostBusy, setHostBusy] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);
  const [climb, setClimb] = useState<{ step: number; energy: number; energyAt: number } | null>(null);
  const [hopBusy, setHopBusy] = useState(false);
  const [hopNotice, setHopNotice] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [hint, setHint] = useState<{ eliminated: number[]; text: string | null } | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [record, setRecord] = useState<SaveSummary | null>(null);
  const [history, setHistory] = useState<SavedGameResult[]>([]);
  const savedGameRef = useRef<string | null>(null);

  useEffect(() => {
    const raw = window.sessionStorage.getItem(`tubitak:player:${pin}`);
    if (raw) {
      try {
        setStored(JSON.parse(raw) as StoredPlayer);
      } catch {
        setStored(null);
      }
    }
    setChecked(true);
  }, [pin]);

  const { state, error, refresh } = useGameState(pin, { playerId: stored?.playerId ?? null });

  const questionIndex = state?.session.currentQuestionIndex ?? -1;
  const status = state?.session.status ?? 'waiting';
  const rules = rulesFor(state?.session.gameMode);
  const hopEnabled = rules.hopEnabled;

  // Oyun bittiğinde sonucu kişisel gelişim kaydına yaz (aynı oyun için bir kez).
  useEffect(() => {
    if (!state || state.session.status !== 'finished' || !state.me) return;
    if (savedGameRef.current === state.session.id) return;
    savedGameRef.current = state.session.id;
    const mine = state.learning.report.filter((item) => item.myAnswerIndex !== null);
    const entry: SavedGameResult = {
      gameId: state.session.id,
      mode: state.session.gameMode,
      title: state.session.title,
      subject: state.session.subject,
      score: state.me.score,
      correct: mine.filter((item) => item.myCorrect === true).length,
      answered: mine.length,
      total: state.session.totalQuestions,
      bestStreak: state.me.bestStreak,
      date: new Date().toISOString(),
    };
    setRecord(saveGameResult(entry));
    setHistory(readProgress());
  }, [state]);

  // Yeni soruya geçildiğinde yerel cevap ve ipucu durumunu sıfırla.
  useEffect(() => {
    setAnswer(null);
    setChosenIndex(null);
    setAnswerError(null);
    setHint(null);
  }, [questionIndex, status]);

  // Nefes göstergesi yalnızca dolarken canlı tutulur; doluyken gereksiz
  // yeniden çizim yapılmaz.

  // Sunucudan gelen basamak bilgisini yerel tırmanma durumuna aktar.
  const myStep = state?.me?.step ?? 0;
  useEffect(() => {
    setClimb((previous) => {
      if (previous && previous.step === myStep) return previous;
      return {
        step: myStep,
        energy: previous?.energy ?? PLAY.maxEnergy,
        energyAt: previous?.energyAt ?? Date.now(),
      };
    });
  }, [myStep]);

  // Deneme modu: bağlantıda host token varsa oyunu bu ekrandan yönetebilirsin.
  const hostAction = useCallback(
    async (action: 'start' | 'next' | 'finish') => {
      if (!hostToken || hostBusy) return;
      setHostBusy(true);
      setHostError(null);
      try {
        const response = await fetch(`/api/games/${pin}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, hostToken }),
        });
        const payload = await readJson<{ error?: string }>(response);
        if (!response.ok) {
          throw new Error(payload?.error ?? `İşlem başarısız (HTTP ${response.status}).`);
        }
        await refresh();
      } catch (err) {
        setHostError(err instanceof Error ? err.message : 'İşlem başarısız.');
      } finally {
        setHostBusy(false);
      }
    },
    [pin, hostToken, hostBusy, refresh],
  );

  const question = state?.session.question ?? null;
  const remaining = useCountdown(
    status === 'active' ? state?.session.questionStartedAt ?? null : null,
    question?.timeLimit ?? (state ? modeSeconds(state.session.gameMode) : PLAY.questionSeconds),
  );

  const summitSteps = state?.play?.summitSteps ?? PLAY.summitSteps;
  const maxEnergy = state?.play?.maxEnergy ?? PLAY.maxEnergy;
  const energy = climb ? refillEnergy(climb, now).energy : maxEnergy;
  const step = climb?.step ?? myStep;

  // Nefes dolarken 500 ms'de bir sayaç çalışır; dolunca zamanlayıcı durur.
  useEffect(() => {
    if (status !== 'active' || !climb || !hopEnabled) return;
    if (refillEnergy(climb, Date.now()).energy >= maxEnergy) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [status, climb, maxEnergy, hopEnabled]);

  // Parkur: zıpla — basamak kazan, nefes harca (yalnızca zıplama açık modlarda).
  const hop = useCallback(async () => {
    if (!rules.hopEnabled || !stored || hopBusy || status !== 'active') return;
    if (energy < 1) {
      setHopNotice('Nefes doluyor… biraz bekle.');
      return;
    }
    setHopBusy(true);
    setHopNotice(null);
    try {
      const response = await fetch(`/api/games/${pin}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'hop', playerId: stored.playerId }),
      });
      const payload = await readJson<{ step?: number; energy?: number; error?: string }>(response);
      if (!response.ok || !payload) {
        setHopNotice(payload?.error ?? 'Zıplanamadı.');
        return;
      }
      setClimb({
        step: Number(payload.step ?? step),
        energy: Number(payload.energy ?? 0),
        energyAt: Date.now(),
      });
    } catch {
      setHopNotice('Bağlantı kurulamadı, tekrar dene.');
    } finally {
      setHopBusy(false);
    }
  }, [pin, stored, hopBusy, status, energy, step, rules]);

  // Boşluk tuşu da zıplatır (telefonda büyük düğme).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!hopEnabled || event.code !== 'Space' || status !== 'active') return;
      event.preventDefault();
      void hop();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hop, status, hopEnabled]);

  // İpucu: iki yanlış şık elenir, doğru cevap puanından küçük bir kesinti olur.
  const askHint = useCallback(async () => {
    if (!stored || hintBusy || answer || status !== 'active') return;
    setHintBusy(true);
    setAnswerError(null);
    try {
      const response = await fetch(`/api/games/${pin}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'hint', playerId: stored.playerId }),
      });
      const payload = await readJson<{
        eliminated?: number[];
        hint?: string | null;
        penalty?: number;
        error?: string;
      }>(response);
      if (!response.ok || !payload) throw new Error(payload?.error ?? 'İpucu alınamadı.');
      setHint({ eliminated: payload.eliminated ?? [], text: payload.hint ?? null });
    } catch (err) {
      setAnswerError(err instanceof Error ? err.message : 'İpucu alınamadı.');
    } finally {
      setHintBusy(false);
    }
  }, [pin, stored, hintBusy, answer, status]);

  const submitAnswer = useCallback(
    async (optionIndex: number) => {
      if (!stored || sending) return;
      setSending(true);
      setAnswerError(null);
      setChosenIndex(optionIndex);
      try {
        const response = await fetch(`/api/games/${pin}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'answer',
            playerId: stored.playerId,
            optionIndex,
          }),
        });
        const payload = await readJson<AnswerResult & { error?: string }>(response);
        if (!response.ok || !payload) {
          throw new Error(payload?.error ?? `Cevap gönderilemedi (HTTP ${response.status}).`);
        }
        setAnswer(payload);
      } catch (err) {
        setChosenIndex(null);
        setAnswerError(err instanceof Error ? err.message : 'Cevap gönderilemedi.');
      } finally {
        setSending(false);
      }
    },
    [pin, stored, sending],
  );

  if (!checked) {
    return <main className="px-5 py-20 text-center text-white/50">Yükleniyor…</main>;
  }

  if (!stored) {
    return (
      <main className="mx-auto max-w-md px-5 py-20 text-center">
        <p className="text-lg font-bold">Bu odaya katılmadın.</p>
        <p className="mt-2 text-sm text-white/50">PIN ve takma adını girerek lobiye dön.</p>
        <Link href={`/play?pin=${pin}`} className="btn-primary mt-6">
          Oyuna Katıl
        </Link>
      </main>
    );
  }

  if (error && !state) {
    return (
      <main className="mx-auto max-w-md px-5 py-20 text-center">
        <p className="text-lg font-bold text-neon-pink">{error}</p>
        <Link href="/play" className="btn-secondary mt-6">
          Geri dön
        </Link>
      </main>
    );
  }

  if (!state) {
    return <main className="px-5 py-20 text-center text-white/50">Odaya bağlanılıyor…</main>;
  }

  const skin = getSkin(stored.skin);
  const mode = modeInfo(state.session.gameMode);
  const rankedPlayers = sortPlayersForMode(state.players, state.session.gameMode);
  const rank = rankedPlayers.findIndex((player) => player.id === stored.playerId) + 1;
  // Sayfa yenilenince yerel cevap kaybolur; sunucudaki answerReveal cevabın verildiğini söyler.
  const answered = answer !== null || state.answerReveal !== null;
  const myAnswerIndex = chosenIndex ?? state.answerReveal?.myAnswerIndex ?? null;
  // Bilgi kartı: cevap verdiyse yerel sonuç, sayfa yenilendiyse sunucudaki kayıt.
  const reveal = answer
    ? {
        correctOptionIndex: answer.correctOptionIndex,
        correctOption: answer.correctOption,
        explanation: answer.explanation,
        myAnswerIndex: chosenIndex,
      }
    : state.answerReveal;
  const hintPenalty = state.learning?.hintPenalty ?? LEARNING.hintPenalty;
  const report = state.learning?.report ?? [];
  const myReport = report.filter((item) => item.myAnswerIndex !== null);
  const myWrong = myReport.filter((item) => item.myCorrect === false).length;
  const myRight = myReport.filter((item) => item.myCorrect === true).length;
  const accuracy = myReport.length > 0 ? Math.round((myRight / myReport.length) * 100) : 0;
  const myBadges = badgesFor({
    answered: myReport.length,
    correct: myRight,
    bestStreak: state.me?.bestStreak ?? 0,
    hintCount: state.me?.hintCount ?? 0,
    rank,
  });
  const recentGames = history.slice(-5).reverse();

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-2xl" aria-hidden>
            {skin.emoji}
          </span>
          <div>
            <p className="text-sm font-black text-white">{stored.nickname}</p>
            <p className="text-[11px] text-white/45">
              PIN {pin} · {state.session.title}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-right">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">{rules.unit}</p>
            <p className="font-mono text-xl font-black text-neon-lime">
              {state.me?.step ?? 0}
              <span className="text-xs text-white/35">/{summitSteps}</span>
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Puan</p>
            <p className="font-mono text-xl font-black text-neon-cyan">{state.me?.score ?? 0}</p>
          </div>
        </div>
      </header>

      {hostToken && status !== 'finished' && (
        <section className="mt-4 rounded-xl border border-neon-cyan/35 bg-neon-cyan/10 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-widest text-neon-cyan">
              Deneme modu · ev sahibi kontrolü
            </p>
            {status === 'waiting' ? (
              <button
                type="button"
                className="btn-primary px-4 py-1.5 text-xs"
                disabled={hostBusy}
                onClick={() => void hostAction('start')}
              >
                ▶ Oyunu Başlat
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-primary px-4 py-1.5 text-xs"
                  disabled={hostBusy}
                  onClick={() => void hostAction('next')}
                >
                  {state.session.currentQuestionIndex + 1 >= state.session.totalQuestions
                    ? '🏁 Oyunu Bitir'
                    : 'Sonraki Soru →'}
                </button>
                <button
                  type="button"
                  className="btn-danger px-3 py-1.5 text-xs"
                  disabled={hostBusy}
                  onClick={() => void hostAction('finish')}
                >
                  Bitir
                </button>
              </div>
            )}
          </div>
          {hostError && <p className="mt-2 text-xs font-semibold text-neon-pink">{hostError}</p>}
        </section>
      )}

      {status === 'waiting' && (
        <section className="mt-4 space-y-3">
          <div className="card overflow-hidden p-0">
            <GameScene mode={state.session.gameMode} status="waiting" players={state.players} />
          </div>
          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">Öğretmenin başlatması bekleniyor…</p>
                <p className="text-xs text-white/45">
                  {mode.icon} {mode.label} · {state.players.length} oyuncu lobide
                </p>
              </div>
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-neon-lime" />
            </div>
            <p className="mt-3 rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-[11px] leading-relaxed text-white/55">
              {rules.learn}
            </p>
            <p className="mt-2 text-[11px] font-semibold text-neon-cyan/80">
              🧠 {mode.principle} · {rules.rule}
            </p>
          </div>
        </section>
      )}

      {status === 'active' && question && (
        <section className="mt-4 space-y-3">
          <div className="card overflow-hidden p-0">
            <GameScene mode={state.session.gameMode} status="active" players={state.players} />
          </div>

          <div className="card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-widest text-white/45">
                {mode.icon} {rules.trackLabel}
              </p>
              <p className="font-mono text-sm font-black text-neon-cyan">
                {step} / {summitSteps} {rules.unit}
              </p>
            </div>
            <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-neon-cyan via-neon-lime to-neon-amber transition-[width] duration-300"
                style={{ width: `${Math.max(2, (step / summitSteps) * 100)}%` }}
              />
              <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px]" aria-hidden>
                {rules.raceToSummit ? '🚩' : '🎯'}
              </span>
            </div>
            {hopEnabled ? (
              <div className="mt-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Nefes</p>
                  <div className="mt-1 flex gap-1">
                    {Array.from({ length: maxEnergy }, (_, index) => (
                      <span
                        key={index}
                        className={`h-2.5 w-6 rounded-sm transition-colors ${
                          index < energy ? 'bg-neon-lime' : 'bg-white/15'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-primary px-5 py-2.5 text-sm"
                  disabled={hopBusy || energy < 1}
                  onClick={() => void hop()}
                >
                  ⬆️ {rules.hopLabel} {energy >= 1 ? '(Boşluk)' : ''}
                </button>
              </div>
            ) : (
              <p className="mt-3 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-white/50">
                Bu modda ilerleme yalnızca doğru cevaplarla gelir; zıplama yoktur.
              </p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-white/45">{rules.rule}</p>
            <p className="mt-1.5 text-[11px] font-semibold text-neon-cyan/80">
              🧠 {mode.principle} · Her soru {state.play.questionSeconds} saniye
            </p>
            {hopNotice && (
              <p className="mt-1 text-[11px] font-semibold text-neon-amber">{hopNotice}</p>
            )}
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <span className="badge">
                Soru {question.index + 1} / {state.session.totalQuestions}
              </span>
              <span
                className={`font-mono text-base font-black ${
                  remaining <= 5 ? 'text-neon-pink' : 'text-neon-cyan'
                }`}
              >
                {remaining}s
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  remaining <= 5 ? 'bg-neon-pink' : 'bg-neon-cyan'
                }`}
                style={{ width: `${(remaining / question.timeLimit) * 100}%` }}
              />
            </div>

            <p className="mt-3 text-base font-bold leading-snug">{question.text}</p>
            {question.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={question.imageUrl}
                alt="Soru görseli"
                className="mx-auto mt-2 max-h-52 w-auto max-w-full rounded-xl border border-white/10 bg-white p-1 object-contain"
              />
            )}

            <div className="mt-3 grid gap-2">
              {question.options.map((option, index) => {
                const isCorrectOption = reveal ? reveal.correctOptionIndex === index : false;
                const isChosen = myAnswerIndex === index;

                const isEliminated = Boolean(hint?.eliminated.includes(index)) && !answered;

                // Kahoot tarzı dört renkli cevap düğmesi: A kırmızı, B mavi, C altın, D yeşil.
                const tone = ANSWER_TONES[index] ?? ANSWER_TONES[0];
                let style = `${tone} border-white/25 shadow-[0_4px_0_rgba(26,2,7,0.45)] hover:brightness-110`;
                if (isEliminated) {
                  style = 'border-white/10 bg-white/10 text-white/35 line-through opacity-60';
                }
                if (answered) {
                  if (isCorrectOption) {
                    style = `${tone} border-white font-bold ring-4 ring-white/70`;
                  } else if (isChosen) {
                    style = `${tone} border-neon-pink/80 opacity-80 ring-2 ring-neon-pink`;
                  } else {
                    style = `${tone} border-white/10 opacity-35`;
                  }
                }

                return (
                  <button
                    key={index}
                    type="button"
                    disabled={answered || sending || remaining === 0 || isEliminated}
                    onClick={() => void submitAnswer(index)}
                    className={`flex w-full items-start gap-2 rounded-2xl border-2 px-3.5 py-3 text-left text-sm font-bold text-white transition ${style}`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/25 text-[11px] font-black text-white">
                      {['A', 'B', 'C', 'D'][index]}
                    </span>
                    <span className="min-w-0 flex-1">
                      {option}
                      {sending && isChosen && (
                        <span className="ml-2 text-[11px] font-semibold text-white/70">
                          gönderiliyor…
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {answerError && (
              <p className="mt-3 text-xs font-semibold text-neon-pink">{answerError}</p>
            )}

            {/* İpucu: yanlış iki şık elenir, karşılığında puan kesintisi olur. */}
            {!answered && remaining > 0 && rules.hintEnabled && (
              <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                {hint ? (
                  <div className="text-[11px] leading-relaxed text-white/60">
                    <p className="font-semibold text-neon-amber">
                      💡 İki yanlış şık elendi. Doğru cevap puanından {hintPenalty} puan eksilir.
                    </p>
                    {hint.text && <p className="mt-1 text-white/70">{hint.text}</p>}
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-secondary w-full text-xs"
                    disabled={hintBusy}
                    onClick={() => void askHint()}
                  >
                    {hintBusy ? 'İpucu hazırlanıyor…' : `💡 İpucu al · 2 yanlış şık elenir (−${hintPenalty} puan)`}
                  </button>
                )}
              </div>
            )}
            {!answered && remaining > 0 && !rules.hintEnabled && (
              <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-[11px] text-white/45">
                💡 Bu modda ipucu kapalı: soruyu kendi bilginle yanıtla.
              </p>
            )}

            {reveal && (
              <KnowledgeCard
                className="mt-3"
                correctOptionIndex={reveal.correctOptionIndex}
                correctOption={reveal.correctOption}
                explanation={reveal.explanation}
                fallback={
                  myAnswerIndex !== null && myAnswerIndex !== reveal.correctOptionIndex
                    ? 'Doğru cevabı aklında tut; bu soru tekrar turunda yeniden gelecek.'
                    : null
                }
              >
                {answer && (
                  <p
                    className={`mt-2 text-xs font-semibold ${
                      answer.correct ? 'text-neon-lime' : 'text-neon-pink'
                    }`}
                  >
                    {answer.correct
                      ? `Doğru! +${answer.gained} puan · ${Math.round(answer.speedMs / 100) / 10} sn · seri ${answer.streak}`
                      : 'Yanlış cevap. Seri sıfırlandı; bilgi kartını oku, tekrar turunda yeniden dene.'}
                    {answer.usedHint && answer.correct ? ' · ipucu kullanıldı' : ''}
                  </p>
                )}
              </KnowledgeCard>
            )}

            {!answer && remaining === 0 && (
              <p className="mt-3 text-xs font-semibold text-neon-amber">
                Süre doldu. Doğru cevabı oyun sonundaki öğrenme karnesinde göreceksin.
              </p>
            )}
          </div>

          <p className="text-center text-[11px] text-white/40">
            Sıralaman: {rank > 0 ? `${rank}. / ${state.players.length}` : '-'} · Seri: {state.me?.streak ?? 0}
            {' '}· {rules.unit}: {step}
          </p>
        </section>
      )}

      {status === 'finished' && (
        <section className="mt-4 space-y-3">
          <div className="card overflow-hidden p-0">
            <GameScene mode={state.session.gameMode} status="finished" players={state.players} />
          </div>

          {myReport.length > 0 && (
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="section-title">📈 Gelişim karnesi</p>
                <span className="badge">
                  {mode.icon} {mode.label} · {myRight} doğru · {myWrong} yanlış
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-neon-cyan/25 bg-neon-cyan/[0.07] px-2 py-2">
                  <p className="font-mono text-lg font-black text-neon-cyan">%{accuracy}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Doğruluk</p>
                </div>
                <div className="rounded-xl border border-neon-lime/25 bg-neon-lime/[0.07] px-2 py-2">
                  <p className="font-mono text-lg font-black text-neon-lime">
                    {myRight}/{myReport.length}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Cevap</p>
                </div>
                <div className="rounded-xl border border-neon-amber/25 bg-neon-amber/[0.07] px-2 py-2">
                  <p className="font-mono text-lg font-black text-neon-amber">
                    {state.me?.bestStreak ?? 0}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45">En iyi seri</p>
                </div>
              </div>
              {record && (
                <p
                  className={`mt-3 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    record.isRecord
                      ? 'border-neon-amber/40 bg-neon-amber/10 text-neon-amber'
                      : 'border-white/10 bg-white/[0.03] text-white/60'
                  }`}
                >
                  {record.isRecord
                    ? `🎉 Yeni kişisel rekor: ${record.personalBest} puan! (önceki: ${record.previousBest})`
                    : `Kişisel en iyin: ${record.personalBest} puan`}
                  <span className="ml-1 text-white/40">
                    · Bu cihazdaki {record.gamesPlayed}. oyunun
                  </span>
                </p>
              )}
              {myBadges.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {myBadges.map((badge) => (
                    <span
                      key={badge.label}
                      title={badge.detail}
                      className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white/80"
                    >
                      {badge.icon} {badge.label}
                    </span>
                  ))}
                </div>
              )}
              {recentGames.length > 1 && (
                <div className="mt-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/35">
                    Son oyunlar
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {recentGames.map((game) => {
                      const gameMode = modeInfo(game.mode);
                      return (
                        <li
                          key={`${game.gameId}-${game.date}`}
                          className="flex items-center justify-between rounded-lg bg-white/[0.04] px-2.5 py-1 text-[11px] text-white/55"
                        >
                          <span className="truncate">
                            {gameMode.icon} {game.title}
                          </span>
                          <span className="ml-2 shrink-0 font-mono font-bold text-neon-cyan">
                            {game.score} puan
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              <p className="mt-3 text-[11px] leading-relaxed text-white/40">
                Bu karne bu cihazda saklanır; öğretmen sınıf raporunu ayrıca görebilir.
              </p>
            </div>
          )}

          {myReport.length > 0 && (
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="section-title">🧠 Öğrenme karnesi</p>
                <span className="badge">
                  {myRight} doğru · {myWrong} yanlış
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-white/45">
                Kalıcı öğrenme için yanlışlarını buradan tekrar et. Öğretmen “Yanlışları Tekrar Et”
                derse aynı sorular yeni bir turda geri gelir.
              </p>
              <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                {myReport.map((item) => (
                  <li
                    key={item.index}
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      item.myCorrect
                        ? 'border-neon-lime/30 bg-neon-lime/[0.06]'
                        : 'border-neon-pink/30 bg-neon-pink/[0.06]'
                    }`}
                  >
                    <p className="font-semibold text-white/85">
                      {item.myCorrect ? '✅' : '❌'} {item.text}
                    </p>
                    <p className="mt-1 text-white/60">
                      Doğru cevap:{' '}
                      <span className="font-semibold text-neon-lime">
                        {['A', 'B', 'C', 'D'][item.correctOptionIndex]}) {item.correctOption}
                      </span>
                    </p>
                    {item.explanation && (
                      <p className="mt-1 leading-relaxed text-white/45">{item.explanation}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card">
            {state.winner && (
              <div className="mb-3 rounded-xl border border-neon-amber/40 bg-neon-amber/10 p-3">
                <p className="text-sm font-black text-neon-amber">
                  🏆 {state.winner.nickname}{' '}
                  {rules.raceToSummit && state.winner.summit
                    ? 'zirveye ulaştı ve oyunu kazandı!'
                    : 'en yüksek puanla oyunu kazandı!'}
                </p>
                <p className="mt-0.5 text-[11px] text-white/50">
                  {state.winner.score} puan · {state.winner.step} {rules.unit} ·{' '}
                  {state.winner.correctCount} doğru cevap
                </p>
              </div>
            )}
            <p className="text-sm font-bold">
              Oyun bitti! {rank > 0 ? `Sıralaman: ${rank}. / ${state.players.length}` : ''}
            </p>
            <ul className="mt-3 space-y-1.5">
              {rankedPlayers.slice(0, 10).map((player, index) => (
                <li
                  key={player.id}
                  className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-sm ${
                    player.id === stored.playerId ? 'bg-neon-cyan/10 text-white' : 'bg-white/5 text-white/70'
                  }`}
                >
                  <span>
                    <span className="mr-2 text-white/40">{index + 1}.</span>
                    {player.nickname}
                  </span>
                  <span className="text-[11px] text-white/40">
                    {player.score} puan · {player.step} {rules.unit}
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/play" className="btn-secondary mt-4 w-full">
              Yeni Oyuna Katıl
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
