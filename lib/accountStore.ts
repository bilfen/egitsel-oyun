import { randomUUID } from 'crypto';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { getLearnerTotals, getQuizTotals, listSoloAttempts } from '@/lib/learning';
import { isDatabaseConfigured, sqlClient } from '@/lib/store';

export type AccountRole = 'student' | 'teacher' | 'admin';

export interface Account {
  id: string;
  email: string;
  displayName: string;
  role: AccountRole;
  customSkin: string | null;
  createdAt: string;
}

export interface AccountStats {
  /** Bitiş durumuna ulaşmış, en yüksek puanı bu hesabın aldığı oyun sayısı. */
  wins: number;
  /** Tamamlanmış oyunlarda oynanan toplam oyun sayısı. */
  games: number;
  bestScore: number;
  /** Tek başına çözülen testlerden kazanılan toplam puan. */
  points: number;
  /** Toplam yıldız (her test en fazla 3). */
  stars: number;
  /** En az bir kez tamamlanan test sayısı. */
  testsSolved: number;
}

export interface AccountWithStats extends Account {
  stats: AccountStats;
}

interface AccountRow {
  id: string;
  email: string;
  display_name: string;
  role: AccountRole | null;
  custom_skin: string | null;
  created_at: string;
}

/** Yönetici e-postaları `ADMIN_EMAILS` ile verilir (virgülle ayrık). */
export const DEFAULT_ADMIN_EMAIL = 'admin@yorunge.local';

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? DEFAULT_ADMIN_EMAIL)
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string): boolean {
  return adminEmails().includes(email.trim().toLowerCase());
}

function mapAccount(row: AccountRow): Account {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role ?? 'student',
    customSkin: row.custom_skin,
    createdAt: row.created_at,
  };
}

/* ========================================================================== */
/*  Bellek içi hesap deposu — DATABASE_URL yokken site yine de çalışsın diye.  */
/*  Kayıtlar sunucu yeniden başlayınca silinir.                               */
/* ========================================================================== */

interface MemoryAccount extends Account {
  passwordHash: string;
}

const globalForAccounts = globalThis as unknown as { __yorungeAccounts?: Map<string, MemoryAccount> };

function memoryAccounts(): Map<string, MemoryAccount> {
  if (!globalForAccounts.__yorungeAccounts) globalForAccounts.__yorungeAccounts = new Map();
  return globalForAccounts.__yorungeAccounts;
}

function memoryFindByEmail(email: string): MemoryAccount | undefined {
  const target = email.trim().toLowerCase();
  for (const account of memoryAccounts().values()) {
    if (account.email === target) return account;
  }
  return undefined;
}

/** Şifre özeti hiçbir zaman dışarı çıkmaz. */
function toPublic(account: MemoryAccount): Account {
  const { passwordHash: _hidden, ...safe } = account;
  return safe;
}

/* ========================================================================== */
/*  Genel işlemler                                                             */
/* ========================================================================== */

export async function createAccount(
  email: string,
  displayName: string,
  password: string,
  requestedRole: AccountRole = 'student',
): Promise<Account> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim();
  const role: AccountRole = isAdminEmail(cleanEmail) ? 'admin' : requestedRole;

  if (!isDatabaseConfigured()) {
    if (memoryFindByEmail(cleanEmail)) throw new Error('Bu e-posta ile bir hesap zaten var.');
    const account: MemoryAccount = {
      id: randomUUID(),
      email: cleanEmail,
      displayName: cleanName,
      role,
      customSkin: null,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password),
    };
    memoryAccounts().set(account.id, account);
    return toPublic(account);
  }

  try {
    const rows = (await sqlClient()`
      insert into public.accounts (email, display_name, password_hash, role)
      values (${cleanEmail}, ${cleanName}, ${hashPassword(password)}, ${role})
      returning id, email, display_name, role, custom_skin, created_at
    `) as AccountRow[];
    return mapAccount(rows[0]);
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      throw new Error('Bu e-posta ile bir hesap zaten var.');
    }
    throw error;
  }
}

export async function loginAccount(email: string, password: string): Promise<Account | null> {
  if (!isDatabaseConfigured()) {
    const account = memoryFindByEmail(email);
    if (!account || !verifyPassword(password, account.passwordHash)) return null;
    return toPublic(account);
  }

  const rows = (await sqlClient()`
    select id, email, display_name, role, custom_skin, created_at, password_hash
    from public.accounts
    where lower(email) = lower(${email.trim()})
    limit 1
  `) as Array<AccountRow & { password_hash: string }>;
  const row = rows[0];
  if (!row || !verifyPassword(password, row.password_hash)) return null;
  let account = mapAccount(row);
  if (isAdminEmail(account.email) && account.role !== 'admin') {
    await updateAccountRole(account.id, 'admin');
    account = { ...account, role: 'admin' };
  }
  return account;
}

export async function getAccount(accountId: string): Promise<Account | null> {
  if (!isDatabaseConfigured()) {
    const account = memoryAccounts().get(accountId);
    return account ? toPublic(account) : null;
  }
  const rows = (await sqlClient()`
    select id, email, display_name, role, custom_skin, created_at
    from public.accounts
    where id = ${accountId}
    limit 1
  `) as AccountRow[];
  return rows[0] ? mapAccount(rows[0]) : null;
}

export async function saveCustomSkin(accountId: string, skin: string | null): Promise<void> {
  if (!isDatabaseConfigured()) {
    const account = memoryAccounts().get(accountId);
    if (account) account.customSkin = skin;
    return;
  }
  await sqlClient()`update public.accounts set custom_skin = ${skin} where id = ${accountId}`;
}

export async function updateAccountRole(accountId: string, role: AccountRole): Promise<void> {
  if (!isDatabaseConfigured()) {
    const account = memoryAccounts().get(accountId);
    if (account) account.role = role;
    return;
  }
  await sqlClient()`update public.accounts set role = ${role} where id = ${accountId}`;
}

export async function getAccountStats(accountId: string): Promise<AccountStats> {
  const learning = await getLearnerTotals(accountId);

  if (!isDatabaseConfigured()) {
    return {
      wins: 0,
      games: 0,
      bestScore: 0,
      points: learning.points,
      stars: learning.stars,
      testsSolved: learning.testsSolved,
    };
  }

  const rows = (await sqlClient()`
    select
      count(*)::int as games,
      count(*) filter (where p.score = top.top_score and p.score > 0)::int as wins,
      coalesce(max(p.score), 0)::int as best_score
    from public.players p
    join public.game_sessions s on s.id = p.session_id and s.status = 'finished'
    join lateral (
      select max(p2.score) as top_score from public.players p2 where p2.session_id = p.session_id
    ) top on true
    where p.account_id = ${accountId}
  `) as Array<{ games: number; wins: number; best_score: number }>;
  const row = rows[0];
  return {
    wins: Number(row?.wins ?? 0),
    games: Number(row?.games ?? 0),
    bestScore: Number(row?.best_score ?? 0),
    points: learning.points,
    stars: learning.stars,
    testsSolved: learning.testsSolved,
  };
}

export async function getAccountWithStats(accountId: string): Promise<AccountWithStats | null> {
  const account = await getAccount(accountId);
  if (!account) return null;
  return { ...account, stats: await getAccountStats(accountId) };
}

/* ========================================================================== */
/*  Sıralama ve yönetici listeleri                                            */
/* ========================================================================== */

export interface LeaderboardEntry {
  rank: number;
  nickname: string;
  points: number;
  stars: number;
  testsSolved: number;
  /** Sıralamayı isteyen öğrencinin kendi satırı mı? */
  isMe: boolean;
}

/**
 * Öğrenci sıralaması. Yalnızca takma ad, puan ve yıldız döner; e-posta ve
 * gerçek ad hiçbir zaman bu listeye girmez.
 */
export async function getLeaderboard(viewerId: string | null, limit = 50): Promise<LeaderboardEntry[]> {
  const students = (await listAccounts()).filter((account) => account.role === 'student');
  const rows: Array<Omit<LeaderboardEntry, 'rank' | 'isMe'> & { accountId: string }> = [];
  for (const account of students) {
    const totals = await getLearnerTotals(account.id);
    rows.push({
      accountId: account.id,
      nickname: account.displayName,
      points: totals.points,
      stars: totals.stars,
      testsSolved: totals.testsSolved,
    });
  }
  rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.stars - a.stars ||
      a.nickname.localeCompare(b.nickname, 'tr'),
  );
  return rows
    .slice(0, limit)
    .map(({ accountId, ...entry }, index) => ({
      ...entry,
      rank: index + 1,
      isMe: accountId === viewerId,
    }));
}

export async function listAccounts(): Promise<Account[]> {
  if (!isDatabaseConfigured()) {
    return Array.from(memoryAccounts().values()).map(toPublic);
  }
  const rows = (await sqlClient()`
    select id, email, display_name, role, custom_skin, created_at
    from public.accounts
    order by created_at asc
  `) as AccountRow[];
  return rows.map(mapAccount);
}

export interface AdminAccountRow extends Account {
  points: number;
  stars: number;
  testsSolved: number;
}

export interface AdminOverview {
  accounts: AdminAccountRow[];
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

export async function getAdminOverview(): Promise<AdminOverview> {
  const accounts = await listAccounts();
  const accountRows: AdminAccountRow[] = [];
  for (const account of accounts) {
    const totals = await getLearnerTotals(account.id);
    accountRows.push({ ...account, ...totals });
  }
  accountRows.sort((a, b) => b.points - a.points || b.stars - a.stars);

  const nicknameById = new Map(accounts.map((account) => [account.id, account.displayName]));
  const recentAttempts = (await listSoloAttempts())
    .slice(0, 20)
    .map((attempt) => ({
      nickname: nicknameById.get(attempt.accountId) ?? 'Silinmiş hesap',
      quizTitle: attempt.quizTitle,
      score: attempt.score,
      stars: attempt.stars,
      correct: attempt.correct,
      total: attempt.total,
      at: attempt.updatedAt,
    }));

  return {
    accounts: accountRows,
    quizActivity: await getQuizTotals(),
    recentAttempts,
  };
}
