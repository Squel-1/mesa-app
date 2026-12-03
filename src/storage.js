// Kalıcı depolama
// iOS, WebView içindeki localStorage verisini yer açmak için silebilir.
// Bu yüzden telefonda veriler ayrıca Capacitor Preferences'a (iOS: UserDefaults,
// Android: SharedPreferences) yazılır. Uygulama açılırken veriler oradan geri
// yüklenir; uygulamanın geri kalanı localStorage'ı senkron okumaya devam eder.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

export const STORAGE_KEYS = {
  WORK_LOGS: 'mt_work_logs_v1',
  DRIVE_LOGS: 'mt_drive_logs_v1',
  SETTINGS: 'mt_settings_v1',
  ACTIVE_WORK: 'mt_active_work_v1',
  ACTIVE_DRIVE: 'mt_active_drive_v3'
};

const isNative = () => Capacitor.isNativePlatform();

// Uygulama ekrana çizilmeden önce bir kez çağrılır.
export async function hydrateStorage() {
  if (!isNative()) return;
  await Promise.all(
    Object.values(STORAGE_KEYS).map(async (key) => {
      try {
        const { value } = await Preferences.get({ key });
        if (value !== null && value !== undefined) {
          localStorage.setItem(key, value);
        } else {
          // Eski sürümden kalan veriyi kalıcı depoya taşı
          const legacy = localStorage.getItem(key);
          if (legacy !== null) await Preferences.set({ key, value: legacy });
        }
      } catch {
        // Kalıcı depo okunamazsa localStorage ile devam et
      }
    })
  );
}

export const readStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export const writeStorage = (key, value) => {
  let raw;
  try {
    raw = JSON.stringify(value);
    localStorage.setItem(key, raw);
  } catch {
    // localStorage dolu ya da kapalı olabilir; kalıcı depoya yine de yaz
  }
  if (isNative() && raw !== undefined) {
    Preferences.set({ key, value: raw }).catch(() => {});
  }
};
