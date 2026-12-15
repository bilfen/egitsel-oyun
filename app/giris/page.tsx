import Link from 'next/link';
import { AuthForm } from '@/components/account/AuthForm';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const metadata = { title: 'Giriş — Yörünge' };

export default function LoginPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow="Hesap"
        title="Giriş yap"
        subtitle="Puanlarını, yıldızlarını ve karakterini görmek için giriş yap."
      />
      <main className="mx-auto w-full max-w-md px-5 py-8 sm:px-8">
        <AuthForm kind="login" />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white/50">
          <Link href="/kayit" className="font-semibold text-neon-cyan hover:underline">
            Hesabın yok mu? Öğrenci kaydı
          </Link>
          <Link href="/ogretmen-kayit" className="hover:underline">
            Öğretmen kaydı
          </Link>
        </div>
      </main>
    </div>
  );
}
