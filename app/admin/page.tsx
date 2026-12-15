import Link from 'next/link';
import { AdminPanel } from '@/components/admin/AdminPanel';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { DEFAULT_ADMIN_EMAIL, getAccount, getAdminOverview } from '@/lib/accountStore';
import { currentAccountId } from '@/lib/auth';
import { CATALOG } from '@/lib/catalog';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Yönetici Paneli — Yörünge' };

export default async function AdminPage() {
  const accountId = currentAccountId();
  const account = accountId ? await getAccount(accountId) : null;

  if (!account || account.role !== 'admin') {
    return (
      <div className="min-h-dvh">
        <SiteHeader
          eyebrow="Yönetim"
          title="Yönetici paneli"
          subtitle="Bu sayfa yalnızca yönetici hesapları içindir."
        />
        <main className="mx-auto w-full max-w-md px-5 py-8 sm:px-8">
          <div className="card space-y-3 text-sm text-white/70">
            {account ? (
              <p>Bu hesapla yönetici panelini göremezsin.</p>
            ) : (
              <p>Paneli görmek için yönetici hesabıyla giriş yap.</p>
            )}
            <p className="text-xs text-white/45">
              Yönetici hesabı, e-postası ADMIN_EMAILS listesinde olan hesaptır. Varsayılan:{' '}
              <span className="font-mono text-white/70">{DEFAULT_ADMIN_EMAIL}</span>
            </p>
            <div className="flex gap-2">
              <Link href="/giris" className="btn-primary px-3 py-1.5 text-xs">
                Giriş yap
              </Link>
              <Link href="/kayit" className="btn-secondary px-3 py-1.5 text-xs">
                Öğrenci kaydı
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const overview = await getAdminOverview();

  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow="Yönetim"
        title="Yönetici paneli"
        subtitle="Öğrenciler, öğretmenler, roller, testler ve son çözümler tek ekranda."
        actions={
          <>
            <Link href="/siralama" className="btn-secondary">
              Sıralama
            </Link>
            <Link href="/teacher" className="btn-secondary">
              Öğretmen paneli
            </Link>
          </>
        }
      />
      <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
        <AdminPanel
          initial={overview}
          currentAccountId={account.id}
          catalogCount={CATALOG.length}
        />
      </main>
    </div>
  );
}
