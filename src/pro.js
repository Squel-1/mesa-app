// MESA Pro (ücretsiz / Pro modeli).
// PRO_FEATURES listesindeki özellikler Pro olmadan kilitlidir. Kilit yalnızca
// App Store'da satın alınabilir ürün varken uygulanır (bkz. App.jsx hasProAccess);
// TestFlight derlemelerinde Pro ücretsiz açıktır.
import { Capacitor, registerPlugin } from '@capacitor/core';

const Store = registerPlugin('Store');

// App Store Connect'te oluşturulacak ürün kimlikleri
export const PRO_PRODUCT_IDS = [
  'com.guruyar.mesa.pro.monthly',
  'com.guruyar.mesa.pro.yearly',
  'com.guruyar.mesa.pro.lifetime'
];

export const PRO_FEATURES = ['smartOvertime', 'proWidgets', 'unlimitedHistory'];

// Ücretsiz sürümde görünen geçmiş (ay)
export const FREE_HISTORY_MONTHS = 3;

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

/** TestFlight / geliştirme derlemesi mi? (makbuz "sandboxReceipt") */
export async function isTestBuild() {
  if (!storeAvailable()) return false;
  try {
    const { value } = await Store.isTestFlight();
    return value === true;
  } catch {
    return false;
  }
}

export async function checkPro() {
  if (!storeAvailable()) return false;
  if (await isTestBuild()) return true;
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
