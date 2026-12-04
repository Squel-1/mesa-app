// Aylık mesai raporunu PDF olarak üretir.
// jsPDF'in hazır yazı tipleri Türkçe (ğ, ş, ı) ve Kiril harflerini desteklemediği için
// Roboto (Apache 2.0 lisanslı) yazı tipi PDF'e gömülür. Kütüphane ve yazı tipi
// yalnızca PDF istendiğinde yüklenir, uygulamanın açılışını yavaşlatmaz.
import robotoRegularUrl from './assets/fonts/Roboto_400Regular.ttf?url';
import robotoBoldUrl from './assets/fonts/Roboto_700Bold.ttf?url';

const toBase64 = (buffer) => {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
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

/**
 * @returns {Promise<string>} PDF içeriği (base64, "data:" öneki olmadan)
 */
export async function buildWorkReportPdf({
  t,
  rows,
  totalText,
  periodLabel,
  userName,
  payText,
  accentHex,
  locale
}) {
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
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;

  // Başlık
  doc.setFillColor(...accent);
  doc.rect(0, 0, pageW, 3, 'F');
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(20, 20, 28);
  doc.text('MESA', margin, 16);
  doc.setFontSize(13);
  doc.text(t.reportHeader, margin, 24);

  doc.setFont('Roboto', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 100);
  const created = new Date().toLocaleString(locale);
  const infoLines = [
    `${t.pdfPeriod}: ${periodLabel}`,
    userName ? `${t.pdfEmployee}: ${userName}` : null,
    `${t.pdfCreatedAt}: ${created}`
  ].filter(Boolean);
  infoLines.forEach((line, i) => doc.text(line, pageW - margin, 14 + i * 5.5, { align: 'right' }));

  // Tablo
  autoTable(doc, {
    startY: 32,
    margin: { left: margin, right: margin },
    head: [t.csvHeaders],
    body: rows,
    foot: [[t.csvTotal, '', '', totalText, '', '']],
    styles: { font: 'Roboto', fontSize: 9, cellPadding: 2.2, textColor: [30, 30, 40] },
    headStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: accent, textColor: 255 },
    footStyles: { font: 'Roboto', fontStyle: 'bold', fillColor: [240, 240, 244], textColor: [20, 20, 28] },
    alternateRowStyles: { fillColor: [250, 250, 252] },
    columnStyles: { 3: { fontStyle: 'bold' } },
    showFoot: 'lastPage'
  });

  let y = doc.lastAutoTable.finalY + 8;

  // Özet
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(20, 20, 28);
  doc.text(`${t.reportTotalOvertime}: ${totalText}`, margin, y);
  if (payText) {
    y += 6;
    doc.text(`${t.pdfEstimatedPay}: ${payText}`, margin, y);
  }

  // İmza alanları
  const signY = Math.max(y + 22, Math.min(pageH - 22, y + 30));
  if (signY > pageH - 12) {
    doc.addPage();
  }
  const sy = signY > pageH - 12 ? 40 : signY;
  const boxW = 80;
  doc.setDrawColor(150, 150, 160);
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 100);
  doc.line(margin, sy, margin + boxW, sy);
  doc.text(`${t.pdfEmployee} – ${t.pdfSignature}`, margin, sy + 5);
  doc.line(pageW - margin - boxW, sy, pageW - margin, sy);
  doc.text(`${t.pdfApprover} – ${t.pdfSignature}`, pageW - margin - boxW, sy + 5);

  return doc.output('datauristring').split(',')[1];
}
