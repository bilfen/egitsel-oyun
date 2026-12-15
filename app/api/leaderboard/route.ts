import { errorJson, json, preflight } from '@/lib/api';
import { currentAccountId } from '@/lib/auth';
import { getAccount, getLeaderboard } from '@/lib/accountStore';

export const dynamic = 'force-dynamic';

export function OPTIONS() {
  return preflight();
}

/** Öğrenci sıralaması — yalnızca takma ad, puan ve yıldız. */
export async function GET() {
  try {
    const entries = await getLeaderboard();
    const accountId = currentAccountId();
    const me = accountId ? await getAccount(accountId) : null;
    return json({
      entries: entries.map((entry) => ({
        ...entry,
        isMe: Boolean(me && me.role === 'student' && entry.nickname === me.displayName),
      })),
    });
  } catch (error) {
    return errorJson(error instanceof Error ? error.message : 'Sıralama okunamadı.', 500);
  }
}
