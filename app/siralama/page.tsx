import Link from 'next/link';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { getAccount, getLeaderboard } from '@/lib/accountStore';
import { currentAccountId } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sıralama — Yörünge' };

function starText(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
}

export default async function LeaderboardPage() {
  const entries = await getLeaderboard();
  const accountId = currentAccountId();
  const me = accountId ? await getAccount(accountId) : null;

  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow="Sıralama"
        title="Yıldız sıralaması"
        subtitle="Öğrenciler puanlarına göre sıralanır. Tabloda yalnızca takma ad görünür; gerçek ad ve e-posta hiçbir zaman gösterilmez."
        actions={
          <Link href="/testler" className="btn-primary">
            Test çöz
          </Link>
        }
      />

      <main className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8">
        <section className="card">
          {entries.length === 0 ? (
            <p className="py-8 text-center text-sm text-white/50">
              Henüz kimse puan kazanmadı. İlk sıraya sen geç!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-[11px] uppercase tracking-widest text-white/40">
                  <tr>
                    <th className="pb-2 pr-3">#</th>
                    <th className="pb-2 pr-3">Takma ad</th>
                    <th className="pb-2 pr-3">Yıldız</th>
                    <th className="pb-2 pr-3 text-right">Puan</th>
                    <th className="pb-2 text-right">Test</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => {
                    const isMe = Boolean(
                      me && me.role === 'student' && me.displayName === entry.nickname,
                    );
                    return (
                      <tr
                        key={`${entry.rank}-${entry.nickname}`}
                        className={`border-t border-white/10 ${
                          isMe ? 'bg-neon-cyan/10 font-bold text-white' : 'text-white/80'
                        }`}
                      >
                        <td className="py-2.5 pr-3 font-mono text-white/50">{entry.rank}</td>
                        <td className="py-2.5 pr-3">
                          {entry.nickname}
                          {isMe && <span className="ml-2 text-[10px] text-neon-cyan">(sen)</span>}
                        </td>
                        <td className="py-2.5 pr-3 text-neon-amber">{starText(entry.stars)}</td>
                        <td className="py-2.5 pr-3 text-right font-mono">{entry.points}</td>
                        <td className="py-2.5 text-right text-white/60">{entry.testsSolved}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <p className="mt-4 text-xs text-white/40">
          Yıldızlar, çözülen her testten kazanılan yıldızların toplamıdır. Bir test en fazla 3 yıldız
          verir.
        </p>
      </main>
    </div>
  );
}
