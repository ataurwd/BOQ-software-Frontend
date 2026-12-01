import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, ArrowLeft, CheckCircle2, FileText, MapPin, ExternalLink, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { getSafeHttpUrl } from '../utils/security';
import { formatBDT } from '../utils/accounting';
import { CardGridSkeleton, DetailWorkspaceSkeleton } from './Skeleton';

interface ProjectsViewProps {
  selectedProjectId?: string | null;
  openCreate?: boolean;
  createKey?: string;
  onSelectProject: (id: string | null) => void;
  onOpenBoq: (boqId: string) => void;
  onCloseCreate?: () => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  selectedProjectId,
  openCreate,
  createKey,
  onSelectProject,
  onOpenBoq: _onOpenBoq,
  onCloseCreate,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [projectTypes, setProjectTypes] = useState<string[]>([]);
  const [projectStatuses, setProjectStatuses] = useState<string[]>([]);
  const [workspace, setWorkspace] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>(searchParams.get('tab') || 'Overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showCreate, setShowCreate] = useState(Boolean(openCreate));
  const [form, setForm] = useState({
    name: '',
    clientId: '',
    address: '',
    projectType: '',
    totalAreaSft: '',
    estimatedBudget: '',
    approvedContractValue: '',
    startDate: new Date().toISOString().slice(0, 10),
    expectedCompletionDate: '',
    status: '',
    description: '',
  });

  // Variation form
  const [voTitle, setVoTitle] = useState('');
  const [voType, setVoType] = useState('Addition');
  const [voDescription, setVoDescription] = useState('');
  const [voCost, setVoCost] = useState('');
  const [voSell, setVoSell] = useState('');

  // Room form
  const [roomName, setRoomName] = useState('');
  const [roomFloor, setRoomFloor] = useState('Ground Floor');
  const [roomArea, setRoomArea] = useState('');
  const [roomNotes, setRoomNotes] = useState('');

  // Document form
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('Floor Plan');
  const [docFileName, setDocFileName] = useState('');
  const [docFileUrl, setDocFileUrl] = useState('');
  const [docNotes, setDocNotes] = useState('');

  useEffect(() => {
    if (openCreate) {
      setShowCreate(true);
      setError('');
    }
  }, [openCreate, createKey]);

  useEffect(() => {
    const tParam = searchParams.get('tab');
    if (tParam) setActiveTab(tParam);
  }, [searchParams]);

  const switchTab = (tab: string) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const closeCreateModal = () => {
    setShowCreate(false);
    setError('');
    if (openCreate) {
      if (onCloseCreate) onCloseCreate();
      else navigate('/projects', { replace: true });
    } else if (new URLSearchParams(location.search).has('new')) {
      navigate(location.pathname, { replace: true });
    }
  };

  const loadList = async () => {
    setLoading(true);
    try {
      const [pRows, cRows, lookupRes] = await Promise.all([
        apiFetch('/api/projects'),
        apiFetch('/api/clients'),
        apiFetch('/api/lookups').catch(() => ({ projectTypes: [], projectStatuses: [] })),
      ]);
      setProjects(pRows);
      setClients(cRows);
      const types: string[] = lookupRes?.projectTypes || [];
      const statuses: string[] = lookupRes?.projectStatuses || [];
      setProjectTypes(types);
      setProjectStatuses(statuses);
      setForm((f) => ({
        ...f,
        clientId: f.clientId || (cRows.length > 0 ? cRows[0].id : ''),
        projectType: f.projectType || types.find((t) => t === 'Apartment') || types[0] || '',
        status: f.status || statuses.find((s) => s === 'BOQ Preparation') || statuses[0] || '',
      }));
    } finally {
      setLoading(false);
    }
  };

  const loadWorkspace = async (id: string) => {
    const ws = await apiFetch(`/api/projects/${id}/workspace`);
    setWorkspace(ws);
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (selectedProjectId) {
      loadWorkspace(selectedProjectId);
    } else {
      setWorkspace(null);
    }
  }, [selectedProjectId]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await apiFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          totalAreaSft: form.totalAreaSft || '0',
          estimatedBudget: form.estimatedBudget || '0',
          approvedContractValue: form.approvedContractValue || '0',
          clientId: form.clientId || null,
        }),
      });
      setShowCreate(false);
      setForm({
        ...form,
        name: '',
        address: '',
        totalAreaSft: '',
        estimatedBudget: '',
        approvedContractValue: '',
        expectedCompletionDate: '',
        description: '',
      });
      await loadList();
      onSelectProject(created.id);
    } catch (err: any) {
      setError(err.message || 'Failed to create project');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!selectedProjectId) return;
    setError('');
    try {
      await apiFetch(`/api/projects/${selectedProjectId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      await loadWorkspace(selectedProjectId);
      await loadList();
    } catch (err: any) {
      setError(err.message || 'Failed to update stage');
    }
  };

  const handleAddVo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setError('');
    try {
      await apiFetch(`/api/projects/${selectedProjectId}/variations`, {
        method: 'POST',
        body: JSON.stringify({
          title: voTitle,
          variationType: voType,
          description: voDescription,
          additionalCost: voCost,
          additionalSelling: voSell,
        }),
      });
      setVoTitle('');
      setVoDescription('');
      setVoCost('');
      setVoSell('');
      await loadWorkspace(selectedProjectId);
    } catch (err: any) {
      setError(err.message || 'Failed to add variation order');
    }
  };

  const handleApproveVo = async (voId: string) => {
    setError('');
    try {
      await apiFetch(`/api/variations/${voId}/approve`, { method: 'PATCH' });
      if (selectedProjectId) await loadWorkspace(selectedProjectId);
    } catch (err: any) {
      setError(err.message || 'Failed to approve variation');
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setError('');
    try {
      await apiFetch(`/api/projects/${selectedProjectId}/rooms`, {
        method: 'POST',
        body: JSON.stringify({
          name: roomName,
          floorLevel: roomFloor || 'Ground Floor',
          areaSft: roomArea,
          notes: roomNotes,
        }),
      });
      setRoomName('');
      setRoomArea('');
      setRoomNotes('');
      await loadWorkspace(selectedProjectId);
    } catch (err: any) {
      setError(err.message || 'Failed to add room');
    }
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setError('');
    try {
      await apiFetch(`/api/projects/${selectedProjectId}/documents`, {
        method: 'POST',
        body: JSON.stringify({
          title: docTitle,
          docType,
          fileName: docFileName.trim() || `${docTitle.toLowerCase().replace(/\s+/g, '_')}.pdf`,
          fileUrl: docFileUrl.trim(),
          notes: docNotes.trim(),
        }),
      });
      setDocTitle('');
      setDocFileName('');
      setDocFileUrl('');
      setDocNotes('');
      await loadWorkspace(selectedProjectId);
    } catch (err: any) {
      setError(err.message || 'Failed to add document');
    }
  };

  const handleDeleteProject = async (projectId: string, projectName: string) => {
    if (!window.confirm(`Delete project "${projectName}" and its rooms, variations, and attached documents? Linked BOQs, quotations, expenses, and invoices will be unlinked rather than erased.`)) {
      return;
    }
    setError('');
    try {
      await apiFetch(`/api/projects/${projectId}`, { method: 'DELETE' });
      await loadList();
      if (selectedProjectId === projectId) {
        onSelectProject(null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to delete project');
    }
  };

  const handleDeleteRoom = async (roomId: string, roomNameLabel: string) => {
    if (!selectedProjectId) return;
    if (!window.confirm(`Delete room "${roomNameLabel}"?`)) return;
    setError('');
    try {
      await apiFetch(`/api/projects/${selectedProjectId}/rooms/${roomId}`, { method: 'DELETE' });
      await loadWorkspace(selectedProjectId);
    } catch (err: any) {
      setError(err.message || 'Failed to delete room');
    }
  };

  const handleDeleteDoc = async (docId: string, title: string) => {
    if (!window.confirm(`Delete document record "${title}"?`)) return;
    setError('');
    try {
      await apiFetch(`/api/documents/${docId}`, { method: 'DELETE' });
      if (selectedProjectId) await loadWorkspace(selectedProjectId);
    } catch (err: any) {
      setError(err.message || 'Failed to delete document');
    }
  };

  const handleDeleteVo = async (voId: string, title: string) => {
    if (!window.confirm(`Delete variation order "${title}"? If approved, its budget and contract adjustment will be reversed.`)) return;
    setError('');
    try {
      await apiFetch(`/api/variations/${voId}`, { method: 'DELETE' });
      if (selectedProjectId) await loadWorkspace(selectedProjectId);
      await loadList();
    } catch (err: any) {
      setError(err.message || 'Failed to delete variation order');
    }
  };

  const handleDeleteBoq = async (boqId: string, boqCode: string) => {
    if (!window.confirm(`Delete BOQ schedule "${boqCode}" and all its versions?`)) return;
    setError('');
    try {
      await apiFetch(`/api/boqs/${boqId}`, { method: 'DELETE' });
      if (selectedProjectId) await loadWorkspace(selectedProjectId);
    } catch (err: any) {
      setError(err.message || 'Failed to delete BOQ schedule');
    }
  };

  // Workspace view for selected project
  if (selectedProjectId && !workspace) {
    return <DetailWorkspaceSkeleton />;
  }

  if (selectedProjectId && workspace) {
    const p = workspace.project;
    const prof = workspace.profitability;
    const TABS = [
      'Overview',
      'Measurements',
      'BOQ',
      'Quotations',
      'Expenses',
      'Purchase Orders',
      'Payments',
      'Documents',
      'Variations',
      'Profitability',
      'Activity History',
    ];

    return (
      <div className="space-y-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/projects"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Back to projects"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-[#2563EB]">{p.projectCode}</span>
                <span aria-hidden="true">·</span>
                <span>{p.projectType}</span>
                <span aria-hidden="true">·</span>
                <span>{Number(p.totalAreaSft).toLocaleString()} SFT</span>
              </div>
              <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">{p.name}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={`/boqs/new?projectId=${p.id}`}
              className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-blue-700"
            >
              + New BOQ
            </Link>
            <Link
              to={`/expenses/new?projectId=${p.id}`}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              + Record Expense
            </Link>
            <label htmlFor="ws-status" className="text-xs font-medium text-slate-500">
              Stage:
            </label>
            <select
              id="ws-status"
              value={p.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {(projectStatuses.length > 0 ? projectStatuses : [p.status].filter(Boolean)).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleDeleteProject(p.id, p.name)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold"
              title="Delete Project"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {error && !showCreate && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* 11 Workspace Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => switchTab(tab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                activeTab === tab
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
          {activeTab === 'Overview' && (
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-3 text-xs">
                <h2 className="font-display text-sm font-bold">Project &amp; Client Brief</h2>
                <div className="grid grid-cols-2 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                  <div>
                    <div className="text-slate-500">Client</div>
                    <div className="font-semibold mt-0.5">
                      <Link to="/clients" className="text-[#2563EB] hover:underline">
                        {p.clientName || 'Direct Client'}
                      </Link>
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Contact</div>
                    <div className="font-mono mt-0.5">{p.clientPhone || '—'}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Site Address</div>
                    <div className="mt-0.5">{p.address || 'Dhaka'}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Timeline</div>
                    <div className="font-mono mt-0.5">{p.startDate} → {p.expectedCompletionDate || 'TBD'}</div>
                  </div>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{p.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Revised Contract Value</div>
                  <div className="font-mono text-lg font-bold text-[#2563EB] tabular-nums mt-1">
                    {formatBDT(prof.revisedContractRevenue)}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Estimated Cost Budget</div>
                  <div className="font-mono text-lg font-bold tabular-nums mt-1">
                    {formatBDT(prof.estimatedDirectCost)}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Actual Direct Cost</div>
                  <div className="font-mono text-lg font-bold text-amber-600 tabular-nums mt-1">
                    {formatBDT(prof.actualDirectCost)}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Actual Net Profit</div>
                  <div className="font-mono text-lg font-bold text-[#10B981] tabular-nums mt-1">
                    {formatBDT(prof.actualNetProfit)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Measurements' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-sm font-bold">Site Zones &amp; Room Areas</h2>
                <form onSubmit={handleAddRoom} className="flex flex-wrap gap-2">
                  <input
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Room / Zone Name *"
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    value={roomFloor}
                    onChange={(e) => setRoomFloor(e.target.value)}
                    placeholder="Floor Level"
                    className="w-32 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={roomArea}
                    onChange={(e) => setRoomArea(e.target.value)}
                    placeholder="Area (SFT) *"
                    className="w-28 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    value={roomNotes}
                    onChange={(e) => setRoomNotes(e.target.value)}
                    placeholder="Notes"
                    className="w-40 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] text-white">
                    Add Room
                  </button>
                </form>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                {(workspace.rooms || []).map((r: any) => (
                  <div key={r.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm">{r.name}</div>
                      <div className="text-xs text-slate-500 mt-1">
                        {r.floorLevel} · <span className="font-mono">{Number(r.areaSft)} SFT</span>
                      </div>
                      {r.notes && <div className="text-[11px] text-slate-400 mt-1">{r.notes}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRoom(r.id, r.name)}
                      className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 rounded shrink-0"
                      title="Delete room"
                      aria-label={`Delete room ${r.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'BOQ' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">Project BOQ Schedules</h2>
                <Link
                  to={`/boqs/new?projectId=${p.id}`}
                  className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  + New BOQ Schedule
                </Link>
              </div>
              {(workspace.boqs || []).map((b: any) => (
                <div key={b.id} className="flex items-center justify-between gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="font-mono text-xs text-[#2563EB] font-semibold">{b.boqCode}</div>
                    <div className="font-semibold text-sm">{b.title}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteBoq(b.id, b.boqCode)}
                      className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      title="Delete BOQ schedule"
                      aria-label={`Delete BOQ ${b.boqCode}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <Link
                      to={`/boqs/${b.id}`}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white text-xs font-semibold"
                    >
                      Open BOQ Sheet
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Quotations' && (
            <div className="space-y-2 text-xs">
              <div className="flex justify-end pb-1">
                <Link to={`/quotations/new?projectId=${p.id}`} className="text-[#2563EB] font-semibold hover:underline">
                  + Generate Client Quotation
                </Link>
              </div>
              {(workspace.quotations || []).map((q: any) => (
                <Link
                  key={q.id}
                  to={`/quotations/${q.id}`}
                  className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#2563EB]">{q.quotationNumber}</span> · {q.quotationType} ({q.quotationDate})
                  </div>
                  <div className="font-mono font-bold tabular-nums">{formatBDT(q.grandTotal)}</div>
                </Link>
              ))}
            </div>
          )}

          {activeTab === 'Expenses' && (
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Code</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Description</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(workspace.expenses || []).map((e: any) => (
                    <tr key={e.id}>
                      <td className="py-2 px-3 font-mono">{e.expenseDate}</td>
                      <td className="py-2 px-3 font-mono">{e.expenseCode}</td>
                      <td className="py-2 px-3">{e.categoryName}</td>
                      <td className="py-2 px-3">{e.description}</td>
                      <td className="py-2 px-3">{e.approvalStatus} · {e.paymentStatus}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatBDT(e.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'Purchase Orders' && (
            <div className="space-y-2 text-xs">
              {(workspace.purchaseOrders || []).map((po: any) => (
                <div key={po.id} className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="font-mono font-semibold">{po.poNumber}</span> · {po.poDate} · {po.status}
                  </div>
                  <div className="font-mono font-bold tabular-nums">{formatBDT(po.totalAmount)}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Payments' && (
            <div className="space-y-2 text-xs">
              {(workspace.payments || []).map((pay: any) => (
                <div key={pay.id} className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="font-mono font-semibold text-[#10B981]">{pay.paymentNumber}</span> · {pay.paymentDate} · {pay.paymentMethod}
                  </div>
                  <div className="font-mono font-bold tabular-nums">{formatBDT(pay.amount)}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Documents' && (
            <div className="space-y-4">
              <form onSubmit={handleAddDoc} className="grid sm:grid-cols-6 gap-2">
                <input
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Document title *"
                  className="sm:col-span-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option>Floor Plan</option>
                  <option>3D Visualization</option>
                  <option>Site Photograph</option>
                  <option>Signed Contract</option>
                </select>
                <input
                  value={docFileName}
                  onChange={(e) => setDocFileName(e.target.value)}
                  placeholder="File name (e.g. plan.pdf)"
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  value={docFileUrl}
                  onChange={(e) => setDocFileUrl(e.target.value)}
                  placeholder="File URL (https://...)"
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold">
                  Attach Record
                </button>
                <input
                  value={docNotes}
                  onChange={(e) => setDocNotes(e.target.value)}
                  placeholder="Revision / file notes (optional)"
                  className="sm:col-span-6 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </form>
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                {(workspace.documents || []).map((d: any) => (
                  <div key={d.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{d.title}</div>
                        <div className="text-slate-500 truncate">{d.docType} · {d.fileName}</div>
                        {d.notes && <div className="text-[11px] text-slate-400 truncate">{d.notes}</div>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(() => {
                        const safeDocUrl = getSafeHttpUrl(d.fileUrl);
                        return safeDocUrl ? (
                          <a
                            href={safeDocUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#2563EB] shrink-0"
                            aria-label={`Open ${d.title}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : null;
                      })()}
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(d.id, d.title)}
                        className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 rounded"
                        title="Delete document"
                        aria-label={`Delete ${d.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'Variations' && (
            <div className="space-y-4">
              <form onSubmit={handleAddVo} className="grid sm:grid-cols-6 gap-2">
                <input
                  required
                  value={voTitle}
                  onChange={(e) => setVoTitle(e.target.value)}
                  placeholder="Variation title *"
                  className="sm:col-span-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <select
                  value={voType}
                  onChange={(e) => setVoType(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option>Addition</option>
                  <option>Deduction</option>
                </select>
                <input
                  type="number"
                  required
                  value={voCost}
                  onChange={(e) => setVoCost(e.target.value)}
                  placeholder="Est. Cost (BDT) *"
                  className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  type="number"
                  required
                  value={voSell}
                  onChange={(e) => setVoSell(e.target.value)}
                  placeholder="Selling (BDT) *"
                  className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold shrink-0">
                  Add VO
                </button>
                <input
                  value={voDescription}
                  onChange={(e) => setVoDescription(e.target.value)}
                  placeholder="Scope change description / reason"
                  className="sm:col-span-6 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </form>

              <div className="space-y-2 text-xs">
                {(workspace.variationOrders || []).map((v: any) => (
                  <div key={v.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div>
                      <span className="font-mono font-semibold text-[#2563EB]">{v.voNumber}</span> · {v.title} ({v.variationType}) ·{' '}
                      <span className="font-semibold">{v.status}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono tabular-nums">Selling: {formatBDT(v.additionalSelling)}</span>
                      {v.status !== 'Approved' && (
                        <button
                          type="button"
                          onClick={() => handleApproveVo(v.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#10B981] text-white font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteVo(v.id, v.title)}
                        className="p-1.5 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        title="Delete variation"
                        aria-label={`Delete ${v.voNumber}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'Profitability' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {[
                ['Revised Contract Revenue', formatBDT(prof.revisedContractRevenue)],
                ['Estimated Direct Cost', formatBDT(prof.estimatedDirectCost)],
                ['Estimated Profit', formatBDT(prof.estimatedProfit)],
                ['Recognized Revenue', formatBDT(prof.recognizedRevenue)],
                ['Invoiced Revenue (incl. VAT)', formatBDT(prof.invoicedRevenue)],
                ['Cash Collected', formatBDT(prof.cashCollected)],
                ['Client Advance Liability', formatBDT(prof.clientAdvanceLiability)],
                ['Outstanding Receivable', formatBDT(prof.outstandingClientBalance)],
                ['Actual Direct Cost', formatBDT(prof.actualDirectCost)],
                ['Actual Gross Profit', formatBDT(prof.actualGrossProfit)],
                ['Actual Net Profit', formatBDT(prof.actualNetProfit)],
                ['Gross Margin % / Markup %', `${prof.grossMarginPct}% / ${prof.markupPct}%`],
                ['Budget Variance', formatBDT(prof.budgetVariance)],
                ['Forecast Cost at Completion', formatBDT(prof.forecastCostAtCompletion)],
                ['Forecast Final Profit', formatBDT(prof.forecastProfit)],
                ['Net Project Cash Flow', formatBDT(prof.netProjectCashFlow)],
              ].map(([k, v]) => (
                <div key={k} className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                  <div className="text-slate-500">{k}</div>
                  <div className="font-mono text-sm font-bold tabular-nums mt-1">{v}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Activity History' && (
            <div className="space-y-2 text-xs">
              {(workspace.history || []).map((h: any) => (
                <div key={h.id} className="flex items-start justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="font-semibold">{h.title}</div>
                    <div className="text-slate-500">{h.details} · by {h.userName}</div>
                  </div>
                  <div className="font-mono text-slate-400">{new Date(h.createdAt).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Projects Directory
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">Interior Projects</h1>
          <p className="text-xs text-slate-500 mt-0.5">Click any project to open its 11-tab execution, BOQ, and profitability workspace.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      {loading ? (
        <CardGridSkeleton cards={6} />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="h-36 bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                  {p.thumbnailUrl ? (
                    <img
                      src={p.thumbnailUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 font-mono">
                      {p.projectCode}
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#2563EB]">{p.projectCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{p.projectType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{p.status}</span>
                  </div>
                  <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                  <Link to={`/projects/${p.id}`} className="hover:text-[#2563EB] hover:underline">
                    {p.name}
                  </Link>
                </h2>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{p.address || 'Dhaka, Bangladesh'}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <div className="text-slate-500">Contract Value</div>
                      <div className="font-mono font-bold tabular-nums">{formatBDT(p.approvedContractValue)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Est. Budget</div>
                      <div className="font-mono font-semibold tabular-nums">{formatBDT(p.estimatedBudget)}</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center gap-2">
                <Link to="/clients" className="text-xs text-slate-500 truncate hover:text-[#2563EB] hover:underline">
                  {p.clientName || 'Direct Client'}
                </Link>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDeleteProject(p.id, p.name)}
                    className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    title="Delete project"
                    aria-label={`Delete ${p.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    to={`/projects/${p.id}`}
                    className="px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-90"
                  >
                    Open Workspace
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-display text-base font-bold">Create New Interior Project</h3>
            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Project Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Uttara Sector-7 Residence Interior"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">Client</label>
                  <Link to="/clients?new=1" className="text-[11px] text-[#2563EB] hover:underline">
                    + Add Client
                  </Link>
                </div>
                <select
                  value={form.clientId}
                  onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">Direct Client / Assign Later</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Project Type</label>
                <select
                  value={form.projectType}
                  onChange={(e) => setForm({ ...form, projectType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {projectTypes.length === 0 && <option value="">Select type</option>}
                  {projectTypes.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Site Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Total Area (SFT)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={form.totalAreaSft}
                  onChange={(e) => setForm({ ...form, totalAreaSft: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Estimated Cost Budget (BDT)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={form.estimatedBudget}
                  onChange={(e) => setForm({ ...form, estimatedBudget: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Contract Value (BDT)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={form.approvedContractValue}
                  onChange={(e) => setForm({ ...form, approvedContractValue: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {projectStatuses.length === 0 && <option value="">Select status</option>}
                  {projectStatuses.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Start Date</label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Expected Completion Date</label>
                <input
                  type="date"
                  value={form.expectedCompletionDate}
                  onChange={(e) => setForm({ ...form, expectedCompletionDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Scope / Project Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Architectural interior brief, handover deliverables, and site notes..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button type="button" onClick={closeCreateModal} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] text-white disabled:opacity-50">
                {submitting ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
