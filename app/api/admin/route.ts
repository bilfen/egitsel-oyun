import { NextRequest } from 'next/server';
import { errorJson, json, preflight } from '@/lib/api';
import {
  getAccount,
  getAdminOverview,
  updateAccountRole,
  type AccountRole,
} from '@/lib/accountStore';
import { currentAccountId } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export function OPTIONS() {
  return preflight();
}

const ROLES: AccountRole[] = ['student', 'teacher', 'admin'];

async function requireAdmin(): Promise<{ accountId: string } | { response: ReturnType<typeof errorJson> }> {
  const accountId = currentAccountId();
  if (!accountId) return { response: errorJson('Bu sayfa için giriş yapmalısın.', 401) };
  const account = await getAccount(accountId);
  if (!account || account.role !== 'admin') {
    return { response: errorJson('Bu sayfa yalnızca yönetici içindir.', 403) };
  }
  return { accountId };
}

export async function GET() {
  const gate = await requireAdmin();
  if ('response' in gate) return gate.response;
  try {
    return json(await getAdminOverview());
  } catch (error) {
    return errorJson(error instanceof Error ? error.message : 'Panel verisi okunamadı.', 500);
  }
}

interface RoleBody {
  accountId?: string;
  role?: string;
}

export async function POST(request: NextRequest) {
  const gate = await requireAdmin();
  if ('response' in gate) return gate.response;

  let body: RoleBody;
  try {
    body = (await request.json()) as RoleBody;
  } catch {
    return errorJson('Geçersiz istek gövdesi.');
  }
  const accountId = String(body.accountId ?? '');
  const role = String(body.role ?? '') as AccountRole;
  if (!accountId || !ROLES.includes(role)) return errorJson('Hesap ve rol gerekli.');
  if (accountId === gate.accountId && role !== 'admin') {
    return errorJson('Kendi yönetici rolünü kaldıramazsın.');
  }
  try {
    await updateAccountRole(accountId, role);
    return json(await getAdminOverview());
  } catch (error) {
    return errorJson(error instanceof Error ? error.message : 'Rol değiştirilemedi.', 500);
  }
}
