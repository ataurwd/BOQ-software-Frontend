import React, { useEffect, useState, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Copy,
  Trash2,
  Save,
  Lock,
  CheckCircle2,
  GitCompare,
  Download,
  Undo2,
  Redo2,
  ArrowUp,
  ArrowDown,
  ClipboardPaste,
  AlertCircle,
  FileSpreadsheet,
  Layers,
  Package,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  calculateBoqRow,
  parseMeasurement,
  MeasurementMode,
  CalcMethod,
  DeductionScope,
  CostingMode,
} from '../utils/measurement';
import { formatBDT } from '../utils/accounting';
import { downloadExcelReport, downloadPdfReport } from '../utils/exporters';
import { CalculatorTransferPayload } from './QuickCalculatorModal';
import { SpreadsheetSkeleton, TableSkeleton } from './Skeleton';

export interface EditableBoqRow {
  localId: string;
  slNumber: number;
  itemCode: string;
  workCategory: string;
  location: string;
  description: string;
  calcMethod: CalcMethod;
  lengthInput: string;
  widthHeightInput: string;
  depthInput: string;
  quantity: number;
  unit: string;
  deductionQty: number;
  deductionScope: DeductionScope;
  wastagePct: number;
  costingMode: CostingMode;
  allInclusiveRate: number;
  materialRate: number;
  labourRate: number;
  sellingRate: number;
  isManualOverride: boolean;
  overrideReason: string;
  manualQty?: string;
  customFormula: string;
  remarks: string;
}

interface BoqEditorViewProps {
  companyName: string;
  initialBoqId?: string;
  openNewModal?: boolean;
  createKey?: string;
  initialProjectId?: string;
  initialVersionId?: string;
  pendingCalcTransfer?: CalculatorTransferPayload | null;
  onClearTransfer?: () => void;
  onNavigate?: (page: string, params?: any) => void;
  onSelectBoqId?: (boqId: string) => void;
  onCloseNewModal?: (fallbackBoqId?: string) => void;
}

export const AllBoqsView: React.FC<{ onOpenBoq: (id: string) => void; onCreateNew: () => void }> = ({
  onOpenBoq: _onOpenBoq,
  onCreateNew: _onCreateNew,
}) => {
  const [boqs, setBoqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/boqs')
      .then(setBoqs)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">All Bills of Quantities (BOQ)</h1>
          <p className="text-xs text-slate-500 mt-0.5">Select any BOQ to open the Bangladeshi feet-inch spreadsheet editor or compare revisions.</p>
        </div>
        <Link
          to="/boqs/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Create New BOQ</span>
        </Link>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        {loading ? (
          <TableSkeleton rows={6} cols={8} />
        ) : boqs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No BOQs created yet.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <th className="py-3 px-4 font-semibold">BOQ Code</th>
                <th className="py-3 px-4 font-semibold">Title</th>
                <th className="py-3 px-4 font-semibold">Project</th>
                <th className="py-3 px-4 font-semibold">Active Version</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Est. Cost</th>
                <th className="py-3 px-4 font-semibold text-right">Selling Total</th>
                <th className="py-3 px-4 font-semibold text-right">Est. Profit</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {boqs.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">
                    <Link to={`/boqs/${b.id}`} className="hover:underline">
                      {b.boqCode}
                    </Link>
                  </td>
                  <td className="py-3 px-4 font-medium">
                    <Link to={`/boqs/${b.id}`} className="hover:text-[#2563EB] hover:underline">
                      {b.title}
                    </Link>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                    {b.projectId ? (
                      <Link to={`/projects/${b.projectId}`} className="hover:text-[#2563EB] hover:underline">
                        {b.projectName}
                      </Link>
                    ) : (
                      b.projectName
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono">{b.activeVersionLabel}</td>
                  <td className="py-3 px-4">{b.status}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(b.totalCost)}</td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{formatBDT(b.totalAmount)}</td>
                  <td className="py-3 px-4 text-right font-mono text-[#10B981] tabular-nums">{formatBDT(b.totalProfit)}</td>
                  <td className="py-3 px-4 text-right">
                    <Link
                      to={`/boqs/${b.id}`}
                      className="inline-block px-3 py-1.5 rounded-md bg-[#0F172A] dark:bg-[#2563EB] text-white text-xs font-medium hover:opacity-90"
                    >
                      Open Sheet
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export const BoqEditorView: React.FC<BoqEditorViewProps> = ({
  companyName,
  initialBoqId,
  openNewModal,
  createKey,
  initialProjectId,
  initialVersionId,
  pendingCalcTransfer,
  onClearTransfer,
  onSelectBoqId,
  onCloseNewModal,
}) => {
  const [boqList, setBoqList] = useState<any[]>([]);
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedBoqId, setSelectedBoqId] = useState<string>(initialBoqId || '');
  const [boqDetail, setBoqDetail] = useState<any>(null);
  const [activeVersionId, setActiveVersionId] = useState<string>('');
  const [measurementMode, setMeasurementMode] = useState<MeasurementMode>('shorthand');
  const [groupBy, setGroupBy] = useState<'none' | 'location' | 'category'>('none');

  const [rows, setRows] = useState<EditableBoqRow[]>([]);
  const [undoStack, setUndoStack] = useState<EditableBoqRow[][]>([]);
  const [redoStack, setRedoStack] = useState<EditableBoqRow[][]>([]);

  const [loadingDetail, setLoadingDetail] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [autosaveState, setAutosaveState] = useState('');
  const [expectedVersion, setExpectedVersion] = useState<number | undefined>(undefined);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Modals
  const [showNewBoqModal, setShowNewBoqModal] = useState(Boolean(openNewModal));
  const [newBoqProjectId, setNewBoqProjectId] = useState(initialProjectId || '');
  const [newBoqTitle, setNewBoqTitle] = useState('');
  const [newBoqMode, setNewBoqMode] = useState<MeasurementMode>('shorthand');
  const [newBoqNotes, setNewBoqNotes] = useState('');
  const [newBoqErr, setNewBoqErr] = useState('');

  useEffect(() => {
    if (openNewModal) {
      setShowNewBoqModal(true);
      setNewBoqErr('');
    }
  }, [openNewModal, createKey]);

  useEffect(() => {
    if (initialProjectId) {
      setNewBoqProjectId(initialProjectId);
    }
  }, [initialProjectId]);

  const closeNewBoqModal = () => {
    setShowNewBoqModal(false);
    setNewBoqErr('');
    if (openNewModal) {
      onCloseNewModal?.(selectedBoqId || undefined);
    }
  };

  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareV1, setCompareV1] = useState('');
  const [compareV2, setCompareV2] = useState('');
  const [compareDiffs, setCompareDiffs] = useState<any[]>([]);

  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const [showBulkRateModal, setShowBulkRateModal] = useState(false);
  const [bulkPct, setBulkPct] = useState('5');

  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);
  const [showBomModal, setShowBomModal] = useState(false);
  const [bomData, setBomData] = useState<{ boqCode?: string; requirements: any[] }>({ requirements: [] });

  const loadList = async () => {
    try {
      const [bList, pList, cList] = await Promise.all([
        apiFetch('/api/boqs'),
        apiFetch('/api/projects'),
        apiFetch('/api/categories'),
      ]);
      setBoqList(bList);
      setProjectsList(pList);
      setCategories(cList);
      if (!selectedBoqId && bList.length > 0) {
        setSelectedBoqId(bList[0].id);
      } else if (bList.length === 0 && !initialBoqId) {
        setLoadingDetail(false);
      }
      if (pList.length > 0 && !newBoqProjectId) {
        setNewBoqProjectId(pList[0].id);
      }
    } catch {
      setLoadingDetail(false);
    }
  };

  const loadBoqDetail = async (id: string, versionId?: string) => {
    if (!id) return;
    setLoadingDetail(true);
    try {
      const qs = versionId ? `?versionId=${versionId}` : '';
      const detail = await apiFetch(`/api/boqs/${id}${qs}`);
      setBoqDetail(detail);
      setActiveVersionId(detail.activeVersion?.id || '');
      setExpectedVersion(detail.activeVersion?.version);
      setMeasurementMode((detail.header?.measurementMode || 'shorthand') as MeasurementMode);
      const mapped: EditableBoqRow[] = (detail.items || []).map((it: any, idx: number) => ({
        localId: it.id || `row-${idx}`,
        slNumber: idx + 1,
        itemCode: it.itemCode,
        workCategory: it.workCategory,
        location: it.location,
        description: it.description,
        calcMethod: it.calcMethod as CalcMethod,
        lengthInput: it.lengthInput || '0',
        widthHeightInput: it.widthHeightInput || '0',
        depthInput: it.depthInput || '0',
        quantity: Number(it.quantity || 1),
        unit: it.unit || 'SFT',
        deductionQty: Number(it.deductionQty || 0),
        deductionScope: (it.deductionScope === 'per_item' ? 'per_item' : 'total_line') as DeductionScope,
        wastagePct: Number(it.wastagePct || 0),
        costingMode: (it.costingMode === 'all_inclusive' ? 'all_inclusive' : 'detailed') as CostingMode,
        allInclusiveRate: Number(it.allInclusiveRate || 0),
        materialRate: Number(it.materialRate || 0),
        labourRate: Number(it.labourRate || 0),
        sellingRate: Number(it.sellingRate || 0),
        isManualOverride: Boolean(it.isManualOverride),
        overrideReason: it.overrideReason || '',
        manualQty: it.isManualOverride ? String(it.calculatedQty) : '',
        customFormula: it.customFormula || '',
        remarks: it.remarks || '',
      }));
      setRows(mapped);
      setUndoStack([]);
      setRedoStack([]);
      setDirty(false);
      setAutosaveState('Saved');

      if (detail.header?.id) {
        apiFetch('/api/recents', {
          method: 'POST',
          body: JSON.stringify({
            entityType: 'BOQ',
            entityId: detail.header.id,
            title: `${detail.header.boqCode} · ${detail.header.title}`,
            subtitle: detail.project?.name || '',
            route: 'create_boq',
          }),
        }).catch(() => {});
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (initialBoqId) setSelectedBoqId(initialBoqId);
  }, [initialBoqId]);

  useEffect(() => {
    if (selectedBoqId) {
      loadBoqDetail(selectedBoqId, initialBoqId === selectedBoqId ? initialVersionId : undefined);
    }
  }, [selectedBoqId, initialVersionId]);

  // Receive measurement transfer from Quick Calculator
  useEffect(() => {
    if (pendingCalcTransfer && boqDetail && !boqDetail.activeVersion?.isLocked) {
      const nextRow: EditableBoqRow = {
        localId: `calc-${Date.now()}`,
        slNumber: rows.length + 1,
        itemCode: `ITM-${String(rows.length + 1).padStart(2, '0')}`,
        workCategory: categories[0]?.name || 'General Work',
        location: 'Main Zone',
        description: pendingCalcTransfer.description,
        calcMethod: pendingCalcTransfer.calcMethod,
        lengthInput: pendingCalcTransfer.lengthInput,
        widthHeightInput: pendingCalcTransfer.widthHeightInput,
        depthInput: pendingCalcTransfer.depthInput,
        quantity: pendingCalcTransfer.quantity,
        unit: pendingCalcTransfer.unit,
        deductionQty: pendingCalcTransfer.deductionQty || 0,
        deductionScope: 'total_line',
        wastagePct: pendingCalcTransfer.wastagePct,
        costingMode: 'detailed',
        allInclusiveRate: 0,
        materialRate: pendingCalcTransfer.materialRate,
        labourRate: pendingCalcTransfer.labourRate,
        sellingRate: pendingCalcTransfer.sellingRate,
        isManualOverride: false,
        overrideReason: '',
        customFormula: '',
        remarks: 'Transferred from Quick Calculator',
      };
      setRows((prev) => [...prev, nextRow]);
      setDirty(true);
      setAutosaveState('Unsaved changes');
      setStatusMsg('Transferred calculation into BOQ sheet.');
      onClearTransfer?.();
    }
  }, [pendingCalcTransfer, boqDetail]);

  const isLocked = Boolean(boqDetail?.activeVersion?.isLocked);

  const pushUndo = (current: EditableBoqRow[]) => {
    setUndoStack((prev) => [...prev.slice(-20), current]);
    setRedoStack([]);
  };

  const updateRow = (localId: string, patch: Partial<EditableBoqRow>) => {
    if (isLocked) return;
    setDirty(true);
    setAutosaveState('Unsaved changes');
    setRows((prev) => {
      pushUndo(prev);
      return prev.map((r) => (r.localId === localId ? { ...r, ...patch } : r));
    });
  };

  const addRow = () => {
    if (isLocked) return;
    pushUndo(rows);
    const idx = rows.length + 1;
    setDirty(true);
    setAutosaveState('Unsaved changes');
    setRows([
      ...rows,
      {
        localId: `new-${Date.now()}-${idx}`,
        slNumber: idx,
        itemCode: `ITM-${String(idx).padStart(2, '0')}`,
        workCategory: categories[0]?.name || 'General Work',
        location: 'Main Zone',
        description: '',
        calcMethod: 'face_area',
        lengthInput: '0',
        widthHeightInput: '0',
        depthInput: '0',
        quantity: 1,
        unit: 'SFT',
        deductionQty: 0,
        deductionScope: 'total_line',
        wastagePct: 5,
        costingMode: 'detailed',
        allInclusiveRate: 0,
        materialRate: 0,
        labourRate: 0,
        sellingRate: 0,
        isManualOverride: false,
        overrideReason: '',
        customFormula: '',
        remarks: '',
      },
    ]);
  };

  const duplicateRow = (row: EditableBoqRow) => {
    if (isLocked) return;
    pushUndo(rows);
    setDirty(true);
    setAutosaveState('Unsaved changes');
    const copy: EditableBoqRow = {
      ...row,
      localId: `dup-${Date.now()}`,
      slNumber: rows.length + 1,
      itemCode: `${row.itemCode}-B`,
    };
    setRows([...rows, copy]);
  };

  const deleteRow = (localId: string) => {
    if (isLocked) return;
    pushUndo(rows);
    setDirty(true);
    setAutosaveState('Unsaved changes');
    setRows(rows.filter((r) => r.localId !== localId).map((r, idx) => ({ ...r, slNumber: idx + 1 })));
  };

  const moveRow = (idx: number, dir: -1 | 1) => {
    if (isLocked) return;
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    pushUndo(rows);
    setDirty(true);
    setAutosaveState('Unsaved changes');
    const next = [...rows];
    const [removed] = next.splice(idx, 1);
    next.splice(target, 0, removed);
    setRows(next.map((r, i) => ({ ...r, slNumber: i + 1 })));
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || isLocked) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, rows]);
    setUndoStack((u) => u.slice(0, -1));
    setDirty(true);
    setAutosaveState('Unsaved changes');
    setRows(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || isLocked) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, rows]);
    setRedoStack((r) => r.slice(0, -1));
    setDirty(true);
    setAutosaveState('Unsaved changes');
    setRows(next);
  };

  // Live calculation per row using Bangladeshi Feet-Inch Engine
  const calculatedRows = useMemo(() => {
    return rows.map((row) => {
      try {
        const lenParsed = parseMeasurement(row.lengthInput || '0', measurementMode);
        const whParsed = parseMeasurement(row.widthHeightInput || '0', measurementMode);
        const calc = calculateBoqRow({
          calcMethod: row.calcMethod,
          measurementMode,
          lengthInput: row.lengthInput,
          widthHeightInput: row.widthHeightInput,
          depthInput: row.depthInput,
          quantity: row.quantity,
          deductionQty: row.deductionQty,
          deductionScope: row.deductionScope,
          wastagePct: row.wastagePct,
          costingMode: row.costingMode,
          allInclusiveRate: row.allInclusiveRate,
          materialRate: row.materialRate,
          labourRate: row.labourRate,
          sellingRate: row.sellingRate,
          customFormula: row.customFormula,
          manualOverrideQty: row.isManualOverride ? row.manualQty : null,
        });
        return {
          row,
          error: null as string | null,
          lenDisplay: lenParsed.architecturalDisplay,
          whDisplay: whParsed.architecturalDisplay,
          lenInches: lenParsed.totalInches.toFixed(0),
          whInches: whParsed.totalInches.toFixed(0),
          calc,
        };
      } catch (err: any) {
        return {
          row,
          error: err?.message || 'Invalid measurement',
          lenDisplay: 'Invalid',
          whDisplay: 'Invalid',
          lenInches: '0',
          whInches: '0',
          calc: null,
        };
      }
    });
  }, [rows, measurementMode]);

  const totals = useMemo(() => {
    let totalCost = 0;
    let totalAmount = 0;
    let totalProfit = 0;
    let hasError = false;
    for (const cr of calculatedRows) {
      if (cr.error || !cr.calc) {
        hasError = true;
      } else {
        totalCost += cr.calc.totalCost.toNumber();
        totalAmount += cr.calc.totalAmount.toNumber();
        totalProfit += cr.calc.profit.toNumber();
      }
    }
    return { totalCost, totalAmount, totalProfit, hasError };
  }, [calculatedRows]);

  const performSave = async (isAuto = false) => {
    if (!activeVersionId || isLocked || totals.hasError) return;
    if (isAuto) setAutosaveState('Autosaving...');
    else {
      setSaving(true);
      setErrorMsg('');
      setStatusMsg('');
    }
    try {
      const res = await apiFetch(`/api/boq-versions/${activeVersionId}/items`, {
        method: 'PUT',
        body: JSON.stringify({ items: rows, measurementMode, expectedVersion }),
      });
      if (res?.version !== undefined) setExpectedVersion(res.version);
      setDirty(false);
      setAutosaveState('Saved');
      if (!isAuto) {
        setStatusMsg('BOQ saved & recalculated in database.');
        await loadList();
        await loadBoqDetail(selectedBoqId, activeVersionId);
      }
    } catch (err: any) {
      const msg = err.message || 'Save failed';
      setErrorMsg(msg);
      setAutosaveState('Save paused');
    } finally {
      if (!isAuto) setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!activeVersionId || isLocked) return;
    if (totals.hasError) {
      setErrorMsg('Please fix invalid measurement entries before saving.');
      return;
    }
    await performSave(false);
  };

  const autosaveTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!dirty || isLocked || totals.hasError || !activeVersionId || saving) return;
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      performSave(true);
    }, 1800);
    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [dirty, rows, measurementMode, isLocked, totals.hasError, activeVersionId]);

  const openTemplatesModal = async () => {
    const tRows = await apiFetch('/api/boq-templates');
    setTemplates(tRows);
    setShowTemplateModal(true);
  };

  const handleApplyTemplate = async (templateId: string) => {
    if (!selectedBoqId) return;
    setErrorMsg('');
    try {
      const res = await apiFetch(`/api/boqs/${selectedBoqId}/apply-template`, {
        method: 'POST',
        body: JSON.stringify({ templateId }),
      });
      setShowTemplateModal(false);
      setStatusMsg(`Injected ${res.added} template line items into BOQ.`);
      await loadList();
      await loadBoqDetail(selectedBoqId, activeVersionId);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to apply template');
    }
  };

  const openBomModal = async () => {
    if (!selectedBoqId) return;
    const data = await apiFetch(`/api/boqs/${selectedBoqId}/material-requirements`);
    setBomData(data);
    setShowBomModal(true);
  };

  const handleCreateNewVersion = async (approve = false) => {
    if (!selectedBoqId) return;
    const label = approve
      ? 'Client Approved'
      : `Revised V${(boqDetail?.versions?.length || 1) + 1}`;
    try {
      const newVer = await apiFetch(`/api/boqs/${selectedBoqId}/versions`, {
        method: 'POST',
        body: JSON.stringify({
          sourceVersionId: activeVersionId,
          versionLabel: label,
          lockVersion: approve,
          approveAsClientContract: approve,
          notes: approve ? 'Approved & locked against project contract value.' : 'Working revision cloned.',
        }),
      });
      setStatusMsg(`Created version "${newVer.versionLabel}".`);
      await loadList();
      await loadBoqDetail(selectedBoqId, newVer.id);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create version');
    }
  };

  const handleCreateNewBoq = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewBoqErr('');
    if (!newBoqProjectId) {
      setNewBoqErr('Please create or select a Project first.');
      return;
    }
    try {
      const res = await apiFetch('/api/boqs', {
        method: 'POST',
        body: JSON.stringify({
          projectId: newBoqProjectId,
          title: newBoqTitle,
          measurementMode: newBoqMode,
          notes: newBoqNotes,
        }),
      });
      setShowNewBoqModal(false);
      setNewBoqTitle('');
      setNewBoqNotes('');
      await loadList();
      setSelectedBoqId(res.header.id);
      onSelectBoqId?.(res.header.id);
    } catch (err: any) {
      setNewBoqErr(err.message || 'Failed to create BOQ');
    }
  };

  const handleCompare = async () => {
    if (!compareV1 || !compareV2) return;
    const res = await apiFetch(`/api/boq-versions/compare?v1=${compareV1}&v2=${compareV2}`);
    setCompareDiffs(res.diffs || []);
  };

  const handleExcelPaste = () => {
    if (isLocked || !pasteText.trim()) return;
    const lines = pasteText.trim().split(/\r?\n/);
    const newRows: EditableBoqRow[] = [];
    lines.forEach((line, idx) => {
      const cols = line.split(/\t|,/);
      if (cols.length >= 3) {
        newRows.push({
          localId: `paste-${Date.now()}-${idx}`,
          slNumber: rows.length + idx + 1,
          itemCode: cols[0]?.trim() || `PST-${rows.length + idx + 1}`,
          workCategory: cols[1]?.trim() || 'Furniture & Joinery',
          location: cols[2]?.trim() || 'General',
          description: cols[3]?.trim() || cols[1]?.trim() || 'Imported Item',
          calcMethod: 'face_area',
          lengthInput: cols[4]?.trim() || '9.4',
          widthHeightInput: cols[5]?.trim() || '5.11',
          depthInput: '0',
          quantity: Number(cols[6]) || 1,
          unit: cols[7]?.trim() || 'SFT',
          deductionQty: 0,
          deductionScope: 'total_line',
          wastagePct: 5,
          costingMode: 'detailed',
          allInclusiveRate: 0,
          materialRate: Number(cols[8]) || 850,
          labourRate: Number(cols[9]) || 300,
          sellingRate: Number(cols[10]) || 1500,
          isManualOverride: false,
          overrideReason: '',
          customFormula: '',
          remarks: 'Pasted from Excel',
        });
      }
    });
    if (newRows.length > 0) {
      pushUndo(rows);
      setRows([...rows, ...newRows]);
      setDirty(true);
      setAutosaveState('Unsaved changes');
      setShowPasteModal(false);
      setPasteText('');
      setStatusMsg(`Imported ${newRows.length} rows from clipboard.`);
    }
  };

  const handleBulkRateUpdate = () => {
    if (isLocked) return;
    const pct = Number(bulkPct) || 0;
    const factor = 1 + pct / 100;
    pushUndo(rows);
    setDirty(true);
    setAutosaveState('Unsaved changes');
    setRows(
      rows.map((r) => ({
        ...r,
        sellingRate: Number((r.sellingRate * factor).toFixed(2)),
      }))
    );
    setShowBulkRateModal(false);
    setStatusMsg(`Adjusted selling rates by ${pct}%.`);
  };

  const handleExport = (type: 'excel' | 'pdf') => {
    const config = {
      reportCode: boqDetail?.header?.boqCode || 'BOQ-EXPORT',
      title: `${boqDetail?.header?.title || 'Detailed BOQ'} (${boqDetail?.activeVersion?.versionLabel || ''})`,
      subtitle: `Project: ${boqDetail?.project?.name || ''} · Mode: ${measurementMode}`,
      companyName,
      columns: [
        { header: 'SL', key: 'sl' },
        { header: 'Code', key: 'code' },
        { header: 'Category', key: 'cat' },
        { header: 'Location', key: 'loc' },
        { header: 'Description', key: 'desc' },
        { header: 'Length', key: 'len' },
        { header: 'W / H', key: 'wh' },
        { header: 'Qty', key: 'qty', align: 'right' as const },
        { header: 'Net Qty', key: 'netQty', align: 'right' as const },
        { header: 'Unit', key: 'unit' },
        { header: 'Cost Rate', key: 'costRate', align: 'right' as const },
        { header: 'Sell Rate', key: 'sellRate', align: 'right' as const },
        { header: 'Total Cost', key: 'totalCost', align: 'right' as const },
        { header: 'Total Amount', key: 'totalAmount', align: 'right' as const },
      ],
      rows: calculatedRows.map((cr) => ({
        sl: cr.row.slNumber,
        code: cr.row.itemCode,
        cat: cr.row.workCategory,
        loc: cr.row.location,
        desc: cr.row.description,
        len: `${cr.row.lengthInput} (${cr.lenDisplay})`,
        wh: `${cr.row.widthHeightInput} (${cr.whDisplay})`,
        qty: cr.row.quantity,
        netQty: cr.calc ? cr.calc.netQty.toFixed(2) : '0',
        unit: cr.row.unit,
        costRate: cr.calc ? formatBDT(cr.calc.costRate) : '0',
        sellRate: formatBDT(cr.row.sellingRate),
        totalCost: cr.calc ? formatBDT(cr.calc.totalCost) : '0',
        totalAmount: cr.calc ? formatBDT(cr.calc.totalAmount) : '0',
      })),
      footerSummary: [
        { label: 'Estimated Internal Cost', value: formatBDT(totals.totalCost) },
        { label: 'Client Selling Total', value: formatBDT(totals.totalAmount) },
        { label: 'Estimated Gross Profit', value: formatBDT(totals.totalProfit) },
      ],
    };
    if (type === 'excel') downloadExcelReport(config);
    else downloadPdfReport(config);
  };

  // Grouping helper for subtotal visualization
  const groupedSubtotals = useMemo(() => {
    if (groupBy === 'none') return [];
    const map = new Map<string, { cost: number; amount: number; profit: number }>();
    for (const cr of calculatedRows) {
      if (!cr.calc) continue;
      const key = groupBy === 'location' ? cr.row.location : cr.row.workCategory;
      const curr = map.get(key) || { cost: 0, amount: 0, profit: 0 };
      curr.cost += cr.calc.totalCost.toNumber();
      curr.amount += cr.calc.totalAmount.toNumber();
      curr.profit += cr.calc.profit.toNumber();
      map.set(key, curr);
    }
    return Array.from(map.entries()).map(([name, vals]) => ({ name, ...vals }));
  }, [calculatedRows, groupBy]);

  if (loadingDetail && !boqDetail) {
    return <SpreadsheetSkeleton />;
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select BOQ"
              value={selectedBoqId}
              onChange={(e) => {
                setSelectedBoqId(e.target.value);
                onSelectBoqId?.(e.target.value);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 min-w-[240px]"
            >
              {boqList.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.boqCode} · {b.title}
                </option>
              ))}
            </select>

            {boqDetail?.project?.id && (
              <Link
                to={`/projects/${boqDetail.project.id}`}
                className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-[#2563EB] hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Project: {boqDetail.project.projectCode}
              </Link>
            )}

            <select
              aria-label="Select BOQ Version"
              value={activeVersionId}
              onChange={(e) => loadBoqDetail(selectedBoqId, e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {(boqDetail?.versions || []).map((v: any) => (
                <option key={v.id} value={v.id}>
                  {v.versionLabel} ({v.isLocked ? 'Locked' : 'Editable'})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowNewBoqModal(true)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New BOQ</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs">
              <span className="font-semibold text-[#2563EB]">Mode:</span>
              <select
                aria-label="Measurement Input Mode"
                value={measurementMode}
                onChange={(e) => setMeasurementMode(e.target.value as MeasurementMode)}
                className="bg-transparent font-mono font-semibold text-[#0F172A] dark:text-white focus:outline-none"
              >
                <option value="shorthand">BD Shorthand (9.4 = 9′-4″)</option>
                <option value="architectural">Architectural (9′-4½″)</option>
                <option value="decimal_feet">Decimal Feet (9.5 ft)</option>
                <option value="total_inches">Total Inches (112 in)</option>
                <option value="mm">Millimeters (mm)</option>
                <option value="cm">Centimeters (cm)</option>
                <option value="m">Meters (m)</option>
              </select>
            </div>

            {isLocked ? (
              <button
                type="button"
                onClick={() => handleCreateNewVersion(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Locked · Clone New Revision</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save BOQ'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateNewVersion(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] dark:bg-slate-800 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Approve &amp; Lock</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Secondary Spreadsheet Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {!isLocked && (
              <>
                <button
                  type="button"
                  onClick={addRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Row</span>
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                  <span>Redo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPasteModal(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkRateModal(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700"
                >
                  <span>Bulk Rate %</span>
                </button>
                <button
                  type="button"
                  onClick={openTemplatesModal}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700"
                >
                  <Layers className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Apply Template</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={openBomModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700"
            >
              <Package className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Material BOM</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const vers = boqDetail?.versions || [];
                if (vers.length >= 2) {
                  setCompareV1(vers[1].id);
                  setCompareV2(vers[0].id);
                }
                setShowCompareModal(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Compare Versions</span>
            </button>
            <select
              aria-label="Group Subtotals"
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="none">No Grouping</option>
              <option value="location">Subtotals by Room/Location</option>
              <option value="category">Subtotals by Category</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {autosaveState && !isLocked && (
              <span className="text-[11px] font-medium text-slate-400 mr-1">
                {autosaveState}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleExport('excel')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>PDF</span>
            </button>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          {errorMsg.includes('modified by another session') && (
            <button
              type="button"
              onClick={() => loadBoqDetail(selectedBoqId, activeVersionId)}
              className="underline font-semibold shrink-0"
            >
              Reload Latest Sheet
            </button>
          )}
        </div>
      )}

      {/* Totals Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">BOQ Line Items</div>
          <div className="font-mono text-lg font-bold tabular-nums">{rows.length} items</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Estimated Internal Cost</div>
          <div className="font-mono text-lg font-bold tabular-nums">{formatBDT(totals.totalCost)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Client Selling Total</div>
          <div className="font-mono text-lg font-bold text-[#2563EB] tabular-nums">{formatBDT(totals.totalAmount)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Projected Gross Profit</div>
          <div className="font-mono text-lg font-bold text-[#10B981] tabular-nums">
            {formatBDT(totals.totalProfit)} ({totals.totalAmount > 0 ? ((totals.totalProfit / totals.totalAmount) * 100).toFixed(1) : '0'}%)
          </div>
        </div>
      </div>

      {/* Grouped Subtotals Panel */}
      {groupedSubtotals.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <h3 className="text-xs font-bold mb-2.5 text-slate-700 dark:text-slate-200">
            Subtotals by {groupBy === 'location' ? 'Room / Location' : 'Work Category'}
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {groupedSubtotals.map((g) => (
              <div key={g.name} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                <div className="text-xs font-semibold truncate">{g.name}</div>
                <div className="font-mono text-sm font-bold text-[#2563EB] tabular-nums mt-1">{formatBDT(g.amount)}</div>
                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Cost: {formatBDT(g.cost)} · Profit: {formatBDT(g.profit)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Spreadsheet BOQ Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs min-w-[1860px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
              <th className="py-2.5 px-2.5 font-semibold w-10">SL</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[88px]">Code</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[140px]">Category</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[125px]">Location</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[230px]">Description</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[115px]">Method</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[96px]">Length ({measurementMode === 'shorthand' ? 'ft.in' : measurementMode})</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[96px]">W / H</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[68px] text-right">Qty</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[74px]">Unit</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[112px] text-right">Ded. &amp; Scope</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[88px] text-right">Net Qty</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[68px] text-right">Wast%</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[100px]">Costing</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[92px] text-right">Mat. / All-In</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[92px] text-right">Lab. Rate</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[96px] text-right">Sell Rate</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[110px] text-right">Total Cost</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[115px] text-right">Total Amount</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[110px] text-right">Profit</th>
              <th className="py-2.5 px-2.5 font-semibold min-w-[96px] text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {calculatedRows.map(({ row, error, lenDisplay, whDisplay, calc }, idx) => (
              <tr
                key={row.localId}
                className={`align-top ${error ? 'bg-red-50/70 dark:bg-red-950/20' : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'}`}
              >
                <td className="py-2 px-2.5 font-mono text-slate-500">{idx + 1}</td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Item code row ${idx + 1}`}
                    disabled={isLocked}
                    value={row.itemCode}
                    onChange={(e) => updateRow(row.localId, { itemCode: e.target.value })}
                    className="w-full px-1.5 py-1 font-mono rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Work category row ${idx + 1}`}
                    disabled={isLocked}
                    list="boq-cat-list"
                    value={row.workCategory}
                    onChange={(e) => updateRow(row.localId, { workCategory: e.target.value })}
                    className="w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Location row ${idx + 1}`}
                    disabled={isLocked}
                    value={row.location}
                    onChange={(e) => updateRow(row.localId, { location: e.target.value })}
                    className="w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Description row ${idx + 1}`}
                    disabled={isLocked}
                    value={row.description}
                    onChange={(e) => updateRow(row.localId, { description: e.target.value })}
                    className="w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  {error && (
                    <div className="text-[11px] text-red-600 dark:text-red-400 flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                </td>
                <td className="py-2 px-2.5">
                  <select
                    aria-label={`Calc method row ${idx + 1}`}
                    disabled={isLocked}
                    value={row.calcMethod}
                    onChange={(e) => updateRow(row.localId, { calcMethod: e.target.value as CalcMethod })}
                    className="w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="face_area">Face Area</option>
                    <option value="floor_area">Floor Area</option>
                    <option value="running_feet">Running Ft</option>
                    <option value="cubic_feet">Cubic Ft</option>
                    <option value="number">Number</option>
                    <option value="set">Set</option>
                    <option value="lump_sum">Lump Sum</option>
                    <option value="surface_area">Surface Area</option>
                    <option value="net_area">Net Area</option>
                  </select>
                </td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Length row ${idx + 1}`}
                    disabled={isLocked}
                    value={row.lengthInput}
                    onChange={(e) => updateRow(row.localId, { lengthInput: e.target.value })}
                    className="w-full px-1.5 py-1 font-mono rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {lenDisplay}
                  </div>
                </td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Width or Height row ${idx + 1}`}
                    disabled={isLocked}
                    value={row.widthHeightInput}
                    onChange={(e) => updateRow(row.localId, { widthHeightInput: e.target.value })}
                    className="w-full px-1.5 py-1 font-mono rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {whDisplay}
                  </div>
                </td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Quantity row ${idx + 1}`}
                    disabled={isLocked}
                    type="number"
                    min="0"
                    value={row.quantity}
                    onChange={(e) => updateRow(row.localId, { quantity: Number(e.target.value) })}
                    className="w-full px-1.5 py-1 font-mono text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </td>
                <td className="py-2 px-2.5">
                  <select
                    aria-label={`Unit row ${idx + 1}`}
                    disabled={isLocked}
                    value={row.unit}
                    onChange={(e) => updateRow(row.localId, { unit: e.target.value })}
                    className="w-full px-1 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="SFT">SFT</option>
                    <option value="RFT">RFT</option>
                    <option value="CFT">CFT</option>
                    <option value="Pcs">Pcs</option>
                    <option value="Set">Set</option>
                    <option value="LS">LS</option>
                  </select>
                </td>
                <td className="py-2 px-2.5 space-y-1">
                  <input
                    aria-label={`Deduction row ${idx + 1}`}
                    disabled={isLocked}
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.deductionQty}
                    onChange={(e) => updateRow(row.localId, { deductionQty: Number(e.target.value) })}
                    className="w-full px-1.5 py-1 font-mono text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <select
                    aria-label={`Deduction scope row ${idx + 1}`}
                    disabled={isLocked}
                    value={row.deductionScope}
                    onChange={(e) => updateRow(row.localId, { deductionScope: e.target.value as DeductionScope })}
                    className="w-full px-1 py-0.5 text-[10px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="total_line">Total Line</option>
                    <option value="per_item">Per Item</option>
                  </select>
                </td>
                <td className="py-2 px-2.5 text-right font-mono font-semibold tabular-nums">
                  {calc ? calc.netQty.toFixed(2) : '—'}
                  {calc && (
                    <div className="text-[10px] font-normal text-slate-400 tabular-nums">
                      {calc.netQty.toFixed(5)}
                    </div>
                  )}
                </td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Wastage row ${idx + 1}`}
                    disabled={isLocked}
                    type="number"
                    min="0"
                    value={row.wastagePct}
                    onChange={(e) => updateRow(row.localId, { wastagePct: Number(e.target.value) })}
                    className="w-full px-1.5 py-1 font-mono text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </td>
                <td className="py-2 px-2.5">
                  <select
                    aria-label={`Costing mode row ${idx + 1}`}
                    disabled={isLocked}
                    value={row.costingMode}
                    onChange={(e) => updateRow(row.localId, { costingMode: e.target.value as CostingMode })}
                    className="w-full px-1 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="detailed">Detailed</option>
                    <option value="all_inclusive">All-Incl.</option>
                  </select>
                </td>
                <td className="py-2 px-2.5">
                  {row.costingMode === 'all_inclusive' ? (
                    <input
                      aria-label={`All-inclusive rate row ${idx + 1}`}
                      disabled={isLocked}
                      type="number"
                      min="0"
                      value={row.allInclusiveRate}
                      onChange={(e) => updateRow(row.localId, { allInclusiveRate: Number(e.target.value) })}
                      className="w-full px-1.5 py-1 font-mono text-right rounded border border-blue-300 dark:border-blue-700 bg-transparent"
                    />
                  ) : (
                    <input
                      aria-label={`Material rate row ${idx + 1}`}
                      disabled={isLocked}
                      type="number"
                      min="0"
                      value={row.materialRate}
                      onChange={(e) => updateRow(row.localId, { materialRate: Number(e.target.value) })}
                      className="w-full px-1.5 py-1 font-mono text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  )}
                </td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Labour rate row ${idx + 1}`}
                    disabled={isLocked || row.costingMode === 'all_inclusive'}
                    type="number"
                    min="0"
                    value={row.costingMode === 'all_inclusive' ? 0 : row.labourRate}
                    onChange={(e) => updateRow(row.localId, { labourRate: Number(e.target.value) })}
                    className="w-full px-1.5 py-1 font-mono text-right rounded border border-slate-200 dark:border-slate-700 bg-transparent disabled:opacity-40"
                  />
                </td>
                <td className="py-2 px-2.5">
                  <input
                    aria-label={`Selling rate row ${idx + 1}`}
                    disabled={isLocked}
                    type="number"
                    min="0"
                    value={row.sellingRate}
                    onChange={(e) => updateRow(row.localId, { sellingRate: Number(e.target.value) })}
                    className="w-full px-1.5 py-1 font-mono text-right font-semibold text-[#2563EB] rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </td>
                <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                  {calc ? formatBDT(calc.totalCost, { symbol: false }) : '—'}
                </td>
                <td className="py-2 px-2.5 text-right font-mono font-bold text-[#0F172A] dark:text-white tabular-nums">
                  {calc ? formatBDT(calc.totalAmount, { symbol: false }) : '—'}
                </td>
                <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#10B981] tabular-nums">
                  {calc ? formatBDT(calc.profit, { symbol: false }) : '—'}
                </td>
                <td className="py-2 px-2.5 text-right">
                  {!isLocked && (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move row ${idx + 1} up`}
                        onClick={() => moveRow(idx, -1)}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move row ${idx + 1} down`}
                        onClick={() => moveRow(idx, 1)}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Duplicate row ${idx + 1}`}
                        onClick={() => duplicateRow(row)}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete row ${idx + 1}`}
                        onClick={() => deleteRow(row.localId)}
                        className="p-1 rounded hover:bg-red-50 text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <datalist id="boq-cat-list">
          {categories.map((c) => (
            <option key={c.id} value={c.name} />
          ))}
        </datalist>
      </div>

      {/* Create New BOQ Modal */}
      {showNewBoqModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleCreateNewBoq}
            className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold">Create New BOQ</h3>
            {newBoqErr && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {newBoqErr}
              </div>
            )}
            {projectsList.length === 0 && (
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                No projects exist yet.{' '}
                <Link to="/projects/new" onClick={() => setShowNewBoqModal(false)} className="underline font-semibold">
                  Create a Project first
                </Link>
                .
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Project *</label>
              <select
                required
                value={newBoqProjectId}
                onChange={(e) => setNewBoqProjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {projectsList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectCode} · {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">BOQ Title *</label>
              <input
                type="text"
                required
                value={newBoqTitle}
                onChange={(e) => setNewBoqTitle(e.target.value)}
                placeholder="e.g. Carpentry & Joinery BOQ"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Measurement Input Mode</label>
              <select
                value={newBoqMode}
                onChange={(e) => setNewBoqMode(e.target.value as MeasurementMode)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="shorthand">BD Feet-Inch Shorthand (9.4)</option>
                <option value="architectural">Architectural (9′-4½″)</option>
                <option value="decimal_feet">Decimal Feet</option>
                <option value="total_inches">Total Inches</option>
                <option value="mm">Millimeters (mm)</option>
                <option value="cm">Centimeters (cm)</option>
                <option value="m">Meters (m)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Notes (Optional)</label>
              <textarea
                rows={2}
                value={newBoqNotes}
                onChange={(e) => setNewBoqNotes(e.target.value)}
                placeholder="Schedule scope, floor coverage, or baseline assumptions"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeNewBoqModal}
                className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={projectsList.length === 0}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] text-white disabled:opacity-50"
              >
                Create BOQ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Compare Versions Modal */}
      {showCompareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-3xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Compare BOQ Revisions</h3>
              <button type="button" onClick={() => setShowCompareModal(false)} className="text-xs text-slate-500">
                Close
              </button>
            </div>
            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <label className="block text-xs font-semibold mb-1">Baseline Version</label>
                <select
                  value={compareV1}
                  onChange={(e) => setCompareV1(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {(boqDetail?.versions || []).map((v: any) => (
                    <option key={v.id} value={v.id}>
                      {v.versionLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-1">
                <label className="block text-xs font-semibold mb-1">Target Version</label>
                <select
                  value={compareV2}
                  onChange={(e) => setCompareV2(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {(boqDetail?.versions || []).map((v: any) => (
                    <option key={v.id} value={v.id}>
                      {v.versionLabel}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleCompare}
                className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
              >
                Run Diff
              </button>
            </div>

            {compareDiffs.length > 0 && (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800">
                    <th className="py-2 px-3">Code</th>
                    <th className="py-2 px-3">Change</th>
                    <th className="py-2 px-3 text-right">V1 Qty</th>
                    <th className="py-2 px-3 text-right">V2 Qty</th>
                    <th className="py-2 px-3 text-right">Delta Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {compareDiffs.map((d) => (
                    <tr key={d.itemCode}>
                      <td className="py-2 px-3 font-mono">{d.itemCode}</td>
                      <td className="py-2 px-3 font-semibold">{d.changeType}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{d.v1Qty.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{d.v2Qty.toFixed(2)}</td>
                      <td
                        className={`py-2 px-3 text-right font-mono font-semibold tabular-nums ${
                          d.deltaAmount > 0 ? 'text-[#2563EB]' : d.deltaAmount < 0 ? 'text-red-600' : 'text-slate-400'
                        }`}
                      >
                        {formatBDT(d.deltaAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Paste from Excel Modal */}
      {showPasteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-display text-base font-bold">Paste Rows from Excel / CSV</h3>
            <p className="text-xs text-slate-500">
              Columns: Code, Category, Location, Description, Length, Width/Height, Qty, Unit, MatRate, LabRate, SellRate
            </p>
            <textarea
              rows={6}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="ITM-01,Work Category,Location,Description,10.0,8.0,1,SFT,0,0,0"
              className="w-full p-3 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowPasteModal(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="button" onClick={handleExcelPaste} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] text-white">
                Import Rows
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Rate Update Modal */}
      {showBulkRateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-display text-base font-bold">Bulk Update Selling Rates</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Percentage Adjustment (%)</label>
              <input
                type="number"
                value={bulkPct}
                onChange={(e) => setBulkPct(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowBulkRateModal(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="button" onClick={handleBulkRateUpdate} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] text-white">
                Apply to Sheet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Apply BOQ Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Apply Reusable BOQ Template</h3>
              <button type="button" onClick={() => setShowTemplateModal(false)} className="text-slate-500">
                Close
              </button>
            </div>
            {templates.length === 0 ? (
              <p className="text-slate-500">No templates configured.</p>
            ) : (
              <div className="space-y-2.5">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono font-semibold text-[#2563EB]">
                        {tpl.code} · {tpl.projectType}
                      </div>
                      <div className="font-bold text-sm mt-0.5">{tpl.name}</div>
                      <div className="text-slate-500">
                        {tpl.items?.length || 0} standard items · {tpl.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyTemplate(tpl.id)}
                      className="px-3.5 py-2 rounded-lg bg-[#2563EB] text-white font-semibold shrink-0"
                    >
                      Inject Items
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Material BOM Requirements Modal */}
      {showBomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold">
                  Material Bill of Materials (BOM) — {bomData.boqCode}
                </h3>
                <p className="text-slate-500 mt-0.5">
                  Computed from Material Recipes matched against BOQ work categories.
                </p>
              </div>
              <button type="button" onClick={() => setShowBomModal(false)} className="text-slate-500">
                Close
              </button>
            </div>
            {bomData.requirements.length === 0 ? (
              <p className="text-slate-500 py-4 text-center">
                No material recipes matched the work categories in this BOQ yet.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                    <th className="py-2 px-3">Material Component</th>
                    <th className="py-2 px-3">Unit</th>
                    <th className="py-2 px-3 text-right">Net Required</th>
                    <th className="py-2 px-3 text-right">Gross (w/ Wastage)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {bomData.requirements.map((req, i) => (
                    <tr key={i}>
                      <td className="py-2 px-3 font-medium">{req.materialName}</td>
                      <td className="py-2 px-3 font-mono">{req.unit}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{req.netRequired.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-[#10B981] tabular-nums">
                        {req.grossWithWastage.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
