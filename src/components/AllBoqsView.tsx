import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Printer,
  Download,
  Pencil,
  Copy,
  Trash2,
  MapPin,
  Phone,
  ClipboardList,
  Settings,
  Eye,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { TableSkeleton } from './Skeleton';
import {
  ArchitecturalBoqDocument,
  ProposalCompanyBrand,
  ProposalLineItem,
  downloadArchitecturalProposalPdf,
  formatNumberEN,
  printArchitecturalProposal,
} from '../utils/boqProposalPdf';
import { BoqProposalPreviewModal } from './BoqProposalPreviewModal';

interface AllBoqsViewProps {
  onOpenBoq?: (id: string) => void;
  onCreateNew?: () => void;
}

function mapServerDetailToProposal(detail: any): {
  doc: ArchitecturalBoqDocument;
  items: ProposalLineItem[];
  company: ProposalCompanyBrand;
} {
  const h = detail.header || {};
  const proj = detail.project || {};
  const cli = detail.client || {};
  const items: ProposalLineItem[] = (detail.items || []).map((it: any, idx: number) => ({
    localId: it.id || `it-${idx}`,
    isSection: Boolean(it.isSection),
    itemName: it.description || it.itemName || '',
    itemDescription: it.itemDescription || '',
    materialSpec: it.materialSpec || '',
    unit: it.unit || 'SFT',
    height: String(it.lengthInput ?? '0'),
    width: String(it.widthHeightInput ?? '0'),
    quantity: Number(it.quantity ?? 1) || 1,
    sqft: Number(it.netQty ?? it.calculatedQty ?? 0) || 0,
    rate: Number(it.sellingRate ?? 0) || 0,
    totalPrice: Number(it.totalAmount ?? 0) || 0,
  }));

  const subtotal =
    Number(h.subtotal) > 0
      ? Number(h.subtotal)
      : items.reduce((s, r) => (r.isSection ? s : s + Number(r.totalPrice || 0)), 0);
  const discountValue = Number(h.discountValue || 0);
  const discountType: 'fixed' | 'percentage' = h.discountType === 'percentage' ? 'percentage' : 'fixed';
  const discountAmount = Number(h.discountAmount || 0);
  const grandTotal =
    Number(h.grandTotal) > 0 || discountAmount > 0
      ? Number(h.grandTotal)
      : Math.max(0, subtotal - discountAmount);

  return {
    doc: {
      id: h.id,
      boqCode: h.boqCode || 'BOQ',
      boqDate:
        h.boqDate ||
        new Date(h.createdAt || Date.now()).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        }),
      status: h.status || 'Draft',
      projectId: h.projectId || null,
      clientId: h.clientId || null,
      title: h.title || '',
      subject: h.subject || '',
      projectLocation: h.projectLocation || proj.address || '',
      clientName: h.clientName || cli.name || '',
      clientPhone: h.clientPhone || cli.phone || '',
      clientEmail: h.clientEmail || cli.email || '',
      clientAddress: h.clientAddress || cli.address || '',
      currency: h.currency || 'BDT',
      introText: h.introText || detail.settings?.defaultIntro || '',
      paymentTerms: h.paymentTerms || detail.settings?.defaultPayment || '',
      termsNotes: h.termsNotes || detail.settings?.termsAndConditions || '',
      subtotal,
      discountType,
      discountValue,
      discountAmount,
      grandTotal,
      measurementMode: h.measurementMode || 'shorthand',
    },
    items,
    company: detail.company || {},
  };
}

function getStatusBadgeClasses(statusRaw: string): { pill: string; dot: string; label: string } {
  const s = (statusRaw || 'Draft').toLowerCase();
  if (s.includes('approved')) {
    return {
      pill: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
      dot: 'bg-emerald-500',
      label: statusRaw.toLowerCase() === 'approved' ? 'Approved' : statusRaw,
    };
  }
  if (s.includes('sent')) {
    return {
      pill: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
      dot: 'bg-blue-500',
      label: 'Sent',
    };
  }
  return {
    pill: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
    label: statusRaw || 'Draft',
  };
}

export const AllBoqsView: React.FC<AllBoqsViewProps> = () => {
  const navigate = useNavigate();
  const [boqs, setBoqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'approved' | 'sent'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [previewPayload, setPreviewPayload] = useState<{
    doc: ArchitecturalBoqDocument;
    items: ProposalLineItem[];
    company: ProposalCompanyBrand;
  } | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, msg });
    window.setTimeout(() => setToast(null), 3500);
  };

  const loadBoqs = async () => {
    setLoading(true);
    try {
      const rows = await apiFetch('/api/boqs');
      setBoqs(Array.isArray(rows) ? rows : []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load BOQ records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBoqs();
  }, []);

  const counts = useMemo(() => {
    let draft = 0;
    let approved = 0;
    let sent = 0;
    for (const b of boqs) {
      const s = String(b.status || '').toLowerCase();
      if (s.includes('approved')) approved += 1;
      else if (s.includes('sent')) sent += 1;
      else draft += 1;
    }
    return { all: boqs.length, draft, approved, sent };
  }, [boqs]);

  const filteredBoqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boqs.filter((b) => {
      const st = String(b.status || '').toLowerCase();
      if (statusFilter === 'draft' && (st.includes('approved') || st.includes('sent'))) return false;
      if (statusFilter === 'approved' && !st.includes('approved')) return false;
      if (statusFilter === 'sent' && !st.includes('sent')) return false;
      if (q) {
        const hay = [b.boqCode, b.title, b.clientName, b.clientPhone, b.projectLocation, b.projectName]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [boqs, statusFilter, searchQuery]);

  const handlePreviewOrExport = async (boqId: string, mode: 'preview' | 'print' | 'pdf') => {
    setBusyId(boqId);
    try {
      const detail = await apiFetch(`/api/boqs/${boqId}`);
      const payload = mapServerDetailToProposal(detail);
      if (mode === 'preview') setPreviewPayload(payload);
      else if (mode === 'print') printArchitecturalProposal(payload.doc, payload.items, payload.company);
      else downloadArchitecturalProposalPdf(payload.doc, payload.items, payload.company);
    } catch (err: any) {
      showToast(err?.message || 'Could not generate BOQ proposal.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (boqId: string) => {
    setBusyId(boqId);
    try {
      const res = await apiFetch(`/api/boqs/${boqId}/duplicate`, { method: 'POST' });
      showToast(`BOQ duplicated as ${res?.header?.boqCode || 'Draft copy'}.`);
      await loadBoqs();
      if (res?.header?.id) {
        navigate(`/boqs/${res.header.id}`);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to duplicate BOQ.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (boqId: string, boqCode: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete ${boqCode}?`)) return;
    setBusyId(boqId);
    try {
      await apiFetch(`/api/boqs/${boqId}`, { method: 'DELETE' });
      setBoqs((prev) => prev.filter((x) => x.id !== boqId));
      showToast(`${boqCode} deleted.`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete BOQ.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Navigation Header — Matching Interior BOQ Plugin */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[#00684a] dark:text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00684a] dark:bg-emerald-400" />
            <span>BOQ Management</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Bill of Quantities (BOQ)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Architectural interior estimation, dimensions, SQFT rates, discounts, and print quotes.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-[#00684a] hover:border-slate-300 text-xs font-semibold shadow-xs transition-all"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </Link>
          <Link
            to="/boqs/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00684a] hover:bg-[#005239] text-white text-xs font-semibold shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Create New BOQ</span>
          </Link>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-lg text-xs font-semibold border-l-4 shadow-sm ${
            toast.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-200 border-l-red-600 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200 border-l-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Filter Pills Bar & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700 gap-1">
          {[
            { id: 'all', label: 'All BOQs', count: counts.all },
            { id: 'draft', label: 'Drafts', count: counts.draft },
            { id: 'approved', label: 'Approved', count: counts.approved },
            { id: 'sent', label: 'Sent', count: counts.sent },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as any)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-[#00684a] dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                    active
                      ? 'bg-emerald-50 text-[#00684a] dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by client, title, ref #..."
            className="w-full h-9 pl-9 pr-3.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#00684a]"
          />
        </div>
      </div>

      {/* Data Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : filteredBoqs.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
              <ClipboardList className="w-7 h-7" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              No BOQ records found
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Create your first detailed interior bill of quantities quotation with itemized SQFT calculations,
              section headers, and client proposal export.
            </p>
            <div className="pt-1">
              <Link
                to="/boqs/new"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00684a] hover:bg-[#005239] text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>Create New BOQ</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Reference #</th>
                  <th className="py-3.5 px-4">Project / Work Title</th>
                  <th className="py-3.5 px-4">Client Details</th>
                  <th className="py-3.5 px-4 text-right">Net Amount</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBoqs.map((b) => {
                  const badge = getStatusBadgeClasses(b.status);
                  const createdLabel = b.boqDate || new Date(b.createdAt || b.updatedAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  });
                  const netAmount = Number(b.totalAmount ?? b.grandTotal ?? 0);
                  const discAmt = Number(b.discountAmount ?? 0);
                  const cur = b.currency || 'BDT';
                  const isBusy = busyId === b.id;

                  return (
                    <tr
                      key={b.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 align-middle">
                        <Link
                          to={`/boqs/${b.id}`}
                          className="font-mono font-bold text-[#00684a] dark:text-emerald-400 hover:underline text-[13px]"
                        >
                          {b.boqCode}
                        </Link>
                        <div className="text-[11px] text-slate-400 mt-0.5">{createdLabel}</div>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <Link
                          to={`/boqs/${b.id}`}
                          className="font-semibold text-slate-900 dark:text-white hover:text-[#00684a] hover:underline block"
                        >
                          {b.title}
                        </Link>
                        {(b.projectLocation || b.projectName) && (
                          <div className="text-[11.5px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-xs">{b.projectLocation || b.projectName}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {b.clientName || '—'}
                        </div>
                        {b.clientPhone && (
                          <div className="text-[11.5px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{b.clientPhone}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-middle text-right">
                        <div className="font-bold text-sm text-slate-900 dark:text-white tabular-nums">
                          {cur} {formatNumberEN(netAmount, true)}
                        </div>
                        {discAmt > 0 && (
                          <span className="inline-block text-[10.5px] font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-1.5 py-0.5 rounded mt-0.5 tabular-nums">
                            -{formatNumberEN(discAmt, true)} Disc.
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-middle text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${badge.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                          <span>{badge.label}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 align-middle text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePreviewOrExport(b.id, 'preview')}
                            title="Preview Proposal"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-[#00684a] hover:border-slate-300 transition-all disabled:opacity-40"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePreviewOrExport(b.id, 'print')}
                            title="Print BOQ"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-[#00684a] hover:border-slate-300 transition-all disabled:opacity-40"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePreviewOrExport(b.id, 'pdf')}
                            title="Download PDF"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-emerald-600 hover:border-slate-300 transition-all disabled:opacity-40"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            to={`/boqs/${b.id}`}
                            title="Edit BOQ"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-[#2563EB] hover:border-slate-300 transition-all"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDuplicate(b.id)}
                            title="Duplicate BOQ"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-indigo-600 hover:border-slate-300 transition-all disabled:opacity-40"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(b.id, b.boqCode)}
                            title="Delete BOQ"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 transition-all disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {previewPayload && (
        <BoqProposalPreviewModal
          doc={previewPayload.doc}
          items={previewPayload.items}
          company={previewPayload.company}
          onClose={() => setPreviewPayload(null)}
        />
      )}
    </div>
  );
};
