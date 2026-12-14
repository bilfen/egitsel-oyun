import Link from 'next/link';
import { GameUploader } from '@/components/games/GameUploader';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { listCustomGames } from '@/lib/customGames';

export const dynamic = 'force-dynamic';

export default async function GamesPage() {
  const games = await listCustomGames();

  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow="Kütüphane"
        title="Oyunlar"
        subtitle="Kendi HTML oyununu yükle, listeden seç ve doğrudan oynat."
        actions={
          <>
            <Link href="/hesap" className="btn-secondary">
              Hesabım
            </Link>
            <Link href="/teacher" className="btn-secondary">
              Öğretmen paneli
            </Link>
          </>
        }
      />

      <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
        <div className="space-y-4">
          <GameUploader />

          <section className="card">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
                Yüklenen oyunlar
              </h2>
              <span className="badge">{games.length}</span>
            </div>

            {games.length === 0 ? (
              <p className="mt-3 text-sm text-white/45">
                Henüz oyun yüklenmedi. Yukarıdan bir dosya seçerek ilk oyunu ekle.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {games.map((game) => (
                  <li
                    key={game.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 transition hover:border-white/20"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white/90">{game.title}</p>
                      <p className="text-[11px] text-white/40">
                        {new Date(game.createdAt).toLocaleString('tr-TR')} ·{' '}
                        {Math.max(1, Math.round(game.size / 1024))} KB
                      </p>
                    </div>
                    <Link href={`/oyun/${game.id}`} className="btn-primary px-3 py-1.5 text-xs">
                      Oyna →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
