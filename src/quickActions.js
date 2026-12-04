// Simge kısayolları ve Siri komutlarından gelen işlemleri okur.
// iOS tarafı (QuickActions.swift) işlemi "mt_pending_action" anahtarına yazar.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const KEY = 'mt_pending_action';

export async function takePendingAction() {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (value) await Preferences.remove({ key: KEY });
    return value || null;
  } catch {
    return null;
  }
}
