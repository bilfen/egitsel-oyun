import { NextRequest } from 'next/server';
import { errorJson, json, preflight } from '@/lib/api';
import { currentAccountId } from '@/lib/auth';
import { getCatalogQuiz } from '@/lib/catalog';
import { recordSoloResult } from '@/lib/learning';

export const dynamic = 'force-dynamic';

export function OPTIONS() {
  return preflight();
}

interface SoloRouteContext {
  params: { quizId: string };
}

/** Testi cevapları olmadan döner; doğru cevaplar sunucuda kalır. */
export function GET(_request: NextRequest, { params }: SoloRouteContext) {
  const quiz = getCatalogQuiz(params.quizId);
  if (!quiz) return errorJson('Test bulunamadı.', 404);
  return json({
    id: quiz.id,
    title: quiz.title,
    subject: quiz.subject,
    difficulty: quiz.difficulty,
    questions: quiz.questions.map((question) => ({
      questionText: question.questionText,
      options: question.options,
      timeLimit: question.timeLimit,
      imageUrl: question.imageUrl,
    })),
  });
}

interface SubmitBody {
  /** Her soru için seçilen seçenek sırası; boş bırakılanlar -1. */
  answers?: unknown;
}

export async function POST(request: NextRequest, { params }: SoloRouteContext) {
  const accountId = currentAccountId();
  if (!accountId) return errorJson('Puan kazanmak için önce giriş yap.', 401);

  const quiz = getCatalogQuiz(params.quizId);
  if (!quiz) return errorJson('Test bulunamadı.', 404);

  let body: SubmitBody;
  try {
    body = (await request.json()) as SubmitBody;
  } catch {
    return errorJson('Geçersiz istek gövdesi.');
  }
  if (!Array.isArray(body.answers)) return errorJson('Cevaplar eksik.');

  const given = body.answers as unknown[];
  let correct = 0;
  const review = quiz.questions.map((question, index) => {
    const raw = given[index];
    const chosen = typeof raw === 'number' && Number.isInteger(raw) ? raw : -1;
    const isCorrect = chosen === question.correctOptionIndex;
    if (isCorrect) correct += 1;
    return { chosen, correctOptionIndex: question.correctOptionIndex, isCorrect };
  });

  try {
    const outcome = await recordSoloResult({
      accountId,
      quizId: quiz.id,
      quizTitle: quiz.title,
      subject: quiz.subject,
      correct,
      total: quiz.questions.length,
    });
    return json({ correct, total: quiz.questions.length, review, ...outcome });
  } catch (error) {
    return errorJson(
      error instanceof Error ? error.message : 'Sonuç kaydedilemedi.',
      500,
    );
  }
}
