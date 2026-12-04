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
