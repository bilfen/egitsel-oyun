# Yörünge — Bil, yüksel, yıldız ol

Yörünge, TÜBİTAK 2204-B kapsamında geliştirilmiş yerli ve millî 3D eğitsel bilgi yarışması platformudur.

Öğretmenlerin soruları **CSV dosyasıyla** tek seferde yükleyip yarışma hazırladığı,
öğrencilerin 6 haneli PIN ile lobiye girip **3D Kule Tırmanışı / Uzay Yarışı / Kale Savunması**
modlarında yarıştığı web platformu. Puanlama tamamen **bilgi + hız + seri** odaklıdır; şans faktörü yoktur.
Kahoot tarzı renkli cevaplar, millî kırmızı-altın-turkuaz tema.

## Klasör yapısı

```
app/
  page.tsx                      Ana sayfa
  teacher/page.tsx              Öğretmen paneli (CSV içe aktarma + soru editörü)
  host/[pin]/page.tsx           Ev sahibi ekranı (lobi, soru kontrolü, podyum)
  play/page.tsx                 PIN + takma ad + skin seçimi
  play/[pin]/page.tsx           Öğrenci oyun ekranı
  api/quizzes/route.ts          Test kaydı + 6 haneli PIN ile oturum açma
  api/games/[pin]/route.ts      Durum (GET) + join/start/next/finish/answer (POST)
components/
  three/                        R3F sahneleri (Lobby, Tower, Race, Defense, Podium)
  host/HostRoom.tsx             Ev sahibi arayüzü
  play/JoinForm.tsx, PlayerRoom.tsx
lib/
  types.ts skins.ts scoring.ts  Tipler, karakter havuzu, puanlama
  store.ts                      Supabase / bellek içi demo deposu
  game.ts useGameState.ts       Durum üretimi ve canlı yenileme
  csv.ts                        CSV soru içe aktarma, şablon ve ayrıştırma
supabase/schema.sql             Tablolar, RLS, Realtime, Storage bucket
.env.example                    Ortam değişkenleri şablonu
```

## Kurulum

```bash
bun install
cp .env.example .env      # Windows: copy .env.example .env
bun run db:setup          # Supabase şemasını kur (DATABASE_URL doluysa)
bun run dev               # http://localhost:3000
```

`.env` doldurulmazsa uygulama **demo modunda** (bellek içi depo) tamamen çalışır; sunucu
yeniden başlayınca oyun verileri sıfırlanır.

### 1. Supabase (proje: Tübitak)

Kurulum tek komuta indirildi: `bun run db:setup`

1. Supabase panelinde `Tübitak` projesini aç, **Project Settings → Database** ekranından
   bağlantı dizesini (URI) al. Şifreyi yalnızca yerel `.env` dosyasına yaz; depoya veya
   rapora ekleme. Şifre Türkçe/özel karakter içeriyorsa adreste yüzde-kodlanmış hâlini kullan.
2. `.env` içindeki `DATABASE_URL` satırına bu dizeyi yaz.
3. `bun run db:setup` çalıştır. Betik sırayla şunları uygular:
   - `supabase/schema.sql` → `users`, `quizzes`, `questions`, `game_sessions`, `players`,
     RLS politikaları (anon yalnızca lobi/skor okur; puanlama sunucuda),
     `players` + `game_sessions` için Realtime yayını, `quiz-assets` Storage bucket'ı,
   - `supabase/accounts.sql` → `accounts` tablosu ve `players.account_id`,
      - `supabase/custom-games.sql` → `custom_games` tablosu,
   - `supabase/learning.sql` → hesap rolleri (`student`/`teacher`/`admin`) ve tek başına
     çözülen testlerin kaydı (`solo_results`).

   Sonunda tablo, RLS, Realtime ve bucket için kontrol listesi basar.
4. Yalnızca bağlantıyı denemek için: `bun run db:check`
   (`bun run db:setup -- --check` ile aynı). Adresi komuttan vermek için:
   `bun run db:setup -- --url=postgresql://...`
5. **Project Settings → API** ekranından `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY` değerlerini `.env` dosyasına yaz (Realtime ve görsel yükleme için).
   Bu üç değer yoksa oyun bellek içi demo modunda çalışır.

Betik tekrar çalıştırılabilir: tüm SQL dosyaları `if not exists` ile yazıldığı için
mevcut veriyi silmez.

### 2. Roller ve yönetici paneli

- Öğrenci kaydı: `/kayit`, öğretmen kaydı: `/ogretmen-kayit`, giriş: `/giris`.
- Sıralama `/siralama` sayfasında yalnızca takma ad, puan ve yıldız görünür.
- Tek başına testler `/testler` sayfasından açılır. Her test ilk çözümde puan verir; tekrar
  çözüm yalnızca yıldızı yükseltir.
- Yönetici paneli `/admin` sayfasındadır. E-postası `ADMIN_EMAILS` ortam değişkenindeki
  listede olan hesap yönetici sayılır (boşsa `admin@yorunge.local`). Bu e-postayla kayıt
  olunca veya giriş yapınca rol otomatik `admin` olur.


### 2. CSV ile soru yükleme

Öğretmen panelinde **Şablon İndir** ile örnek dosyayı al, **CSV İçe Aktar** ile yükle.
Sütun sırası serbest; ayırıcı `;`, `,` veya sekme olabilir. Başlıklar Türkçe veya İngilizce:

`Soru;A;B;C;D;Doğru;Bilgi kartı;İpucu;Süre`

- **Doğru**: A/B/C/D, 1-4 veya seçeneğin tam metni.
- **Süre**: 5–120 saniye (boşsa 20).
- **Bilgi kartı** ve **İpucu** isteğe bağlıdır.
- Hatalı satırlar atlanır; kaç satır yüklendiği ve hata nedenleri ekranda yazar.
- Tek seferde en fazla 60 soru tutulur.

### 3. Akış

1. `/teacher` → **CSV İçe Aktar** veya soruları elle yaz → doğrula → **Oyunu Başlat**.
2. Ekranda çıkan 6 haneli PIN'i öğrencilere ver; onlar `/play` adresinden katılır.
3. Lobide karakterler görünür → **Oyunu Başlat** → her sorudan sonra **Sonraki Soru**.
4. Son sorudan sonra ilk 3, 3D podyumda konfetiyle gösterilir.

## Puanlama

| Bileşen | Puan |
| --- | --- |
| Doğru cevap | 100 |
| Hız bonusu | 0–100 (kalan süre oranı) |
| Seri bonusu | Her ardışık doğru için +20 (en fazla 5 seri) |

Yanlış cevap seriyi sıfırlar; rastgele sandık, puan çalma veya yer değiştirme yoktur.

## Dışarıdan erişim (genel URL)

Tek komut sunucuyu (üretim modu) ve Cloudflare tünelini ayağa kaldırır, genel adresi yazar:

```bash
bun run public
```

```
════════════════════════════════════════════════════════════
  GENEL URL : https://<rastgele-ad>.trycloudflare.com
  Yerel     : http://127.0.0.1:3000
  Süreçler  : sunucu PID …  •  tünel PID …
════════════════════════════════════════════════════════════
```

Bu adresi giren herkes (telefon, başka bilgisayar) aynı PIN ile lobiye katılıp oynayabilir.

| Komut | Ne yapar |
| --- | --- |
| `bun run public` | Gerekirse derler; sunucu + tünel açar. Zaten çalışıyorsa yeniden kullanır, aynı URL'yi yazar. |
| `bun run public -- --rebuild` | Kodu değiştirdikten sonra: çalışan sunucuyu durdurur, yeniden derler, aynı URL'de yayına alır (tünel kapanmaz, adres değişmez). |
| `bun run public -- stop` | Scriptin başlattığı sunucu ve tüneli durdurur. |
| `APP_PORT=3001 bun run public` | Farklı portta çalıştırır. |
| `bun scripts/e2e-public.mjs <URL>` | Genel URL üzerinden iki istemcili uçtan uca oyun testi (katılma → cevap → sıralama). |

Notlar:
- `PORT` ortam değişkeni bilerek yok sayılır (bazı geliştirme araçları onu kendisi için ayarlıyor); port `APP_PORT` ile seçilir.
- İlk çalıştırmada `cloudflared.exe` yoksa `.tools/` içine indirilir; ikili ve günlükler depoya eklenmez.
- Hızlı tünel ücretsizdir ve **her yeniden başlatmada adres değişir**; kalıcı adres için Cloudflare
  hesabıyla adlandırılmış tünel veya bir sunucu gerekir.
- Site yalnızca bu bilgisayar açıkken ve süreçler çalışırken erişilebilir.
- Günlükler: `.tools/server.log`, `.tools/tunnel.log`, `.tools/build.log`.

### Kalıcı adres — ngrok (alan adı gerektirmez)

Cloudflare hesabında alan adı yoksa ücretsiz ngrok statik alan adı kullanılabilir:

1. <https://dashboard.ngrok.com/signup> ile ücretsiz hesap aç.
2. **Your Authtoken** sayfasındaki token'ı `.tools/ngrok-token` dosyasına yaz (chat'e/repoya koyma).
3. **Domains → New Domain** ile ücretsiz statik adresi al (örn. `ad-soyad-tr.ngrok-free.app`).
4. Bağla ve başlat:

```bash
bun run public -- setup-ngrok ad-soyad-tr.ngrok-free.app
bun run public          # → KALICI URL : https://ad-soyad-tr.ngrok-free.app
```

Ücretsiz planda tarayıcıda bir kez "Visit Site" uyarı sayfası çıkar ve aylık trafik sınırı vardır;
uygulamanın kendi API çağrıları çerez alındıktan sonra bu sayfaya takılmaz.
Seçimi bırakmak için `.tools/ngrok.json` dosyasını sil — hızlı tünele döner.

### Kalıcı adres (Cloudflare adlandırılmış tünel, alan adı gerekir)

Hızlı tünel adresi her başlatmada değişir. Sabit bir alan adı için bir kez Cloudflare hesabı bağlanır:

```bash
bun run public -- login                        # tarayıcıda hesabı yetkilendir (tek sefer)
bun run public -- setup oyun.alanadin.com      # tünel + DNS kaydı oluşturur
bun run public                                 # artık KALICI URL yazılır
```

- Alan adı Cloudflare hesabında bir **zone** olarak ekli olmalı (nameserver'lar Cloudflare'e yönlendirilmiş).
- `setup`, `tubitak` adlı tüneli oluşturur, `oyun.alanadin.com` için CNAME kaydı ekler ve
  seçimi `.tools/named-tunnel.json` dosyasına yazar (gitignore'da, kimlik bilgisi içermez).
- Cloudflare giriş sertifikası `%USERPROFILE%\.cloudflared\cert.pem` altında durur; depoya girmez.
- Sabit adresi bırakmak için: `rm .tools/named-tunnel.json` → tekrar hızlı tünel kullanılır.
- Aynı tüneli başka bir makinede kullanmak için `cloudflared tunnel token tubitak` çıktısını
  `TUNNEL_TOKEN` ortam değişkeni olarak vermek yeterlidir.
