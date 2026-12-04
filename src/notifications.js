// Yerel hatırlatma bildirimleri (sunucu gerekmez).
// - Mesai açık kalırsa: standart çıkış saatinden 1 saat sonra "Mesai hâlâ açık"
// - İsteğe bağlı: hafta içi her sabah standart giriş saatinde "Mesaiyi başlat"
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const END_ID = 1001;
const MORNING_IDS = [1102, 1103, 1104, 1105, 1106]; // Pzt-Cum (1 = Pazar)
const END_DELAY_MIN = 60;

const isNative = () => Capacitor.isNativePlatform();

const parseHm = (hm) => {
  const [h, m] = String(hm || '').split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? { h, m } : null;
};

export async function ensureNotificationPermission() {
  if (!isNative()) return false;
  try {
    let { display } = await LocalNotifications.checkPermissions();
    if (display === 'prompt' || display === 'prompt-with-rationale') {
      ({ display } = await LocalNotifications.requestPermissions());
    }
    return display === 'granted';
  } catch {
    return false;
  }
}

/**
 * Ayarlara ve aktif mesaiye göre bildirimleri yeniden kurar.
 */
export async function syncReminders({ settings, activeWorkShift, t }) {
  if (!isNative()) return;
  const wantEnd = settings.reminderEnd !== false;
  const wantMorning = settings.reminderMorning === true;

  try {
    await LocalNotifications.cancel({
      notifications: [END_ID, ...MORNING_IDS].map((id) => ({ id }))
    });
  } catch {
    // Silinecek bildirim yoksa sorun değil
  }

  const isWorking = activeWorkShift?.status === 'working';
  if (!(wantEnd && isWorking) && !wantMorning) return;
  if (!(await ensureNotificationPermission())) return;

  const notifications = [];

  if (wantEnd && isWorking) {
    const end = parseHm(settings.normalEnd);
    const now = Date.now();
    let at = null;
    if (end) {
      const d = new Date();
      d.setHours(end.h, end.m + END_DELAY_MIN, 0, 0);
      at = d.getTime();
    }
    // Çıkış saati geçmişse (ör. gece mesaisi) başlangıçtan 12 saat sonrasına kur
    if (!at || at <= now + 60 * 1000) {
      const start = activeWorkShift.startTimestamp || now;
      at = Math.max(start + 12 * 60 * 60 * 1000, now + 60 * 60 * 1000);
    }
    notifications.push({
      id: END_ID,
      title: t.notifEndTitle,
      body: t.notifEndBody,
      schedule: { at: new Date(at), allowWhileIdle: true }
    });
  }

  if (wantMorning) {
    const start = parseHm(settings.normalStart);
    if (start) {
      MORNING_IDS.forEach((id, i) => {
        notifications.push({
          id,
          title: t.notifMorningTitle,
          body: t.notifMorningBody,
          schedule: { on: { weekday: i + 2, hour: start.h, minute: start.m }, allowWhileIdle: true }
        });
      });
    }
  }

  if (notifications.length) {
    try {
      await LocalNotifications.schedule({ notifications });
    } catch {
      // Bildirim kurulamazsa uygulama çalışmaya devam eder
    }
  }
}
