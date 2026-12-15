import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SoloTest } from '@/components/solo/SoloTest';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { currentAccountId } from '@/lib/auth';
import { getCatalogQuiz } from '@/lib/catalog';
import { getQuizStars } from '@/lib/learning';

export const dynamic = 'force-dynamic';

export default async function SoloTestPage({ params }: { params: { id: string } }) {
  const quiz = getCatalogQuiz(params.id);
  if (!quiz) notFound();

  const accountId = currentAccountId();
  const stars = accountId ? await getQuizStars(accountId) : {};
  const initialStars = quiz.id in stars ? stars[quiz.id] : null;

  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow={`${quiz.subject} · Tek başına test`}
        title={quiz.title}
        subtitle="Doğru cevap 100 puan kazandırır. Yıldız için en az yarısını doğru yap."
        actions={
          <Link href="/testler" className="btn-secondary">
            ← Testler
          </Link>
        }
      />
      <main className="mx-auto w-full max-w-3xl px-5 py-8 sm:px-8">
        <SoloTest
          loggedIn={Boolean(accountId)}
          initialStars={initialStars}
          quiz={{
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
          }}
        />
      </main>
    </div>
  );
}
