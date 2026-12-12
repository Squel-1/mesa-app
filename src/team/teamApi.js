// Ekip modu: Supabase bağlantısı ve sunucu işlemleri.
// Anahtarlar .env dosyasından (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) gelir.
// Supabase kütüphanesi yalnızca ekip modu kullanılınca yüklenir.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

// Adres yanlışlıkla /rest/v1 gibi bir ekle girilmişse yalnızca https://xxxx.supabase.co kısmı kullanılır
const cleanUrl = (raw) => {
  const v = String(raw || '').trim().replace(/^["']|["']$/g, '');
  if (!v) return '';
  try {
    return new URL(v.startsWith('http') ? v : `https://${v}`).origin;
  } catch {
    return '';
  }
};
const URL_ = cleanUrl(import.meta.env.VITE_SUPABASE_URL);
const KEY_ = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim().replace(/^["']|["']$/g, '');

export const isTeamConfigured = () => Boolean(URL_ && KEY_);

// Oturum bilgisi telefonda kalıcı depoda tutulur (iOS WebView localStorage'ı silebilir)
const authStorage = Capacitor.isNativePlatform()
  ? {
      getItem: async (key) => (await Preferences.get({ key })).value,
      setItem: (key, value) => Preferences.set({ key, value }),
      removeItem: (key) => Preferences.remove({ key })
    }
  : undefined;

let clientPromise = null;
export const getClient = () => {
  if (!isTeamConfigured()) return Promise.reject(new Error('not_configured'));
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(URL_, KEY_, {
        auth: {
          storage: authStorage,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false
        }
      })
    );
  }
  return clientPromise;
};

// Sunucu hata mesajlarını Türkçeye çevir
export const errorText = (err) => {
  const msg = String(err?.message || err || '');
  if (msg.includes('Invalid login credentials')) return 'E-posta ya da şifre yanlış.';
  if (msg.includes('User already registered')) return 'Bu e-postayla zaten hesap var, giriş yap.';
  if (msg.includes('Password should be')) return 'Şifre en az 6 karakter olmalı.';
  if (msg.includes('Email not confirmed')) return 'E-posta onaylanmamış. Supabase ayarlarında "Confirm email" kapalı olmalı.';
  if (msg.includes('invalid_code')) return 'Davet kodu bulunamadı.';
  if (msg.includes('already_in_company')) return 'Zaten bir ekiptesin.';
  if (msg.includes('not_allowed')) return 'Bu işlem için yetkin yok.';
  if (msg.includes('not_configured')) return 'Ekip modu ayarlanmamış (.env anahtarları eksik).';
  if (msg.includes('Invalid path')) return 'Supabase adresi hatalı. Codemagic içindeki VITE_SUPABASE_URL yalnızca https://xxxx.supabase.co olmalı.';
  if (msg.includes('Invalid API key') || msg.includes('No API key')) return 'Supabase anahtarı hatalı (anon / publishable anahtar olmalı).';
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) return 'İnternet bağlantısı yok.';
  return msg || 'Bilinmeyen hata';
};

const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};

// --- HESAP ---
export async function getSessionUser() {
  const sb = await getClient();
  const { data } = await sb.auth.getSession();
  return data.session?.user || null;
}

export async function signIn(email, password) {
  const sb = await getClient();
  return check(await sb.auth.signInWithPassword({ email: email.trim(), password })).user;
}

export async function signUp(email, password) {
  const sb = await getClient();
  const data = check(await sb.auth.signUp({ email: email.trim(), password }));
  if (!data.session) throw new Error('Email not confirmed');
  return data.user;
}

export async function signOut() {
  const sb = await getClient();
  await sb.auth.signOut();
}

// --- ŞİRKET / ÜYELİK ---
// Giriş yapan kişinin üyeliği ve şirketi (yoksa null)
export async function loadMembership() {
  const sb = await getClient();
  const user = await getSessionUser();
  if (!user) return null;
  const member = check(
    await sb.from('members').select('*').eq('user_id', user.id).maybeSingle()
  );
  if (!member) return { user, member: null, company: null };
  const company = check(
    await sb.from('companies').select('*').eq('id', member.company_id).maybeSingle()
  );
  return { user, member, company };
}

export async function createCompany(name, displayName) {
  const sb = await getClient();
  return check(await sb.rpc('create_company', { p_name: name, p_display_name: displayName }));
}

export async function joinCompany(code, displayName) {
  const sb = await getClient();
  return check(await sb.rpc('join_company', { p_code: code, p_display_name: displayName }));
}

export async function leaveCompany(userId) {
  const sb = await getClient();
  await sb.from('entries').delete().eq('user_id', userId);
  check(await sb.from('members').delete().eq('user_id', userId));
}

export async function deleteCompany() {
  const sb = await getClient();
  check(await sb.rpc('delete_my_company'));
}

export async function updateCompany(companyId, patch) {
  const sb = await getClient();
  check(await sb.from('companies').update(patch).eq('id', companyId));
}

export async function listMembers(companyId) {
  const sb = await getClient();
  return check(
    await sb.from('members').select('*').eq('company_id', companyId).order('joined_at')
  );
}

export async function setMemberStatus(companyId, userId, status) {
  const sb = await getClient();
  check(
    await sb.from('members').update({ status }).eq('company_id', companyId).eq('user_id', userId)
  );
}

export async function removeMember(companyId, userId) {
  const sb = await getClient();
  check(await sb.from('members').delete().eq('company_id', companyId).eq('user_id', userId));
}

// --- KAYITLAR ---
// Kişisel not paylaşılmaz
const toWorkRow = (log) => {
  const { note, ...rest } = log;
  return rest;
};

// Çalışanın tüm kayıtlarını sunucuyla eşitler: yenileri/değişenleri yazar, silinenleri siler.
export async function pushEntries({ userId, companyId, workLogs, driveLogs }) {
  const sb = await getClient();
  const rows = [
    ...workLogs.map((l) => ({ kind: 'work', log: toWorkRow(l) })),
    ...driveLogs.map((l) => ({ kind: 'drive', log: l }))
  ]
    .filter(({ log }) => log && log.id && /^\d{4}-\d{2}-\d{2}$/.test(log.date || ''))
    .map(({ kind, log }) => ({
      user_id: userId,
      company_id: companyId,
      kind,
      local_id: Number(log.id),
      entry_date: log.date,
      data: log
    }));

  const existing = check(
    await sb.from('entries').select('kind, local_id, data').eq('user_id', userId)
  );
  const existingMap = new Map(existing.map((r) => [`${r.kind}:${r.local_id}`, r.data]));
  const changed = rows.filter(
    (r) => JSON.stringify(existingMap.get(`${r.kind}:${r.local_id}`)) !== JSON.stringify(r.data)
  );
  if (changed.length) {
    for (let i = 0; i < changed.length; i += 200) {
      check(await sb.from('entries').upsert(changed.slice(i, i + 200)));
    }
  }

  const current = new Set(rows.map((r) => `${r.kind}:${r.local_id}`));
  const removed = existing.filter((r) => !current.has(`${r.kind}:${r.local_id}`));
  for (const kind of ['work', 'drive']) {
    const ids = removed.filter((r) => r.kind === kind).map((r) => r.local_id);
    if (ids.length) {
      check(await sb.from('entries').delete().eq('user_id', userId).eq('kind', kind).in('local_id', ids));
    }
  }
  return { uploaded: changed.length, removed: removed.length };
}

// Çalışanın kendi kayıtlarının onay durumları
export async function myApprovals(userId) {
  const sb = await getClient();
  return check(
    await sb
      .from('entries')
      .select('kind, local_id, entry_date, approval, manager_note, data')
      .eq('user_id', userId)
      .neq('approval', 'approved')
      .order('entry_date', { ascending: false })
  );
}

// Yönetici: bir aydaki tüm kayıtlar ("2026-12")
export async function companyEntries(companyId, monthKey) {
  const sb = await getClient();
  const [y, m] = monthKey.split('-').map(Number);
  const from = `${monthKey}-01`;
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return check(
    await sb
      .from('entries')
      .select('*')
      .eq('company_id', companyId)
      .gte('entry_date', from)
      .lt('entry_date', next)
      .order('entry_date')
  );
}

export async function setApproval(entry, approval, note) {
  const sb = await getClient();
  check(
    await sb.rpc('set_entry_approval', {
      p_user: entry.user_id,
      p_kind: entry.kind,
      p_local_id: entry.local_id,
      p_approval: approval,
      p_note: note || ''
    })
  );
}
