// Yerel hatırlatma bildirimleri (sunucu gerekmez).
// Ek mesai hatırlatması: normal çıkış saatinden belirli süre sonra (çalışılan günlerde)
// "Hâlâ iş yerindeysen ek mesai başlatılsın mı?" diye sorar. O gün mesai zaten
// açıksa bugünkü bildirim kurulmaz. İş yeri konumu kullanılıyorsa bu bildirimi
// iOS tarafı (GeofencePlugin.swift) yalnızca iş yerindeyken kurar.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

// Eski sürümlerin bildirimleri (temizlemek için)
const LEGACY_IDS = [1001, 1102, 1103, 1104, 1105, 1106];
// Önümüzdeki 14 günün çıkış sonrası soruları
const END_CHECK_BASE = 1300;
const END_CHECK_DAYS = 14;
export const END_CHECK_ACTION = 'askOvertimeAfterEnd';

const isNative = () => Capacitor.isNativePlatform();

export const parseHm = (hm) => {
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
 * Normal çıkış saati + gecikme anını verir (gece vardiyasında null).
 */
export function endCheckTime(settings, day = new Date()) {
  const start = parseHm(settings.normalStart);
  const end = parseHm(settings.normalEnd);
  if (!start || !end || start.h * 60 + start.m >= end.h * 60 + end.m) return null;
  const delayRaw = Number(settings.endCheckDelay);
  const delay = Number.isFinite(delayRaw) && delayRaw >= 0 ? delayRaw : 30;
  const d = new Date(day);
  d.setHours(end.h, end.m + delay, 0, 0);
  return d;
}

/**
 * Ayarlara ve aktif mesaiye göre bildirimleri yeniden kurar.
 * locationManaged: iş yeri konumu bu hatırlatmayı yönetiyorsa true.
 */
export async function syncReminders({ settings, activeWorkShift, t, locationManaged = false }) {
  if (!isNative()) return;
  const endIds = Array.from({ length: END_CHECK_DAYS }, (_, i) => END_CHECK_BASE + i);
  try {
    await LocalNotifications.cancel({
      notifications: [...LEGACY_IDS, ...endIds].map((id) => ({ id }))
    });
  } catch {
    // Silinecek bildirim yoksa sorun değil
  }

  if (settings.reminderEnd === false || locationManaged) return;
  if (!(await ensureNotificationPermission())) return;

  const now = new Date();
  const isWorking = activeWorkShift?.status === 'working';
  const workDays = Array.isArray(settings.workDays) ? settings.workDays : [1, 2, 3, 4, 5, 6];
  const notifications = [];
  for (let i = 0; i < END_CHECK_DAYS; i += 1) {
    const day = new Date(now);
    day.setDate(now.getDate() + i);
    // Çalışılmayan gün: tüm çalışma ek mesai sayılır, ayrıca sorulmaz
    if (!workDays.includes(day.getDay())) continue;
    if (i === 0 && isWorking) continue; // Mesai zaten açık
    const at = endCheckTime(settings, day);
    if (!at || at.getTime() <= now.getTime() + 60 * 1000) continue;
    notifications.push({
      id: END_CHECK_BASE + i,
      title: t.notifEndCheckTitle,
      body: t.notifEndCheckBody,
      extra: { action: END_CHECK_ACTION },
      schedule: { at, allowWhileIdle: true }
    });
  }

  if (notifications.length) {
    try {
      await LocalNotifications.schedule({ notifications });
    } catch {
      // Bildirim kurulamazsa uygulama çalışmaya devam eder
    }
  }
}

export function onReminderTapped(callback) {
  if (!isNative()) return () => {};
  const handle = LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    if (event?.notification?.extra?.action === END_CHECK_ACTION) callback();
  });
  return () => {
    handle.then((h) => h.remove()).catch(() => {});
  };
}
