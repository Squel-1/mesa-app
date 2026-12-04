// MESA Pro (ücretsiz / Pro modeli) altyapısı.
// Hangi özelliklerin Pro olacağı henüz seçilmedi: PRO_FEATURES listesine eklenen
// özellikler isPro olmadan kilitli görünür. Liste boşken hiçbir şey kilitlenmez.
import { Capacitor, registerPlugin } from '@capacitor/core';

const Store = registerPlugin('Store');

// App Store Connect'te oluşturulacak ürün kimlikleri
export const PRO_PRODUCT_IDS = [
  'com.guruyar.mesa.pro.monthly',
  'com.guruyar.mesa.pro.yearly',
  'com.guruyar.mesa.pro.lifetime'
];

// Örnek: ['pdfReport', 'icloudBackup']
export const PRO_FEATURES = [];

export const isFeatureLocked = (feature, isPro) => !isPro && PRO_FEATURES.includes(feature);

const storeAvailable = () =>
  Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('Store');

export async function loadProducts() {
  if (!storeAvailable()) return [];
  try {
    const { products } = await Store.getProducts({ ids: PRO_PRODUCT_IDS });
    // Tanımlı sıraya göre diz
    return PRO_PRODUCT_IDS.map((id) => products.find((p) => p.id === id)).filter(Boolean);
  } catch {
    return [];
  }
}

const hasPro = (ids) => Array.isArray(ids) && ids.some((id) => PRO_PRODUCT_IDS.includes(id));

export async function checkPro() {
  if (!storeAvailable()) return false;
  try {
    const { productIds } = await Store.getEntitlements();
    return hasPro(productIds);
  } catch {
    return false;
  }
}

export async function purchasePro(productId) {
  const res = await Store.purchase({ id: productId });
  return res?.status === 'purchased';
}

export async function restorePro() {
  const { productIds } = await Store.restore();
  return hasPro(productIds);
}

export function onProChanged(callback) {
  if (!storeAvailable()) return () => {};
  const handle = Store.addListener('entitlementsChanged', callback);
  return () => {
    handle.then((h) => h.remove()).catch(() => {});
  };
}
