// Ekip modu ekranı: giriş, şirket kurma/katılma, çalışan durumu ve yönetici paneli.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X, Users, LogOut, RefreshCw, Check, Copy, Trash2, ChevronDown, ChevronUp,
  FileText, FileSpreadsheet, AlertTriangle, Building2, CheckCircle2, Clock
} from 'lucide-react';
import * as api from './teamApi.js';
import { summarize, buildTeamPdf, buildTeamCsv, fmtMinutes } from './teamReport.js';
import { toLocalDateStr } from '../localDate.js';

const DAY_NAMES = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

export default function TeamScreen({ team, settings, ui, showToast, shareGeneratedFile, onClose }) {
  const { isDark, neon, bgCard, textMuted, inputBaseClass, neonCardStyle } = ui;
  const { membership, refresh, setMembership } = team;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = useCallback(async (fn, okMsg) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      if (okMsg) showToast(okMsg);
    } catch (err) {
      setError(api.errorText(err));
    } finally {
      setBusy(false);
    }
  }, [showToast]);

  const card = `${bgCard} p-4 rounded-2xl border space-y-3`;
  const btn = 'h-11 rounded-xl text-xs font-bold transition active:scale-95 disabled:opacity-50';
  const primaryBtn = `${btn} w-full text-white`;
  const ghostBtn = `${btn} w-full border ${isDark ? 'border-slate-700 text-slate-200' : 'border-slate-300 text-slate-700'}`;
  const p = { ui, card, btn, primaryBtn, ghostBtn, busy, run, settings, showToast, shareGeneratedFile, team };

  let body;
  if (!team.configured) {
    body = (
      <div style={neonCardStyle} className={card}>
        <p className="text-sm font-bold">Ekip modu henüz ayarlanmadı</p>
        <p className={`text-xs ${textMuted}`}>
          Supabase anahtarları (.env) eklenmeden ekip modu çalışmaz.
        </p>
      </div>
    );
  } else if (team.loading) {
    body = <p className={`text-xs ${textMuted}`}>Yükleniyor…</p>;
  } else if (!membership?.user) {
    body = <AuthView {...p} onDone={refresh} />;
  } else if (!membership.member) {
    body = <SetupView {...p} onDone={refresh} />;
  } else if (membership.member.status === 'pending') {
    body = (
      <div style={neonCardStyle} className={card}>
        <div className="flex items-center gap-2">
          <Clock size={16} style={{ color: neon }} />
          <p className="text-sm font-bold">{membership.company?.name}</p>
        </div>
        <p className={`text-xs ${textMuted}`}>
          Katılma isteğin gönderildi. Yönetici onaylayınca kayıtların otomatik paylaşılmaya başlar.
        </p>
        <button disabled={busy} onClick={() => run(refresh)} className={ghostBtn}>Durumu yenile</button>
        <LeaveButton {...p} />
      </div>
    );
  } else if (membership.member.role === 'owner') {
    body = <ManagerView {...p} />;
  } else {
    body = <MemberView {...p} />;
  }

  return (
    <div className={`fixed inset-0 z-50 overflow-y-auto ${isDark ? 'bg-[#0b0d12] text-slate-100' : 'bg-slate-100 text-slate-900'}`}>
      <div className="max-w-md mx-auto px-4 pb-16" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}>
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-lg font-black flex items-center gap-2">
            <Users size={20} style={{ color: neon }} /> Ekip
          </h1>
          <button onClick={onClose} className={`h-9 w-9 rounded-full border flex items-center justify-center ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
            <X size={18} />
          </button>
        </div>
        {error && (
          <div className="mb-3 rounded-xl border border-red-500/50 bg-red-500/10 p-3 text-xs font-semibold text-red-400 flex gap-2">
            <AlertTriangle size={14} className="shrink-0" /> {error}
          </div>
        )}
        <div className="space-y-4">
          {body}
          {membership?.user && (
            <div className={`text-[11px] ${textMuted} flex items-center justify-between`}>
              <span className="truncate">{membership.user.email}</span>
              <button
                disabled={busy}
                onClick={() => run(async () => { await api.signOut(); setMembership({ user: null }); }, 'Çıkış yapıldı')}
                className="flex items-center gap-1 font-bold"
              >
                <LogOut size={12} /> Çıkış yap
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- GİRİŞ ---
function AuthView({ ui, card, primaryBtn, ghostBtn, busy, run, onDone }) {
  const { neon, textMuted, inputBaseClass, neonCardStyle } = ui;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const valid = email.includes('@') && password.length >= 6;
  return (
    <div style={neonCardStyle} className={card}>
      <p className="text-sm font-bold">Ekibe bağlan</p>
      <p className={`text-xs ${textMuted}`}>
        Yönetici şirketini kurar, çalışanlar davet koduyla katılır. Önce bir hesapla giriş yap.
      </p>
      <input type="email" autoCapitalize="none" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} className={inputBaseClass} />
      <input type="password" placeholder="Şifre (en az 6 karakter)" value={password} onChange={(e) => setPassword(e.target.value)} className={inputBaseClass} />
      <button disabled={busy || !valid} style={{ backgroundColor: neon }} className={primaryBtn}
        onClick={() => run(async () => { await api.signIn(email, password); await onDone(); })}>
        Giriş yap
      </button>
      <button disabled={busy || !valid} className={ghostBtn}
        onClick={() => run(async () => { await api.signUp(email, password); await onDone(); }, 'Hesap oluşturuldu')}>
        Yeni hesap oluştur
      </button>
    </div>
  );
}

// --- ŞİRKET KUR / KATIL ---
function SetupView({ ui, card, primaryBtn, ghostBtn, busy, run, settings, onDone }) {
  const { neon, textMuted, inputBaseClass, neonCardStyle } = ui;
  const [name, setName] = useState(settings.userName || '');
  const [companyName, setCompanyName] = useState('');
  const [code, setCode] = useState('');
  return (
    <>
      <div style={neonCardStyle} className={card}>
        <label className={`block text-[11px] font-semibold ${textMuted}`}>Ekipte görünecek adın</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ad Soyad" className={inputBaseClass} />
      </div>
      <div style={neonCardStyle} className={card}>
        <p className="text-sm font-bold">Ekibe katıl</p>
        <p className={`text-xs ${textMuted}`}>Yöneticinden aldığın 6 haneli kodu gir.</p>
        <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder="Davet kodu" className={`${inputBaseClass} tracking-[0.4em] text-center text-base`} />
        <button disabled={busy || code.length !== 6 || !name.trim()} style={{ backgroundColor: neon }} className={primaryBtn}
          onClick={() => run(async () => { await api.joinCompany(code, name); await onDone(); }, 'Katılma isteği gönderildi')}>
          Katıl
        </button>
      </div>
      <div style={neonCardStyle} className={card}>
        <p className="text-sm font-bold flex items-center gap-2"><Building2 size={15} style={{ color: neon }} /> Şirket kur (yönetici)</p>
        <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Şirket adı" className={inputBaseClass} />
        <button disabled={busy || !companyName.trim() || !name.trim()} className={ghostBtn}
          onClick={() => run(async () => { await api.createCompany(companyName, name); await onDone(); }, 'Şirket kuruldu')}>
          Şirketi kur
        </button>
      </div>
    </>
  );
}

function LeaveButton({ ui, ghostBtn, busy, run, team }) {
  const [confirm, setConfirm] = useState(false);
  const isOwner = team.membership?.member?.role === 'owner';
  const label = isOwner ? 'Şirketi sil' : 'Ekipten ayrıl';
  return confirm ? (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-red-400">
        {isOwner
          ? 'Şirket, tüm üyelikler ve paylaşılan kayıtlar silinecek. Telefonlardaki kayıtlar kalır.'
          : 'Paylaşılan kayıtların şirketten silinir. Telefonundaki kayıtlar kalır.'}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button className={ghostBtn} onClick={() => setConfirm(false)}>Vazgeç</button>
        <button disabled={busy} className={`${ghostBtn} !border-red-500 !text-red-400`}
          onClick={() => run(async () => {
            if (isOwner) await api.deleteCompany();
            else await api.leaveCompany(team.membership.user.id);
            await team.refresh();
          }, isOwner ? 'Şirket silindi' : 'Ekipten ayrıldın')}>
          {label}
        </button>
      </div>
    </div>
  ) : (
    <button className={`${ghostBtn} !text-red-400`} onClick={() => setConfirm(true)}>{label}</button>
  );
}

function SyncCard(p) {
  const { ui, card, ghostBtn, team } = p;
  const { neon, textMuted, neonCardStyle } = ui;
  const { sync, membership } = team;
  const ws = membership.company.work_settings;
  return (
    <div style={neonCardStyle} className={card}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold flex items-center gap-2"><Building2 size={15} style={{ color: neon }} /> {membership.company.name}</p>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: neon }}>
          {membership.member.role === 'owner' ? 'Yönetici' : 'Çalışan'}
        </span>
      </div>
      <p className={`text-xs ${textMuted}`}>
        Ek mesai ve sürüş kayıtların şirketle otomatik paylaşılır. Kişisel notların paylaşılmaz.
      </p>
      {ws && (
        <p className={`text-xs ${textMuted}`}>
          Çalışma saatlerin yönetici tarafından belirleniyor: <strong>{ws.normalStart}-{ws.normalEnd}</strong>
        </p>
      )}
      <div className={`text-[11px] ${sync.error ? 'text-red-400' : textMuted}`}>
        {sync.busy ? 'Gönderiliyor…' : sync.error ? `Gönderilemedi: ${sync.error}` : sync.at ? `Son gönderim: ${sync.at.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}` : 'Henüz gönderilmedi'}
      </div>
      <button disabled={sync.busy} className={ghostBtn} onClick={team.syncNow}>
        <span className="inline-flex items-center gap-1.5"><RefreshCw size={13} /> Şimdi gönder</span>
      </button>
    </div>
  );
}

// --- ÇALIŞAN ---
function MemberView(p) {
  const { ui, card, team } = p;
  const { neon, textMuted, neonCardStyle } = ui;
  const [items, setItems] = useState([]);
  const requireApproval = team.membership.company.require_approval;
  useEffect(() => {
    if (!requireApproval) return;
    api.myApprovals(team.membership.user.id).then(setItems).catch(() => {});
  }, [requireApproval, team.membership, team.sync.at]);
  const fixes = items.filter((i) => i.approval === 'needs_fix');
  const pending = items.filter((i) => i.approval === 'pending');
  return (
    <>
      <SyncCard {...p} />
      {requireApproval && (
        <div style={neonCardStyle} className={card}>
          <p className="text-sm font-bold">Onay durumu</p>
          <p className={`text-xs ${textMuted}`}>{pending.length} kayıt onay bekliyor.</p>
          {fixes.length === 0 ? (
            <p className={`text-xs ${textMuted}`}>Düzeltme istenen kayıt yok.</p>
          ) : (
            fixes.map((f) => (
              <div key={`${f.kind}:${f.local_id}`} className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-xs space-y-1">
                <p className="font-bold text-amber-400">
                  Düzeltme istendi · {f.entry_date} · {f.kind === 'work' ? `Ek mesai ${f.data.startTime}-${f.data.endTime}` : `Sürüş ${f.data.vehicle || ''}`}
                </p>
                {f.manager_note && <p>Yönetici notu: {f.manager_note}</p>}
                <p className={textMuted}>Kaydı düzeltince yeniden onaya gider.</p>
              </div>
            ))
          )}
        </div>
      )}
      <div style={neonCardStyle} className={card}><LeaveButton {...p} /></div>
    </>
  );
}

// --- YÖNETİCİ ---
function ManagerView(p) {
  const { ui, team } = p;
  const { neon, isDark } = ui;
  const [tab, setTab] = useState('report');
  const [members, setMembers] = useState([]);
  const companyId = team.membership.company.id;
  const loadMembers = useCallback(() => api.listMembers(companyId).then(setMembers).catch(() => {}), [companyId]);
  useEffect(() => { loadMembers(); }, [loadMembers]);
  const pendingCount = members.filter((m) => m.status === 'pending').length;

  return (
    <>
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { id: 'report', label: 'Rapor' },
          { id: 'members', label: pendingCount ? `Ekip (${pendingCount})` : 'Ekip' },
          { id: 'settings', label: 'Ayarlar' }
        ].map((x) => (
          <button key={x.id} onClick={() => setTab(x.id)}
            style={tab === x.id ? { backgroundColor: neon, borderColor: neon, color: '#fff' } : {}}
            className={`h-10 rounded-xl border text-xs font-bold ${tab === x.id ? '' : isDark ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-600'}`}>
            {x.label}
          </button>
        ))}
      </div>
      {tab === 'report' && <ReportTab {...p} members={members.filter((m) => m.status === 'active')} />}
      {tab === 'members' && <MembersTab {...p} members={members} reload={loadMembers} />}
      {tab === 'settings' && <CompanySettingsTab {...p} />}
    </>
  );
}

function MembersTab({ ui, card, ghostBtn, busy, run, team, members, reload, showToast }) {
  const { neon, textMuted, neonCardStyle, isDark } = ui;
  const company = team.membership.company;
  const copyCode = async () => {
    const text = `MESA ekibimize katıl. Uygulamada Ayarlar > Ekip bölümüne bu kodu gir: ${company.invite_code}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); showToast('Kod kopyalandı'); }
    } catch { /* paylaşım iptal */ }
  };
  return (
    <>
      <div style={neonCardStyle} className={card}>
        <p className={`text-[11px] font-semibold ${textMuted}`}>Davet kodu</p>
        <p className="text-3xl font-black tracking-[0.3em] text-center" style={{ color: neon }}>{company.invite_code}</p>
        <button onClick={copyCode} className={ghostBtn}><span className="inline-flex items-center gap-1.5"><Copy size={13} /> Kodu paylaş</span></button>
      </div>
      <div style={neonCardStyle} className={card}>
        <p className="text-sm font-bold">Üyeler ({members.length})</p>
        {members.map((m) => (
          <div key={m.user_id} className={`flex items-center justify-between gap-2 py-2 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">{m.display_name || 'İsimsiz'}</p>
              <p className={`text-[10px] ${textMuted}`}>
                {m.role === 'owner' ? 'Yönetici' : m.status === 'pending' ? 'Onay bekliyor' : 'Çalışan'}
              </p>
            </div>
            {m.role !== 'owner' && (
              <div className="flex gap-1.5 shrink-0">
                {m.status === 'pending' && (
                  <button disabled={busy} title="Onayla" style={{ backgroundColor: neon }}
                    className="h-8 px-3 rounded-lg text-white text-[11px] font-bold flex items-center gap-1"
                    onClick={() => run(async () => { await api.setMemberStatus(company.id, m.user_id, 'active'); await reload(); }, 'Üye onaylandı')}>
                    <Check size={13} /> Onayla
                  </button>
                )}
                <button disabled={busy} title="Çıkar"
                  className="h-8 w-8 rounded-lg border border-red-500/60 text-red-400 flex items-center justify-center"
                  onClick={() => run(async () => { await api.removeMember(company.id, m.user_id); await reload(); }, 'Üye çıkarıldı')}>
                  <Trash2 size={13} />
                </button>
              </div>
            )}
          </div>
        ))}
        <button onClick={reload} className={`text-[11px] font-bold ${textMuted} flex items-center gap-1`}><RefreshCw size={11} /> Yenile</button>
      </div>
    </>
  );
}

function ReportTab({ ui, card, ghostBtn, busy, run, team, members, shareGeneratedFile }) {
  const { neon, textMuted, neonCardStyle, inputBaseClass, isDark } = ui;
  const company = team.membership.company;
  const [month, setMonth] = useState(toLocalDateStr().slice(0, 7));
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setEntries(await api.companyEntries(company.id, month)); } catch { /* hata gösterme */ }
    setLoading(false);
  }, [company.id, month]);
  useEffect(() => { load(); }, [load]);

  const summary = useMemo(() => summarize(members, entries), [members, entries]);
  const totalOt = summary.reduce((a, s) => a + s.overtime, 0);
  const periodLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
  const fileBase = `MESA-Ekip-${month}`;

  const decide = (e, approval) => {
    let note = '';
    if (approval === 'needs_fix') {
      note = window.prompt('Çalışana not (isteğe bağlı):', '') ?? null;
      if (note === null) return;
    }
    run(async () => { await api.setApproval(e, approval, note); await load(); });
  };

  const badge = (a) =>
    a === 'approved' ? <span className="text-green-400 font-bold">Onaylı</span>
      : a === 'needs_fix' ? <span className="text-amber-400 font-bold">Düzeltme</span>
        : <span className={`${textMuted} font-bold`}>Bekliyor</span>;

  return (
    <>
      <div style={neonCardStyle} className={card}>
        <div className="flex items-center gap-2">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={inputBaseClass} />
          <button onClick={load} className={`h-11 w-11 shrink-0 rounded-xl border flex items-center justify-center ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
        <p className="text-xs">Ekip toplam ek mesai: <strong style={{ color: neon }}>{fmtMinutes(totalOt)}</strong></p>
        <div className="grid grid-cols-2 gap-2">
          <button disabled={busy || !entries.length} className={ghostBtn}
            onClick={() => run(async () => {
              const base64 = await buildTeamPdf({ companyName: company.name, periodLabel, summary, accentHex: neon, showApproval: company.require_approval });
              await shareGeneratedFile({ fileName: `${fileBase}.pdf`, base64, mime: 'application/pdf' });
            })}>
            <span className="inline-flex items-center gap-1.5"><FileText size={13} /> PDF</span>
          </button>
          <button disabled={busy || !entries.length} className={ghostBtn}
            onClick={() => run(async () => {
              const base64 = buildTeamCsv({ summary, showApproval: company.require_approval });
              await shareGeneratedFile({ fileName: `${fileBase}.csv`, base64, mime: 'text/csv' });
            })}>
            <span className="inline-flex items-center gap-1.5"><FileSpreadsheet size={13} /> Excel</span>
          </button>
        </div>
      </div>

      {summary.length === 0 && <p className={`text-xs ${textMuted}`}>Henüz onaylı üye yok. Ekip sekmesinden davet kodunu paylaş.</p>}
      {summary.map((s) => {
        const isOpen = open === s.member.user_id;
        const list = [...s.work, ...s.drive].sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1));
        const waiting = s.work.filter((e) => e.approval === 'pending').length;
        return (
          <div key={s.member.user_id} style={neonCardStyle} className={card}>
            <button className="w-full flex items-center justify-between text-left" onClick={() => setOpen(isOpen ? null : s.member.user_id)}>
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{s.member.display_name || 'İsimsiz'}</p>
                <p className={`text-[11px] ${textMuted}`}>
                  {s.workDays} gün · {s.drive.length} sürüş · {Math.round(s.km)} km
                  {company.require_approval && waiting ? ` · ${waiting} onay bekliyor` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm font-black" style={{ color: neon }}>{fmtMinutes(s.overtime)}</span>
                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </div>
            </button>
            {isOpen && (
              <div className="space-y-2">
                {list.length === 0 && <p className={`text-xs ${textMuted}`}>Bu ay kayıt yok.</p>}
                {list.map((e) => (
                  <div key={`${e.kind}:${e.local_id}`} className={`rounded-xl border p-2.5 text-[11px] space-y-1 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    <div className="flex justify-between gap-2">
                      <span className="font-bold">
                        {e.entry_date} · {e.kind === 'work' ? (e.data.site || 'Ek mesai') : `Sürüş · ${e.data.vehicle || ''}`}
                      </span>
                      {e.kind === 'work' && company.require_approval && badge(e.approval)}
                    </div>
                    {e.kind === 'work' ? (
                      <p className={textMuted}>{e.data.startTime}-{e.data.endTime} · Ek mesai <strong style={{ color: neon }}>{fmtMinutes(e.data.overtimeMinutes)}</strong></p>
                    ) : (
                      <p className={textMuted}>
                        {e.data.pointA || '?'} → {e.data.pointB || '?'} · {e.data.startTime}-{e.data.endTime} · {fmtMinutes(e.data.netDriveMinutes)}
                        {typeof e.data.distanceKm === 'number' ? ` · ${e.data.distanceKm} km` : ''}
                      </p>
                    )}
                    {e.manager_note && <p className="text-amber-400">Not: {e.manager_note}</p>}
                    {e.kind === 'work' && company.require_approval && (
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <button disabled={busy || e.approval === 'approved'} onClick={() => decide(e, 'approved')}
                          className="h-8 rounded-lg border border-green-500/60 text-green-400 font-bold flex items-center justify-center gap-1 disabled:opacity-40">
                          <CheckCircle2 size={12} /> Onayla
                        </button>
                        <button disabled={busy} onClick={() => decide(e, 'needs_fix')}
                          className="h-8 rounded-lg border border-amber-500/60 text-amber-400 font-bold flex items-center justify-center gap-1">
                          <AlertTriangle size={12} /> Düzeltme iste
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

function CompanySettingsTab(p) {
  const { ui, card, primaryBtn, busy, run, team } = p;
  const { neon, textMuted, neonCardStyle, inputBaseClass, isDark } = ui;
  const company = team.membership.company;
  const ws = company.work_settings;
  const [useCommon, setUseCommon] = useState(Boolean(ws));
  const [start, setStart] = useState(ws?.normalStart || p.settings.normalStart);
  const [end, setEnd] = useState(ws?.normalEnd || p.settings.normalEnd);
  const [days, setDays] = useState(ws?.workDays || p.settings.workDays || [1, 2, 3, 4, 5, 6]);
  const [approval, setApproval] = useState(Boolean(company.require_approval));

  const Toggle = ({ on, onClick, label }) => (
    <button type="button" onClick={onClick} className="w-full flex items-center justify-between gap-3 text-left">
      <span className="text-xs font-semibold">{label}</span>
      <span style={{ backgroundColor: on ? neon : undefined }}
        className={`relative w-11 h-6 rounded-full transition shrink-0 ${on ? '' : isDark ? 'bg-slate-700' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  );

  const save = () =>
    run(async () => {
      await api.updateCompany(company.id, {
        work_settings: useCommon ? { normalStart: start, normalEnd: end, workDays: days } : null,
        require_approval: approval
      });
      await team.refresh();
    }, 'Ekip ayarları kaydedildi');

  return (
    <>
      <SyncCard {...p} />
      <div style={neonCardStyle} className={card}>
        <Toggle on={useCommon} onClick={() => setUseCommon(!useCommon)} label="Çalışma saatlerini herkes için ben belirleyeyim" />
        {useCommon && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={inputBaseClass} />
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={inputBaseClass} />
            </div>
            <div className="grid grid-cols-7 gap-1">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const on = days.includes(d);
                return (
                  <button key={d} type="button" onClick={() => setDays(on ? days.filter((x) => x !== d) : [...days, d].sort())}
                    style={on ? { backgroundColor: neon, borderColor: neon, color: '#fff' } : {}}
                    className={`h-9 rounded-lg border text-[11px] font-bold ${on ? '' : isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                    {DAY_NAMES[d]}
                  </button>
                );
              })}
            </div>
            <p className={`text-[11px] ${textMuted}`}>Çalışanların telefonundaki çalışma saatleri ve günleri buna göre ayarlanır.</p>
          </>
        )}
        <div className={`pt-3 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          <Toggle on={approval} onClick={() => setApproval(!approval)} label="Ek mesaileri ben onaylayayım" />
        </div>
        <button disabled={busy} style={{ backgroundColor: neon }} className={primaryBtn} onClick={save}>Kaydet</button>
      </div>
      <div style={neonCardStyle} className={card}><LeaveButton {...p} /></div>
    </>
  );
}
