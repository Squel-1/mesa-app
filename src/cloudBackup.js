// iCloud yedekleme köprüsü (iOS tarafı: ios/App/App/CloudBackupPlugin.swift)
import { Capacitor, registerPlugin } from '@capacitor/core';

const CloudBackup = registerPlugin('CloudBackup');

export const isCloudBackupSupported = () =>
  Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('CloudBackup');

export async function cloudStatus() {
  if (!isCloudBackupSupported()) return { available: false };
  try {
    return await CloudBackup.status();
  } catch {
    return { available: false };
  }
}

export async function cloudSave(payload) {
  return CloudBackup.save({ data: JSON.stringify(payload) });
}

export async function cloudLoad() {
  const res = await CloudBackup.load();
  return res?.data ? { payload: JSON.parse(res.data), savedAt: res.savedAt } : null;
}
