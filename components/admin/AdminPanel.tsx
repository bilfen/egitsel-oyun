'use client';

import { useState } from 'react';
import { readJson } from '@/lib/readJson';

interface AdminAccount {
  id: string;
  email: string;
  displayName: string;
  role: string;
  createdAt: string;
  points: number;
  stars: number;
  testsSolved: number;
}

interface Overview {
  accounts: AdminAccount[];
  quizActivity: Array<{
    quizId: string;
    quizTitle: string;
    subject: string;
    attempts: number;
    averageScore: number;
    averageStars: number;
  }>;
  recentAttempts: Array<{
    nickname: string;
    quizTitle: string;
    score: number;
    stars: number;
    correct: number;
    total: number;
    at: string;
  }>;
}

const ROLE_LABEL: Record<string, string> = {
  student: 'Öğrenci',
  teacher: 'Öğretmen',
  admin: 'Yönetici',
};

export function AdminPanel({
  initial,
  currentAccountId,
  catalogCount,
}: {
  initial: Overview;
  currentAccountId: string;
  catalogCount: number;
}) {
  const [overview, setOverview] = useState(initial);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const students = overview.accounts.filter((account) => account.role === 'student');
  const teachers = overview.accounts.filter((account) => account.role === 'teacher');
  const admins = overview.accounts.filter((account) => account.role === 'admin');
  const totalPoints = overview.accounts.reduce((sum, account) => sum + account.points, 0);
  const totalStars = overview.accounts.reduce((sum, account) => sum + account.stars, 0);

  async function saveRole(accountId: string): Promise<void> {
    const role = drafts[accountId];
    if (!role) return;
    setBusyId(accountId);
    setError(null);
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, role }),
      });
      const payload = await readJson<Overview & { error?: string }>(response);
      if (!response.ok || !payload?.accounts) {
        throw new Error(payload?.error ?? `Rol değiştirilemedi (HTTP ${response.status}).`);
      }
      setOverview(payload);
      setDrafts((current) => {
        const next = { ...current };
        delete next[accountId];
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rol değiştirilemedi.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-white/10 bg-space-900/50 p-3 text-center">
          <p className="font-mono text-2xl font-black text-neon-cyan">{students.length}</p>
          <p className="text-[11px] font-semibold text-white/60">Öğrenci</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-space-900/50 p-3 text-center">
          <p className="font-mono text-2xl font-black text-neon-cyan">{teachers.length}</p>
          <p className="text-[11px] font-semibold text-white/60">Öğretmen</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-space-900/50 p-3 text-center">
          <p className="font-mono text-2xl font-black text-white">{admins.length}</p>
          <p className="text-[11px] font-semibold text-white/60">Yönetici</p>
        </div>
        <div className="rounded-xl border border-neon-lime/30 bg-neon-lime/10 p-3 text-center">
          <p className="font-mono text-2xl font-black text-neon-lime">{totalPoints}</p>
          <p className="text-[11px] font-semibold text-white/60">Toplam puan</p>
        </div>
        <div className="rounded-xl border border-neon-amber/30 bg-neon-amber/10 p-3 text-center">
          <p className="font-mono text-2xl font-black text-neon-amber">{totalStars}</p>
          <p className="text-[11px] font-semibold text-white/60">Toplam yıldız</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-space-900/50 p-3 text-center">
          <p className="font-mono text-2xl font-black text-white">{catalogCount}</p>
          <p className="text-[11px] font-semibold text-white/60">Hazır test</p>
        </div>
      </section>

      {error && <p className="text-xs font-semibold text-neon-pink">{error}</p>}

      <section className="card">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
          Hesaplar ({overview.accounts.length})
        </h2>
        {overview.accounts.length === 0 ? (
          <p className="mt-3 text-sm text-white/45">Henüz hesap yok.</p>
        ) : (
          <div className="mt-3 grid gap-3">
            {overview.accounts.map((account) => {
              const draft = drafts[account.id] ?? account.role;
              const dirty = draft !== account.role;
              return (
                <article
                  key={account.id}
                  className="rounded-xl border border-white/10 bg-space-900/50 p-3 text-sm text-white/80"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-white">
                        {account.displayName}
                        {account.id === currentAccountId && (
                          <span className="ml-2 text-[10px] text-neon-cyan">(sen)</span>
                        )}
                      </p>
                      <p className="break-all text-xs text-white/55">{account.email}</p>
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <dt className="text-[10px] uppercase tracking-widest text-white/40">Puan</dt>
                      <dd className="font-mono font-semibold">{account.points}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-widest text-white/40">Yıldız</dt>
                      <dd className="font-mono font-semibold">{account.stars}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-widest text-white/40">Test</dt>
                      <dd className="font-mono font-semibold">{account.testsSolved}</dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label className="text-[11px] uppercase tracking-widest text-white/40" htmlFor={`role-${account.id}`}>
                      Rol
                    </label>
                    <select
                      id={`role-${account.id}`}
                      className="input min-w-0 flex-1 py-1 text-xs"
                      value={draft}
                      disabled={account.id === currentAccountId || busyId === account.id}
                      onChange={(event) =>
                        setDrafts((current) => ({
                          ...current,
                          [account.id]: event.target.value,
                        }))
                      }
                    >
                      {['student', 'teacher', 'admin'].map((role) => (
                        <option key={role} value={role}>
                          {ROLE_LABEL[role]}
                        </option>
                      ))}
                    </select>
                    {dirty && (
                      <button
                        type="button"
                        className="btn-primary px-3 py-1 text-[11px]"
                        disabled={busyId === account.id}
                        onClick={() => void saveRole(account.id)}
                      >
                        {busyId === account.id ? '…' : 'Kaydet'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
            Test etkinliği ({overview.quizActivity.length})
          </h2>
          {overview.quizActivity.length === 0 ? (
            <p className="mt-3 text-sm text-white/45">Henüz test çözülmedi.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {overview.quizActivity.map((item) => (
                <li
                  key={item.quizId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-white/90">{item.quizTitle}</p>
                    <p className="text-[11px] text-white/40">{item.subject}</p>
                  </div>
                  <p className="text-[11px] text-white/60">
                    {item.attempts} çözüm · ort. {item.averageScore} puan · ort.{' '}
                    {item.averageStars} ★
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
            Son çözümler ({overview.recentAttempts.length})
          </h2>
          {overview.recentAttempts.length === 0 ? (
            <p className="mt-3 text-sm text-white/45">Henüz çözüm yok.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {overview.recentAttempts.map((attempt, index) => (
                <li
                  key={`${attempt.at}-${attempt.nickname}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-white/90">
                      {attempt.nickname} · {attempt.quizTitle}
                    </p>
                    <p className="text-[11px] text-white/40">
                      {new Date(attempt.at).toLocaleString('tr-TR')}
                    </p>
                  </div>
                  <p className="text-[11px] text-white/60">
                    {attempt.correct}/{attempt.total} doğru · {attempt.score} puan ·{' '}
                    {attempt.stars} ★
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
