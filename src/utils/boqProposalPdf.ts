import {
  STUDIO_MATRA_LOGO_DATA_URL,
  STUDIO_MATRA_LOGO_HEIGHT,
  STUDIO_MATRA_LOGO_WIDTH,
} from '../assets/studioMatraLogo';
import { getSafeLogoSrc } from './security';

export interface ProposalLineItem {
  localId: string;
  isSection: boolean;
  itemName: string;
  itemDescription: string;
  materialSpec: string;
  unit: string;
  height: string;
  width: string;
  quantity: number;
  sqft: number;
  rate: number;
  totalPrice: number;
  // Optional engineering fields preserved across editor modes
  itemCode?: string;
  workCategory?: string;
  location?: string;
  calcMethod?: string;
  depthInput?: string;
  deductionQty?: number;
  deductionScope?: string;
  wastagePct?: number;
  costingMode?: string;
  allInclusiveRate?: number;
  materialRate?: number;
  labourRate?: number;
  isManualOverride?: boolean;
  overrideReason?: string;
  customFormula?: string;
  remarks?: string;
}

export interface ArchitecturalBoqDocument {
  id?: string;
  boqCode: string;
  boqDate: string;
  status: string;
  projectId: string | null;
  clientId: string | null;
  title: string;
  subject: string;
  projectLocation: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  clientAddress: string;
  currency: string;
  introText: string;
  paymentTerms: string;
  termsNotes: string;
  subtotal: number;
  discountType: 'fixed' | 'percentage';
  discountValue: number;
  discountAmount: number;
  grandTotal: number;
  measurementMode?: string;
}

export interface ProposalCompanyBrand {
  name?: string;
  tagline?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logoUrl?: string;
}

export const DEFAULT_PROPOSAL_INTRO =
  'Dear Sir,\nThis is for your kind information that the financial proposal for interior decoration works of your apartment is ready by present market materials rate.\n\nThis rate may be vary at the working time.';

export const DEFAULT_PAYMENT_TERMS =
  'We will start the Design & 3D modelling after consultancy charge is paid as confirmation.\n\nAfter the approval of design the following payment method will be applicable :\n50% payment with the work order to start the work.\n45% as running bill after 40% of work completion.\n5% after completion the total work.';

export const DEFAULT_TERMS_NOTES =
  '1. The schedule work will be completed within 20 to 25 days of receiving work order & 50% advance payment.\n2. The Price offered includes all materials & labors cost and the cost may vary due to change of market rate of materials and labor.\n3. Designs to be approved by the client before start of work & any modification will not be entertained after that or during construction work.\n4. Any modification on approved design & specification will be considered as additional work with extra cost & extra time.\n5. During working period the customer can not engage any other Interior Designer.\n6. The schedule of work will be completely managed & supervised by Studio Team.\n7. The final payable amount will be determined based on the actual interior constructed area.';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Sanitize height/width input while typing: digits & single dot, decimal inch max 12 (plugin parity).
 */
export function sanitizeArchitecturalDimensionInput(raw: string): string {
  let clean = raw.replace(/[^0-9.]/g, '');
  let parts = clean.split('.');
  if (parts.length > 2) {
    clean = `${parts[0]}.${parts.slice(1).join('')}`;
    parts = clean.split('.');
  }
  if (parts.length === 2 && parts[1].length > 0) {
    const inchNum = parseInt(parts[1], 10);
    if (!Number.isNaN(inchNum) && inchNum > 12) {
      clean = `${parts[0]}.12`;
    }
  }
  return clean;
}

/**
 * Parse feet-and-inches shorthand ("5.5" = 5 ft 5 in, "5.12" = 6 ft, clamped max 12 in).
 */
export function parseArchitecturalFeetInches(val: unknown): number {
  if (val === undefined || val === null) return 0;
  const str = String(val).trim();
  if (!str) return 0;
  if (str.includes('.')) {
    const [feetStr, inchStr = ''] = str.split('.', 2);
    const feet = parseFloat(feetStr) || 0;
    if (!inchStr.trim()) return feet;
    let inches = parseFloat(inchStr) || 0;
    if (inches > 12) inches = 12;
    if (inches < 0) inches = 0;
    return feet + inches / 12;
  }
  return parseFloat(str) || 0;
}

export function calculateArchitecturalItem(
  row: ProposalLineItem,
  editedField?: 'height' | 'width' | 'quantity' | 'sqft' | 'rate' | 'totalPrice'
): ProposalLineItem {
  if (row.isSection) {
    return { ...row, sqft: 0, rate: 0, totalPrice: 0 };
  }

  const h = parseArchitecturalFeetInches(row.height);
  const w = parseArchitecturalFeetInches(row.width);
  const qty = Math.max(1, Number(row.quantity) || 1);
  const rate = Math.max(0, Number(row.rate) || 0);

  let sqft = Number(row.sqft) || 0;
  let totalPrice = Number(row.totalPrice) || 0;

  if (h > 0 && w > 0) {
    sqft = round2(h * w * qty);
    totalPrice = rate > 0 ? round2(sqft * rate) : editedField === 'totalPrice' ? totalPrice : 0;
  } else {
    if (editedField === 'totalPrice') {
      // Allow direct lumpsum entry for fixed / supervision items
      totalPrice = Math.max(0, round2(Number(row.totalPrice) || 0));
    } else if (sqft > 0 && rate > 0) {
      totalPrice = round2(sqft * rate);
    } else if (rate > 0) {
      totalPrice = round2(qty * rate);
    }
  }

  return {
    ...row,
    sqft,
    totalPrice,
  };
}

export interface BoqSectionSummary {
  sectionLocalId: string;
  sectionIndex: number;
  endIndex: number;
  sectionName: string;
  itemCount: number;
  totalSqft: number;
  totalAmount: number;
}

/**
 * Computes per-section item counts, total SFT, and total amounts for every section header row.
 * Each summary records `endIndex` — the index in `items` immediately after which that section's
 * subtotal row should be rendered.
 */
export function computeSectionSubtotals(items: ProposalLineItem[]): BoqSectionSummary[] {
  const summaries: BoqSectionSummary[] = [];
  let current: BoqSectionSummary | null = null;

  for (let i = 0; i < items.length; i++) {
    const row = items[i];
    if (row.isSection) {
      if (current) {
        summaries.push(current);
      }
      current = {
        sectionLocalId: row.localId,
        sectionIndex: i,
        endIndex: i,
        sectionName: row.itemName || '',
        itemCount: 0,
        totalSqft: 0,
        totalAmount: 0,
      };
    } else if (current) {
      current.endIndex = i;
      current.itemCount += 1;
      current.totalSqft = round2(current.totalSqft + (Number(row.sqft) || 0));
      current.totalAmount = round2(current.totalAmount + (Number(row.totalPrice) || 0));
    }
  }

  if (current) {
    summaries.push(current);
  }
  return summaries;
}

export function calculateProposalFinancials(
  items: ProposalLineItem[],
  discountType: 'fixed' | 'percentage',
  discountValue: number
) {
  const subtotal = round2(
    items.reduce((sum, it) => (it.isSection ? sum : sum + (Number(it.totalPrice) || 0)), 0)
  );
  const val = Math.max(0, Number(discountValue) || 0);
  const discountAmount =
    discountType === 'percentage' ? round2((subtotal * val) / 100) : Math.min(subtotal, round2(val));
  const grandTotal = Math.max(0, round2(subtotal - discountAmount));
  return { subtotal, discountAmount, grandTotal };
}

export function formatNumberEN(n: number, forceDecimals = false): string {
  const num = Number(n) || 0;
  const hasFraction = Math.abs(num - Math.trunc(num)) > 0.001;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: forceDecimals || hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nl2brEscaped(text: unknown): string {
  return escapeHtml(text).replace(/\r?\n/g, '<br />');
}

export function resolveProposalLogoUrl(company?: ProposalCompanyBrand): string {
  return getSafeLogoSrc(company?.logoUrl) || STUDIO_MATRA_LOGO_DATA_URL;
}

/**
 * Render full Studio Matra architectural A4 proposal HTML document matching BOQ_Pdf::render_template.
 */
export function buildProposalHtml(
  doc: ArchitecturalBoqDocument,
  items: ProposalLineItem[],
  company: ProposalCompanyBrand
): string {
  const companyName = company.name?.trim() || 'BOQ WIZ Studio';
  const companyAddress = company.address?.trim() || 'Mirpur DOHS, Dhaka 1216, Bangladesh';
  const companyPhone = company.phone?.trim() || '+880 1700-000000';
  const companyEmail = company.email?.trim() || 'info@company.com';
  const companyWebsite = company.website?.trim() || 'www.company.com';
  const logoSrc = resolveProposalLogoUrl(company);

  const boqDate =
    doc.boqDate?.trim() ||
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  const subject =
    doc.subject?.trim() ||
    (doc.title ? `Financial proposal of interior decoration works at ${doc.title}` : 'Financial proposal of interior decoration works');
  const introText = doc.introText?.trim() || DEFAULT_PROPOSAL_INTRO;
  const paymentLines = (doc.paymentTerms?.trim() || DEFAULT_PAYMENT_TERMS)
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const termsLines = (doc.termsNotes?.trim() || DEFAULT_TERMS_NOTES)
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const sectionByEndIndex = new Map(
    computeSectionSubtotals(items).map((summary) => [summary.endIndex, summary])
  );

  let serial = 1;
  const rowsHtml = items
    .map((it, idx) => {
      const secSummary = sectionByEndIndex.get(idx);
      const sectionSubtotalHtml =
        secSummary && secSummary.itemCount > 0
          ? `
          <tr class="sm-section-subtotal-row">
            <td colspan="4" style="text-align:right;font-weight:700;">
              ${escapeHtml(
                secSummary.sectionName.trim()
                  ? `Total — ${secSummary.sectionName.trim()}`
                  : 'Section Total'
              )}
            </td>
            <td class="sm-col-amount" style="text-align:right;font-weight:700;">${escapeHtml(
              formatNumberEN(secSummary.totalAmount)
            )}</td>
          </tr>`
          : '';

      if (it.isSection) {
        return `
          <tr class="sm-section-row">
            <td class="sm-col-sl"></td>
            <td class="sm-col-desc sm-section-title-cell">${escapeHtml(it.itemName)}</td>
            <td class="sm-col-sft"></td>
            <td class="sm-col-rate"></td>
            <td class="sm-col-amount"></td>
          </tr>${sectionSubtotalHtml}`;
      }
      const slDisplay = String(serial++).padStart(2, '0');
      const sftDisplay = Number(it.sqft) > 0 ? formatNumberEN(Number(it.sqft)) : '';
      const rateDisplay = Number(it.rate) > 0 ? formatNumberEN(Number(it.rate)) : '';
      const amountDisplay = Number(it.totalPrice) > 0 ? formatNumberEN(Number(it.totalPrice)) : '';

      return `
        <tr class="sm-item-row">
          <td class="sm-col-sl" style="text-align:center;vertical-align:top;">${escapeHtml(slDisplay)}</td>
          <td class="sm-col-desc">
            <div class="sm-item-title">${escapeHtml(it.itemName)}</div>
            ${it.itemDescription ? `<div class="sm-item-sizes">${nl2brEscaped(it.itemDescription)}</div>` : ''}
            ${
              it.materialSpec
                ? `<div class="sm-item-materials"><strong>Materials:</strong> ${escapeHtml(it.materialSpec)}</div>`
                : ''
            }
          </td>
          <td class="sm-col-sft" style="text-align:center;vertical-align:top;">${escapeHtml(sftDisplay)}</td>
          <td class="sm-col-rate" style="text-align:center;vertical-align:top;">${escapeHtml(rateDisplay)}</td>
          <td class="sm-col-amount" style="text-align:right;vertical-align:top;font-weight:600;">${escapeHtml(
            amountDisplay
          )}</td>
        </tr>${sectionSubtotalHtml}`;
    })
    .join('\n');

  const discountRows =
    doc.discountAmount > 0
      ? `
        <tr class="sm-total-sub-row">
          <td colspan="4" style="text-align:right;font-weight:700;border-top:2px solid #000;">Subtotal:</td>
          <td style="text-align:right;font-weight:700;border-top:2px solid #000;">${escapeHtml(
            formatNumberEN(doc.subtotal)
          )}</td>
        </tr>
        <tr class="sm-total-sub-row">
          <td colspan="4" style="text-align:right;font-weight:700;">
            Discount ${
              doc.discountType === 'percentage' ? `(${doc.discountValue}%):` : '(Special Discount):'
            }
          </td>
          <td style="text-align:right;font-weight:700;color:#b91c1c;">- ${escapeHtml(
            formatNumberEN(doc.discountAmount)
          )}</td>
        </tr>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(doc.boqCode)} - ${escapeHtml(doc.clientName || doc.title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: 8mm 14mm 8mm 14mm; }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; color: #000 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      .sm-pdf-document { width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; }
      .sm-page-layout-table > thead { display: table-header-group !important; }
      .sm-page-layout-table > tfoot { display: table-footer-group !important; }
      .sm-watermark { position: fixed !important; top: 50% !important; left: 50% !important; }
      .sm-conditions-block { page-break-before: auto; break-inside: avoid; }
    }
    * { box-sizing: border-box; }
    body { font-family: 'Montserrat', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 9pt; line-height: 1.4; color: #000; background: #fff; margin: 0; padding: 0; }
    .sm-pdf-document { width: 210mm; max-width: 100%; min-height: 297mm; margin: 0 auto; padding: 8mm 16mm 14mm 16mm; position: relative; background: #fff; }
    .sm-watermark { position: absolute; top: 140mm; left: 50%; transform: translate(-50%, -50%); width: 280px; opacity: 0.10; pointer-events: none; z-index: 1; text-align: center; }
    .sm-watermark img { width: 100%; height: auto; display: block; filter: grayscale(100%); }
    .sm-page-layout-table { width: 100%; border: none; border-collapse: collapse; }
    .sm-page-layout-table > thead > tr > td,
    .sm-page-layout-table > tbody > tr > td,
    .sm-page-layout-table > tfoot > tr > td { border: none; padding: 0; background: transparent; }
    .sm-document-header { display: flex; justify-content: flex-end; align-items: flex-start; min-height: 58px; padding-bottom: 12px; width: 100%; position: relative; z-index: 2; }
    .sm-header-logo { max-height: 68px; max-width: 130px; object-fit: contain; display: block; margin-left: auto; }
    .sm-document-footer { text-align: center; font-size: 7.8pt; line-height: 1.45; color: #222; padding-top: 8px; border-top: 1px solid #d4d4d4; margin-top: 14px; width: 100%; position: relative; z-index: 2; }
    .sm-body-content { position: relative; z-index: 2; }
    .sm-header-date { font-size: 9.5pt; margin-bottom: 10px; }
    .sm-client-block { margin-bottom: 12px; }
    .sm-client-name { font-size: 11pt; font-weight: 700; margin-bottom: 2px; }
    .sm-client-addr, .sm-client-loc { font-size: 9pt; color: #222; line-height: 1.35; }
    .sm-subject-line { font-size: 9pt; margin-bottom: 10px; line-height: 1.35; }
    .sm-intro-letter { font-size: 8.5pt; line-height: 1.4; color: #222; margin-bottom: 6px; }
    .sm-table-main-title { text-align: center; font-size: 10.5pt; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; margin: 14px 0 10px 0; position: relative; z-index: 2; }
    .sm-boq-table { width: 100%; border-collapse: collapse; font-size: 8.5pt; margin-bottom: 20px; position: relative; z-index: 2; }
    .sm-boq-table th { border: 1px solid #000; padding: 5px 7px; font-weight: 700; background: #fff; color: #000; font-size: 8.5pt; }
    .sm-boq-table td { border: 1px solid #000; padding: 5px 7px; vertical-align: top; color: #000; }
    .sm-boq-table tr { page-break-inside: avoid; break-inside: avoid; }
    .sm-item-title { font-weight: 700; font-size: 9pt; margin-bottom: 3px; }
    .sm-item-sizes, .sm-item-materials { font-size: 8pt; color: #222; line-height: 1.3; margin-bottom: 2px; }
    .sm-section-row td { background: #fff; padding: 5px 7px; border: 1px solid #000; }
    .sm-section-title-cell { font-weight: 700; font-size: 9pt; }
    .sm-section-subtotal-row td { background: #f3f4f6; padding: 5px 7px; border: 1px solid #000; font-weight: 700; }
    .sm-total-sub-row td, .sm-grand-total-row td { padding: 5px 7px; border: 1px solid #000; }
    .sm-grand-total-row td { font-weight: 800; }
    .sm-conditions-block { margin-top: 16px; position: relative; z-index: 2; page-break-inside: avoid; break-inside: avoid; }
    .sm-condition-group { margin-bottom: 12px; }
    .sm-condition-heading { margin: 0 0 6px 0; font-size: 9.5pt; font-weight: 700; }
    .sm-payment-item, .sm-term-item { font-size: 8pt; line-height: 1.45; color: #222; margin-bottom: 4px; }
  </style>
</head>
<body>
  <div class="sm-pdf-document">
    <div class="sm-watermark" aria-hidden="true">
      <img src="${escapeHtml(logoSrc)}" alt="" />
    </div>
    <table class="sm-page-layout-table">
      <thead>
        <tr>
          <td>
            <div class="sm-document-header">
              <img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(companyName)}" class="sm-header-logo" />
            </div>
          </td>
        </tr>
      </thead>
      <tfoot>
        <tr>
          <td>
            <div class="sm-document-footer">
              <div><strong>Address:</strong> ${escapeHtml(companyAddress)}</div>
              <div><strong>Phone:</strong> ${escapeHtml(companyPhone)}, <strong>E-mail:</strong> ${escapeHtml(companyEmail)}</div>
              <div><strong>Website:</strong> ${escapeHtml(companyWebsite)}</div>
            </div>
          </td>
        </tr>
      </tfoot>
      <tbody>
        <tr>
          <td>
            <div class="sm-body-content">
              <div class="sm-header-date"><strong>Date:</strong> ${escapeHtml(boqDate)}</div>
              <div class="sm-client-block">
                <div class="sm-client-name">${escapeHtml(doc.clientName || 'Valued Client')}</div>
                ${doc.clientAddress ? `<div class="sm-client-addr">${nl2brEscaped(doc.clientAddress)}</div>` : ''}
                ${
                  doc.projectLocation && doc.projectLocation !== doc.clientAddress
                    ? `<div class="sm-client-loc">${escapeHtml(doc.projectLocation)}</div>`
                    : ''
                }
              </div>
              <div class="sm-subject-line"><strong>Subject:</strong> ${escapeHtml(subject)}</div>
              <div class="sm-intro-letter">${nl2brEscaped(introText)}</div>
              <div class="sm-table-main-title">COST ESTIMATION OF INTERIOR DECORATION WORKS</div>
            </div>

            <table class="sm-boq-table">
              <thead>
                <tr>
                  <th style="width:7%;text-align:center;">Sl. No.</th>
                  <th style="width:53%;text-align:left;">Description</th>
                  <th style="width:10%;text-align:center;">Sft</th>
                  <th style="width:13%;text-align:center;">Per Sft</th>
                  <th style="width:17%;text-align:right;">Amount (${escapeHtml(doc.currency || 'BDT')})</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
                ${discountRows}
                <tr class="sm-grand-total-row">
                  <td colspan="4" style="text-align:right;font-weight:800;text-transform:uppercase;border-top:2px solid #000;">
                    Grand Total
                  </td>
                  <td style="text-align:right;font-weight:800;border-top:2px solid #000;font-size:10.5pt;">
                    ${escapeHtml(formatNumberEN(doc.grandTotal))}
                  </td>
                </tr>
              </tbody>
            </table>

            <div class="sm-conditions-block">
              ${
                paymentLines.length > 0
                  ? `<div class="sm-condition-group">
                      <h4 class="sm-condition-heading">Mode Of Payment:</h4>
                      <div>${paymentLines.map((l) => `<div class="sm-payment-item">${escapeHtml(l)}</div>`).join('')}</div>
                    </div>`
                  : ''
              }
              ${
                termsLines.length > 0
                  ? `<div class="sm-condition-group">
                      <h4 class="sm-condition-heading">Terms &amp; Condition:</h4>
                      <div>${termsLines.map((l) => `<div class="sm-term-item">${escapeHtml(l)}</div>`).join('')}</div>
                    </div>`
                  : ''
              }
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</body>
</html>`;
}

/**
 * Opens an isolated print iframe with the exact architectural A4 format and triggers browser Print.
 */
export function printArchitecturalProposal(
  doc: ArchitecturalBoqDocument,
  items: ProposalLineItem[],
  company: ProposalCompanyBrand
) {
  const htmlContent = buildProposalHtml(doc, items, company);
  const existing = document.getElementById('boq-proposal-print-frame');
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'boq-proposal-print-frame';
  // Strictly sandboxed without allow-scripts so no JS can ever execute inside the print document
  iframe.setAttribute('sandbox', 'allow-same-origin allow-modals');
  iframe.style.position = 'fixed';
  iframe.style.top = '-9999px';
  iframe.style.left = '-9999px';
  iframe.style.width = '1px';
  iframe.style.height = '1px';
  iframe.style.border = 'none';
  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }, 250);
  };
  iframe.srcdoc = htmlContent;
  document.body.appendChild(iframe);
}

interface PreparedPdfLogoAssets {
  headerDataUrl: string;
  watermarkDataUrl: string;
  aspectRatio: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load logo image'));
    img.src = src;
  });
}

async function preparePdfLogoAssets(src: string): Promise<PreparedPdfLogoAssets> {
  const fallbackAspect = STUDIO_MATRA_LOGO_WIDTH / STUDIO_MATRA_LOGO_HEIGHT;
  if (typeof document === 'undefined') {
    return {
      headerDataUrl: STUDIO_MATRA_LOGO_DATA_URL,
      watermarkDataUrl: STUDIO_MATRA_LOGO_DATA_URL,
      aspectRatio: fallbackAspect,
    };
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageElement(src);
  } catch {
    img = await loadImageElement(STUDIO_MATRA_LOGO_DATA_URL);
  }

  const w = img.naturalWidth || STUDIO_MATRA_LOGO_WIDTH;
  const h = img.naturalHeight || STUDIO_MATRA_LOGO_HEIGHT;
  const aspectRatio = w > 0 && h > 0 ? w / h : fallbackAspect;

  const headerCanvas = document.createElement('canvas');
  headerCanvas.width = w;
  headerCanvas.height = h;
  const hCtx = headerCanvas.getContext('2d');
  hCtx?.drawImage(img, 0, 0, w, h);
  const headerDataUrl = headerCanvas.toDataURL('image/png');

  // Create faint grayscale transparent-background watermark PNG for reliable PDF layering
  const wmCanvas = document.createElement('canvas');
  wmCanvas.width = w;
  wmCanvas.height = h;
  const wCtx = wmCanvas.getContext('2d');
  if (wCtx) {
    wCtx.drawImage(img, 0, 0, w, h);
    const imgData = wCtx.getImageData(0, 0, w, h);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a === 0 || (r > 242 && g > 242 && b > 242)) {
        data[i + 3] = 0;
      } else {
        const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        data[i] = lum;
        data[i + 1] = lum;
        data[i + 2] = lum;
        data[i + 3] = Math.round(a * 0.12);
      }
    }
    wCtx.putImageData(imgData, 0, 0);
  }
  const watermarkDataUrl = wmCanvas.toDataURL('image/png');

  return { headerDataUrl, watermarkDataUrl, aspectRatio };
}

/**
 * Generates and directly downloads a clean multi-page A4 PDF matching Studio Matra's BOQ proposal layout.
 */
export async function downloadArchitecturalProposalPdf(
  docData: ArchitecturalBoqDocument,
  items: ProposalLineItem[],
  company: ProposalCompanyBrand
) {
  const [{ jsPDF }, autoTableMod] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const autoTable = autoTableMod.default || autoTableMod;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 16;
  const currency = (docData.currency || 'BDT').replace(/৳/g, 'BDT');
  const companyAddress = company.address?.trim() || 'Mirpur DOHS, Dhaka 1216, Bangladesh';
  const companyPhone = company.phone?.trim() || '+880 1700-000000';
  const companyEmail = company.email?.trim() || 'info@company.com';
  const companyWebsite = company.website?.trim() || 'www.company.com';

  const logoAssets = await preparePdfLogoAssets(resolveProposalLogoUrl(company));
  const headerLogoH = 18;
  const headerLogoW = headerLogoH * logoAssets.aspectRatio;
  const watermarkW = 84;
  const watermarkH = watermarkW / logoAssets.aspectRatio;

  const drawPageChrome = (pageNum: number, totalPages?: number) => {
    // Centered faint logo watermark behind document content
    pdf.addImage(
      logoAssets.watermarkDataUrl,
      'PNG',
      (pageWidth - watermarkW) / 2,
      (pageHeight - watermarkH) / 2,
      watermarkW,
      watermarkH
    );

    // Top-right logo header
    pdf.addImage(
      logoAssets.headerDataUrl,
      'PNG',
      pageWidth - marginX - headerLogoW,
      6.5,
      headerLogoW,
      headerLogoH
    );

    // Bottom repeating company footer
    pdf.setDrawColor(212, 212, 212);
    pdf.setLineWidth(0.3);
    pdf.line(marginX, pageHeight - 20, pageWidth - marginX, pageHeight - 20);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(40, 40, 40);
    pdf.text(`Address: ${companyAddress}`, pageWidth / 2, pageHeight - 15.5, { align: 'center' });
    pdf.text(`Phone: ${companyPhone}   |   E-mail: ${companyEmail}`, pageWidth / 2, pageHeight - 11.5, {
      align: 'center',
    });
    const pgLabel = totalPages ? `${companyWebsite}   ·   Page ${pageNum} of ${totalPages}` : companyWebsite;
    pdf.text(pgLabel, pageWidth / 2, pageHeight - 7.5, { align: 'center' });
  };

  drawPageChrome(1);

  let y = 28;
  const boqDate =
    docData.boqDate?.trim() ||
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(0, 0, 0);
  pdf.text(`Date: ${boqDate}`, marginX, y);
  y += 6.5;

  pdf.setFontSize(10.5);
  pdf.text(docData.clientName || 'Valued Client', marginX, y);
  y += 4.5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(34, 34, 34);
  if (docData.clientAddress) {
    const addrLines = pdf.splitTextToSize(docData.clientAddress, pageWidth - marginX * 2);
    pdf.text(addrLines, marginX, y);
    y += addrLines.length * 4;
  }
  if (docData.projectLocation && docData.projectLocation !== docData.clientAddress) {
    const locLines = pdf.splitTextToSize(docData.projectLocation, pageWidth - marginX * 2);
    pdf.text(locLines, marginX, y);
    y += locLines.length * 4;
  }

  y += 2;
  const subjectText =
    docData.subject?.trim() ||
    (docData.title
      ? `Financial proposal of interior decoration works at ${docData.title}`
      : 'Financial proposal of interior decoration works');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(0, 0, 0);
  const subjLines = pdf.splitTextToSize(`Subject: ${subjectText}`, pageWidth - marginX * 2);
  pdf.text(subjLines, marginX, y);
  y += subjLines.length * 4.2 + 2;

  const intro = docData.introText?.trim() || DEFAULT_PROPOSAL_INTRO;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(34, 34, 34);
  const introLines = pdf.splitTextToSize(intro, pageWidth - marginX * 2);
  pdf.text(introLines, marginX, y);
  y += introLines.length * 4 + 4;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(0, 0, 0);
  pdf.text('COST ESTIMATION OF INTERIOR DECORATION WORKS', pageWidth / 2, y, { align: 'center' });
  y += 4;

  const sectionByEndIndex = new Map(
    computeSectionSubtotals(items).map((summary) => [summary.endIndex, summary])
  );

  let serial = 1;
  const tableBody: any[] = [];
  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    if (it.isSection) {
      tableBody.push([
        { content: '', styles: { fontStyle: 'bold' } },
        { content: it.itemName, styles: { fontStyle: 'bold', fontSize: 9 } },
        '',
        '',
        '',
      ]);
    } else {
      const sl = String(serial++).padStart(2, '0');
      const descParts = [it.itemName || ''];
      if (it.itemDescription?.trim()) descParts.push(it.itemDescription.trim());
      if (it.materialSpec?.trim()) descParts.push(`Materials: ${it.materialSpec.trim()}`);

      tableBody.push([
        sl,
        descParts.join('\n'),
        Number(it.sqft) > 0 ? formatNumberEN(Number(it.sqft)) : '',
        Number(it.rate) > 0 ? formatNumberEN(Number(it.rate)) : '',
        Number(it.totalPrice) > 0 ? formatNumberEN(Number(it.totalPrice)) : '',
      ]);
    }

    const secSummary = sectionByEndIndex.get(idx);
    if (secSummary && secSummary.itemCount > 0) {
      tableBody.push([
        {
          content: secSummary.sectionName.trim()
            ? `Total — ${secSummary.sectionName.trim()}`
            : 'Section Total',
          colSpan: 4,
          styles: { halign: 'right', fontStyle: 'bold', fillColor: [243, 244, 246] },
        },
        {
          content: formatNumberEN(secSummary.totalAmount),
          styles: { halign: 'right', fontStyle: 'bold', fillColor: [243, 244, 246] },
        },
      ]);
    }
  }

  if (docData.discountAmount > 0) {
    tableBody.push([
      { content: 'Subtotal:', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold' } },
      { content: formatNumberEN(docData.subtotal), styles: { halign: 'right', fontStyle: 'bold' } },
    ]);
    tableBody.push([
      {
        content: `Discount ${
          docData.discountType === 'percentage' ? `(${docData.discountValue}%):` : '(Special Discount):'
        }`,
        colSpan: 4,
        styles: { halign: 'right', fontStyle: 'bold', textColor: [185, 28, 28] },
      },
      {
        content: `- ${formatNumberEN(docData.discountAmount)}`,
        styles: { halign: 'right', fontStyle: 'bold', textColor: [185, 28, 28] },
      },
    ]);
  }

  tableBody.push([
    { content: 'GRAND TOTAL', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold', fontSize: 9.5 } },
    {
      content: `${currency} ${formatNumberEN(docData.grandTotal)}`,
      styles: { halign: 'right', fontStyle: 'bold', fontSize: 9.5 },
    },
  ]);

  autoTable(pdf, {
    startY: y,
    margin: { left: marginX, right: marginX, top: 27, bottom: 26 },
    head: [['Sl. No.', 'Description', 'Sft', 'Per Sft', `Amount (${currency})`]],
    body: tableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2.2,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      valign: 'top',
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      lineColor: [0, 0, 0],
      lineWidth: 0.3,
    },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { cellWidth: 'auto', halign: 'left' },
      2: { cellWidth: 18, halign: 'center' },
      3: { cellWidth: 22, halign: 'center' },
      4: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
    },
    willDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawPageChrome(data.pageNumber);
      }
    },
  });

  const paymentLines = (docData.paymentTerms?.trim() || DEFAULT_PAYMENT_TERMS)
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const termsLines = (docData.termsNotes?.trim() || DEFAULT_TERMS_NOTES)
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let curY = ((pdf as any).lastAutoTable?.finalY || y + 20) + 10;
  const ensureSpace = (needed: number) => {
    if (curY + needed > pageHeight - 28) {
      pdf.addPage();
      drawPageChrome(pdf.getNumberOfPages());
      curY = 28;
    }
  };

  if (paymentLines.length > 0) {
    ensureSpace(16 + paymentLines.length * 4.5);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(0, 0, 0);
    pdf.text('Mode Of Payment:', marginX, curY);
    curY += 5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.2);
    pdf.setTextColor(34, 34, 34);
    for (const line of paymentLines) {
      const wrapped = pdf.splitTextToSize(line, pageWidth - marginX * 2);
      ensureSpace(wrapped.length * 4 + 2);
      pdf.text(wrapped, marginX, curY);
      curY += wrapped.length * 4 + 1;
    }
    curY += 4;
  }

  if (termsLines.length > 0) {
    ensureSpace(16);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(0, 0, 0);
    pdf.text('Terms & Condition:', marginX, curY);
    curY += 5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.2);
    pdf.setTextColor(34, 34, 34);
    for (const line of termsLines) {
      const wrapped = pdf.splitTextToSize(line, pageWidth - marginX * 2);
      ensureSpace(wrapped.length * 4 + 2);
      pdf.text(wrapped, marginX, curY);
      curY += wrapped.length * 4 + 1;
    }
  }

  // Update footer page counts uniformly if multiple pages
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFillColor(255, 255, 255);
    pdf.rect(marginX, pageHeight - 10, pageWidth - marginX * 2, 5, 'F');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(40, 40, 40);
    pdf.text(`${companyWebsite}   ·   Page ${p} of ${totalPages}`, pageWidth / 2, pageHeight - 7.5, {
      align: 'center',
    });
  }

  const safeFileName = `${docData.boqCode || 'BOQ'}-${(docData.clientName || docData.title || 'Quotation')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .slice(0, 36)}.pdf`;
  pdf.save(safeFileName);
}
