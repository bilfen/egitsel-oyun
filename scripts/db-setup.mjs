#!/usr/bin/env node
/**
 * Supabase şema kurulumu — tek komut.
 *
 *   bun run db:setup              # şemayı kur (schema + accounts + custom_games)
 *   bun run db:setup -- --check   # yalnızca bağlantıyı dene, şema yazma
 *   bun run db:setup -- --help    # kullanım
 *   bun run db:setup -- --url=postgresql://...   # bağlantıyı komuttan ver
 *
 * Bağlantı adresi şu sırayla aranır:
 *   1) --url=...
 *   2) DATABASE_URL          (Supabase → Project Settings → Database → Connection string)
 *   3) DATABASE_POOLER_URL   (doğrudan bağlantı çalışmazsa pooler adresi)
 *
 * Adres .env.local, .env veya ortam değişkenlerinden okunur. Şifre depoya
 * yazılmaz; bu betik yalnızca okur ve ekrana maskeli basar.
 *
 * Dosyalar bilinçli olarak sırayla uygulanır:
 *   schema.sql       → tablolar, RLS, Realtime, storage bucket
 *   accounts.sql     → accounts tablosu + players.account_id
 *   custom-games.sql → custom_games tablosu (accounts'a bağlı)
 *   learning.sql     → hesap rolleri + tek başına test kayıtları
 * Hepsi "if not exists" ile yazıldığı için betik tekrar çalıştırılabilir.
 */
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';

const root = path.resolve(import.meta.dir, '..');
const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const showHelp = args.includes('--help') || args.includes('-h');
const urlArg = args.find((arg) => arg.startsWith('--url='))?.slice('--url='.length);

const SQL_FILES = [
  { file: 'supabase/schema.sql', note: 'tablolar, RLS, Realtime, storage' },
  { file: 'supabase/accounts.sql', note: 'hesaplar ve oyuncu-hesap bağlantısı' },
  { file: 'supabase/custom-games.sql', note: 'kullanıcı HTML oyunları' },
  { file: 'supabase/learning.sql', note: 'hesap rolleri ve tek başına test kayıtları' },
];

const HELP = `Supabase şema kurulumu

  bun run db:setup                 Şemayı kur
  bun run db:setup -- --check      Yalnızca bağlantıyı dene
  bun run db:setup -- --url=...    Bağlantı adresini komuttan ver

Gerekli tek değer: DATABASE_URL (yoksa DATABASE_POOLER_URL).
Değer .env.local veya .env dosyasından da okunur.
Örnek: postgresql://postgres:SIFRE@db.abcd1234.supabase.co:5432/postgres`;

if (showHelp) {
  console.log(HELP);
  process.exit(0);
}

/* -------------------------------------------------------------------------- */
/*  Ortam değişkenleri                                                        */
/* -------------------------------------------------------------------------- */

/** .env.local önce, sonra .env. Gerçek ortam değişkenleri her zaman kazanır. */
function loadEnvFiles() {
  const seen = new Set();
  for (const name of ['.env.local', '.env']) {
    const file = path.join(root, name);
    let text = '';
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
      if (!match) continue;
      const [, key, raw] = match;
      if (seen.has(key)) continue;
      seen.add(key);
      if (process.env[key]) continue;
      process.env[key] = raw.trim().replace(/^["']|["']$/g, '').trim();
    }
  }
}

loadEnvFiles();

const candidates = [
  ['--url', urlArg],
  ['DATABASE_URL', process.env.DATABASE_URL],
  ['DATABASE_POOLER_URL', process.env.DATABASE_POOLER_URL],
].filter(([, value]) => Boolean(value && value.trim()));

if (candidates.length === 0) {
  console.error('HATA: DATABASE_URL tanımlı değil.\n');
  console.error('.env.example dosyasını .env olarak kopyalayın ve Supabase');
  console.error('panelindeki bağlantı dizesini yazın:\n');
  console.error('  cp .env.example .env');
  console.error('  DATABASE_URL=postgresql://postgres:SIFRE@db.<proje>.supabase.co:5432/postgres\n');
  console.error('Sonra tekrar çalıştırın: bun run db:setup');
  process.exit(1);
}

const [sourceName, rawUrl] = candidates[0];
const url = rawUrl.trim();

if (/[<>]/.test(url)) {
  console.error(`HATA: ${sourceName} içinde şablon değeri kaldı (<...>).`);
  console.error('Bağlantı dizesindeki <proje>, <db-password> gibi alanları gerçek değerlerle değiştirin.');
  process.exit(1);
}

if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error(`HATA: ${sourceName} bir Postgres adresi değil.`);
  console.error('Adres "postgresql://" ile başlamalı.');
  process.exit(1);
}

let parsed;
try {
  parsed = new URL(url);
} catch {
  console.error(`HATA: ${sourceName} geçerli bir adres değil.`);
  process.exit(1);
}

const safeHost = parsed.hostname;
const safeDb = parsed.pathname.replace(/^\//, '') || 'postgres';
console.log(`Kaynak: ${sourceName}`);
console.log(`Hedef : ${safeHost}:${parsed.port || 5432}/${safeDb} · kullanıcı ${parsed.username || 'postgres'}`);
if (!checkOnly) {
  console.log('Uygulanacak dosyalar:');
  for (const item of SQL_FILES) console.log(`  · ${item.file} — ${item.note}`);
}
console.log('');

/* -------------------------------------------------------------------------- */
/*  Bağlantı ve kurulum                                                       */
/* -------------------------------------------------------------------------- */

const sql = postgres(url, {
  ssl: 'require',
  max: 1,
  connect_timeout: 25,
  idle_timeout: 5,
  onnotice: (notice) => console.log(`  not: ${notice.message}`),
});

/** Sık görülen bağlantı hatalarını anlaşılır Türkçeye çevirir. */
function explain(error) {
  const code = error?.code ?? '';
  const message = String(error?.message ?? error);
  if (code === '28P01' || /password authentication failed/i.test(message)) {
    return 'Şifre yanlış. Supabase → Project Settings → Database ekranındaki şifreyi kullanın; şifrede özel karakter varsa yüzde-kodlayın (ör. # → %23).';
  }
  if (code === '3D000') return 'Veritabanı adı bulunamadı. Genelde "postgres" olur.';
  if (code === 'ENOTFOUND' || /getaddrinfo/i.test(message)) {
    return 'Sunucu adı çözümlenemedi. Proje referansı doğru mu? Supabase projesi duraklatılmış olabilir.';
  }
  if (code === 'ECONNREFUSED' || /ECONNREFUSED/.test(message)) {
    return 'Bağlantı reddedildi. Doğrudan bağlantı (5432) kapalıysa DATABASE_POOLER_URL kullanın.';
  }
  if (code === 'ETIMEDOUT' || /timeout/i.test(message)) {
    return 'Bağlantı zaman aşımına uğradı. Ağ/VPN veya Supabase projesinin açık olduğunu kontrol edin.';
  }
  if (/storage\.buckets/i.test(message)) {
    return 'storage şeması bulunamadı: hedef veritabanı Supabase değil gibi görünüyor. Şema kurulumu Supabase projesinde çalışmalı.';
  }
  if (code === '42P01') return 'Gerekli tablo bulunamadı; dosyalar sırayla uygulanmalı (bu betik sırayı korur).';
  return message;
}

let failed = false;

try {
  const [{ version }] = await sql`select version()`;
  console.log(`Bağlantı tamam: ${String(version).split(',')[0]}`);

  if (checkOnly) {
    console.log('\n--check tamam: bağlantı çalışıyor, şema yazılmadı.');
    console.log('Kurulum için: bun run db:setup');
  } else {
    console.log('');
    for (const item of SQL_FILES) {
      const text = await readFile(path.join(root, item.file), 'utf8');
      const started = Date.now();
      process.stdout.write(`Şema uygulanıyor: ${item.file} ... `);
      try {
        await sql.unsafe(text);
        console.log(`tamam (${Date.now() - started} ms)`);
      } catch (error) {
        console.log('HATA');
        throw new Error(`${item.file}: ${explain(error)}`);
      }
    }

    /* ---------------------------- Kontrol listesi ---------------------------- */
    const tables = await sql`
      select table_name from information_schema.tables
      where table_schema = 'public' and table_type = 'BASE TABLE'
      order by table_name
    `;
    const names = tables.map((row) => row.table_name);
    const expected = ['accounts', 'custom_games', 'game_sessions', 'players', 'questions', 'quizzes', 'users'];
    const missing = expected.filter((name) => !names.includes(name));

    const rls = await sql`
      select c.relname as table_name
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
      order by c.relname
    `;
    const rlsNames = rls.map((row) => row.table_name);

    let realtime = [];
    try {
      const rows = await sql`
        select tablename from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public'
      `;
      realtime = rows.map((row) => row.tablename);
    } catch {
      realtime = [];
    }

    let bucket = false;
    try {
      const rows = await sql`select id from storage.buckets where id = 'quiz-assets' limit 1`;
      bucket = rows.length > 0;
    } catch {
      bucket = false;
    }

    console.log('\nKontrol listesi:');
    console.log(`  tablolar        : ${names.length} adet${missing.length ? ` (eksik: ${missing.join(', ')})` : ' · tamam'}`);
    console.log(`  RLS             : ${rlsNames.length} tabloda açık ${rlsNames.includes('players') ? '· oyuncular korumalı' : '· DİKKAT'}`);
    console.log(`  Realtime        : ${realtime.length ? realtime.join(', ') : 'yayın bulunamadı (Supabase panelinden Realtime açılmalı)'}`);
    console.log(`  quiz-assets     : ${bucket ? 'hazır' : 'bulunamadı (görsel yükleme kapalı)'}`);

    console.log('\nSonraki adım: uygulama artık Supabase deposunu kullanır.');
    console.log('  yerel  : bun run dev');
    console.log('  Vercel : DATABASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY');

    /* --------------------- Eksik ortam değişkenleri ------------------------ */
    const optional = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'];
    const missingEnv = optional.filter((key) => !process.env[key] || /[<>]/.test(process.env[key] ?? ''));
    if (missingEnv.length > 0) {
      console.log(`\nUyarı: ${missingEnv.join(', ')} henüz dolu değil.`);
      console.log('Realtime ve dosya yükleme için Supabase → Project Settings → API ekranından ekleyin.');
    }
    if (missing.length > 0) {
      failed = true;
      console.error('\nHATA: beklenen tablolar eksik. Yukarıdaki dosya hatalarını kontrol edin.');
    }
  }
} catch (error) {
  console.error(`\nHATA: ${explain(error)}`);
  failed = true;
} finally {
  await sql.end({ timeout: 5 }).catch(() => {});
}

if (failed) process.exitCode = 1;
else if (!checkOnly) console.log('\nKurulum tamamlandı. ✔');
