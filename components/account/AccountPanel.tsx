'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SkinEditor } from '@/components/skins/SkinEditor';
import { readJson } from '@/lib/readJson';
import {
  CUSTOM_SKIN_STORAGE_KEY,
  DEFAULT_CUSTOM_SKIN,
  decodeCustomSkin,
  encodeCustomSkin,
} from '@/lib/skins';

interface AccountData {
  id: string;
  email: string;
  displayName: string;
  role: 'student' | 'teacher' | 'admin';
  customSkin: string | null;
  stats: {
    wins: number;
    games: number;
    bestScore: number;
    points: number;
    stars: number;
    testsSolved: number;
  };
}

const ROLE_LABEL: Record<string, string> = {
  student: 'Öğrenci',
  teacher: 'Öğretmen',
  admin: 'Yönetici',
};

export function AccountPanel() {
  const [account, setAccount] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' });
        const payload = await readJson<{ account?: AccountData | null }>(response);
        if (alive) setAccount(payload?.account ?? null);
      } catch {
        if (alive) setAccount(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function logout() {
    setBusy(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setAccount(null);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="py-16 text-center text-sm text-white/50">Hesap bilgisi yükleniyor…</p>;
  }

  if (!account) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="card space-y-4">
          <p className="text-sm leading-relaxed text-white/70">
            Tek başına test çözmek, puan ve yıldız kazanmak ve sıralamaya girmek için bir hesap aç.
            Sıralamada yalnızca <strong className="text-white">takma adın</strong> görünür.
          </p>
          <div className="grid gap-2">
            <Link href="/kayit" className="btn-primary w-full py-2.5 text-center text-sm">
              Öğrenci kaydı
            </Link>
            <Link href="/giris" className="btn-secondary w-full py-2.5 text-center text-sm">
              Giriş yap
            </Link>
            <Link href="/ogretmen-kayit" className="btn-secondary w-full py-2.5 text-center text-sm">
              Öğretmen kaydı
            </Link>
          </div>
        </div>

        <SkinEditor initial={DEFAULT_CUSTOM_SKIN} signedIn={false} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-white/40">
              Hesabım · {ROLE_LABEL[account.role]}
            </p>
            <h2 className="mt-1 text-2xl font-black">{account.displayName}</h2>
            <p className="text-xs text-white/50">{account.email}</p>
          </div>
          <button
            type="button"
            className="btn-secondary px-3 py-1.5 text-xs"
            disabled={busy}
            onClick={() => void logout()}
          >
            Çıkış yap
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-neon-lime/30 bg-neon-lime/10 p-3 text-center">
            <p className="font-mono text-2xl font-black text-neon-lime">{account.stats.points}</p>
            <p className="text-[11px] font-semibold text-white/60">Toplam puan</p>
          </div>
          <div className="rounded-xl border border-neon-amber/30 bg-neon-amber/10 p-3 text-center">
            <p className="font-mono text-2xl font-black text-neon-amber">{account.stats.stars}</p>
            <p className="text-[11px] font-semibold text-white/60">Toplam yıldız</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-space-900/50 p-3 text-center">
            <p className="font-mono text-2xl font-black text-white">
              {account.stats.testsSolved}
            </p>
            <p className="text-[11px] font-semibold text-white/60">Çözülen test</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-space-900/50 p-3 text-center">
            <p className="font-mono text-2xl font-black text-white">{account.stats.wins}</p>
            <p className="text-[11px] font-semibold text-white/60">Kazanılan oyun</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-space-900/50 p-3 text-center">
            <p className="font-mono text-2xl font-black text-white">{account.stats.games}</p>
            <p className="text-[11px] font-semibold text-white/60">Oynanan oyun</p>
          </div>
          <div className="rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 p-3 text-center">
            <p className="font-mono text-2xl font-black text-neon-cyan">{account.stats.bestScore}</p>
            <p className="text-[11px] font-semibold text-white/60">En yüksek puan</p>
          </div>
        </div>

        <p className="mt-3 text-[11px] text-white/40">
          Puan ve yıldızlar tek başına çözülen testlerden gelir. Her test ilk çözümde puan verir;
          tekrar çözüm yalnızca yıldızını yükseltebilir.
        </p>
      </section>

      <SkinEditor
        initial={decodeCustomSkin(account.customSkin) ?? DEFAULT_CUSTOM_SKIN}
        signedIn
        onSaved={(encoded) => setAccount({ ...account, customSkin: encoded })}
      />

      <div className="flex flex-wrap gap-2">
        <Link href="/testler" className="btn-primary px-4 py-2 text-sm">
          Test çöz
        </Link>
        <Link href="/siralama" className="btn-secondary px-4 py-2 text-sm">
          Sıralama
        </Link>
        <Link href="/play" className="btn-secondary px-4 py-2 text-sm">
          Oyuna Katıl
        </Link>
        <Link href="/ayarlar" className="btn-secondary px-4 py-2 text-sm">
          Tuş atamaları
        </Link>
        {account.role === 'admin' && (
          <Link href="/admin" className="btn-secondary px-4 py-2 text-sm">
            Yönetici paneli
          </Link>
        )}
      </div>
    </div>
  );
}
