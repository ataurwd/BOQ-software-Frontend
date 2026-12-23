import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Save,
  Printer,
  Download,
  Eye,
  Plus,
  FolderPlus,
  Trash2,
  Briefcase,
  User,
  Mail,
  Table2,
  FileText,
  DollarSign,
  Layers,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  ArchitecturalBoqDocument,
  DEFAULT_PAYMENT_TERMS,
  DEFAULT_PROPOSAL_INTRO,
  DEFAULT_TERMS_NOTES,
  ProposalCompanyBrand,
  ProposalLineItem,
  calculateArchitecturalItem,
  calculateProposalFinancials,
  computeSectionSubtotals,
  downloadArchitecturalProposalPdf,
  formatNumberEN,
  printArchitecturalProposal,
  sanitizeArchitecturalDimensionInput,
} from '../utils/boqProposalPdf';
import { SpreadsheetSkeleton } from './Skeleton';
import { BoqProposalPreviewModal } from './BoqProposalPreviewModal';
import { CalculatorTransferPayload } from './QuickCalculatorModal';

interface ArchitecturalBoqBuilderProps {
  boqId?: string;
  initialProjectId?: string;
  companyName: string;
  pendingCalcTransfer?: CalculatorTransferPayload | null;
  onClearTransfer?: () => void;
  onSwitchToEngineering?: (boqId: string) => void;
}

function makeDefaultDateStr(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function makeBlankItem(isSection = false): ProposalLineItem {
  return {
    localId: `${isSection ? 'sec' : 'row'}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    isSection,
    itemName: '',
    itemDescription: '',
    materialSpec: '',
    unit: isSection ? 'section' : 'sqft',
    height: '0',
    width: '0',
    quantity: 1,
    sqft: 0,
    rate: 0,
    totalPrice: 0,
  };
}

export const ArchitecturalBoqBuilder: React.FC<ArchitecturalBoqBuilderProps> = ({
  boqId,
  initialProjectId,
  companyName,
  pendingCalcTransfer,
  onClearTransfer,
  onSwitchToEngineering,
}) => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);

  const [projects, setProjects] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [companyBrand, setCompanyBrand] = useState<ProposalCompanyBrand>({ name: companyName });

  const [doc, setDoc] = useState<ArchitecturalBoqDocument>({
    boqCode: `BOQ-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`,
    boqDate: makeDefaultDateStr(),
    status: 'Draft',
    projectId: initialProjectId || null,
    clientId: null,
    title: 'Interior Renovation & Furnishing',
    subject: 'Financial proposal of interior decoration works',
    projectLocation: '',
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    clientAddress: '',
    currency: 'BDT',
    introText: DEFAULT_PROPOSAL_INTRO,
    paymentTerms: DEFAULT_PAYMENT_TERMS,
    termsNotes: DEFAULT_TERMS_NOTES,
    subtotal: 0,
    discountType: 'fixed',
    discountValue: 0,
    discountAmount: 0,
    grandTotal: 0,
    measurementMode: 'shorthand',
  });

  const [items, setItems] = useState<ProposalLineItem[]>([makeBlankItem(false)]);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, msg });
    window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      setLoading(true);
      try {
        const [projRows, clientRows, settingsRes, existingDetail] = await Promise.all([
          apiFetch('/api/projects').catch(() => []),
          apiFetch('/api/clients').catch(() => []),
          apiFetch('/api/settings').catch(() => null),
          boqId ? apiFetch(`/api/boqs/${boqId}`) : Promise.resolve(null),
        ]);

        if (!active) return;

        setProjects(Array.isArray(projRows) ? projRows : []);
        setClients(Array.isArray(clientRows) ? clientRows : []);

        const comp = existingDetail?.company || settingsRes?.company || { name: companyName };
        const stg = existingDetail?.settings || settingsRes?.settings || {};
        setCompanyBrand(comp);

        if (existingDetail?.header) {
          const h = existingDetail.header;
          const p = existingDetail.project || {};
          const c = existingDetail.client || {};
          const loadedItems: ProposalLineItem[] = (existingDetail.items || []).map((it: any, idx: number) =>
            calculateArchitecturalItem({
              localId: it.id || `item-${idx}`,
              isSection: Boolean(it.isSection),
              itemName: it.description || '',
              itemDescription: it.itemDescription || '',
              materialSpec: it.materialSpec || '',
              unit: it.unit || 'sqft',
              height: String(it.lengthInput ?? '0').replace(/\.00$/, ''),
              width: String(it.widthHeightInput ?? '0').replace(/\.00$/, ''),
              quantity: Number(it.quantity ?? 1) || 1,
              sqft: Number(it.netQty ?? it.calculatedQty ?? 0) || 0,
              rate: Number(it.sellingRate ?? 0) || 0,
              totalPrice: Number(it.totalAmount ?? 0) || 0,
              itemCode: it.itemCode,
              workCategory: it.workCategory,
              location: it.location,
            })
          );

          const finalItems = loadedItems.length > 0 ? loadedItems : [makeBlankItem(false)];
          const discType: 'fixed' | 'percentage' = h.discountType === 'percentage' ? 'percentage' : 'fixed';
          const discVal = Number(h.discountValue || 0);
          const fin = calculateProposalFinancials(finalItems, discType, discVal);

          setItems(finalItems);
          setDoc({
            id: h.id,
            boqCode: h.boqCode || '',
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
            subject: h.subject || 'Financial proposal of interior decoration works',
            projectLocation: h.projectLocation || p.address || '',
            clientName: h.clientName || c.name || '',
            clientPhone: h.clientPhone || c.phone || '',
            clientEmail: h.clientEmail || c.email || '',
            clientAddress: h.clientAddress || c.address || '',
            currency: h.currency || stg.currency || 'BDT',
            introText: h.introText || stg.defaultIntro || DEFAULT_PROPOSAL_INTRO,
            paymentTerms: h.paymentTerms || stg.defaultPayment || DEFAULT_PAYMENT_TERMS,
            termsNotes: h.termsNotes || stg.termsAndConditions || DEFAULT_TERMS_NOTES,
            subtotal: fin.subtotal,
            discountType: discType,
            discountValue: discVal,
            discountAmount: fin.discountAmount,
            grandTotal: fin.grandTotal,
            measurementMode: h.measurementMode || 'shorthand',
          });

          if (h.id) {
            apiFetch('/api/recents', {
              method: 'POST',
              body: JSON.stringify({
                entityType: 'BOQ',
                entityId: h.id,
                title: `${h.boqCode} · ${h.title}`,
                subtitle: h.clientName || p.name || '',
                route: 'create_boq',
              }),
            }).catch(() => {});
          }
        } else {
          // Fresh Create BOQ form preloaded with company defaults and optional projectId
          const matchedProj = initialProjectId
            ? (projRows || []).find((pr: any) => pr.id === initialProjectId)
            : null;
          const matchedClient = matchedProj?.clientId
            ? (clientRows || []).find((cl: any) => cl.id === matchedProj.clientId)
            : null;

          setItems([makeBlankItem(false)]);
          setDoc((prev) => ({
            ...prev,
            id: undefined,
            boqDate: makeDefaultDateStr(),
            status: 'Draft',
            projectId: initialProjectId || null,
            clientId: matchedClient?.id || null,
            title: matchedProj ? `${matchedProj.name} Interior Works` : 'Interior Renovation & Furnishing',
            subject: matchedProj
              ? `Financial proposal of interior decoration works at ${matchedProj.name}`
              : 'Financial proposal of interior decoration works',
            projectLocation: matchedProj?.address || '',
            clientName: matchedClient?.name || '',
            clientPhone: matchedClient?.phone || '',
            clientEmail: matchedClient?.email || '',
            clientAddress: matchedClient?.address || '',
            currency: stg.currency || 'BDT',
            introText: stg.defaultIntro || DEFAULT_PROPOSAL_INTRO,
            paymentTerms: stg.defaultPayment || DEFAULT_PAYMENT_TERMS,
            termsNotes: stg.termsAndConditions || DEFAULT_TERMS_NOTES,
          }));
        }
      } catch (err: any) {
        if (active) showToast(err?.message || 'Failed to load BOQ editor.', 'error');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInitial();
    return () => {
      active = false;
    };
  }, [boqId, initialProjectId, companyName]);

  // Accept Quick Calculator transfer cleanly into item repeater
  useEffect(() => {
    if (pendingCalcTransfer && !loading) {
      const nextItem = calculateArchitecturalItem({
        localId: `calc-${Date.now()}`,
        isSection: false,
        itemName: pendingCalcTransfer.description || 'Calculated Interior Item',
        itemDescription: `Dimension ${pendingCalcTransfer.lengthInput} x ${pendingCalcTransfer.widthHeightInput}`,
        materialSpec: '',
        unit: (pendingCalcTransfer.unit || 'sqft').toLowerCase(),
        height: sanitizeArchitecturalDimensionInput(pendingCalcTransfer.lengthInput || '0'),
        width: sanitizeArchitecturalDimensionInput(pendingCalcTransfer.widthHeightInput || '0'),
        quantity: Number(pendingCalcTransfer.quantity || 1),
        sqft: 0,
        rate: Number(pendingCalcTransfer.sellingRate || 0),
        totalPrice: 0,
      });
      setItems((prev) => {
        const cleanPrev =
          prev.length === 1 && !prev[0].isSection && !prev[0].itemName.trim() ? [] : prev;
        return [...cleanPrev, nextItem];
      });
      showToast('Transferred Quick Calculator item into BOQ table.');
      onClearTransfer?.();
    }
  }, [pendingCalcTransfer, loading]);

  const financials = useMemo(
    () => calculateProposalFinancials(items, doc.discountType, doc.discountValue),
    [items, doc.discountType, doc.discountValue]
  );

  const { sectionByStartIndex, sectionByEndIndex } = useMemo(() => {
    const summaries = computeSectionSubtotals(items);
    return {
      sectionByStartIndex: new Map(summaries.map((s) => [s.sectionIndex, s])),
      sectionByEndIndex: new Map(summaries.map((s) => [s.endIndex, s])),
    };
  }, [items]);

  const liveDoc: ArchitecturalBoqDocument = useMemo(
    () => ({
      ...doc,
      subtotal: financials.subtotal,
      discountAmount: financials.discountAmount,
      grandTotal: financials.grandTotal,
    }),
    [doc, financials]
  );

  const handleProjectPick = (projectId: string) => {
    if (!projectId) {
      setDoc((d) => ({ ...d, projectId: null }));
      return;
    }
    const proj = projects.find((p) => p.id === projectId);
    const cli = proj?.clientId ? clients.find((c) => c.id === proj.clientId) : null;
    setDoc((d) => ({
      ...d,
      projectId,
      projectLocation: d.projectLocation || proj?.address || '',
      title: d.title === 'Interior Renovation & Furnishing' && proj?.name ? `${proj.name} Interior Works` : d.title,
      clientId: d.clientId || cli?.id || null,
      clientName: d.clientName || cli?.name || '',
      clientPhone: d.clientPhone || cli?.phone || '',
      clientEmail: d.clientEmail || cli?.email || '',
      clientAddress: d.clientAddress || cli?.address || '',
    }));
  };

  const handleClientPick = (clientId: string) => {
    if (!clientId) {
      setDoc((d) => ({ ...d, clientId: null }));
      return;
    }
    const cli = clients.find((c) => c.id === clientId);
    if (!cli) return;
    setDoc((d) => ({
      ...d,
      clientId: cli.id,
      clientName: cli.name || '',
      clientPhone: cli.phone || '',
      clientEmail: cli.email || '',
      clientAddress: cli.address || '',
    }));
  };

  const updateItemRow = (
    localId: string,
    patch: Partial<ProposalLineItem>,
    editedField?: 'height' | 'width' | 'quantity' | 'sqft' | 'rate' | 'totalPrice'
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.localId !== localId) return row;
        const merged = { ...row, ...patch };
        return editedField ? calculateArchitecturalItem(merged, editedField) : merged;
      })
    );
  };

  const handleAddRow = (isSection = false) => {
    setItems((prev) => [...prev, makeBlankItem(isSection)]);
  };

  const handleInsertItemAt = (insertIndex: number) => {
    setItems((prev) => {
      const copy = [...prev];
      copy.splice(insertIndex, 0, makeBlankItem(false));
      return copy;
    });
  };

  const handleDeleteRow = (localId: string) => {
    if (items.length <= 1) {
      showToast('At least one item row is required in the BOQ.', 'error');
      return;
    }
    setItems((prev) => prev.filter((r) => r.localId !== localId));
  };

  const handleMoveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleApplyTemplateIntoEditor = async (templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl || !tpl.items?.length) return;

    const newRows: ProposalLineItem[] = [
      { ...makeBlankItem(true), itemName: `${tpl.name} (${tpl.projectType || 'Scope'})` },
      ...tpl.items.map((ti: any) =>
        calculateArchitecturalItem({
          localId: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          isSection: false,
          itemName: ti.description || ti.workCategory || 'Template Item',
          itemDescription: '',
          materialSpec: ti.workCategory ? `${ti.workCategory} Standard Specification` : '',
          unit: (ti.unit || 'sqft').toLowerCase(),
          height: '10',
          width: '4',
          quantity: 1,
          sqft: 40,
          rate: Number(ti.sellingRate || 0),
          totalPrice: 40 * Number(ti.sellingRate || 0),
          workCategory: ti.workCategory,
          location: ti.location,
          materialRate: Number(ti.materialRate || 0),
          labourRate: Number(ti.labourRate || 0),
        })
      ),
    ];

    setItems((prev) => {
      const cleanPrev =
        prev.length === 1 && !prev[0].isSection && !prev[0].itemName.trim() ? [] : prev;
      return [...cleanPrev, ...newRows];
    });
    setShowTemplateModal(false);
    showToast(`Inserted ${tpl.items.length} items from template "${tpl.name}".`);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!doc.clientName.trim()) {
      showToast('Client Name & Title is required.', 'error');
      return;
    }

    const validItems = items.filter((it) => it.itemName.trim() !== '');
    if (validItems.length === 0) {
      showToast('Please add at least one item with a title before saving.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...doc,
        subtotal: financials.subtotal,
        discountAmount: financials.discountAmount,
        grandTotal: financials.grandTotal,
        items: validItems.map((it) => ({
          editorMode: 'architectural',
          isSection: it.isSection,
          itemName: it.itemName,
          itemDescription: it.itemDescription,
          materialSpec: it.materialSpec,
          unit: it.unit || (it.isSection ? 'section' : 'sqft'),
          height: it.height || '0',
          width: it.width || '0',
          quantity: Number(it.quantity || 1),
          sqft: Number(it.sqft || 0),
          rate: Number(it.rate || 0),
          totalPrice: Number(it.totalPrice || 0),
          itemCode: it.itemCode,
          workCategory: it.workCategory,
          location: it.location,
          materialRate: it.materialRate,
          labourRate: it.labourRate,
        })),
      };

      if (doc.id) {
        const res = await apiFetch(`/api/boqs/${doc.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        if (res?.header) {
          setDoc((d) => ({ ...d, boqCode: res.header.boqCode, id: res.header.id }));
        }
        showToast('BOQ updated and saved to database.');
      } else {
        const res = await apiFetch('/api/boqs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const newId = res?.header?.id;
        showToast(`New BOQ created (${res?.header?.boqCode || 'Saved'})!`);
        if (newId) {
          setDoc((d) => ({ ...d, id: newId, boqCode: res.header.boqCode || d.boqCode }));
          navigate(`/boqs/${newId}`, { replace: true });
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to save BOQ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <SpreadsheetSkeleton />;
  }

  const cur = doc.currency || 'BDT';
  const statusLower = (doc.status || 'Draft').toLowerCase();
  const statusBadgeClass = statusLower.includes('approved')
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
    : statusLower.includes('sent')
    ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-8">
      {/* Top Navigation Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <Link
            to="/boqs"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#00684a] transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All BOQs</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {doc.id ? (
                <>
                  Edit BOQ:{' '}
                  <span className="font-mono text-lg text-[#00684a] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-md">
                    {doc.boqCode}
                  </span>
                </>
              ) : (
                'Create New BOQ'
              )}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${statusBadgeClass}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              <span>{doc.status || 'Draft'}</span>
            </span>
            {doc.id && onSwitchToEngineering && (
              <button
                type="button"
                onClick={() => onSwitchToEngineering(doc.id!)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Wrench className="w-3 h-3" />
                <span>Engineering Costing &amp; BOM Sheet</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-[#00684a] text-xs font-semibold shadow-xs"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={() => printArchitecturalProposal(liveDoc, items, companyBrand)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-[#00684a] text-xs font-semibold shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={() => downloadArchitecturalProposalPdf(liveDoc, items, companyBrand)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00684a] hover:bg-[#005239] text-white text-xs font-semibold shadow-sm disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save BOQ'}</span>
          </button>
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

      {/* Top Info Cards: 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Project Overview Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <Briefcase className="w-4 h-4 text-[#00684a]" />
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                Project Specifications
              </h3>
            </div>
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200/60 dark:border-slate-700">
              Document Header
            </span>
          </div>

          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-5">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Quote Reference # <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={doc.boqCode}
                  onChange={(e) => setDoc({ ...doc, boqCode: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Quotation Date <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={doc.boqDate}
                  onChange={(e) => setDoc({ ...doc, boqDate: e.target.value })}
                  placeholder="e.g. 01 December, 2026"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                <select
                  value={doc.status}
                  onChange={(e) => setDoc({ ...doc, status: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                >
                  <option value="Draft">Draft</option>
                  <option value="Approved">Approved</option>
                  <option value="Sent">Sent to Client</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Project / Work Title <span className="text-red-500">*</span>
              </label>
              <input
                required
                value={doc.title}
                onChange={(e) => setDoc({ ...doc, title: e.target.value })}
                placeholder="e.g. Apartment 4A Interior Decoration Works"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject Line (Quotation Letter) <span className="text-red-500">*</span>
              </label>
              <input
                required
                value={doc.subject}
                onChange={(e) => setDoc({ ...doc, subject: e.target.value })}
                placeholder="e.g. Financial proposal of interior decoration works at apartment 4A."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-7">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Site Location / Address
                </label>
                <input
                  value={doc.projectLocation}
                  onChange={(e) => setDoc({ ...doc, projectLocation: e.target.value })}
                  placeholder="Apartment 4A, Road 4, Bashundhara R/A, Dhaka"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Link Project (Optional)
                </label>
                <select
                  value={doc.projectId || ''}
                  onChange={(e) => handleProjectPick(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                >
                  <option value="">Standalone Client BOQ</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectCode} · {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Client Information Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 gap-3">
            <div className="flex items-center gap-2.5">
              <User className="w-4 h-4 text-[#00684a]" />
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                Client Information
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {clients.length > 0 && (
                <select
                  aria-label="Autofill from CRM Client"
                  value={doc.clientId || ''}
                  onChange={(e) => handleClientPick(e.target.value)}
                  className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">Autofill CRM Client...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200/60 dark:border-slate-700">
                Recipient
              </span>
            </div>
          </div>

          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Client Name &amp; Title <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={doc.clientName}
                  onChange={(e) => setDoc({ ...doc, clientName: e.target.value })}
                  placeholder="e.g. Mr. Hasanur Rahman Porag"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number
                </label>
                <input
                  value={doc.clientPhone}
                  onChange={(e) => setDoc({ ...doc, clientPhone: e.target.value })}
                  placeholder="+880 1711-00 00 00"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={doc.clientEmail}
                  onChange={(e) => setDoc({ ...doc, clientEmail: e.target.value })}
                  placeholder="client@domain.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Currency
                </label>
                <input
                  value={doc.currency}
                  onChange={(e) => setDoc({ ...doc, currency: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Client Address Lines (Printed on Page 1)
              </label>
              <textarea
                rows={3}
                value={doc.clientAddress}
                onChange={(e) => setDoc({ ...doc, clientAddress: e.target.value })}
                placeholder={"Purbasha, Flat no. 4A, House no. 165, Road 4, Block A.\nBashundhara R/A, Dhaka 1229."}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Proposal Cover Letter & Payment Schedule */}
      <details className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden group">
        <summary className="flex items-center justify-between px-5 py-4 cursor-pointer select-none list-none border-b border-transparent group-open:border-slate-100 dark:group-open:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-[#00684a]" />
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Proposal Cover Letter &amp; Payment Schedule
            </h3>
          </div>
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 rounded border border-slate-200/60 dark:border-slate-700">
            Click to View / Edit
          </span>
        </summary>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Introductory / Salutation Letter (Page 1)
            </label>
            <textarea
              rows={5}
              value={doc.introText}
              onChange={(e) => setDoc({ ...doc, introText: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Mode Of Payment Milestones (Page 3)
            </label>
            <textarea
              rows={5}
              value={doc.paymentTerms}
              onChange={(e) => setDoc({ ...doc, paymentTerms: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
            />
          </div>
        </div>
      </details>

      {/* Repeater Section: Line Items Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Table2 className="w-4 h-4 text-[#00684a]" />
              <h3
                id="boq-estimation-table-heading"
                className="font-display font-bold text-sm text-slate-900 dark:text-white"
              >
                COST ESTIMATION OF INTERIOR DECORATION WORKS
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1 ml-6">
              Structured items matching the architectural format. SQFT = (Height × Width × Qty). Line Total = (SQFT × Rate). For service/fixed items, enter Amount directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const tRows = await apiFetch('/api/boq-templates').catch(() => []);
                setTemplates(Array.isArray(tRows) ? tRows : []);
                setShowTemplateModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#00684a]"
            >
              <Layers className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Insert Template</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddRow(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-[#00684a] hover:border-slate-300 shadow-xs"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>+ Add Section / Room</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddRow(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-[#00684a] dark:text-emerald-300 hover:bg-emerald-100"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add Item</span>
            </button>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="boq-estimation-table-heading"
          className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00684a]/40"
        >
          <table className="w-full text-left border-collapse text-xs min-w-[960px]">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <th scope="col" className="py-3 px-2.5 text-center w-14">Sl.</th>
                <th scope="col" className="py-3 px-2.5 min-w-[290px]">
                  Description (Item, Sizes &amp; Materials) <span className="text-red-500">*</span>
                </th>
                <th scope="col" className="py-3 px-2 text-center w-24">Height</th>
                <th scope="col" className="py-3 px-2 text-center w-24">Width</th>
                <th scope="col" className="py-3 px-2 text-center w-20">Qty</th>
                <th scope="col" className="py-3 px-2 text-right w-28">Sft</th>
                <th scope="col" className="py-3 px-2 text-right w-32">Per Sft</th>
                <th scope="col" className="py-3 px-2 text-right w-36">Amount</th>
                <th scope="col" className="py-3 px-2 text-center w-14">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item, idx) => {
                const sectionStart = item.isSection ? sectionByStartIndex.get(idx) : undefined;
                const sectionEnd = sectionByEndIndex.get(idx);
                return (
                  <React.Fragment key={item.localId}>
                    <tr
                      className={
                        item.isSection
                          ? 'bg-slate-50 dark:bg-slate-800/60 border-y-2 border-slate-300 dark:border-slate-700'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors'
                      }
                    >
                      <td className="py-2.5 px-2 text-center align-top pt-3">
                        <div className="flex flex-col items-center gap-1">
                          <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="flex items-center gap-0.5 text-slate-400">
                            <button
                              type="button"
                              onClick={() => handleMoveRow(idx, -1)}
                              disabled={idx === 0}
                              className="p-0.5 hover:text-slate-700 disabled:opacity-25"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveRow(idx, 1)}
                              disabled={idx === items.length - 1}
                              className="p-0.5 hover:text-slate-700 disabled:opacity-25"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-2.5 align-top space-y-1.5">
                        <input
                          required
                          value={item.itemName}
                          onChange={(e) => updateItemRow(item.localId, { itemName: e.target.value })}
                          placeholder={
                            item.isSection
                              ? 'Section / Room Header (e.g. Child Room, Living Area)'
                              : 'Item Title (e.g. Master Bed Cabinet)'
                          }
                          className={
                            item.isSection
                              ? 'w-full px-2.5 py-2 rounded-md border border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-900 font-bold text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#00684a]'
                              : 'w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold text-[13px] text-slate-900 dark:text-white focus:outline-none focus:border-[#00684a]'
                          }
                        />
                        {!item.isSection && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <textarea
                              rows={2}
                              value={item.itemDescription}
                              onChange={(e) =>
                                updateItemRow(item.localId, { itemDescription: e.target.value })
                              }
                              placeholder={'Sizes / Breakdown (e.g. Size 3\'6" x 2\'6")'}
                              className="w-full px-2 py-1.5 text-[11.5px] leading-snug rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                            />
                            <textarea
                              rows={2}
                              value={item.materialSpec}
                              onChange={(e) =>
                                updateItemRow(item.localId, { materialSpec: e.target.value })
                              }
                              placeholder="Materials / Specs (e.g. Acrylic Sheet, 18mm Gorjon Board)"
                              className="w-full px-2 py-1.5 text-[11.5px] leading-snug rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                            />
                          </div>
                        )}
                      </td>

                      {item.isSection ? (
                        <td
                          colSpan={6}
                          className="py-3 px-4 align-middle text-slate-500 dark:text-slate-400 text-[11.5px] font-semibold italic"
                        >
                          {sectionStart && sectionStart.itemCount > 0
                            ? `Section Header · ${sectionStart.itemCount} ${sectionStart.itemCount === 1 ? 'item' : 'items'} in this section`
                            : 'Section Header · Add items below to calculate section total'}
                        </td>
                      ) : (
                        <>
                          <td className="py-2.5 px-1.5 align-top">
                            <input
                              inputMode="decimal"
                              value={item.height}
                              onChange={(e) =>
                                updateItemRow(
                                  item.localId,
                                  { height: sanitizeArchitecturalDimensionInput(e.target.value) },
                                  'height'
                                )
                              }
                              onBlur={() => {
                                if (item.height.endsWith('.')) {
                                  updateItemRow(item.localId, { height: item.height.slice(0, -1) }, 'height');
                                }
                              }}
                              placeholder="0"
                              className="w-full h-10 px-2 text-center font-semibold text-sm tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 align-top">
                            <input
                              inputMode="decimal"
                              value={item.width}
                              onChange={(e) =>
                                updateItemRow(
                                  item.localId,
                                  { width: sanitizeArchitecturalDimensionInput(e.target.value) },
                                  'width'
                                )
                              }
                              onBlur={() => {
                                if (item.width.endsWith('.')) {
                                  updateItemRow(item.localId, { width: item.width.slice(0, -1) }, 'width');
                                }
                              }}
                              placeholder="0"
                              className="w-full h-10 px-2 text-center font-semibold text-sm tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 align-top">
                            <input
                              type="number"
                              step="1"
                              min="1"
                              value={item.quantity}
                              onChange={(e) =>
                                updateItemRow(
                                  item.localId,
                                  { quantity: Math.max(1, Number(e.target.value) || 1) },
                                  'quantity'
                                )
                              }
                              className="w-full h-10 px-2 text-center font-semibold text-sm tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 align-top">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.sqft > 0 ? item.sqft : ''}
                              onChange={(e) =>
                                updateItemRow(
                                  item.localId,
                                  { sqft: Number(e.target.value) || 0 },
                                  'sqft'
                                )
                              }
                              placeholder="0"
                              className="w-full h-10 px-2.5 text-right font-bold text-sm tabular-nums rounded-md border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 focus:outline-none focus:border-[#00684a]"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 align-top">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.rate > 0 ? item.rate : ''}
                              onChange={(e) =>
                                updateItemRow(
                                  item.localId,
                                  { rate: Number(e.target.value) || 0 },
                                  'rate'
                                )
                              }
                              placeholder="0"
                              className="w-full h-10 px-2.5 text-right font-semibold text-sm tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 align-top">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.totalPrice > 0 ? item.totalPrice : ''}
                              onChange={(e) =>
                                updateItemRow(
                                  item.localId,
                                  { totalPrice: Number(e.target.value) || 0 },
                                  'totalPrice'
                                )
                              }
                              placeholder="0"
                              className="w-full h-10 px-2.5 text-right font-bold text-sm tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#00684a]"
                            />
                          </td>
                        </>
                      )}

                      <td className="py-2.5 px-2 text-center align-top pt-3">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(item.localId)}
                          title={item.isSection ? 'Delete Section' : 'Delete Row'}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>

                    {sectionEnd && (
                      <tr className="bg-emerald-50/70 dark:bg-emerald-950/30 border-t border-emerald-200 dark:border-emerald-800/70 border-b-2">
                        <td colSpan={7} className="py-2.5 px-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleInsertItemAt(idx + 1)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-[#00684a] dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Item to Section</span>
                            </button>
                            <div className="flex items-center gap-2 ml-auto">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-200">
                                {sectionEnd.itemCount}{' '}
                                {sectionEnd.itemCount === 1 ? 'item' : 'items'}
                              </span>
                              <span className="font-display font-bold text-xs text-slate-800 dark:text-slate-100">
                                {sectionEnd.sectionName.trim()
                                  ? `Total — ${sectionEnd.sectionName.trim()}`
                                  : 'Section Total'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-display font-extrabold text-sm tabular-nums text-[#00684a] dark:text-emerald-300 whitespace-nowrap">
                          {cur} {formatNumberEN(sectionEnd.totalAmount, true)}
                        </td>
                        <td className="py-2.5 px-2" />
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddRow(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-[#00684a] dark:text-emerald-300 hover:bg-emerald-100"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add Item</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddRow(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#00684a]"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>+ Add Section / Room</span>
            </button>
          </div>
          <span className="text-xs text-slate-400">
            All calculations update dynamically in real time.
          </span>
        </div>
      </div>

      {/* Bottom Split Summary & Terms Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Terms & Condition Box */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <FileText className="w-4 h-4 text-[#00684a]" />
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Terms &amp; Condition (Printed on Page 3)
            </h3>
          </div>
          <div className="p-5 text-xs">
            <textarea
              rows={9}
              value={doc.termsNotes}
              onChange={(e) => setDoc({ ...doc, termsNotes: e.target.value })}
              placeholder="Enter standard contractual conditions..."
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-[#00684a]"
            />
            <p className="text-[11.5px] text-slate-400 mt-2">
              These contractual conditions appear cleanly on the closing page of the proposal PDF.
            </p>
          </div>
        </div>

        {/* Financial Summary Box */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <DollarSign className="w-4 h-4 text-[#00684a]" />
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Financial Summary
            </h3>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Cost Estimation Subtotal</span>
              <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {cur} {formatNumberEN(financials.subtotal, true)}
              </span>
            </div>

            {/* Discount Control */}
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Discount Mode
                </label>
                <div className="inline-flex bg-slate-200 dark:bg-slate-900 p-0.5 rounded-md gap-0.5">
                  <button
                    type="button"
                    onClick={() => setDoc({ ...doc, discountType: 'fixed' })}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all ${
                      doc.discountType === 'fixed'
                        ? 'bg-white dark:bg-slate-800 text-[#00684a] dark:text-emerald-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Amount ({cur})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDoc({ ...doc, discountType: 'percentage' })}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all ${
                      doc.discountType === 'percentage'
                        ? 'bg-white dark:bg-slate-800 text-[#00684a] dark:text-emerald-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Percentage (%)
                  </button>
                </div>
              </div>

              <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden">
                <span className="px-3 h-9 flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 border-r border-slate-300 dark:border-slate-700 min-w-[48px]">
                  {doc.discountType === 'percentage' ? '%' : cur}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={doc.discountValue || ''}
                  onChange={(e) =>
                    setDoc({ ...doc, discountValue: Math.max(0, Number(e.target.value) || 0) })
                  }
                  placeholder="0.00"
                  className="flex-1 h-9 px-3 text-right font-semibold text-sm tabular-nums bg-transparent focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-dashed border-slate-300 dark:border-slate-700 text-xs">
                <span className="font-medium text-slate-500">Total Deduction:</span>
                <span className="font-bold text-red-600 dark:text-red-400 tabular-nums">
                  - {cur} {formatNumberEN(financials.discountAmount, true)}
                </span>
              </div>
            </div>

            {/* Grand Total Banner */}
            <div className="bg-[#0f172a] text-white px-5 py-4 rounded-lg flex items-center justify-between shadow-md">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Grand Total (Net Payable)
              </span>
              <span className="text-xl font-extrabold text-[#34d399] tabular-nums">
                {cur} {formatNumberEN(financials.grandTotal, true)}
              </span>
            </div>

            {/* Summary Stack Buttons */}
            <div className="space-y-2.5 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#00684a] hover:bg-[#005239] text-white text-xs font-semibold shadow-sm disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving BOQ...' : 'Save & Calculate BOQ'}</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => printArchitecturalProposal(liveDoc, items, companyBrand)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:text-[#00684a] text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print BOQ</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadArchitecturalProposalPdf(liveDoc, items, companyBrand)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Template Picker Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Insert Reusable BOQ Template</h3>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            {templates.length === 0 ? (
              <p className="text-slate-500">No templates saved yet.</p>
            ) : (
              <div className="space-y-2.5">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono font-semibold text-[#00684a]">
                        {tpl.code} · {tpl.projectType}
                      </div>
                      <div className="font-bold text-sm mt-0.5">{tpl.name}</div>
                      <div className="text-slate-500">{tpl.items?.length || 0} standard items</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyTemplateIntoEditor(tpl.id)}
                      className="px-3.5 py-2 rounded-lg bg-[#00684a] text-white font-semibold shrink-0"
                    >
                      Insert Room Items
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Proposal Print/PDF Preview Modal */}
      {showPreview && (
        <BoqProposalPreviewModal
          doc={liveDoc}
          items={items}
          company={companyBrand}
          onClose={() => setShowPreview(false)}
        />
      )}
    </form>
  );
};
