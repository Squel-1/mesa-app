// Ana ekran / kilit ekranı widget'ına özet gönderir (iOS: WidgetBridgePlugin.swift)
import { Capacitor, registerPlugin } from '@capacitor/core';

const WidgetBridge = registerPlugin('WidgetBridge');

export async function updateWidget(snapshot) {
  if (Capacitor.getPlatform() !== 'ios' || !Capacitor.isPluginAvailable('WidgetBridge')) return;
  try {
    await WidgetBridge.update({ data: JSON.stringify(snapshot) });
  } catch {
    // Widget güncellenemezse uygulama etkilenmez
  }
}

// Kilit ekranı / Dynamic Island Canlı Etkinliği (iOS 16.2+: LiveActivityPlugin.swift)
const LiveActivity = registerPlugin('LiveActivity');

export async function syncLiveActivity(state) {
  if (Capacitor.getPlatform() !== 'ios' || !Capacitor.isPluginAvailable('LiveActivity')) return null;
  try {
    return await LiveActivity.sync({ data: JSON.stringify(state) });
  } catch {
    // Canlı Etkinlik başlatılamazsa uygulama etkilenmez
    return null;
  }
}

// Canlı Etkinlik destekleniyor mu ve kullanıcı izin vermiş mi?
export async function liveActivityStatus() {
  if (Capacitor.getPlatform() !== 'ios' || !Capacitor.isPluginAvailable('LiveActivity')) {
    return { supported: false, enabled: false };
  }
  try {
    return await LiveActivity.status();
  } catch {
    return { supported: false, enabled: false };
  }
}
