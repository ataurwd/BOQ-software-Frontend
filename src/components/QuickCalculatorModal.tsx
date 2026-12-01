import React, { useState, useMemo } from 'react';
import { X, Calculator, ArrowRightCircle, CheckCircle2, AlertTriangle } from 'lucide-react';
import Decimal from 'decimal.js';
import {
  parseMeasurement,
  calculateBoqRow,
  MeasurementMode,
  CalcMethod,
} from '../utils/measurement';
import { formatBDT } from '../utils/accounting';

export interface CalculatorTransferPayload {
  lengthInput: string;
  widthHeightInput: string;
  depthInput: string;
  quantity: number;
  deductionQty: number;
  calcMethod: CalcMethod;
  measurementMode: MeasurementMode;
  wastagePct: number;
  materialRate: number;
  labourRate: number;
  sellingRate: number;
  unit: string;
  description: string;
}

interface QuickCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTransferToBoq?: (payload: CalculatorTransferPayload) => void;
}

const MODE_LABELS: Array<{ id: MeasurementMode; label: string; hint: string }> = [
  { id: 'shorthand', label: 'BD Shorthand (9.4)', hint: '9.4 = 9′-4″ · 5.11 = 5′-11″ (max .11)' },
  { id: 'architectural', label: 'Architectural (9′-4½″)', hint: "Supports 9'-4\", 9′-4½″, 9'-4 1/2\"" },
  { id: 'decimal_feet', label: 'Decimal Feet (9.5 ft)', hint: 'Standard decimal feet (9.5 = 9′-6″)' },
  { id: 'total_inches', label: 'Total Inches (112 in)', hint: 'Direct measurement in inches' },
  { id: 'mm', label: 'Millimeters (mm)', hint: 'Metric millimeters (e.g. 2845)' },
  { id: 'cm', label: 'Centimeters (cm)', hint: 'Metric centimeters' },
  { id: 'm', label: 'Meters (m)', hint: 'Metric meters' },
];

export const QuickCalculatorModal: React.FC<QuickCalculatorModalProps> = ({
  isOpen,
  onClose,
  onTransferToBoq,
}) => {
  const [calcTab, setCalcTab] = useState<'measurement' | 'pricing'>('measurement');
  const [mode, setMode] = useState<MeasurementMode>('shorthand');
  const [calcMethod, setCalcMethod] = useState<CalcMethod>('face_area');
  const [lengthInput, setLengthInput] = useState('9.4');
  const [widthHeightInput, setWidthHeightInput] = useState('5.11');
  const [depthInput, setDepthInput] = useState('1.6');
  const [quantity, setQuantity] = useState('1');
  const [deductionQty, setDeductionQty] = useState('0');
  const [wastagePct, setWastagePct] = useState('5');
  const [materialRate, setMaterialRate] = useState('850');
  const [labourRate, setLabourRate] = useState('300');
  const [sellingRate, setSellingRate] = useState('1500');
  const [discountPct, setDiscountPct] = useState('0');
  const [vatPct, setVatPct] = useState('7.5');

  const computed = useMemo(() => {
    try {
      const lenParsed = parseMeasurement(lengthInput, mode);
      const whParsed = parseMeasurement(widthHeightInput, mode);
      const depParsed = parseMeasurement(depthInput, mode);
      const row = calculateBoqRow({
        calcMethod,
        measurementMode: mode,
        lengthInput,
        widthHeightInput,
        depthInput,
        quantity: Number(quantity) || 1,
        deductionQty: Number(deductionQty) || 0,
        wastagePct: Number(wastagePct) || 0,
        materialRate: Number(materialRate) || 0,
        labourRate: Number(labourRate) || 0,
        sellingRate: Number(sellingRate) || 0,
      });

      const sqm = row.netQty.times(0.09290304);
      const discAmt = row.totalAmount.times(new Decimal(discountPct || 0)).div(100);
      const afterDisc = row.totalAmount.minus(discAmt);
      const vatAmt = afterDisc.times(new Decimal(vatPct || 0)).div(100);
      const grandTotal = afterDisc.plus(vatAmt);
      const markupPct = row.totalCost.gt(0)
        ? row.profit.div(row.totalCost).times(100).toDecimalPlaces(2)
        : new Decimal(0);

      return {
        error: null as string | null,
        lenParsed,
        whParsed,
        depParsed,
        row,
        sqm,
        discAmt,
        vatAmt,
        grandTotal,
        markupPct,
      };
    } catch (err: any) {
      return { error: err?.message || 'Invalid measurement input' };
    }
  }, [
    mode,
    calcMethod,
    lengthInput,
    widthHeightInput,
    depthInput,
    quantity,
    deductionQty,
    wastagePct,
    materialRate,
    labourRate,
    sellingRate,
    discountPct,
    vatPct,
  ]);

  if (!isOpen) return null;

  const unitMap: Record<CalcMethod, string> = {
    face_area: 'SFT',
    floor_area: 'SFT',
    net_area: 'SFT',
    surface_area: 'SFT',
    running_feet: 'RFT',
    cubic_feet: 'CFT',
    number: 'Pcs',
    set: 'Set',
    lump_sum: 'LS',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick Measurement Calculator"
        className="w-full max-w-3xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#0F172A] text-white">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-[#10B981]" />
            <div>
              <h3 className="font-display text-base font-bold">Quick Measurement &amp; Cost Calculator</h3>
              <p className="text-xs text-slate-300">
                Active Mode: {MODE_LABELS.find((m) => m.id === mode)?.label}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Quick Calculator"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Sub-tabs */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setCalcTab('measurement')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  calcTab === 'measurement'
                    ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Area / Volume / Material
              </button>
              <button
                type="button"
                onClick={() => setCalcTab('pricing')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  calcTab === 'pricing'
                    ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Wastage · Margin · Discount · VAT
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="qc-mode" className="text-xs font-medium text-slate-500">
                Input Mode:
              </label>
              <select
                id="qc-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as MeasurementMode)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium"
              >
                {MODE_LABELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2 rounded-lg border border-slate-200/70 dark:border-slate-800">
            <span>{MODE_LABELS.find((m) => m.id === mode)?.hint}</span>
            <span className="font-mono text-[#2563EB] font-medium">Unrounded precision active</span>
          </div>

          {calcTab === 'measurement' ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Calculation Method
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(
                    [
                      ['face_area', 'Cabinet Face (SFT)'],
                      ['floor_area', 'Floor / Ceiling (SFT)'],
                      ['running_feet', 'Running Feet (RFT)'],
                      ['cubic_feet', 'Cubic Volume (CFT)'],
                      ['surface_area', 'Multi-Panel Area'],
                      ['number', 'Unit / Set'],
                    ] as Array<[CalcMethod, string]>
                  ).map(([id, lbl]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCalcMethod(id)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-lg border text-center transition-colors ${
                        calcMethod === id
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="qc-len" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Length
                </label>
                <input
                  id="qc-len"
                  type="text"
                  value={lengthInput}
                  onChange={(e) => setLengthInput(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                {!computed.error && computed.lenParsed && (
                  <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                    = {computed.lenParsed.architecturalDisplay} ({computed.lenParsed.totalInches.toFixed(2).replace(/\.00$/, '')} in)
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="qc-wh" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Width / Height
                </label>
                <input
                  id="qc-wh"
                  type="text"
                  value={widthHeightInput}
                  onChange={(e) => setWidthHeightInput(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                {!computed.error && computed.whParsed && (
                  <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                    = {computed.whParsed.architecturalDisplay} ({computed.whParsed.totalInches.toFixed(2).replace(/\.00$/, '')} in)
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="qc-dep" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Depth (CFT / Panel)
                </label>
                <input
                  id="qc-dep"
                  type="text"
                  value={depthInput}
                  onChange={(e) => setDepthInput(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                {!computed.error && computed.depParsed && (
                  <div className="text-[11px] font-mono text-slate-500 mt-1">
                    = {computed.depParsed.architecturalDisplay}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="qc-qty" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Qty
                  </label>
                  <input
                    id="qc-qty"
                    type="number"
                    min="0"
                    step="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="qc-ded" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Deduction
                  </label>
                  <input
                    id="qc-ded"
                    type="number"
                    min="0"
                    step="0.01"
                    value={deductionQty}
                    onChange={(e) => setDeductionQty(e.target.value)}
                    className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Material Rate (BDT / {unitMap[calcMethod]})
                </label>
                <input
                  type="number"
                  value={materialRate}
                  onChange={(e) => setMaterialRate(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Labour Rate (BDT)
                </label>
                <input
                  type="number"
                  value={labourRate}
                  onChange={(e) => setLabourRate(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Selling Rate (BDT)
                </label>
                <input
                  type="number"
                  value={sellingRate}
                  onChange={(e) => setSellingRate(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Material Wastage (%)
                </label>
                <input
                  type="number"
                  value={wastagePct}
                  onChange={(e) => setWastagePct(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Client Discount (%)
                </label>
                <input
                  type="number"
                  value={discountPct}
                  onChange={(e) => setDiscountPct(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  VAT (%)
                </label>
                <input
                  type="number"
                  value={vatPct}
                  onChange={(e) => setVatPct(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>
          )}

          {/* Output Panel */}
          {computed.error ? (
            <div className="p-4 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900 text-red-700 dark:text-red-300 flex items-center gap-2.5 text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{computed.error}</span>
            </div>
          ) : (
            computed.row && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-5 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <div className="text-xs text-slate-500">Net Quantity ({unitMap[calcMethod]})</div>
                    <div className="font-mono text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums mt-0.5">
                      {computed.row.netQty.toFixed(2)}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                      Exact: {computed.row.netQty.toFixed(6)} · {computed.sqm?.toFixed(2)} SQM
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Internal Cost (w/ Wastage)</div>
                    <div className="font-mono text-xl font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                      {formatBDT(computed.row.totalCost)}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      Unit Cost: {formatBDT(computed.row.costRate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Client Amount (Pre-VAT)</div>
                    <div className="font-mono text-xl font-bold text-[#2563EB] tabular-nums mt-0.5">
                      {formatBDT(computed.row.totalAmount)}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      Grand w/ VAT: {formatBDT(computed.grandTotal!)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Est. Profit &amp; Margin</div>
                    <div className="font-mono text-xl font-bold text-[#10B981] tabular-nums mt-0.5">
                      {formatBDT(computed.row.profit)}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      Margin {computed.row.marginPct.toFixed(1)}% · Markup {computed.markupPct?.toFixed(1)}%
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700 flex-wrap gap-3">
                  <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                    <span>Uses unrounded area ({computed.row.netQty.toFixed(6)}) for BDT billing accuracy.</span>
                  </div>
                  {onTransferToBoq && (
                    <button
                      type="button"
                      onClick={() => {
                        onTransferToBoq({
                          lengthInput,
                          widthHeightInput,
                          depthInput,
                          quantity: Number(quantity) || 1,
                          deductionQty: Number(deductionQty) || 0,
                          calcMethod,
                          measurementMode: mode,
                          wastagePct: Number(wastagePct) || 0,
                          materialRate: Number(materialRate) || 0,
                          labourRate: Number(labourRate) || 0,
                          sellingRate: Number(sellingRate) || 0,
                          unit: unitMap[calcMethod],
                          description: `Calculated ${calcMethod.replace('_', ' ')} (${computed.lenParsed?.architecturalDisplay} × ${computed.whParsed?.architecturalDisplay})`,
                        });
                        onClose();
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                    >
                      <ArrowRightCircle className="w-4 h-4" />
                      <span>Transfer to BOQ Item</span>
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
