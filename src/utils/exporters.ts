import { sanitizeSpreadsheetCell } from './security';

export interface ExportTableConfig {
  reportCode: string;
  title: string;
  subtitle?: string;
  companyName: string;
  companyAddress?: string;
  companyContact?: string;
  orientation?: 'portrait' | 'landscape';
  columns: Array<{ header: string; key: string; align?: 'left' | 'right' }>;
  rows: Array<Record<string, string | number>>;
  footerSummary?: Array<{ label: string; value: string }>;
}

export async function downloadExcelReport(config: ExportTableConfig) {
  const ExcelJSMod = await import('exceljs');
  const ExcelJS = ExcelJSMod.default || ExcelJSMod;

  const wb = new ExcelJS.Workbook();
  wb.creator = 'BOQ WIZ';
  wb.created = new Date();
  const ws = wb.addWorksheet(config.title.slice(0, 28) || 'Report');

  // Header block (sanitized against spreadsheet formula injection)
  ws.addRow([sanitizeSpreadsheetCell(config.companyName)]);
  ws.getRow(1).font = { size: 15, bold: true, color: { argb: 'FF0F172A' } };
  if (config.companyAddress) {
    ws.addRow([sanitizeSpreadsheetCell(config.companyAddress)]);
  }
  ws.addRow([
    sanitizeSpreadsheetCell(
      `${config.title}  |  Report ID: ${config.reportCode}  |  Generated: ${new Date().toLocaleDateString('en-BD')}`
    ),
  ]);
  ws.getRow(ws.rowCount).font = { size: 11, bold: true, color: { argb: 'FF2563EB' } };
  if (config.subtitle) {
    ws.addRow([sanitizeSpreadsheetCell(config.subtitle)]);
  }
  ws.addRow([]);

  // Table header
  const headerRow = ws.addRow(config.columns.map((c) => sanitizeSpreadsheetCell(c.header)));
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };

  // Data rows
  for (const r of config.rows) {
    const dataRow = ws.addRow(config.columns.map((c) => sanitizeSpreadsheetCell(r[c.key] ?? '')));
    config.columns.forEach((c, idx) => {
      if (c.align === 'right') {
        dataRow.getCell(idx + 1).alignment = { horizontal: 'right' };
      }
    });
  }

  if (config.footerSummary && config.footerSummary.length > 0) {
    ws.addRow([]);
    for (const f of config.footerSummary) {
      const sRow = ws.addRow([sanitizeSpreadsheetCell(f.label), sanitizeSpreadsheetCell(f.value)]);
      sRow.font = { bold: true };
    }
  }

  ws.columns.forEach((col) => {
    col.width = 20;
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${config.reportCode}_${config.title.replace(/[^a-zA-Z0-9]+/g, '_')}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function downloadPdfReport(config: ExportTableConfig) {
  const [{ jsPDF }, autoTableMod] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const autoTable = autoTableMod.default || autoTableMod;

  const doc = new jsPDF({
    orientation: config.orientation || 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Letterhead
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 64, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(config.companyName, 36, 28);
  doc.setFontSize(9);
  doc.text(config.companyAddress || 'Dhaka, Bangladesh', 36, 44);
  doc.text(`Report ID: ${config.reportCode}`, pageWidth - 36, 28, { align: 'right' });
  doc.text(`Date: ${new Date().toLocaleDateString('en-GB')}`, pageWidth - 36, 44, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text(config.title, 36, 88);
  if (config.subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(config.subtitle, 36, 104);
  }

  const startY = config.subtitle ? 118 : 104;

  // Replace unicode Taka symbol with BDT in PDF standard font to avoid glyph fallback boxes
  const cleanText = (v: unknown) => String(v ?? '').replace(/৳/g, 'BDT ');

  autoTable(doc, {
    startY,
    head: [config.columns.map((c) => c.header)],
    body: config.rows.map((r) => config.columns.map((c) => cleanText(r[c.key]))),
    styles: { fontSize: 8.5, cellPadding: 5, textColor: [15, 23, 42] },
    headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: Object.fromEntries(
      config.columns.map((c, idx) => [idx, { halign: c.align === 'right' ? 'right' : 'left' }])
    ),
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `BOQ WIZ · ${config.companyName} · Page ${data.pageNumber} of ${pageCount}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 18,
        { align: 'center' }
      );
    },
  });

  if (config.footerSummary && config.footerSummary.length > 0) {
    const finalY = ((doc as any).lastAutoTable?.finalY || startY) + 18;
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    config.footerSummary.forEach((f, idx) => {
      doc.text(`${f.label}: ${cleanText(f.value)}`, 36, finalY + idx * 16);
    });
    const sigY = finalY + config.footerSummary.length * 16 + 34;
    if (sigY < doc.internal.pageSize.getHeight() - 40) {
      doc.line(36, sigY, 180, sigY);
      doc.text('Prepared By', 36, sigY + 14);
      doc.line(pageWidth - 180, sigY, pageWidth - 36, sigY);
      doc.text('Authorized Signatory', pageWidth - 180, sigY + 14);
    }
  }

  doc.save(`${config.reportCode}_${config.title.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
}
