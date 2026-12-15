import Link from 'next/link';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { currentAccountId } from '@/lib/auth';
import { searchCatalog } from '@/lib/catalog';
import { getQuizStars } from '@/lib/learning';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Testler — Yörünge' };

function starText(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
}

export default async function TestsPage({
  searchParams,
}: {
  searchParams: { ders?: string };
}) {
  const all = searchCatalog('');
  const subjects = Array.from(new Set(all.map((quiz) => quiz.subject))).sort((a, b) =>
    a.localeCompare(b, 'tr'),
  );
  const active = searchParams.ders && subjects.includes(searchParams.ders) ? searchParams.ders : null;
  const list = active ? all.filter((quiz) => quiz.subject === active) : all;

  const accountId = currentAccountId();
  const stars = accountId ? await getQuizStars(accountId) : {};

  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow="Tek başına çöz"
        title="Testler"
        subtitle="Öğretmen beklemeden bir testi aç, soruları çöz, puan ve yıldız kazan. Aynı testi tekrar çözersen yeni puan eklenmez."
        actions={
          <>
            <Link href="/siralama" className="btn-secondary">
              Sıralama
            </Link>
            {accountId ? (
              <Link href="/hesap" className="btn-secondary">
                Hesabım
              </Link>
            ) : (
              <Link href="/kayit" className="btn-primary">
                Öğrenci kaydı
              </Link>
            )}
          </>
        }
      />

      <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
        {!accountId && (
          <div className="card mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white/70">
              Puan kazanmak için bir öğrenci hesabına giriş yap.
            </p>
            <div className="flex gap-2">
              <Link href="/kayit" className="btn-primary px-3 py-1.5 text-xs">
                Kayıt ol
              </Link>
              <Link href="/giris" className="btn-secondary px-3 py-1.5 text-xs">
                Giriş yap
              </Link>
            </div>
          </div>
        )}

        <div className="mb-5 flex flex-wrap gap-2">
          <Link
            href="/testler"
            className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
              !active
                ? 'border-neon-cyan bg-neon-cyan/15 text-white'
                : 'border-white/10 text-white/60 hover:border-white/25'
            }`}
          >
            Tümü ({all.length})
          </Link>
          {subjects.map((subject) => (
            <Link
              key={subject}
              href={`/testler?ders=${encodeURIComponent(subject)}`}
              className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                active === subject
                  ? 'border-neon-cyan bg-neon-cyan/15 text-white'
                  : 'border-white/10 text-white/60 hover:border-white/25'
              }`}
            >
              {subject}
            </Link>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((quiz) => {
            const earned = stars[quiz.id];
            return (
              <Link
                key={quiz.id}
                href={`/test/${quiz.id}`}
                className="card block transition hover:border-neon-cyan/40"
              >
                <p className="text-[11px] font-bold uppercase tracking-widest text-white/40">
                  {quiz.subject} · {quiz.questionCount} soru
                </p>
                <h2 className="mt-1 text-base font-black leading-snug text-white">{quiz.title}</h2>
                <div className="mt-3 flex items-center justify-between text-xs">
                  {earned !== undefined ? (
                    <span className="font-bold text-neon-amber">
                      {starText(earned)} <span className="text-white/50">çözüldü</span>
                    </span>
                  ) : (
                    <span className="text-neon-cyan">Çöz →</span>
                  )}
                  <span className="text-white/35">{quiz.difficulty}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
