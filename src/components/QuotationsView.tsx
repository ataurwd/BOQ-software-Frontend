import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Plus, Printer, Download, FileSpreadsheet, EyeOff, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../utils/accounting';
import { downloadExcelReport, downloadPdfReport } from '../utils/exporters';
import { BoqWizLogo } from './BoqWizLogo';
import { DocumentSplitSkeleton } from './Skeleton';

interface QuotationsViewProps {
  company: any;
  canExposeCost: boolean;
  openCreate?: boolean;
  createKey?: string;
  initialQuotationId?: string;
  initialProjectId?: string;
  onCloseCreate?: () => void;
}

export const QuotationsView: React.FC<QuotationsViewProps> = ({
  company,
  canExposeCost,
  openCreate,
  createKey,
  initialQuotationId,
  initialProjectId,
  onCloseCreate,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [quotations, setQuotations] = useState<any[]>([]);
  const [boqs, setBoqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(Boolean(openCreate));
  const [workflowMsg, setWorkflowMsg] = useState('');
  const [workflowErr, setWorkflowErr] = useState('');
  const [createErr, setCreateErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    boqId: '',
    boqVersionId: '',
    quotationType: 'Detailed Item-Wise',
    discountAmount: '0',
    designFee: '0',
    transportFee: '0',
    installationFee: '0',
    taxRate: '0',
    taxInclusive: false,
    exposeInternalCost: false,
    terms: '',
    warranty: '',
    exclusions: '',
  });

  useEffect(() => {
    if (openCreate) {
      setShowCreate(true);
      setCreateErr('');
    }
  }, [openCreate, createKey]);

  const closeCreateModal = () => {
    setShowCreate(false);
    setCreateErr('');
    if (openCreate) {
      if (onCloseCreate) onCloseCreate();
      else navigate('/quotations', { replace: true });
    } else if (new URLSearchParams(location.search).has('new')) {
      navigate(location.pathname, { replace: true });
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [qRows, bRows, settingsRes] = await Promise.all([
        apiFetch('/api/quotations'),
        apiFetch('/api/boqs'),
        apiFetch('/api/settings').catch(() => null),
      ]);
      setQuotations(qRows);
      setBoqs(bRows);
      if (initialQuotationId) {
        const target = qRows.find((q: any) => q.id === initialQuotationId);
        if (target) setSelected(target);
      } else if (!selected && qRows.length > 0) {
        setSelected(qRows[0]);
      }
      const dbSettings = settingsRes?.settings;
      const preferred =
        bRows.length > 0 && (!form.boqId || initialProjectId)
          ? (initialProjectId ? bRows.find((b: any) => b.projectId === initialProjectId) : null) || bRows[0]
          : null;
      setForm((f) => ({
        ...f,
        ...(preferred
          ? {
              boqId: preferred.id,
              boqVersionId: preferred.activeVersionId || preferred.versions?.[0]?.id || '',
            }
          : {}),
        ...(dbSettings
          ? {
              taxRate: f.taxRate === '0' ? String(dbSettings.defaultTaxRate ?? '0') : f.taxRate,
              taxInclusive: f.taxInclusive || Boolean(dbSettings.taxInclusive),
              terms: f.terms || String(dbSettings.termsAndConditions || ''),
              warranty: f.warranty || String(dbSettings.warrantyText || ''),
              exclusions: f.exclusions || String(dbSettings.exclusionsText || ''),
            }
          : {}),
      }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (initialQuotationId && quotations.length > 0) {
      const target = quotations.find((q) => q.id === initialQuotationId);
      if (target) setSelected(target);
    }
  }, [initialQuotationId, quotations]);

  const selectedBoq = boqs.find((b) => b.id === form.boqId);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBoq) {
      setCreateErr('Please create a BOQ Schedule first.');
      return;
    }
    setCreateErr('');
    setSubmitting(true);
    try {
      const created = await apiFetch('/api/quotations', {
        method: 'POST',
        body: JSON.stringify({
          projectId: selectedBoq.projectId,
          boqVersionId: form.boqVersionId,
          quotationType: form.quotationType,
          discountAmount: Number(form.discountAmount) || 0,
          designFee: Number(form.designFee) || 0,
          transportFee: Number(form.transportFee) || 0,
          installationFee: Number(form.installationFee) || 0,
          taxRate: Number(form.taxRate) || 0,
          taxInclusive: form.taxInclusive,
          exposeInternalCost: canExposeCost && form.exposeInternalCost,
          terms: form.terms,
          warranty: form.warranty,
          exclusions: form.exclusions,
        }),
      });
      setShowCreate(false);
      await loadData();
      const updated = await apiFetch('/api/quotations');
      const found = updated.find((q: any) => q.id === created.id);
      if (found) setSelected(found);
      navigate(`/quotations/${created.id}`, { replace: true });
    } catch (err: any) {
      setCreateErr(err.message || 'Failed to generate quotation');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusTransition = async (status: string) => {
    if (!selected) return;
    setWorkflowMsg('');
    setWorkflowErr('');
    try {
      await apiFetch(`/api/quotations/${selected.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const updated = await apiFetch('/api/quotations');
      setQuotations(updated);
      const found = updated.find((q: any) => q.id === selected.id);
      if (found) setSelected(found);
      setWorkflowMsg(`Quotation ${selected.quotationNumber} marked as ${status}.`);
    } catch (err: any) {
      setWorkflowErr(err.message || 'Status transition failed');
    }
  };

  const handleCreateRevision = async () => {
    if (!selected) return;
    setWorkflowMsg('');
    setWorkflowErr('');
    try {
      const rev = await apiFetch(`/api/quotations/${selected.id}/revise`, { method: 'POST' });
      const updated = await apiFetch('/api/quotations');
      setQuotations(updated);
      const found = updated.find((q: any) => q.id === rev.id);
      if (found) setSelected(found);
      setWorkflowMsg(`Created revision ${rev.quotationNumber} (Supersedes ${selected.quotationNumber}).`);
    } catch (err: any) {
      setWorkflowErr(err.message || 'Failed to create revision');
    }
  };

  const handleDeleteQuotation = async (q: any) => {
    if (!window.confirm(`Delete quotation "${q.quotationNumber}" and its line items and versions?`)) return;
    setWorkflowMsg('');
    setWorkflowErr('');
    try {
      await apiFetch(`/api/quotations/${q.id}`, { method: 'DELETE' });
      const updated = await apiFetch('/api/quotations');
      setQuotations(updated);
      setSelected(updated.length > 0 ? updated[0] : null);
      setWorkflowMsg(`Quotation ${q.quotationNumber} deleted.`);
    } catch (err: any) {
      setWorkflowErr(err.message || 'Failed to delete quotation');
    }
  };

  const handleExport = (type: 'pdf' | 'excel') => {
    if (!selected) return;
    const config = {
      reportCode: selected.quotationNumber,
      title: `Client Quotation (${selected.quotationType})`,
      subtitle: `Project: ${selected.projectName} · Client: ${selected.clientName || ''}`,
      companyName: company?.name || 'BOQ WIZ',
      companyAddress: company?.address || '',
      orientation: 'portrait' as const,
      columns: [
        { header: 'SL', key: 'sl' },
        { header: 'Item', key: 'desc' },
        { header: 'Location', key: 'loc' },
        { header: 'Qty', key: 'qty', align: 'right' as const },
        { header: 'Unit', key: 'unit' },
        { header: 'Rate', key: 'rate', align: 'right' as const },
        { header: 'Amount', key: 'amount', align: 'right' as const },
      ],
      rows: (selected.items || []).map((it: any) => ({
        sl: it.slNumber,
        desc: it.description,
        loc: it.location,
        qty: Number(it.quantity).toFixed(2),
        unit: it.unit,
        rate: formatBDT(it.unitRate),
        amount: formatBDT(it.amount),
      })),
      footerSummary: [
        { label: 'BOQ Subtotal', value: formatBDT(selected.subtotal) },
        { label: `VAT (${Number(selected.taxRate)}%)`, value: formatBDT(selected.taxAmount) },
        { label: 'Grand Total (BDT)', value: formatBDT(selected.grandTotal) },
        { label: 'In Words', value: selected.amountInWordsEn },
      ],
    };
    if (type === 'pdf') downloadPdfReport(config);
    else downloadExcelReport(config);
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">Client Quotations</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Client-facing proposals with BDT in English &amp; Bangla words. Internal material &amp; labour costs are masked by default.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Generate from BOQ</span>
        </button>
      </div>

      {loading && quotations.length === 0 ? (
        <DocumentSplitSkeleton />
      ) : (
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Left List */}
        <div className="no-print lg:col-span-4 space-y-2.5">
          {quotations.map((q) => (
            <Link
              key={q.id}
              to={`/quotations/${q.id}`}
              onClick={() => setSelected(q)}
              className={`block w-full text-left p-4 rounded-xl border transition-colors ${
                selected?.id === q.id
                  ? 'bg-white dark:bg-slate-900 border-[#2563EB] ring-1 ring-[#2563EB]'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-[#2563EB]">
                  {q.quotationNumber} · R{q.version || 1}
                </span>
                <span
                  className={`font-semibold ${
                    q.status === 'Accepted'
                      ? 'text-[#10B981]'
                      : q.status === 'Rejected' || q.status === 'Superseded'
                      ? 'text-red-600'
                      : 'text-slate-500'
                  }`}
                >
                  {q.status}
                </span>
              </div>
              <div className="font-semibold text-sm mt-1 truncate">{q.projectName}</div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center justify-between">
                <span>{q.quotationType}</span>
                <span className="font-mono font-bold text-[#0F172A] dark:text-white tabular-nums">
                  {formatBDT(q.grandTotal)}
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* Right A4 Client Quotation Sheet */}
        <div className="lg:col-span-8">
          {selected && (
            <div className="print-sheet bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
              <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  <EyeOff className="w-4 h-4" />
                  <span>
                    {selected.exposeInternalCost
                      ? 'Internal cost columns visible (authorized)'
                      : 'Confidential internal material/labour costs hidden'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selected.status === 'Draft' && (
                    <button
                      type="button"
                      onClick={() => handleStatusTransition('Issued')}
                      className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                    >
                      Issue Quotation
                    </button>
                  )}
                  {(selected.status === 'Issued' || selected.status === 'Submitted') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatusTransition('Accepted')}
                        className="px-3 py-1.5 rounded-lg bg-[#10B981] text-white text-xs font-semibold"
                      >
                        Mark Accepted
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusTransition('Rejected')}
                        className="px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800 text-red-600 text-xs font-semibold"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusTransition('Expired')}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                      >
                        Mark Expired
                      </button>
                    </>
                  )}
                  {selected.status === 'Rejected' && (
                    <button
                      type="button"
                      onClick={() => handleStatusTransition('Draft')}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    >
                      Reopen Draft
                    </button>
                  )}
                  {selected.status !== 'Accepted' && selected.status !== 'Superseded' && (
                    <button
                      type="button"
                      onClick={handleCreateRevision}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    >
                      Create Revision
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleExport('excel')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('pdf')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white text-xs font-semibold"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print A4</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuotation(selected)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold"
                    title="Delete Quotation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              {workflowMsg && (
                <div className="no-print p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
                  {workflowMsg}
                </div>
              )}
              {workflowErr && (
                <div className="no-print p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                  {workflowErr}
                </div>
              )}
              {selected.status === 'Accepted' && (
                <div className="no-print p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 font-medium">
                  Contractually Accepted — create Variation Orders for scope changes.
                </div>
              )}

              {/* Company Letterhead */}
              <div className="flex flex-wrap justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div className="space-y-1">
                  <BoqWizLogo size={32} showWordmark={false} />
                  <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white pt-1">
                    {company?.name || 'BOQ WIZ'}
                  </h2>
                  <p className="text-xs text-slate-500">{company?.address}</p>
                  <p className="text-xs text-slate-500 font-mono">
                    {company?.phone} · {company?.email}
                  </p>
                </div>
                <div className="text-right text-xs space-y-1">
                  <div className="text-base font-display font-bold text-[#2563EB]">QUOTATION</div>
                  <div className="font-mono font-semibold">
                    {selected.quotationNumber} · R{selected.version || 1} ({selected.status})
                  </div>
                  <div className="text-slate-500">Type: {selected.quotationType}</div>
                  <div className="text-slate-500">Date: {selected.quotationDate} · Valid: {selected.validUntil}</div>
                </div>
              </div>

              {/* Client Details */}
              <div className="grid sm:grid-cols-2 gap-4 text-xs bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg">
                <div>
                  <div className="text-slate-500">Prepared For</div>
                  <div className="font-bold text-sm mt-0.5">
                    <Link to="/clients" className="hover:text-[#2563EB] hover:underline">
                      {selected.clientName || 'Direct Client'}
                    </Link>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5">{selected.clientAddress}</div>
                </div>
                <div>
                  <div className="text-slate-500">Project Scope</div>
                  <div className="font-bold text-sm mt-0.5">
                    {selected.projectId ? (
                      <Link to={`/projects/${selected.projectId}`} className="text-[#2563EB] hover:underline">
                        {selected.projectName}
                      </Link>
                    ) : (
                      selected.projectName
                    )}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5">Currency: Bangladeshi Taka (BDT ৳)</div>
                </div>
              </div>

              {/* Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b-2 border-[#0F172A] dark:border-slate-700 text-slate-600 dark:text-slate-300">
                      <th className="py-2 px-2">SL</th>
                      <th className="py-2 px-2">Scope &amp; Specification</th>
                      <th className="py-2 px-2">Zone</th>
                      <th className="py-2 px-2 text-right">Qty</th>
                      <th className="py-2 px-2">Unit</th>
                      <th className="py-2 px-2 text-right">Rate</th>
                      <th className="py-2 px-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(selected.items || []).map((it: any) => (
                      <tr key={it.id}>
                        <td className="py-2.5 px-2 font-mono">{it.slNumber}</td>
                        <td className="py-2.5 px-2">
                          <div className="font-semibold">{it.workCategory}</div>
                          <div className="text-slate-500">{it.description}</div>
                        </td>
                        <td className="py-2.5 px-2 text-slate-500">{it.location}</td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">{Number(it.quantity).toFixed(2)}</td>
                        <td className="py-2.5 px-2 whitespace-nowrap">{it.unit}</td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">{formatBDT(it.unitRate)}</td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap">{formatBDT(it.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Summary & Words */}
              <div className="grid md:grid-cols-12 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div className="md:col-span-7 space-y-3">
                  <div>
                    <div className="font-semibold text-slate-600 dark:text-slate-300">Amount in Words (English)</div>
                    <div className="font-medium mt-0.5">{selected.amountInWordsEn}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-600 dark:text-slate-300">কথায় (বাংলা)</div>
                    <div className="font-medium mt-0.5">{selected.amountInWordsBn}</div>
                  </div>
                  {selected.paymentScheduleJson?.length > 0 && (
                    <div>
                      <div className="font-semibold text-slate-600 dark:text-slate-300 mb-1">Payment Schedule</div>
                      <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                        {selected.paymentScheduleJson.map((ps: any, i: number) => (
                          <li key={i} className="flex justify-between">
                            <span>{ps.stage}</span>
                            <span className="font-mono tabular-nums">{formatBDT(ps.amount)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="md:col-span-5 space-y-1.5 font-mono tabular-nums">
                  <div className="flex justify-between py-1">
                    <span className="font-sans text-slate-500">BOQ Subtotal</span>
                    <span>{formatBDT(selected.subtotal)}</span>
                  </div>
                  {Number(selected.discountAmount) > 0 && (
                    <div className="flex justify-between py-1 text-emerald-600">
                      <span className="font-sans">Discount</span>
                      <span>-{formatBDT(selected.discountAmount)}</span>
                    </div>
                  )}
                  {Number(selected.designFee) > 0 && (
                    <div className="flex justify-between py-1">
                      <span className="font-sans text-slate-500">Design Consultancy Fee</span>
                      <span>{formatBDT(selected.designFee)}</span>
                    </div>
                  )}
                  {Number(selected.transportFee) > 0 && (
                    <div className="flex justify-between py-1">
                      <span className="font-sans text-slate-500">Transportation</span>
                      <span>{formatBDT(selected.transportFee)}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-1">
                    <span className="font-sans text-slate-500">
                      VAT ({Number(selected.taxRate)}% {selected.taxInclusive ? 'Incl.' : 'Excl.'})
                    </span>
                    <span>{formatBDT(selected.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 border-t-2 border-[#0F172A] dark:border-slate-700 text-sm font-bold text-[#0F172A] dark:text-white">
                    <span className="font-sans">Grand Total</span>
                    <span>{formatBDT(selected.grandTotal)}</span>
                  </div>
                </div>
              </div>

              {/* Terms & Signature */}
              <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                <div className="space-y-1">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">Terms &amp; Exclusions</div>
                  <p className="whitespace-pre-line">{selected.terms}</p>
                  <p>Warranty: {selected.warranty}</p>
                  <p>Exclusions: {selected.exclusions}</p>
                </div>
                <div className="flex items-end justify-between pt-8">
                  <div className="border-t border-slate-300 dark:border-slate-700 pt-1.5 w-36 text-center">
                    Client Acceptance
                  </div>
                  <div className="border-t border-slate-300 dark:border-slate-700 pt-1.5 w-40 text-center font-semibold text-slate-700 dark:text-slate-200">
                    Authorized Signatory
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Generate Quotation Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleGenerate}
            className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3.5 text-xs max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-display text-base font-bold">Generate Quotation from BOQ</h3>
            {createErr && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300">
                {createErr}
              </div>
            )}
            {boqs.length === 0 && (
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200">
                No BOQ Schedules exist yet.{' '}
                <Link to="/boqs/new" onClick={() => setShowCreate(false)} className="underline font-semibold">
                  Create a BOQ Schedule first
                </Link>
                .
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Source BOQ *</label>
                <select
                  required
                  value={form.boqId}
                  onChange={(e) => {
                    const b = boqs.find((x) => x.id === e.target.value);
                    setForm({
                      ...form,
                      boqId: e.target.value,
                      boqVersionId: b?.activeVersionId || b?.versions?.[0]?.id || '',
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {boqs.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.boqCode} · {b.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">BOQ Version</label>
                <select
                  value={form.boqVersionId}
                  onChange={(e) => setForm({ ...form, boqVersionId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {(selectedBoq?.versions || []).map((v: any) => (
                    <option key={v.id} value={v.id}>
                      {v.versionLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Quotation Type</label>
                <select
                  value={form.quotationType}
                  onChange={(e) => setForm({ ...form, quotationType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option>Detailed Item-Wise</option>
                  <option>Summary Quotation</option>
                  <option>Room-Wise Quotation</option>
                  <option>Category-Wise Quotation</option>
                  <option>Budget Quotation</option>
                  <option>Revised Quotation</option>
                  <option>Final Quotation</option>
                  <option>Variation Quotation</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">VAT Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.taxRate}
                  onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Design Fee (BDT)</label>
                <input
                  type="number"
                  value={form.designFee}
                  onChange={(e) => setForm({ ...form, designFee: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Transport Fee (BDT)</label>
                <input
                  type="number"
                  value={form.transportFee}
                  onChange={(e) => setForm({ ...form, transportFee: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Installation Fee (BDT)</label>
                <input
                  type="number"
                  value={form.installationFee}
                  onChange={(e) => setForm({ ...form, installationFee: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Discount (BDT)</label>
                <input
                  type="number"
                  value={form.discountAmount}
                  onChange={(e) => setForm({ ...form, discountAmount: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Payment Terms &amp; Conditions (Optional override)</label>
                <textarea
                  rows={2}
                  value={form.terms}
                  onChange={(e) => setForm({ ...form, terms: e.target.value })}
                  placeholder="Leave blank to use Company Settings default payment schedule"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Warranty Clause</label>
                <input
                  value={form.warranty}
                  onChange={(e) => setForm({ ...form, warranty: e.target.value })}
                  placeholder="Default company warranty"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Exclusions</label>
                <input
                  value={form.exclusions}
                  onChange={(e) => setForm({ ...form, exclusions: e.target.value })}
                  placeholder="Default exclusions"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.taxInclusive}
                onChange={(e) => setForm({ ...form, taxInclusive: e.target.checked })}
              />
              <span>Tax-inclusive pricing</span>
            </label>
            {canExposeCost && (
              <label className="flex items-center gap-2 text-amber-600">
                <input
                  type="checkbox"
                  checked={form.exposeInternalCost}
                  onChange={(e) => setForm({ ...form, exposeInternalCost: e.target.checked })}
                />
                <span>Expose internal cost breakdown (Confidential)</span>
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeCreateModal} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={submitting || boqs.length === 0} className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold disabled:opacity-50">
                {submitting ? 'Generating...' : 'Generate Quotation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
