'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GameScene } from '@/components/three/GameScene';
import { KnowledgeCard } from '@/components/game/KnowledgeCard';
import { useGameState } from '@/lib/useGameState';
import { useCountdown } from '@/lib/useCountdown';
import { modeInfo } from '@/lib/modes';
import { modeSeconds, rulesFor, sortPlayersForMode } from '@/lib/gameplay';
import { readJson } from '@/lib/readJson';

const MEDALS = ['🥇', '🥈', '🥉'];

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

/** Excel'in Türkçe karakterleri doğru açması için BOM + noktalı virgül. */
function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function HostRoom({ pin, hostToken }: { pin: string; hostToken: string }) {
  const router = useRouter();
  const { state, error, refresh } = useGameState(pin, { hostToken });
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [repeatBusy, setRepeatBusy] = useState(false);
  const [repeatError, setRepeatError] = useState<string | null>(null);

  const question = state?.session.question ?? null;
  const remaining = useCountdown(
    state?.session.status === 'active' ? state.session.questionStartedAt : null,
    question?.timeLimit ?? modeSeconds(state?.session.gameMode),
  );

  const send = useCallback(
    async (action: 'start' | 'next' | 'finish') => {
      setBusy(true);
      setActionError(null);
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
        setActionError(err instanceof Error ? err.message : 'İşlem başarısız.');
      } finally {
        setBusy(false);
      }
    },
    [pin, hostToken, refresh],
  );

  // Yanlışları tekrar et: sunucu yalnızca yanlış yapılan sorularla yeni bir
  // oturum (yeni PIN) açar; böylece öğrenciler aynı soruları ikinci kez görür.
  const startRepeat = useCallback(async () => {
    setRepeatBusy(true);
    setRepeatError(null);
    try {
      const response = await fetch(`/api/games/${pin}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'repeat', hostToken }),
      });
      const payload = await readJson<{
        pinCode?: string;
        hostToken?: string;
        questionCount?: number;
        error?: string;
      }>(response);
      if (!response.ok || !payload?.pinCode) {
        throw new Error(payload?.error ?? 'Tekrar turu açılamadı.');
      }
      router.push(`/host/${payload.pinCode}?host=${payload.hostToken}`);
    } catch (err) {
      setRepeatError(err instanceof Error ? err.message : 'Tekrar turu açılamadı.');
    } finally {
      setRepeatBusy(false);
    }
  }, [pin, hostToken, router]);

  if (error && !state) {
    return (
      <main className="mx-auto max-w-lg px-5 py-20 text-center">
        <p className="text-lg font-bold text-neon-pink">{error}</p>
        <Link href="/teacher" className="btn-secondary mt-6">
          Öğretmen paneline dön
        </Link>
      </main>
    );
  }

  if (!state) {
    return <main className="px-5 py-20 text-center text-white/50">Oyun yükleniyor…</main>;
  }

  const { session, players } = state;
  const mode = modeInfo(session.gameMode);
  const rules = rulesFor(session.gameMode);
  const rankedPlayers = sortPlayersForMode(players, session.gameMode);
  const isLastQuestion = session.currentQuestionIndex + 1 >= session.totalQuestions;
  const joinUrl = typeof window !== 'undefined' ? `${window.location.origin}/play?pin=${pin}` : '';

  // Sınıf raporu: soru bazlı doğruluk ve zorluk sıralaması.
  const report = state.learning.report;
  const answeredReport = report.filter((item) => item.answeredCount > 0);
  const averageAccuracy =
    answeredReport.length > 0
      ? Math.round(
          (answeredReport.reduce(
            (sum, item) => sum + item.correctCount / item.answeredCount,
            0,
          ) /
            answeredReport.length) *
            100,
        )
      : 0;
  const classAverageScore =
    players.length > 0
      ? Math.round(players.reduce((sum, player) => sum + player.score, 0) / players.length)
      : 0;
  const hardestQuestion = [...answeredReport].sort(
    (a, b) =>
      a.correctCount / a.answeredCount - b.correctCount / b.answeredCount,
  )[0];

  const downloadStudentReport = () => {
    downloadCsv(`sinif-raporu-${pin}.csv`, [
      ['Sıra', 'Takma ad', 'Puan', 'Doğru', 'En iyi seri', 'İpucu', `${rules.unit} (0-${state.play.summitSteps})`],
      ...rankedPlayers.map((player, index) => [
        index + 1,
        player.nickname,
        player.score,
        player.correctCount,
        player.bestStreak,
        player.hintCount,
        player.step,
      ]),
    ]);
  };

  const downloadQuestionReport = () => {
    downloadCsv(`soru-analizi-${pin}.csv`, [
      ['Soru no', 'Soru', 'Doğru cevap', 'Cevap veren', 'Doğru bilen', 'Doğruluk %', 'Açıklama'],
      ...report.map((item) => [
        item.index + 1,
        item.text,
        item.correctOption,
        item.answeredCount,
        item.correctCount,
        item.answeredCount > 0
          ? Math.round((item.correctCount / item.answeredCount) * 100)
          : 0,
        item.explanation ?? '',
      ]),
    ]);
  };

  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/" className="text-[11px] font-semibold text-neon-cyan hover:underline">
            ← Ana sayfa
          </Link>
          <span className="mt-2 block text-[11px] font-semibold uppercase tracking-[0.22em] text-white/35">
            Canlı oyun · {mode.icon} {mode.label}
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {session.title}
          </h1>
          <p className="mt-1 text-xs text-white/50">
            {session.subject} · {session.totalQuestions} soru · her soru{' '}
            {state.play.questionSeconds} saniye · 🧠 {mode.principle}
          </p>
        </div>

        <div className="rounded-2xl border border-neon-cyan/30 bg-[linear-gradient(160deg,rgba(55,213,255,0.16),rgba(55,213,255,0.04))] px-5 py-3 text-center shadow-[0_18px_40px_-24px_rgba(55,213,255,0.9)]">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neon-cyan">Oyun PIN</p>
          <p className="font-mono text-3xl font-black tracking-[0.35em] text-white">{pin}</p>
        </div>
      </header>

      {actionError && (
        <p className="mt-4 rounded-xl border border-neon-pink/40 bg-neon-pink/10 p-3 text-sm text-neon-pink">
          {actionError}
        </p>
      )}

      {session.status === 'waiting' && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="card overflow-hidden p-0">
            <GameScene mode={session.gameMode} status="waiting" players={players} />
          </div>
          <div className="space-y-4">
            <div className="card">
              <p className="text-xs font-bold uppercase tracking-widest text-white/45">Katılım</p>
              <p className="mt-2 text-sm text-white/70">
                Öğrenciler <span className="font-mono font-bold text-white">{joinUrl}</span> adresine
                girip PIN olarak <span className="font-mono font-bold text-neon-cyan">{pin}</span>{' '}
                yazsın.
              </p>
              <p className="mt-3 text-2xl font-black text-white">
                {players.length} <span className="text-sm font-semibold text-white/40">oyuncu</span>
              </p>
              <p className="mt-2 rounded-lg bg-white/5 px-3 py-2 text-[11px] leading-relaxed text-white/55">
                {mode.icon} {rules.rule}
              </p>
              <p className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] leading-relaxed text-white/45">
                🧠 {mode.principle} · {rules.learn}
              </p>
              <button
                type="button"
                className="btn-primary mt-4 w-full py-3"
                disabled={busy || players.length === 0}
                onClick={() => void send('start')}
              >
                {players.length === 0 ? 'Oyuncu bekleniyor…' : '▶ Oyunu Başlat'}
              </button>
            </div>

            <div className="card">
              <p className="text-xs font-bold uppercase tracking-widest text-white/45">Lobidekiler</p>
              <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {players.length === 0 && (
                  <li className="text-sm text-white/40">Henüz kimse katılmadı.</li>
                )}
                {players.map((player) => (
                  <li
                    key={player.id}
                    className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5 text-sm"
                  >
                    <span className="text-white/85">{player.nickname}</span>
                    <span className="text-[11px] text-white/40">{player.selectedSkin}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {session.status === 'active' && question && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <div className="card overflow-hidden p-0">
              <GameScene mode={session.gameMode} status="active" players={players} />
            </div>

            <div className="card">
              <div className="flex items-center justify-between">
                <span className="badge">
                  Soru {session.currentQuestionIndex + 1} / {session.totalQuestions}
                </span>
                <span
                  className={`font-mono text-lg font-black ${
                    remaining <= 5 ? 'text-neon-pink' : 'text-neon-cyan'
                  }`}
                >
                  {remaining}s
                </span>
              </div>
              <p className="mt-3 text-lg font-bold leading-snug">{question.text}</p>
              {question.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={question.imageUrl}
                  alt="Soru görseli"
                  className="mx-auto mt-3 max-h-64 w-auto max-w-full rounded-xl border border-white/10 bg-white p-1 object-contain"
                />
              )}
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {question.options.map((option, index) => {
                  const isCorrect = state.reveal?.correctOptionIndex === index;
                  return (
                    <div
                      key={index}
                      className={`rounded-xl border px-3 py-2 text-sm ${
                        isCorrect
                          ? 'border-neon-lime/70 bg-neon-lime/15 font-bold text-neon-lime'
                          : 'border-white/10 bg-space-900/50 text-white/75'
                      }`}
                    >
                      <span className="mr-2 text-[11px] font-black text-white/40">
                        {['A', 'B', 'C', 'D'][index]}
                      </span>
                      {option}
                      {isCorrect && <span className="ml-2 text-[11px]">✓ doğru</span>}
                    </div>
                  );
                })}
              </div>

              {state.reveal && (
                <KnowledgeCard
                  className="mt-3"
                  correctOptionIndex={state.reveal.correctOptionIndex}
                  correctOption={state.reveal.correctOption}
                  explanation={state.reveal.explanation}
                >
                  <p className="mt-2 text-[11px] font-semibold text-white/50">
                    Sınıf: {state.reveal.correctCount}/{state.reveal.answeredCount} doğru ·{' '}
                    {Math.max(0, players.length - state.reveal.answeredCount)} cevap vermedi
                  </p>
                </KnowledgeCard>
              )}

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  className="btn-primary flex-1"
                  disabled={busy}
                  onClick={() => void send('next')}
                >
                  {isLastQuestion ? '🏁 Oyunu Bitir' : 'Sonraki Soru →'}
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  disabled={busy}
                  onClick={() => void send('finish')}
                >
                  Bitir
                </button>
              </div>
            </div>
          </div>

          <div className="card h-fit">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-widest text-white/45">
                {rules.raceToSummit ? 'Canlı Sıralama' : 'Canlı Puan Tablosu'}
              </p>
              <span className="text-[10px] font-semibold text-white/35">
                {rules.raceToSummit ? `Sıra: ${rules.unit}` : 'Sıra: puan'}
              </span>
            </div>
            <ul className="mt-3 space-y-2">
              {rankedPlayers.map((player, index) => (
                <li key={player.id} className="rounded-xl bg-white/5 px-3 py-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-white/90">
                      <span className="mr-1.5 text-[11px] text-white/40">
                        {MEDALS[index] ?? `${index + 1}.`}
                      </span>
                      {player.nickname}
                      {rules.raceToSummit && player.summit && (
                        <span className="ml-1.5 text-[11px]">🚩 zirve</span>
                      )}
                    </span>
                    <span className="font-mono font-bold text-neon-cyan">{player.score}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-lime transition-all"
                        style={{ width: `${Math.max(2, player.progress * 100)}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-white/40">
                      {player.step}/{state.play.summitSteps} {rules.unit}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-white/35">
                    {player.correctCount} doğru · en iyi seri {player.bestStreak} · {player.hintCount}{' '}
                    ipucu
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {session.status === 'finished' && (
        <section className="mt-6 space-y-4">
          <div className="card overflow-hidden p-0">
            <GameScene mode={session.gameMode} status="finished" players={players} />
          </div>
          <div className="card">
            {state.winner && (
              <div className="mb-4 rounded-xl border border-neon-amber/40 bg-neon-amber/10 p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neon-amber">
                  🏆 Kazanan
                </p>
                <p className="mt-0.5 text-lg font-black text-white">{state.winner.nickname}</p>
                <p className="text-[11px] font-semibold text-neon-amber">
                  {rules.raceToSummit && state.winner.summit
                    ? '🚩 Zirveye ulaştı!'
                    : 'En yüksek puanı topladı!'}
                </p>
                <p className="text-[11px] text-white/55">
                  {state.winner.score} puan · {state.winner.step}/{state.play.summitSteps}{' '}
                  {rules.unit} · {state.winner.correctCount} doğru
                </p>
              </div>
            )}
            <p className="text-xs font-bold uppercase tracking-widest text-white/45">Sonuçlar</p>
            <ul className="mt-3 space-y-2">
              {rankedPlayers.map((player, index) => (
                <li
                  key={player.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm ${
                    index < 3
                      ? 'border border-neon-amber/25 bg-neon-amber/[0.06]'
                      : 'bg-white/5'
                  }`}
                >
                  <span className="font-semibold text-white/90">
                    <span className="mr-2 text-white/50">{MEDALS[index] ?? `${index + 1}.`}</span>
                    {player.nickname}
                  </span>
                  <span className="text-white/50">
                    {player.score} puan · {player.step} {rules.unit} · {player.correctCount} doğru ·
                    seri {player.bestStreak}
                    {player.hintCount > 0 ? ` · ${player.hintCount} ipucu` : ''}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                className="btn-secondary w-full text-sm"
                onClick={downloadStudentReport}
                disabled={players.length === 0}
              >
                📥 Öğrenci sonuçlarını indir (CSV)
              </button>
              <button
                type="button"
                className="btn-secondary w-full text-sm"
                onClick={downloadQuestionReport}
                disabled={report.length === 0}
              >
                📥 Soru analizini indir (CSV)
              </button>
            </div>

            <button
              type="button"
              className="btn-secondary mt-4 w-full text-sm"
              disabled={repeatBusy}
              onClick={() => void startRepeat()}
            >
              {repeatBusy ? 'Tekrar turu açılıyor…' : '🔁 Yanlışları Tekrar Et (yeni tur)'}
            </button>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/40">
              Yalnızca yanlış cevaplanan sorularla yeni bir oyun açar. Öğrenciler yeni PIN ile
              katılır ve aynı soruları ikinci kez görür.
            </p>
            {repeatError && (
              <p className="mt-2 rounded-lg border border-neon-pink/40 bg-neon-pink/10 p-2 text-xs text-neon-pink">
                {repeatError}
              </p>
            )}

            <div className="mt-4 flex gap-2">
              <Link href="/teacher" className="btn-primary flex-1">
                Yeni Yarışma
              </Link>
              <Link href="/" className="btn-secondary">
                Ana sayfa
              </Link>
            </div>
          </div>

          {report.length > 0 && (
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="section-title">📊 Sınıf raporu</p>
                <span className="badge">
                  {mode.icon} {mode.label}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-white/45">
                Hangi soruda zorlandınız? Bir sonraki derste bu soruları kısaca tekrar etmek
                kalıcılığı artırır (biçimlendirici değerlendirme).
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                  <p className="font-mono text-xl font-black text-white">{players.length}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
                    Katılımcı
                  </p>
                </div>
                <div className="rounded-xl border border-neon-cyan/25 bg-neon-cyan/[0.07] px-3 py-2">
                  <p className="font-mono text-xl font-black text-neon-cyan">{classAverageScore}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
                    Sınıf ortalaması
                  </p>
                </div>
                <div className="rounded-xl border border-neon-lime/25 bg-neon-lime/[0.07] px-3 py-2">
                  <p className="font-mono text-xl font-black text-neon-lime">%{averageAccuracy}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
                    Ortalama doğruluk
                  </p>
                </div>
                <div className="rounded-xl border border-neon-amber/25 bg-neon-amber/[0.07] px-3 py-2">
                  <p className="font-mono text-xl font-black text-neon-amber">
                    {hardestQuestion ? `#${hardestQuestion.index + 1}` : '—'}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
                    En çok yanılılan soru
                  </p>
                </div>
              </div>

              {hardestQuestion && (
                <p className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] leading-relaxed text-white/60">
                  En zor soru: {hardestQuestion.text}
                </p>
              )}

              <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {report.map((item) => {
                  const rate =
                    item.answeredCount > 0
                      ? Math.round((item.correctCount / item.answeredCount) * 100)
                      : 0;
                  return (
                    <li
                      key={item.index}
                      className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                    >
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <p className="font-semibold text-white/85">
                          <span className="mr-1.5 text-white/40">{item.index + 1}.</span>
                          {item.text}
                        </p>
                        <span
                          className={`shrink-0 font-mono text-[11px] font-bold ${
                            rate >= 70
                              ? 'text-neon-lime'
                              : rate >= 40
                                ? 'text-neon-amber'
                                : 'text-neon-pink'
                          }`}
                        >
                          %{rate}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full ${
                            rate >= 70
                              ? 'bg-neon-lime'
                              : rate >= 40
                                ? 'bg-neon-amber'
                                : 'bg-neon-pink'
                          }`}
                          style={{ width: `${Math.max(0, rate)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[10px] text-white/40">
                        {item.correctCount}/{item.answeredCount} doğru · doğru cevap:{' '}
                        {item.correctOption}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
