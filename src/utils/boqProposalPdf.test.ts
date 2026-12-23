import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ArchitecturalBoqDocument,
  ProposalLineItem,
  buildProposalHtml,
  calculateArchitecturalItem,
  calculateProposalFinancials,
  computeSectionSubtotals,
  parseArchitecturalFeetInches,
  sanitizeArchitecturalDimensionInput,
} from './boqProposalPdf.ts';

test('sanitizeArchitecturalDimensionInput enforces numeric dot and max 12 inches', () => {
  assert.equal(sanitizeArchitecturalDimensionInput('9.4'), '9.4');
  assert.equal(sanitizeArchitecturalDimensionInput('5.15'), '5.12');
  assert.equal(sanitizeArchitecturalDimensionInput('12a.4.5'), '12.12');
});

test('parseArchitecturalFeetInches calculates decimal feet with .12 = 1 ft parity', () => {
  assert.equal(parseArchitecturalFeetInches('5.12'), 6);
  assert.ok(Math.abs(parseArchitecturalFeetInches('5.6') - 5.5) < 1e-6);
  assert.equal(parseArchitecturalFeetInches('8'), 8);
});

test('calculateArchitecturalItem handles dimension SQFT, direct SQFT, and lumpsum overrides', () => {
  const dimRow = calculateArchitecturalItem(
    {
      localId: '1',
      isSection: false,
      itemName: 'Wardrobe Cabinet',
      itemDescription: "Size 5'6\" x 6'",
      materialSpec: '18mm Gorjon Board',
      unit: 'sqft',
      height: '5.6',
      width: '6',
      quantity: 2,
      sqft: 0,
      rate: 1200,
      totalPrice: 0,
    },
    'rate'
  );
  assert.equal(dimRow.sqft, 66);
  assert.equal(dimRow.totalPrice, 79200);

  const lumpSum = calculateArchitecturalItem(
    {
      localId: '2',
      isSection: false,
      itemName: 'Site Supervision',
      itemDescription: '',
      materialSpec: '',
      unit: 'ls',
      height: '0',
      width: '0',
      quantity: 1,
      sqft: 0,
      rate: 0,
      totalPrice: 45000,
    },
    'totalPrice'
  );
  assert.equal(lumpSum.totalPrice, 45000);
});

test('calculateProposalFinancials supports fixed & percentage discounts and buildProposalHtml escapes HTML', () => {
  const items: ProposalLineItem[] = [
    {
      localId: 'sec-1',
      isSection: true,
      itemName: 'Child Room <Script>',
      itemDescription: '',
      materialSpec: '',
      unit: 'section',
      height: '0',
      width: '0',
      quantity: 1,
      sqft: 0,
      rate: 0,
      totalPrice: 0,
    },
    {
      localId: 'it-1',
      isSection: false,
      itemName: 'Study Table',
      itemDescription: '5ft x 2ft',
      materialSpec: 'HPL Laminate',
      unit: 'sqft',
      height: '5',
      width: '2',
      quantity: 1,
      sqft: 10,
      rate: 1000,
      totalPrice: 10000,
    },
  ];

  const fin = calculateProposalFinancials(items, 'percentage', 10);
  assert.equal(fin.subtotal, 10000);
  assert.equal(fin.discountAmount, 1000);
  assert.equal(fin.grandTotal, 9000);

  const doc: ArchitecturalBoqDocument = {
    boqCode: 'BOQ-2026-0001',
    boqDate: '01 December, 2026',
    status: 'Draft',
    projectId: null,
    clientId: null,
    title: 'Apt 4A',
    subject: 'Financial proposal',
    projectLocation: 'Dhaka',
    clientName: 'Mr. Hasan',
    clientPhone: '01700000000',
    clientEmail: '',
    clientAddress: 'Bashundhara R/A',
    currency: 'BDT',
    introText: 'Dear Sir',
    paymentTerms: '50% advance',
    termsNotes: '1. Standard clause',
    subtotal: fin.subtotal,
    discountType: 'percentage',
    discountValue: 10,
    discountAmount: fin.discountAmount,
    grandTotal: fin.grandTotal,
  };

  const html = buildProposalHtml(doc, items, { name: 'Studio Matra' });
  assert.ok(html.includes('COST ESTIMATION OF INTERIOR DECORATION WORKS'));
  assert.ok(html.includes('Child Room &lt;Script&gt;'));
  assert.ok(html.includes('Total — Child Room &lt;Script&gt;'));
  assert.match(html, /class="sm-section-subtotal-row"[\s\S]*?<td colspan="4"/);
  assert.ok(!html.includes('Child Room <Script>'));
  assert.ok(html.includes('Discount (10%)'));
  assert.ok(html.includes('9,000'));
  assert.ok(html.includes('data:image/png;base64,'));
});

test('computeSectionSubtotals groups items per section, ignores leading unsectioned rows, and handles empty sections', () => {
  const mkItem = (id: string, sqft: number, totalPrice: number): ProposalLineItem => ({
    localId: id,
    isSection: false,
    itemName: `Item ${id}`,
    itemDescription: '',
    materialSpec: '',
    unit: 'sqft',
    height: '0',
    width: '0',
    quantity: 1,
    sqft,
    rate: 0,
    totalPrice,
  });
  const mkSec = (id: string, name: string): ProposalLineItem => ({
    localId: id,
    isSection: true,
    itemName: name,
    itemDescription: '',
    materialSpec: '',
    unit: 'section',
    height: '0',
    width: '0',
    quantity: 1,
    sqft: 0,
    rate: 0,
    totalPrice: 0,
  });

  // No sections
  assert.deepEqual(computeSectionSubtotals([mkItem('a', 10, 5000)]), []);

  // Leading unsectioned item + populated section + empty section + populated section
  const items: ProposalLineItem[] = [
    mkItem('pre', 5, 1000),
    mkSec('s1', 'Living Area'),
    mkItem('i1', 20.5, 25000.25),
    mkItem('i2', 12.25, 14999.75),
    mkSec('s2', 'Empty Foyer'),
    mkSec('s3', 'Master Bedroom'),
    mkItem('i3', 30, 45000),
  ];

  const summaries = computeSectionSubtotals(items);
  assert.equal(summaries.length, 3);

  assert.deepEqual(summaries[0], {
    sectionLocalId: 's1',
    sectionIndex: 1,
    endIndex: 3,
    sectionName: 'Living Area',
    itemCount: 2,
    totalSqft: 32.75,
    totalAmount: 40000,
  });
  assert.deepEqual(summaries[1], {
    sectionLocalId: 's2',
    sectionIndex: 4,
    endIndex: 4,
    sectionName: 'Empty Foyer',
    itemCount: 0,
    totalSqft: 0,
    totalAmount: 0,
  });
  assert.deepEqual(summaries[2], {
    sectionLocalId: 's3',
    sectionIndex: 5,
    endIndex: 6,
    sectionName: 'Master Bedroom',
    itemCount: 1,
    totalSqft: 30,
    totalAmount: 45000,
  });
});
