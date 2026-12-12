# MESA Test: Ekip modu kurulumu

Bu klasör App Store'a gitmeyen test kopyasıdır (dal: `ekip-test`, kimlik: `com.guruyar.mesa.test`).

## 1. Supabase projesi (bir kez)
1. https://supabase.com adresinde ücretsiz hesap aç, **New project** ile proje oluştur (bölge: Frankfurt).
2. **SQL Editor > New query**: `supabase/schema.sql` dosyasının tamamını yapıştır, **Run**.
3. **Authentication > Sign In / Providers > Email**: **Confirm email** seçeneğini kapat, kaydet.
   (Ücretsiz planda saatte çok az e-posta gönderilebildiği için giriş e-posta onayı olmadan, şifreyle yapılır.)

## 2. Anahtarlar (sohbete yazma)
Supabase > **Project Settings > API Keys** (ya da Data API) sayfasından:
- **Project URL**
- **anon** (veya **publishable**) anahtar. `service_role` / `secret` anahtarı KULLANMA.

Bilgisayarda deneme için: `.env.example` dosyasını `.env` adıyla kopyala, iki değeri yaz.

Codemagic için: Codemagic > mesa-app > **Environment variables** bölümünde
`supabase` adlı grup oluştur, içine aynı adlarla ekle:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## 3. Telefona kurulum
`ekip-test` dalına her push'ta Codemagic **MESA Test IPA (Sideloadly)** derlemesini çalıştırır.
Bitince Artifacts'tan `MESA-Test.ipa` dosyasını indir, Sideloadly ile yükle.
Android için **MESA Test APK (debug)** derlemesini Codemagic'ten elle başlat.

## Nasıl çalışır
- Ayarlar > **Ekip**: e-posta + şifre ile giriş.
- Yönetici **Şirket kur** der, 6 haneli davet kodu alır.
- Çalışan kodu girer, yönetici **Ekip** sekmesinden onaylar.
- Onaylı çalışanın ek mesai ve sürüş kayıtları otomatik gönderilir (kişisel not gönderilmez).
- Yönetici: **Rapor** (aylık kişi kişi ek mesai, sürüş, km; PDF ve Excel), **Ayarlar**
  (herkes için çalışma saatleri ve günleri, isteğe bağlı ek mesai onayı).
