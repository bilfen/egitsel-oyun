'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { readJson } from '@/lib/readJson';

type FormKind = 'student-register' | 'teacher-register' | 'login';

interface AuthFormProps {
  kind: FormKind;
}

const COPY: Record<
  FormKind,
  { title: string; submit: string; endpoint: string; passwordHint: string }
> = {
  'student-register': {
    title: 'Öğrenci kaydı',
    submit: 'Kaydı tamamla',
    endpoint: '/api/auth/register',
    passwordHint: 'En az 6 karakter. Güçlü şifre için yandaki düğmeye bas.',
  },
  'teacher-register': {
    title: 'Öğretmen kaydı',
    submit: 'Öğretmen hesabını aç',
    endpoint: '/api/auth/register',
    passwordHint: 'En az 6 karakter. Güçlü şifre için yandaki düğmeye bas.',
  },
  login: {
    title: 'Giriş yap',
    submit: 'Giriş yap',
    endpoint: '/api/auth/login',
    passwordHint: '',
  },
};

/* Şifre önerisi için karışık karakterler. Karıştırılan 0/O, 1/l/I yok. */
const LOWER = 'abcdefghjkmnpqrstuvwxyz';
const UPPER = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SYMBOLS = '!#$%&*+-=?@';

function randomFrom(chars: string): string {
  const limit = 256 - (256 % chars.length);
  const bytes = new Uint8Array(8);
  for (;;) {
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte < limit) return chars[byte % chars.length];
    }
  }
}

/** En az bir küçük, büyük, rakam ve simge içeren 14 karakterlik şifre üretir. */
export function suggestStrongPassword(length = 14): string {
  const all = LOWER + UPPER + DIGITS + SYMBOLS;
  const chars = [
    randomFrom(LOWER),
    randomFrom(UPPER),
    randomFrom(DIGITS),
    randomFrom(SYMBOLS),
  ];
  while (chars.length < length) chars.push(randomFrom(all));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function passwordStrength(password: string): { label: string; score: number; tone: string } {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (!password) return { label: 'Şifre gir', score: 0, tone: 'text-white/40' };
  if (score <= 2) return { label: 'Zayıf', score, tone: 'text-neon-pink' };
  if (score <= 3) return { label: 'Orta', score, tone: 'text-neon-amber' };
  return { label: 'Güçlü', score, tone: 'text-neon-lime' };
}

export function AuthForm({ kind }: AuthFormProps) {
  const router = useRouter();
  const copy = COPY[kind];
  const needsNickname = kind !== 'login';
  const isRegister = kind !== 'login';

  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = passwordStrength(password);

  function suggest(): void {
    const next = suggestStrongPassword();
    setPassword(next);
    setShowPassword(true);
    setError(null);
  }

  async function submit(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const body = isRegister
        ? {
            email,
            displayName: nickname,
            password,
            role: kind === 'teacher-register' ? 'teacher' : 'student',
          }
        : { email, password };
      const response = await fetch(copy.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = await readJson<{ account?: unknown; error?: string }>(response);
      if (!response.ok || !payload?.account) {
        throw new Error(payload?.error ?? `İşlem başarısız (HTTP ${response.status}).`);
      }
      router.push(kind === 'teacher-register' ? '/teacher' : '/hesap');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İşlem başarısız.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="card space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2 className="text-lg font-black">{copy.title}</h2>

      <div>
        <label className="label" htmlFor="auth-email">
          E-posta
        </label>
        <input
          id="auth-email"
          className="input"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="ornek@okul.k12.tr"
        />
      </div>

      {needsNickname && (
        <div>
          <label className="label" htmlFor="auth-nickname">
            Takma ad (nickname)
          </label>
          <input
            id="auth-nickname"
            className="input"
            required
            value={nickname}
            maxLength={24}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="Örn: YıldızKâşif"
          />
          <p className="mt-1 text-[11px] leading-relaxed text-white/40">
            Sıralamada ve oyunlarda yalnızca bu ad görünür. Gerçek adını yazma.
          </p>
        </div>
      )}

      <div>
        <label className="label" htmlFor="auth-password">
          Şifre
        </label>
        <div className="flex gap-2">
          <input
            id="auth-password"
            className="input"
            type={showPassword ? 'text' : 'password'}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={copy.passwordHint || 'Şifren'}
          />
          <button
            type="button"
            className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? 'Gizle' : 'Göster'}
          </button>
        </div>

        {isRegister && (
          <>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all ${
                    strength.score <= 2
                      ? 'bg-neon-pink'
                      : strength.score <= 3
                        ? 'bg-neon-amber'
                        : 'bg-neon-lime'
                  }`}
                  style={{ width: `${Math.min(100, strength.score * 20)}%` }}
                />
              </div>
              <span className={`text-[11px] font-bold ${strength.tone}`}>{strength.label}</span>
              <button
                type="button"
                className="btn-secondary px-2 py-1 text-[11px]"
                onClick={suggest}
              >
                Güçlü şifre öner
              </button>
            </div>
            <p className="mt-1 text-[11px] text-white/40">{copy.passwordHint}</p>
            <p className="mt-1 text-[11px] text-white/40">
              Önerilen şifreyi bir yere not et. Bu ekran şifreyi sonradan göremez.
            </p>
          </>
        )}
      </div>

      <button type="submit" className="btn-primary w-full py-2.5" disabled={busy}>
        {busy ? 'İşleniyor…' : copy.submit}
      </button>

      {error && <p className="text-xs font-semibold text-neon-pink">{error}</p>}
    </form>
  );
}
