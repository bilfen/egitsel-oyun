'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { readJson } from '@/lib/readJson';

interface SoloQuestion {
  questionText: string;
  options: string[];
  timeLimit: number;
  imageUrl?: string;
}

export interface SoloQuiz {
  id: string;
  title: string;
  subject: string;
  difficulty: string;
  questions: SoloQuestion[];
}

interface SoloResult {
  correct: number;
  total: number;
  firstSolve: boolean;
  earned: number;
  attemptScore: number;
  earnedStars: number;
  bestStars: number;
  starsImproved: boolean;
  totals: { points: number; stars: number; testsSolved: number };
  error?: string;
}

type Phase = 'intro' | 'playing' | 'result';

export function StarRow({ stars, className = '' }: { stars: number; className?: string }) {
  return (
    <span className={`tracking-widest text-neon-amber ${className}`} aria-label={`${stars} yıldız`}>
      {'★'.repeat(stars)}
      <span className="text-white/20">{'★'.repeat(Math.max(0, 3 - stars))}</span>
    </span>
  );
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function SoloTest({
  quiz,
  initialStars,
  loggedIn,
}: {
  quiz: SoloQuiz;
  initialStars: number | null;
  loggedIn: boolean;
}) {
  const total = quiz.questions.length;
  const [phase, setPhase] = useState<Phase>('intro');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>(() => quiz.questions.map(() => -1));
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SoloResult | null>(null);

  const submit = useCallback(
    async (finalAnswers: number[]) => {
      setBusy(true);
      setError(null);
      try {
        const response = await fetch(`/api/solo/${quiz.id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers: finalAnswers }),
        });
        const payload = await readJson<SoloResult>(response);
        if (!response.ok || !payload) {
          throw new Error(payload?.error ?? `Sonuç kaydedilemedi (HTTP ${response.status}).`);
        }
        setResult(payload);
        setPhase('result');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Sonuç kaydedilemedi.');
      } finally {
        setBusy(false);
      }
    },
    [quiz.id],
  );

  const goNext = useCallback(
    (finalAnswers?: number[]) => {
      if (index + 1 >= total) {
        void submit(finalAnswers ?? answers);
      } else {
        const nextIndex = index + 1;
        setIndex(nextIndex);
        setSecondsLeft(quiz.questions[nextIndex]?.timeLimit ?? 30);
      }
    },
    [answers, index, quiz.questions, submit, total],
  );

  /* Geri sayım; süre bitince soru boş geçilir. */
  useEffect(() => {
    if (phase !== 'playing' || secondsLeft <= 0 || busy) return;
    const timer = window.setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft, busy]);

  useEffect(() => {
    if (phase === 'playing' && secondsLeft <= 0 && !busy) {
      goNext(answers);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, phase]);

  function start(): void {
    setAnswers(quiz.questions.map(() => -1));
    setIndex(0);
    setSecondsLeft(quiz.questions[0]?.timeLimit ?? 30);
    setResult(null);
    setError(null);
    setPhase('playing');
  }

  if (!loggedIn) {
    return (
      <div className="card space-y-3 text-center">
        <p className="text-sm text-white/70">
          Bu testi tek başına çözmek ve puan kazanmak için önce giriş yapmalısın.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/giris" className="btn-primary px-4 py-2 text-sm">
            Giriş yap
          </Link>
          <Link href="/kayit" className="btn-secondary px-4 py-2 text-sm">
            Öğrenci kaydı
          </Link>
        </div>
      </div>
    );
  }

  if (phase === 'intro') {
    return (
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm text-white/60">
          <span>{total} soru</span>
          <span>·</span>
          <span>{quiz.subject}</span>
          {initialStars !== null && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                En iyi: <StarRow stars={initialStars} />
              </span>
            </>
          )}
        </div>
        <p className="text-sm leading-relaxed text-white/70">
          Her soru için süre işler. Doğru cevap <strong className="text-white">100 puan</strong>{' '}
          kazandırır. Bir testi ilk kez bitirdiğinde puan yazılır; aynı testi tekrar çözersen yeni
          puan eklenmez, yalnızca yıldızını yükseltebilirsin.
        </p>
        {initialStars !== null && (
          <p className="text-xs font-semibold text-neon-amber">
            Bu testi daha önce çözdün. Tekrar çözüm puan kazandırmaz.
          </p>
        )}
        <button type="button" className="btn-primary px-5 py-2.5 text-sm" onClick={start}>
          Teste başla
        </button>
      </div>
    );
  }

  if (phase === 'result' && result) {
    return (
      <div className="card space-y-4 text-center">
        <div className="text-4xl font-black">
          <StarRow stars={result.bestStars} className="text-4xl" />
        </div>
        <p className="text-lg font-black">
          {result.correct} / {result.total} doğru
        </p>
        <p className="text-sm text-white/70">
          {result.firstSolve ? (
            <>
              Bu testten <strong className="text-neon-lime">+{result.earned} puan</strong> kazandın.
            </>
          ) : (
            <>Bu testi daha önce çözmüştün. Tekrar çözüm yeni puan eklemedi.</>
          )}
        </p>
        {result.starsImproved && (
          <p className="text-sm font-bold text-neon-amber">
            Yıldızın yükseldi: {result.bestStars} yıldız!
          </p>
        )}
        {result.firstSolve && result.earnedStars === 0 && (
          <p className="text-xs text-white/50">
            Yıldız için en az yarısını doğru yap. Tekrar deneyebilirsin.
          </p>
        )}
        <p className="text-xs text-white/50">
          Toplam puanın: <strong className="text-white">{result.totals.points}</strong> · Toplam
          yıldızın: <strong className="text-white">{result.totals.stars}</strong>
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-secondary px-4 py-2 text-sm" onClick={start}>
            Tekrar dene
          </button>
          <Link href="/testler" className="btn-secondary px-4 py-2 text-sm">
            Testler
          </Link>
          <Link href="/siralama" className="btn-primary px-4 py-2 text-sm">
            Sıralama
          </Link>
        </div>
      </div>
    );
  }

  const question = quiz.questions[index];
  const selected = answers[index] ?? -1;

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between gap-3 text-xs font-bold text-white/60">
        <span>
          Soru {index + 1} / {total}
        </span>
        <span className={secondsLeft <= 5 ? 'text-neon-pink' : 'text-neon-amber'}>
          ⏱ {Math.max(0, secondsLeft)} sn
        </span>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-neon-cyan transition-all"
          style={{ width: `${((index + 1) / total) * 100}%` }}
        />
      </div>

      {question.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={question.imageUrl}
          alt="Soru görseli"
          className="max-h-56 rounded-xl border border-white/10 object-contain"
        />
      )}

      <h2 className="text-lg font-black leading-snug">{question.questionText}</h2>

      <div className="grid gap-2 sm:grid-cols-2">
        {question.options.map((option, optionIndex) => (
          <button
            key={optionIndex}
            type="button"
            disabled={busy}
            className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition ${
              selected === optionIndex
                ? 'border-neon-cyan bg-neon-cyan/15 text-white'
                : 'border-white/10 bg-space-900/40 text-white/75 hover:border-white/25'
            }`}
            onClick={() => {
              const next = [...answers];
              next[index] = optionIndex;
              setAnswers(next);
            }}
          >
            <span className="mr-2 font-mono text-neon-amber">{LETTERS[optionIndex]}</span>
            {option}
          </button>
        ))}
      </div>

      {error && <p className="text-xs font-semibold text-neon-pink">{error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-primary px-5 py-2.5 text-sm"
          disabled={busy}
          onClick={() => goNext()}
        >
          {busy ? 'Kaydediliyor…' : index + 1 >= total ? 'Testi bitir' : 'Sonraki soru →'}
        </button>
        <Link href="/testler" className="btn-secondary px-4 py-2 text-sm">
          Testlerden çık
        </Link>
      </div>
    </div>
  );
}
