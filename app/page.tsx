import Link from 'next/link';
import { TestGameButtons } from '@/components/home/TestGameButtons';
import { HeroScene } from '@/components/three/HeroScene';
import { BrandMark } from '@/components/ui/BrandMark';
import {
  GAME_MODE_LIST,
  REFERENCES,
  RESEARCH_CARDS,
  modeInfo,
} from '@/lib/modes';
import { LEARNING } from '@/lib/gameplay';

const STEPS = [
  {
    step: '1',
    title: 'Sorularını hazırla',
    text: 'CSV dosyanı tek seferde yükle ya da soruları elle yaz. Hazır kütüphaneden bir oyun da seçebilirsin.',
  },
  {
    step: '2',
    title: 'Düzenle ve doğrula',
    text: 'Her sorunun doğru cevabını, süresini, bilgi kartını ve ipucunu tek ekranda kontrol et.',
  },
  {
    step: '3',
    title: 'PIN ile yayına al',
    text: '6 haneli PIN ekranda çıkar. Öğrenciler takma ad ve karakter seçip lobiye girer.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-dvh">
      <header className="glass-nav">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-3 sm:px-8">
          <BrandMark />

          <nav className="hidden items-center gap-1 lg:flex">
            <Link href="/testler" className="nav-link">
              Testler
            </Link>
            <Link href="/siralama" className="nav-link">
              Sıralama
            </Link>
            <Link href="/oyunlar" className="nav-link">
              Oyunlar
            </Link>
            <Link href="/hesap" className="nav-link">
              Hesabım
            </Link>
            <Link href="/ayarlar" className="nav-link">
              Ayarlar
            </Link>
            <Link href="/teacher" className="nav-link">
              Öğretmen Paneli
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/kayit" className="btn-secondary hidden sm:inline-flex">
              Kayıt Ol
            </Link>
            <Link href="/play" className="btn-primary">
              Oyuna Katıl
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-5 pb-16 sm:px-8">
        {/* ---------------------------- Kahraman bölüm ---------------------------- */}
        <section className="grid items-center gap-10 pt-12 lg:grid-cols-[1.02fr_0.98fr] lg:pt-16">
          <div className="animate-fade-up">
            <span className="eyebrow">
              <span className="h-1.5 w-1.5 rounded-full bg-neon-amber shadow-[0_0_12px_2px_rgba(255,200,0,0.7)]" />
              Yörünge · Bil, yüksel, yıldız ol
            </span>

            <h1 className="mt-5 text-[2.6rem] font-black leading-[1.05] tracking-tightest text-white sm:text-6xl">
              Sınıfın bilgi yarışması,
              <span className="block bg-gradient-to-r from-neon-amber via-[#ffe98a] to-neon-cyan bg-clip-text text-transparent">
                gerçek zamanlı 3D sahnede
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/75">
              Öğretmen sorularını CSV dosyasıyla dakikalar içinde yükler. Öğrenciler PIN ile
              lobiye girer, karakterini seçer ve on farklı öğrenme modundan birinde yarışır:
              kule, yarış, kale, hızlı tur, zincir, bulmaca, dedektif, görev ve olimpiyat. Puanlama
              sunucuda yapılır; sonuçlar anlık yayınlanır.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/teacher" className="btn-primary px-6 py-3 text-[15px]">
                Yarışma Oluştur
              </Link>
              <Link href="/play" className="btn-secondary px-6 py-3 text-[15px]">
                6 haneli PIN ile katıl
              </Link>
              <Link href="/testler" className="btn-secondary px-6 py-3 text-[15px]">
                Tek başına test çöz
              </Link>
            </div>

            <div className="mt-5">
              <TestGameButtons />
            </div>

            <div className="mt-8 grid max-w-xl grid-cols-3 gap-4 border-t border-white/15 pt-5">
              <div>
                <p className="stat-label">Oyun modu</p>
                <p className="stat-value">10</p>
              </div>
              <div>
                <p className="stat-label">Katılım</p>
                <p className="stat-value">PIN</p>
              </div>
              <div>
                <p className="stat-label">Şans faktörü</p>
                <p className="stat-value text-neon-lime">Yok</p>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="pointer-events-none absolute inset-0 rounded-[3rem] bg-[radial-gradient(circle_at_60%_40%,rgba(255,200,0,0.22),transparent_65%)] blur-2xl" />
            <div className="relative overflow-hidden rounded-[1.75rem] border-2 border-white/15 bg-[#3a050e]/90 shadow-raised">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-answer-a" />
                  <span className="h-2 w-2 rounded-full bg-neon-amber" />
                  <span className="h-2 w-2 rounded-full bg-answer-d" />
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-neon-amber/80">
                  Canlı sahne · WebGL
                </span>
              </div>
              <HeroScene />
              <div className="grid grid-cols-2 gap-2 border-t border-white/10 p-3">
                <div className="panel-flat">
                  <p className="stat-label">Sahne</p>
                  <p className="mt-1 text-sm font-semibold text-white">Lobi · Yarış · Podyum</p>
                </div>
                <div className="panel-flat">
                  <p className="stat-label">Motor</p>
                  <p className="mt-1 text-sm font-semibold text-white">React Three Fiber</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------- Oyun modları ---------------------------- */}
        <section className="mt-20">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="eyebrow">Oyun modları</span>
              <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                Aynı sorular, on farklı öğrenme yarışı
              </h2>
            </div>
            <Link href="/oyunlar" className="text-xs font-bold text-neon-amber hover:underline">
              Hazır oyun kütüphanesi →
            </Link>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {GAME_MODE_LIST.map((entry) => {
              const mode = modeInfo(entry.key);
              return (
                <article
                  key={mode.key}
                  className={`mode-tile group ${mode.ring} border-white/15`}
                >
                  <div
                    className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${mode.accent} opacity-70`}
                  />
                  <div className="relative">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{mode.icon}</span>
                      <span className="font-mono text-[11px] tracking-[0.3em] text-white/40">
                        {mode.index}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-extrabold text-white">{mode.label}</h3>
                    <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-neon-amber/80">
                      {mode.principle} · {mode.rules.questionSeconds} sn
                    </p>
                    <p className="mt-3 text-[13px] leading-relaxed text-white/70">{mode.tagline}</p>
                    <div className="mt-3 rounded-xl border border-white/15 bg-space-900/50 p-2.5">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-neon-amber/85">
                        Öğretici kural
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-white/75">{mode.rules.rule}</p>
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-white/45">
                      🧠 {mode.rules.learn}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* ------------------- Öğrenme katmanı (tüm modlarda) ------------------- */}
        <section className="mt-20">
          <span className="eyebrow">Kalıcı öğrenme</span>
          <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
            Oyun değil, doğru cevaba götüren sistem
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            On mod aynı öğrenme katmanını kullanır. Öğrenci takıldığında yönlendirilir, cevaptan
            sonra nedenini okur, yanlışı oyunun sonunda yeniden görür.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="card">
              <span className="text-xl" aria-hidden>
                💡
              </span>
              <h3 className="mt-3 text-base font-extrabold text-white">İpucu ile yönlendirme</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-white/70">
                Emin olmayan öğrenci ipucu ister: iki yanlış şık elenir, kısa bir yol gösterilir.
                Karşılığı {LEARNING.hintPenalty} puan; bilgi bedava değil, emekle gelir.
              </p>
            </div>
            <div className="card">
              <span className="text-xl" aria-hidden>
                📘
              </span>
              <h3 className="mt-3 text-base font-extrabold text-white">Bilgi kartı ile pekiştirme</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-white/70">
                Cevap verilince doğru şık ve kısa açıklaması görünür. Öğrenci sadece puanını değil,
                konunun nedenini de okur.
              </p>
            </div>
            <div className="card">
              <span className="text-xl" aria-hidden>
                🔁
              </span>
              <h3 className="mt-3 text-base font-extrabold text-white">Tekrar turu ile kalıcılık</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-white/70">
                Yanlış cevaplanan sorular yeni bir turda yeniden gelir. Öğrenme karnesi her
                öğrenciye kendi yanlışını ve doğrusunu gösterir.
              </p>
            </div>
            <div className="card">
              <span className="text-xl" aria-hidden>
                📊
              </span>
              <h3 className="mt-3 text-base font-extrabold text-white">Gelişim karnesi ve sınıf raporu</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-white/70">
                Öğrenci doğruluk, seri ve rozetleriyle kendi gelişimini görür. Öğretmen soru bazlı
                doğruluk, en zor soru ve sınıf ortalamasını CSV olarak indirir.
              </p>
            </div>
          </div>
        </section>

        {/* ---------------------------- Bilimsel dayanak ---------------------------- */}
        <section className="mt-20">
          <span className="eyebrow">Bilimsel dayanak</span>
          <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
            Her kural bir araştırma bulgusuna dayanır
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            Oyun mekanikleri süs değil; her biri öğrenme araştırmalarındaki bir ilkeyi uygular.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RESEARCH_CARDS.map((card) => (
              <div key={card.title} className="card">
                <span className="text-xl" aria-hidden>
                  {card.icon}
                </span>
                <h3 className="mt-3 text-base font-extrabold text-white">{card.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-white/70">{card.body}</p>
              </div>
            ))}
          </div>

          <details className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <summary className="cursor-pointer text-xs font-bold text-neon-amber">
              Kaynakça ({REFERENCES.length} çalışma)
            </summary>
            <ol className="mt-3 space-y-2 text-[11px] leading-relaxed text-white/55">
              {REFERENCES.map((reference, index) => (
                <li key={reference.url}>
                  <span className="mr-1 font-mono text-white/35">{index + 1}.</span>
                  {reference.text}{' '}
                  <a
                    href={reference.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-neon-cyan hover:underline"
                  >
                    doi ↗
                  </a>
                </li>
              ))}
            </ol>
          </details>
        </section>

        {/* ---------------------------- Akış ---------------------------- */}
        <section className="mt-20">
          <span className="eyebrow">Nasıl çalışır</span>
          <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
            Üç adımda yayına hazır
          </h2>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {STEPS.map((item) => (
              <div key={item.step} className="card">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#ffe066] bg-gradient-to-b from-[#ffd94d] to-[#f2b100] font-display text-sm font-black text-[#3d0712] shadow-[0_4px_0_#a97400]">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-extrabold text-white">{item.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-white/70">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------------------------- Kapanış ---------------------------- */}
        <section className="mt-20 overflow-hidden rounded-3xl border-2 border-neon-amber/40 bg-[linear-gradient(120deg,rgba(143,14,31,0.92),rgba(58,5,14,0.96))] p-8 shadow-panel sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-xl font-extrabold text-white sm:text-2xl">
                Sınıfta 5 dakikada kur, dersin sonunda sonuçları gör
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-white/75">
                Puanlar yalnızca doğru cevap, seri ve cevaplama hızından gelir. Rastgele sandık, puan
                çalma veya yer değiştirme yoktur; skor tablosu herkese açık ve aynı kurallarla işler.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/teacher" className="btn-primary px-6 py-3">
                Öğretmen paneli
              </Link>
              <Link href="/play" className="btn-secondary px-6 py-3">
                Öğrenci girişi
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/15">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-white/50 sm:px-8">
          <span>Yörünge · Bil, yüksel, yıldız ol · TÜBİTAK 2204-B · Next.js + React Three Fiber</span>
          <span className="flex items-center gap-4">
            <Link href="/oyunlar" className="hover:text-neon-amber">
              Oyunlar
            </Link>
            <Link href="/hesap" className="hover:text-neon-amber">
              Hesabım
            </Link>
            <Link href="/teacher" className="hover:text-neon-amber">
              Öğretmen
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
