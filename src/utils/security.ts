const SAFE_LOGO_DATA_URI_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;
const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;
const PURE_SIGNED_NUMBER_RE = /^[+-]?\d+(\.\d+)?$/;

export const MAX_LOGO_FILE_BYTES = 256 * 1024; // 256 KB
export const ALLOWED_LOGO_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

/**
 * Validates that a URL strictly uses http:// or https:// (blocking javascript:, data:, vbscript:, etc.).
 * Returns the normalized URL string, or null if unsafe/invalid.
 */
export function getSafeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Validates a company logo source (https(s) URL or base64 PNG/JPEG/WebP data URI <= ~256 KB). */
export function getSafeLogoSrc(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.toLowerCase().startsWith('data:')) {
    if (trimmed.length > 360_000) return null;
    return SAFE_LOGO_DATA_URI_RE.test(trimmed) ? trimmed : null;
  }
  return getSafeHttpUrl(trimmed);
}

/**
 * Neutralizes Spreadsheet/CSV formula injection (`=`, `+`, `-`, `@`, tab, CR)
 * while preserving real numeric cells and pure signed numbers.
 */
export function sanitizeSpreadsheetCell(value: unknown): string | number {
  if (value === undefined || value === null) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : '';
  }
  const str = String(value);
  if (!str) return '';
  if (PURE_SIGNED_NUMBER_RE.test(str.trim())) {
    return str;
  }
  if (FORMULA_TRIGGER_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}
