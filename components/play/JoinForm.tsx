'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CUSTOM_SKIN_STORAGE_KEY, SKINS, getSkin } from '@/lib/skins';
import { SkinPreview } from '@/components/three/SkinPreview';
import { BrandMark } from '@/components/ui/BrandMark';
import { readJson } from '@/lib/readJson';

export function JoinForm({ initialPin }: { initialPin: string }) {
  const router = useRouter();
  const [pin, setPin] = useState(initialPin);
  const [nickname, setNickname] = useState('');
  const [skin, setSkin] = useState(SKINS[0].id);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [customSkin, setCustomSkin] = useState<string | null>(null);

  // Çizilen karakter ve varsa hesap adı otomatik gelir.
  useEffect(() => {
    setCustomSkin(window.localStorage.getItem(CUSTOM_SKIN_STORAGE_KEY));
    void fetch('/api/auth/me', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        const name = payload?.account?.displayName;
        if (typeof name === 'string' && name.length > 0) {
          setNickname((current) => (current.length > 0 ? current : name.slice(0, 24)));
        }
      })
      .catch(() => {});
  }, []);

  async function handleJoin() {
    if (pin.length !== 6) {
      setError('6 haneli oyun PIN kodunu gir.');
      return;
    }
    if (nickname.trim().length < 1) {
      setError('Bir takma ad seç.');
      return;
    }

    setJoining(true);
    setError(null);
    try {
      const response = await fetch(`/api/games/${pin}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'join', nickname: nickname.trim(), skin }),
      });
      const payload = await readJson<{
        playerId: string;
        nickname: string;
        skin: string;
        error?: string;
      }>(response);
      if (!response.ok || !payload) {
        throw new Error(payload?.error ?? `Oyuna katılınamadı (HTTP ${response.status}).`);
      }

      window.sessionStorage.setItem(
        `tubitak:player:${pin}`,
        JSON.stringify({ playerId: payload.playerId, nickname: payload.nickname, skin: payload.skin }),
      );
      router.push(`/play/${pin}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oyuna katılınamadı.');
      setJoining(false);
    }
  }

  const selected = getSkin(skin);

  return (
    <div className="min-h-dvh">
      <header className="glass-nav">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3 sm:px-8">
          <BrandMark subtitle={null} />
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">
            Öğrenci girişi
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
        <div className="animate-fade-up">
          <span className="eyebrow">Katılım</span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Oyuna katıl
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/55">
            Öğretmenin ekranındaki 6 haneli PIN kodunu gir, takma adını yaz ve karakterini seç.
            Karakterin lobide ve yarış sahnesinde seni temsil eder.
          </p>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-[380px_1fr]">
          {/* ------------------------- Giriş formu ------------------------- */}
          <section className="card h-fit">
            <div className="flex items-center justify-between">
              <p className="section-title">Giriş bilgileri</p>
              <span className="badge">Adım 1 / 2</span>
            </div>

            <div className="mt-5">
              <label className="label">Oyun PIN</label>
              <input
                className="input text-center font-mono text-[26px] font-bold tracking-[0.45em] text-white"
                value={pin}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                aria-label="6 haneli oyun PIN"
              />
              <div className="mt-2 flex justify-between text-[11px] text-white/35">
                <span>PIN öğretmenin ekranında görünür.</span>
                <span className="font-mono">{pin.length}/6</span>
              </div>
            </div>

            <div className="mt-5">
              <label className="label">Takma ad</label>
              <input
                className="input"
                value={nickname}
                maxLength={24}
                onChange={(event) => setNickname(event.target.value)}
                placeholder="Örn: Zeynep42"
              />
              <div className="mt-2 flex justify-between text-[11px] text-white/35">
                <span>Aynı odada iki kişi aynı adı kullanamaz.</span>
                <span className="font-mono">{nickname.length}/24</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-primary mt-6 w-full py-3 text-[15px]"
              onClick={handleJoin}
              disabled={joining}
            >
              {joining ? 'Katılıyor…' : 'Lobiye gir →'}
            </button>

            {error && (
              <p className="mt-3 rounded-lg border border-neon-pink/30 bg-neon-pink/10 px-3 py-2 text-xs font-semibold text-neon-pink">
                {error}
              </p>
            )}

            <div className="mt-6 border-t border-white/10 pt-4 text-[11px] leading-relaxed text-white/35">
              Puanlar yalnızca doğru cevap, seri ve cevaplama hızından gelir. Doğru cevaplar tarayıcıya
              gönderilmez; puanlama sunucuda yapılır.
            </div>
          </section>

          {/* ------------------------- Karakter seçimi ------------------------- */}
          <section className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="section-title">Karakterini seç</p>
                <p className="mt-1 text-[11px] text-white/40">Seçili karakter 3D sahnede görünür.</p>
              </div>
              <span className="badge">Adım 2 / 2</span>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_260px]">
              <div className="rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_50%_20%,rgba(55,213,255,0.12),transparent_70%)]">
                <SkinPreview skin={skin} height="h-[260px] sm:h-[300px]" />
              </div>

              <aside className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div>
                  <p className="stat-label">Seçili karakter</p>
                  <p className="mt-1 flex items-center gap-2 text-lg font-bold text-white">
                    <span aria-hidden>{selected.emoji}</span>
                    {selected.name}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className="h-2 w-10 rounded-full"
                      style={{ backgroundColor: selected.color }}
                    />
                    <span
                      className="h-2 w-10 rounded-full"
                      style={{ backgroundColor: selected.accent }}
                    />
                  </div>
                  <p className="mt-3 text-[11px] leading-relaxed text-white/40">
                    Kendi karakterini çizebilirsin. Çizdiğin karakter bu cihazda saklanır.
                  </p>
                </div>
                <Link href="/hesap" className="btn-secondary text-xs">
                  Kendi karakterini çiz →
                </Link>
              </aside>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {customSkin && (
                <button
                  type="button"
                  onClick={() => setSkin(customSkin)}
                  aria-pressed={skin === customSkin}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 transition ${
                    skin === customSkin
                      ? 'border-neon-cyan/60 bg-neon-cyan/10 shadow-glow'
                      : 'border-white/10 bg-space-900/40 hover:border-white/25'
                  }`}
                >
                  <span className="text-xl" aria-hidden>
                    🎨
                  </span>
                  <span className="text-[11px] font-semibold text-white/85">Kendi karakterim</span>
                  <span
                    className="h-1.5 w-8 rounded-full"
                    style={{ backgroundColor: getSkin(customSkin).color }}
                  />
                </button>
              )}

              {SKINS.map((item) => {
                const active = item.id === skin;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSkin(item.id)}
                    aria-pressed={active}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 transition ${
                      active
                        ? 'border-neon-cyan/60 bg-neon-cyan/10 shadow-glow'
                        : 'border-white/10 bg-space-900/40 hover:border-white/25'
                    }`}
                  >
                    <span className="text-xl" aria-hidden>
                      {item.emoji}
                    </span>
                    <span className="text-[11px] font-semibold text-white/85">{item.name}</span>
                    <span
                      className="h-1.5 w-8 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
