import { NextRequest } from 'next/server';
import { errorJson, json, preflight } from '@/lib/api';
import { createAccount, getAccountStats, type AccountRole } from '@/lib/accountStore';
import { sessionCookie, signSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export function OPTIONS() {
  return preflight();
}

interface RegisterBody {
  email?: string;
  displayName?: string;
  password?: string;
  role?: string;
}

export async function POST(request: NextRequest) {
  let body: RegisterBody;
  try {
    body = (await request.json()) as RegisterBody;
  } catch {
    return errorJson('Geçersiz istek gövdesi.');
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  const displayName = String(body.displayName ?? '').trim();
  const password = String(body.password ?? '');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return errorJson('Geçerli bir e-posta gir.');
  if (displayName.length < 2 || displayName.length > 24) {
    return errorJson('Görünen ad 2-24 karakter olmalı.');
  }
  if (password.length < 6) return errorJson('Şifre en az 6 karakter olmalı.');
  if (/\s/.test(displayName)) return errorJson('Takma adda boşluk olmamalı.');

  // Yönetici rolü yalnızca ADMIN_EMAILS listesinden verilir; formdan istenemez.
  const requestedRole: AccountRole = body.role === 'teacher' ? 'teacher' : 'student';

  try {
    const account = await createAccount(email, displayName, password, requestedRole);
    const stats = await getAccountStats(account.id);
    return json({ account: { ...account, stats } }, 201, {
      'Set-Cookie': sessionCookie(signSession(account.id)),
    });
  } catch (error) {
    return errorJson(error instanceof Error ? error.message : 'Hesap oluşturulamadı.', 400);
  }
}
