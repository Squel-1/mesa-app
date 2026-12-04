// Akıllı ek mesai (MESA Pro): iş yeri bölgeleri — iOS tarafı GeofencePlugin.swift
import { Capacitor, registerPlugin } from '@capacitor/core';

const Geofence = registerPlugin('Geofence');

// Bildirimdeki soru bu süreden eskiyse uygulama açıldığında tekrar sorulmaz
const ASK_MAX_AGE_MS = 2 * 60 * 60 * 1000;

export const isGeofenceSupported = () =>
  Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('Geofence');

export async function geofenceStatus() {
  if (!isGeofenceSupported()) return 'unsupported';
  try {
    const { status } = await Geofence.status();
    return status;
  } catch {
    return 'unknown';
  }
}

export async function requestAlwaysLocation() {
  if (!isGeofenceSupported()) return 'unsupported';
  const { status } = await Geofence.requestAlways();
  return status;
}

export async function openLocationSettings() {
  if (!isGeofenceSupported()) return;
  try {
    await Geofence.openSettings();
  } catch {
    // ayarlar açılamazsa sessiz geç
  }
}

export async function configureGeofence(config) {
  if (!isGeofenceSupported()) return null;
  try {
    const { status } = await Geofence.configure({ config: JSON.stringify(config) });
    return status;
  } catch {
    return null;
  }
}

export function onGeofenceEvent(eventName, callback) {
  if (!isGeofenceSupported()) return () => {};
  const handle = Geofence.addListener(eventName, callback);
  return () => {
    handle.then((h) => h.remove()).catch(() => {});
  };
}

/** "askOvertime:<ms>:<iş yeri>" → { site } (eskiyse null) */
export function parseAskOvertime(action, now = Date.now()) {
  if (typeof action !== 'string' || !action.startsWith('askOvertime:')) return null;
  const rest = action.slice('askOvertime:'.length);
  const sep = rest.indexOf(':');
  const ts = Number(sep >= 0 ? rest.slice(0, sep) : rest);
  const site = sep >= 0 ? rest.slice(sep + 1) : '';
  if (!Number.isFinite(ts) || now - ts > ASK_MAX_AGE_MS || ts - now > 60 * 1000) return null;
  return { site, ts };
}

/** İş yerinde mi? { inside, site, enteredAt(ms) } */
export async function getGeofenceState() {
  if (!isGeofenceSupported()) return { inside: false };
  try {
    return await Geofence.getState();
  } catch {
    return { inside: false };
  }
}
