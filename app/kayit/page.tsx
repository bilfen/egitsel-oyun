import Link from 'next/link';
import { AuthForm } from '@/components/account/AuthForm';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const metadata = { title: 'Öğrenci Kaydı — Yörünge' };

export default function StudentRegisterPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow="Öğrenci"
        title="Öğrenci kaydı"
        subtitle="Tek başına test çöz, puan ve yıldız kazan, sıralamada takma adınla yer al."
      />
      <main className="mx-auto w-full max-w-md px-5 py-8 sm:px-8">
        <AuthForm kind="student-register" />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white/50">
          <Link href="/giris" className="font-semibold text-neon-cyan hover:underline">
            Zaten hesabın var mı? Giriş yap
          </Link>
          <Link href="/ogretmen-kayit" className="hover:underline">
            Öğretmen misin? Öğretmen kaydı
          </Link>
        </div>
      </main>
    </div>
  );
}
