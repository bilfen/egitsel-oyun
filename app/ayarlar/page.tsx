import Link from 'next/link';
import { KeybindMenu } from '@/components/settings/KeybindMenu';
import { SiteHeader } from '@/components/ui/SiteHeader';

export default function SettingsPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader
        eyebrow="Oyun kontrolü"
        title="Ayarlar"
        subtitle="Tuş atamalarını ve fare hassasiyetini kendi oyun tarzına göre ayarla."
        actions={
          <Link href="/hesap" className="btn-secondary">
            Hesabım
          </Link>
        }
      />

      <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <KeybindMenu />

          <section className="card h-fit">
            <h2 className="section-title">Nasıl oynanır?</h2>
            <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-white/55">
              <li>• Oyun sahnesine tıkladığında fare kilidi açılır ve 1. şahıs bakış başlar.</li>
              <li>• Fare ile etrafına bak, atadığın tuşlarla yürü, koş tuşuyla hızlan.</li>
              <li>• ESC tuşu fare kilidini bırakır; sayfa normal kullanıma döner.</li>
              <li>• Mobil cihazlarda fare kilidi olmadığı için sahne sabit açıdan görünür.</li>
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
