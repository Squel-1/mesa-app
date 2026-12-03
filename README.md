# MESA – Mesai & Sürüş Asistanı

Mesai, ek mesai ücreti ve sürüş (km / şoför / araç) takibi yapan mobil uygulama.
React + Vite + Tailwind ile yazılır, Capacitor ile iOS uygulamasına dönüştürülür.

## Geliştirme

```bash
npm install
npm run dev        # tarayıcıda çalıştır
npm run build      # dist/ klasörüne derle
npx cap sync ios   # derlenen kodu ve eklentileri iOS projesine aktar
```

## Yayın

`main` dalına yapılan her push, Codemagic'te (`codemagic.yaml`) iOS derlemesini
başlatır ve TestFlight'a gönderir.

## Notlar

- Veriler telefonda tutulur (Capacitor Preferences + localStorage, `src/storage.js`).
  Sunucu veya kullanıcı hesabı yoktur.
- Konum yalnızca sürüş başlatılırken/bitirilirken alınır (`@capacitor/geolocation`).
