// Otomatik ek mesai kayıtları: iOS (GeofencePlugin.swift) iş yerinden çıkışta
// kaydı "mt_auto_overtime" anahtarına yazar; uygulama açılınca buradan alınır.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const KEY = 'mt_auto_overtime';

export async function takeAutoOvertimeRecords() {
  if (!Capacitor.isNativePlatform()) return [];
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (!value) return [];
    await Preferences.remove({ key: KEY });
    const list = JSON.parse(value);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
