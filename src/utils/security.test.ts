import test from 'node:test';
import assert from 'node:assert/strict';
import { getSafeHttpUrl, getSafeLogoSrc, sanitizeSpreadsheetCell } from './security.ts';

test('HIGH-03: getSafeHttpUrl permits only http(s) URLs and blocks XSS protocols', () => {
  assert.equal(getSafeHttpUrl('https://docs.example.com/floorplan.pdf'), 'https://docs.example.com/floorplan.pdf');
  assert.equal(getSafeHttpUrl('http://intranet.studio.bd/cad'), 'http://intranet.studio.bd/cad');

  assert.equal(getSafeHttpUrl('javascript:alert(1)'), null);
  assert.equal(getSafeHttpUrl('  JaVaScRiPt:alert(document.cookie)'), null);
  assert.equal(getSafeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(getSafeHttpUrl('vbscript:msgbox(1)'), null);
  assert.equal(getSafeHttpUrl(''), null);
});

test('MED-01: getSafeLogoSrc allows raster base64 and https URLs, rejects SVG and oversized payloads', () => {
  assert.equal(
    getSafeLogoSrc('data:image/png;base64,iVBORw0KGgo='),
    'data:image/png;base64,iVBORw0KGgo='
  );
  assert.equal(getSafeLogoSrc('https://cdn.studio.bd/logo.png'), 'https://cdn.studio.bd/logo.png');

  assert.equal(getSafeLogoSrc('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(getSafeLogoSrc('javascript:alert(1)'), null);
  assert.equal(getSafeLogoSrc(`data:image/png;base64,${'A'.repeat(400_000)}`), null);
});

test('MED-04: sanitizeSpreadsheetCell neutralizes Excel formula injection triggers', () => {
  assert.equal(sanitizeSpreadsheetCell('=HYPERLINK("http://evil.com","Click")'), '\'=HYPERLINK("http://evil.com","Click")');
  assert.equal(sanitizeSpreadsheetCell('+cmd|\' /C calc\'!A0'), '\'+cmd|\' /C calc\'!A0');
  assert.equal(sanitizeSpreadsheetCell('@SUM(A1:A10)'), '\'@SUM(A1:A10)');
  assert.equal(sanitizeSpreadsheetCell('-1+1+cmd'), '\'-1+1+cmd');
  assert.equal(sanitizeSpreadsheetCell('\t=1+1'), '\'\t=1+1');

  // Genuine numbers and safe text remain unmodified
  assert.equal(sanitizeSpreadsheetCell(1250.5), 1250.5);
  assert.equal(sanitizeSpreadsheetCell('-4500.00'), '-4500.00');
  assert.equal(sanitizeSpreadsheetCell('Kitchen Upper Cabinet'), 'Kitchen Upper Cabinet');
});
