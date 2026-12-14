import Link from 'next/link';
import { AccountPanel } from '@/components/account/AccountPanel';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const dynamic = 'force-dynamic';

export default function AccountPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow="Profil"
        title="Hesabım"
        subtitle="Kazandığın oyunlar, çizdiğin karakter ve tüm cihazlarda aynı kimlik."
        actions={
          <>
            <Link href="/ayarlar" className="btn-secondary">
              Ayarlar
            </Link>
            <Link href="/play" className="btn-secondary">
              Oyunlar
            </Link>
          </>
        }
      />

      <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
        <AccountPanel />
      </main>
    </div>
  );
}
