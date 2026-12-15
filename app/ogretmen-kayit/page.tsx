import Link from 'next/link';
import { AuthForm } from '@/components/account/AuthForm';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const metadata = { title: 'Öğretmen Kaydı — Yörünge' };

export default function TeacherRegisterPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow="Öğretmen"
        title="Öğretmen kaydı"
        subtitle="Kendi yarışmanı kur, CSV ile soru yükle ve sınıfını tek başına testlere yönlendir."
      />
      <main className="mx-auto w-full max-w-md px-5 py-8 sm:px-8">
        <AuthForm kind="teacher-register" />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white/50">
          <Link href="/giris" className="font-semibold text-neon-cyan hover:underline">
            Zaten hesabın var mı? Giriş yap
          </Link>
          <Link href="/kayit" className="hover:underline">
            Öğrenci misin? Öğrenci kaydı
          </Link>
        </div>
      </main>
    </div>
  );
}
