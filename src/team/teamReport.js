// Yönetici için toplu ekip raporu: PDF ve Excel (CSV).
import robotoRegularUrl from '../assets/fonts/Roboto_400Regular.ttf?url';
import robotoBoldUrl from '../assets/fonts/Roboto_700Bold.ttf?url';

const toBase64 = (buffer) => {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
};
const loadFont = async (url) => toBase64(await (await fetch(url)).arrayBuffer());

const hexToRgb = (hex) => {
  const h = (hex || '#ff2a5f').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const fmtMinutes = (mins) => {
  const m = Math.round(mins || 0);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} dk`;
  if (r === 0) return `${h} sa`;
  return `${h} sa ${r} dk`;
};

const fmtKm = (km) => (km >= 10 ? Math.round(km) : Math.round(km * 10) / 10);

const APPROVAL_TEXT = { pending: 'Bekliyor', approved: 'Onaylandı', needs_fix: 'Düzeltme istendi' };

// Kişi bazında özet
export function summarize(members, entries) {
  return members.map((m) => {
    const mine = entries.filter((e) => e.user_id === m.user_id);
    const work = mine.filter((e) => e.kind === 'work');
    const drive = mine.filter((e) => e.kind === 'drive');
    return {
      member: m,
      work,
      drive,
      overtime: work.reduce((a, e) => a + (Number(e.data.overtimeMinutes) || 0), 0),
      workDays: new Set(work.map((e) => e.entry_date)).size,
      driveMinutes: drive.reduce((a, e) => a + (Number(e.data.netDriveMinutes) || 0), 0),
      km: drive.reduce((a, e) => a + (typeof e.data.distanceKm === 'number' ? e.data.distanceKm : 0), 0)
    };
  });
}

const workRow = (name, e) => [
  name,
  e.entry_date,
  e.data.site || '',
  `${e.data.startTime || ''}-${e.data.endTime || ''}`,
  fmtMinutes(e.data.overtimeMinutes),
  APPROVAL_TEXT[e.approval] || ''
];

const driveRow = (name, e) => [
  name,
  e.entry_date,
  e.data.vehicle || '',
  `${e.data.pointA || ''} → ${e.data.pointB || ''}`,
  `${e.data.startTime || ''}-${e.data.endTime || ''}`,
  fmtMinutes(e.data.netDriveMinutes),
  typeof e.data.distanceKm === 'number' ? `${fmtKm(e.data.distanceKm)} km` : '-'
];

export async function buildTeamPdf({ companyName, periodLabel, summary, accentHex, showApproval }) {
  const [{ jsPDF }, { default: autoTable }, regular, bold] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    loadFont(robotoRegularUrl),
    loadFont(robotoBoldUrl)
  ]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.addFileToVFS('Roboto-Regular.ttf', regular);
  doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
  doc.addFileToVFS('Roboto-Bold.ttf', bold);
  doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');

  const accent = hexToRgb(accentHex);
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const table = (opts) =>
    autoTable(doc, {
      margin: { left: margin, right: margin },
      styles: { font: 'Roboto', fontSize: 9, cellPadding: 2, textColor: [30, 30, 40] },
      headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: accent, textColor: 255 },
      alternateRowStyles: { fillColor: [250, 250, 252] },
      ...opts
    });

  doc.setFillColor(...accent);
  doc.rect(0, 0, pageW, 3, 'F');
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(20, 20, 28);
  doc.text('MESA', margin, 16);
  doc.setFontSize(13);
  doc.text(`${companyName} · Ekip Raporu`, margin, 24);
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 100);
  doc.text(`Dönem: ${periodLabel}`, pageW - margin, 14, { align: 'right' });
  doc.text(`Oluşturulma: ${new Date().toLocaleString('tr-TR')}`, pageW - margin, 19.5, { align: 'right' });

  // Özet
  table({
    startY: 32,
    head: [['Çalışan', 'Çalışılan gün', 'Ek mesai', 'Sürüş sayısı', 'Sürüş süresi', 'Toplam km']],
    body: summary.map((s) => [
      s.member.display_name || '-',
      String(s.workDays),
      fmtMinutes(s.overtime),
      String(s.drive.length),
      fmtMinutes(s.driveMinutes),
      `${fmtKm(s.km)} km`
    ]),
    columnStyles: { 2: { fontStyle: 'bold' } }
  });

  const workBody = summary.flatMap((s) => s.work.map((e) => workRow(s.member.display_name || '-', e)));
  if (workBody.length) {
    doc.addPage();
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 20, 28);
    doc.text('Ek mesai kayıtları', margin, 14);
    const head = ['Çalışan', 'Tarih', 'Yer', 'Saat', 'Ek mesai'];
    if (showApproval) head.push('Onay');
    table({
      startY: 19,
      head: [head],
      body: showApproval ? workBody : workBody.map((r) => r.slice(0, 5))
    });
  }

  const driveBody = summary.flatMap((s) => s.drive.map((e) => driveRow(s.member.display_name || '-', e)));
  if (driveBody.length) {
    doc.addPage();
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 20, 28);
    doc.text('Sürüş kayıtları', margin, 14);
    table({
      startY: 19,
      head: [['Çalışan', 'Tarih', 'Araç', 'Güzergah', 'Saat', 'Süre', 'Mesafe']],
      body: driveBody
    });
  }

  return doc.output('datauristring').split(',')[1];
}

// Excel'in Türkçe karakterleri doğru açması için BOM + noktalı virgül
export function buildTeamCsv({ summary, showApproval }) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [];
  lines.push(['ÖZET'].join(';'));
  lines.push(['Çalışan', 'Çalışılan gün', 'Ek mesai (dk)', 'Ek mesai', 'Sürüş sayısı', 'Sürüş (dk)', 'Toplam km'].join(';'));
  summary.forEach((s) =>
    lines.push(
      [s.member.display_name, s.workDays, s.overtime, fmtMinutes(s.overtime), s.drive.length, s.driveMinutes, fmtKm(s.km)]
        .map(esc)
        .join(';')
    )
  );
  lines.push('');
  lines.push('EK MESAİ');
  lines.push(['Çalışan', 'Tarih', 'Yer', 'Saat', 'Ek mesai', ...(showApproval ? ['Onay'] : [])].join(';'));
  summary.forEach((s) =>
    s.work.forEach((e) => {
      const r = workRow(s.member.display_name, e);
      lines.push((showApproval ? r : r.slice(0, 5)).map(esc).join(';'));
    })
  );
  lines.push('');
  lines.push('SÜRÜŞLER');
  lines.push(['Çalışan', 'Tarih', 'Araç', 'Güzergah', 'Saat', 'Süre', 'Mesafe'].join(';'));
  summary.forEach((s) => s.drive.forEach((e) => lines.push(driveRow(s.member.display_name, e).map(esc).join(';'))));
  const text = '﻿' + lines.join('\r\n');
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
