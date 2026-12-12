// Ekip modu durumu ve otomatik eşitleme.
// Çalışan onaylı üyeyse ek mesai ve sürüş kayıtları her değişiklikten kısa süre sonra
// ve uygulama öne geldiğinde şirkete gönderilir.
import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { isTeamConfigured, loadMembership, pushEntries, errorText } from './teamApi.js';

const SYNC_DELAY_MS = 2500;

export function useTeam({ workLogs, driveLogs, settings, updateSettings }) {
  const configured = isTeamConfigured();
  const [membership, setMembership] = useState(null); // { user, member, company } | null
  const [loading, setLoading] = useState(configured);
  const [sync, setSync] = useState({ busy: false, at: null, error: '' });

  const refresh = useCallback(async () => {
    if (!configured) return null;
    try {
      const m = await loadMembership();
      setMembership(m);
      return m;
    } catch (err) {
      setSync((s) => ({ ...s, error: errorText(err) }));
      return null;
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const active = membership?.member?.status === 'active' && membership?.company;

  // Yöneticinin belirlediği çalışma saatlerini uygula
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  useEffect(() => {
    const ws = active ? membership.company.work_settings : null;
    if (!ws) return;
    const cur = settingsRef.current;
    const next = { ...cur };
    let changed = false;
    ['normalStart', 'normalEnd', 'workDays'].forEach((k) => {
      if (ws[k] !== undefined && JSON.stringify(cur[k]) !== JSON.stringify(ws[k])) {
        next[k] = ws[k];
        changed = true;
      }
    });
    if (changed) updateSettings(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, membership?.company?.work_settings]);

  // Kayıtları gönder
  const dataRef = useRef({ workLogs, driveLogs });
  dataRef.current = { workLogs, driveLogs };
  const syncNow = useCallback(async () => {
    if (!active) return;
    setSync((s) => ({ ...s, busy: true }));
    try {
      await pushEntries({
        userId: membership.user.id,
        companyId: membership.company.id,
        ...dataRef.current
      });
      setSync({ busy: false, at: new Date(), error: '' });
    } catch (err) {
      setSync((s) => ({ ...s, busy: false, error: errorText(err) }));
    }
  }, [active, membership]);

  useEffect(() => {
    if (!active) return undefined;
    const timer = setTimeout(syncNow, SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [active, workLogs, driveLogs, syncNow]);

  // Uygulama öne gelince üyeliği yenile (onaylanmış olabilir) ve eşitle
  useEffect(() => {
    if (!configured) return undefined;
    let handle;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) refresh();
    })
      .then((h) => {
        handle = h;
      })
      .catch(() => {});
    return () => handle?.remove();
  }, [configured, refresh]);

  return { configured, loading, membership, setMembership, refresh, active: Boolean(active), sync, syncNow };
}
