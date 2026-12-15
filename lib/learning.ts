import { isDatabaseConfigured, sqlClient } from '@/lib/store';

/**
 * Tek başına (öğretmen oturumu olmadan) çözülen testlerin kaydı.
 *
 * Kurallar:
 * - Her test ilk tamamlandığında puan kazandırır: doğru sayısı × 100.
 * - Aynı test tekrar çözülürse yeni puan eklenmez. Yalnızca yıldız yükselebilir.
 * - Yıldız: doğru oranı %90+ → 3, %70+ → 2, %50+ → 1, altı → 0.
 * - Kayıtlar veritabanı yoksa bellekte tutulur (sunucu yeniden başlarken silinir).
 */

export const SOLO_SCORING = {
  pointsPerCorrect: 100,
  maxStars: 3,
} as const;

export interface LearnerTotals {
  points: number;
  stars: number;
  testsSolved: number;
}

export interface SoloAttempt {
  accountId: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  correct: number;
  total: number;
  score: number;
  stars: number;
  createdAt: string;
  updatedAt: string;
}

export interface SoloOutcome {
  /** Bu test ilk kez mi tamamlandı? İlk çözümde puan yazılır. */
  firstSolve: boolean;
  /** Bu denemede eklenen puan. Tekrar çözümde 0. */
  earned: number;
  /** Bu denemenin puanı (puanlama yoksa 0). */
  attemptScore: number;
  /** Yıldız olarak hak edilen. */
  earnedStars: number;
  /** Testin kayıtlı en yüksek yıldızı. */
  bestStars: number;
  /** Yıldız bu denemeyle yükseldi mi? */
  starsImproved: boolean;
  totals: LearnerTotals;
}

export function starsFor(correct: number, total: number): number {
  if (total <= 0 || correct <= 0) return 0;
  const ratio = correct / total;
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.7) return 2;
  if (ratio >= 0.5) return 1;
  return 0;
}

export function scoreFor(correct: number): number {
  return Math.max(0, correct) * SOLO_SCORING.pointsPerCorrect;
}

/* -------------------------------------------------------------------------- */
/*  Bellek deposu                                                             */
/* -------------------------------------------------------------------------- */

const globalForLearning = globalThis as unknown as { __yorungeSolo?: Map<string, SoloAttempt> };

function memoryResults(): Map<string, SoloAttempt> {
  if (!globalForLearning.__yorungeSolo) globalForLearning.__yorungeSolo = new Map();
  return globalForLearning.__yorungeSolo;
}

function keyOf(accountId: string, quizId: string): string {
  return `${accountId}:${quizId}`;
}

/* -------------------------------------------------------------------------- */
/*  İşlemler                                                                  */
/* -------------------------------------------------------------------------- */

export async function recordSoloResult(input: {
  accountId: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  correct: number;
  total: number;
}): Promise<SoloOutcome> {
  const now = new Date().toISOString();
  const attemptScore = scoreFor(input.correct);
  const earnedStars = starsFor(input.correct, input.total);

  let previous: SoloAttempt | null = null;

  if (!isDatabaseConfigured()) {
    previous = memoryResults().get(keyOf(input.accountId, input.quizId)) ?? null;
    if (!previous) {
      memoryResults().set(keyOf(input.accountId, input.quizId), {
        accountId: input.accountId,
        quizId: input.quizId,
        quizTitle: input.quizTitle,
        subject: input.subject,
        correct: input.correct,
        total: input.total,
        score: attemptScore,
        stars: earnedStars,
        createdAt: now,
        updatedAt: now,
      });
    } else if (earnedStars > previous.stars) {
      previous.stars = earnedStars;
      previous.updatedAt = now;
    }
  } else {
    const rows = (await sqlClient()`
      select account_id, quiz_id, quiz_title, subject, correct, total, score, stars, created_at, updated_at
      from public.solo_results
      where account_id = ${input.accountId} and quiz_id = ${input.quizId}
      limit 1
    `) as Array<Record<string, unknown>>;
    previous = rows[0] ? mapAttemptRow(rows[0]) : null;

    if (!previous) {
      await sqlClient()`
        insert into public.solo_results
          (account_id, quiz_id, quiz_title, subject, correct, total, score, stars)
        values
          (${input.accountId}, ${input.quizId}, ${input.quizTitle}, ${input.subject},
           ${input.correct}, ${input.total}, ${attemptScore}, ${earnedStars})
        on conflict (account_id, quiz_id) do nothing
      `;
    } else if (earnedStars > previous.stars) {
      await sqlClient()`
        update public.solo_results
        set stars = ${earnedStars}, updated_at = now()
        where account_id = ${input.accountId} and quiz_id = ${input.quizId}
      `;
    }
  }

  const firstSolve = !previous;
  const bestStars = firstSolve ? earnedStars : Math.max(previous!.stars, earnedStars);

  return {
    firstSolve,
    earned: firstSolve ? attemptScore : 0,
    attemptScore,
    earnedStars,
    bestStars,
    starsImproved: !firstSolve && earnedStars > previous!.stars,
    totals: await getLearnerTotals(input.accountId),
  };
}

function mapAttemptRow(row: Record<string, unknown>): SoloAttempt {
  return {
    accountId: String(row.account_id),
    quizId: String(row.quiz_id),
    quizTitle: String(row.quiz_title),
    subject: String(row.subject),
    correct: Number(row.correct ?? 0),
    total: Number(row.total ?? 0),
    score: Number(row.score ?? 0),
    stars: Number(row.stars ?? 0),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at ?? row.created_at),
  };
}

export async function getLearnerTotals(accountId: string): Promise<LearnerTotals> {
  if (!isDatabaseConfigured()) {
    const totals: LearnerTotals = { points: 0, stars: 0, testsSolved: 0 };
    for (const attempt of memoryResults().values()) {
      if (attempt.accountId !== accountId) continue;
      totals.points += attempt.score;
      totals.stars += attempt.stars;
      totals.testsSolved += 1;
    }
    return totals;
  }
  const rows = (await sqlClient()`
    select
      coalesce(sum(score), 0)::int as points,
      coalesce(sum(stars), 0)::int as stars,
      count(*)::int as tests
    from public.solo_results
    where account_id = ${accountId}
  `) as Array<{ points: number; stars: number; tests: number }>;
  const row = rows[0];
  return {
    points: Number(row?.points ?? 0),
    stars: Number(row?.stars ?? 0),
    testsSolved: Number(row?.tests ?? 0),
  };
}

/** Hesabın çözdüğü testlerin yıldızları: { quizId: stars }. */
export async function getQuizStars(accountId: string): Promise<Record<string, number>> {
  const result: Record<string, number> = {};
  if (!isDatabaseConfigured()) {
    for (const attempt of memoryResults().values()) {
      if (attempt.accountId === accountId) result[attempt.quizId] = attempt.stars;
    }
    return result;
  }
  const rows = (await sqlClient()`
    select quiz_id, stars from public.solo_results where account_id = ${accountId}
  `) as Array<{ quiz_id: string; stars: number }>;
  for (const row of rows) result[row.quiz_id] = Number(row.stars);
  return result;
}

export async function listSoloAttempts(): Promise<SoloAttempt[]> {
  if (!isDatabaseConfigured()) {
    return Array.from(memoryResults().values())
      .map((attempt) => ({ ...attempt }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  const rows = (await sqlClient()`
    select account_id, quiz_id, quiz_title, subject, correct, total, score, stars, created_at, updated_at
    from public.solo_results
    order by updated_at desc
  `) as Array<Record<string, unknown>>;
  return rows.map(mapAttemptRow);
}

export async function getQuizTotals(): Promise<
  Array<{
    quizId: string;
    quizTitle: string;
    subject: string;
    attempts: number;
    averageScore: number;
    averageStars: number;
  }>
> {
  const attempts = await listSoloAttempts();
  const grouped = new Map<
    string,
    { quizId: string; quizTitle: string; subject: string; attempts: number; scoreSum: number; starSum: number }
  >();
  for (const attempt of attempts) {
    const item = grouped.get(attempt.quizId) ?? {
      quizId: attempt.quizId,
      quizTitle: attempt.quizTitle,
      subject: attempt.subject,
      attempts: 0,
      scoreSum: 0,
      starSum: 0,
    };
    item.attempts += 1;
    item.scoreSum += attempt.score;
    item.starSum += attempt.stars;
    item.quizTitle = attempt.quizTitle;
    item.subject = attempt.subject;
    grouped.set(attempt.quizId, item);
  }
  return Array.from(grouped.values())
    .map((item) => ({
      quizId: item.quizId,
      quizTitle: item.quizTitle,
      subject: item.subject,
      attempts: item.attempts,
      averageScore: Math.round(item.scoreSum / item.attempts),
      averageStars: Math.round((item.starSum / item.attempts) * 10) / 10,
    }))
    .sort((a, b) => b.attempts - a.attempts);
}
