import React, { useEffect, useState } from 'react';
import { Plus, ArrowLeft, CheckCircle2, FileText, MapPin } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../utils/accounting';

const PROJECT_TYPES = [
  'Residential',
  'Apartment',
  'Duplex',
  'Triplex',
  'Commercial',
  'Corporate office',
  'Restaurant',
  'Café',
  'Food court',
  'Hotel and hospitality',
  'Hospital',
  'Clinic',
  'Dental clinic',
  'Retail showroom',
  'Institutional',
];

const PROJECT_STATUSES = [
  'Inquiry',
  'Site Measurement',
  'Design',
  'BOQ Preparation',
  'Quotation Submitted',
  'Approved',
  'Execution',
  'Completed',
  'Handover',
  'Archived',
];

interface ProjectsViewProps {
  selectedProjectId?: string | null;
  onSelectProject: (id: string | null) => void;
  onOpenBoq: (boqId: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  selectedProjectId,
  onSelectProject,
  onOpenBoq,
}) => {
  const [projects, setProjects] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [workspace, setWorkspace] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>('Overview');
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '',
    clientId: '',
    address: '',
    projectType: 'Apartment',
    totalAreaSft: '2200',
    estimatedBudget: '1200000',
    approvedContractValue: '1650000',
    startDate: new Date().toISOString().slice(0, 10),
    expectedCompletionDate: '',
    status: 'BOQ Preparation',
    description: '',
  });

  // Variation form
  const [voTitle, setVoTitle] = useState('');
  const [voType, setVoType] = useState('Addition');
  const [voCost, setVoCost] = useState('');
  const [voSell, setVoSell] = useState('');

  // Room form
  const [roomName, setRoomName] = useState('');
  const [roomArea, setRoomArea] = useState('');

  // Document form
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('Floor Plan');

  const loadList = async () => {
    setLoading(true);
    try {
      const [pRows, cRows] = await Promise.all([apiFetch('/api/projects'), apiFetch('/api/clients')]);
      setProjects(pRows);
      setClients(cRows);
      if (cRows.length > 0 && !form.clientId) {
        setForm((f) => ({ ...f, clientId: cRows[0].id }));
      }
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
    const created = await apiFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setShowCreate(false);
    setForm({ ...form, name: '', address: '', description: '' });
    await loadList();
    onSelectProject(created.id);
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!selectedProjectId) return;
    await apiFetch(`/api/projects/${selectedProjectId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus }),
    });
    await loadWorkspace(selectedProjectId);
    await loadList();
  };

  const handleAddVo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    await apiFetch(`/api/projects/${selectedProjectId}/variations`, {
      method: 'POST',
      body: JSON.stringify({
        title: voTitle,
        variationType: voType,
        additionalCost: voCost,
        additionalSelling: voSell,
      }),
    });
    setVoTitle('');
    setVoCost('');
    setVoSell('');
    await loadWorkspace(selectedProjectId);
  };

  const handleApproveVo = async (voId: string) => {
    await apiFetch(`/api/variations/${voId}/approve`, { method: 'PATCH' });
    if (selectedProjectId) await loadWorkspace(selectedProjectId);
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    await apiFetch(`/api/projects/${selectedProjectId}/rooms`, {
      method: 'POST',
      body: JSON.stringify({ name: roomName, areaSft: roomArea }),
    });
    setRoomName('');
    setRoomArea('');
    await loadWorkspace(selectedProjectId);
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    await apiFetch(`/api/projects/${selectedProjectId}/documents`, {
      method: 'POST',
      body: JSON.stringify({
        title: docTitle,
        docType,
        fileName: `${docTitle.toLowerCase().replace(/\s+/g, '_')}.pdf`,
      }),
    });
    setDocTitle('');
    await loadWorkspace(selectedProjectId);
  };

  // Workspace view for selected project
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
            <button
              type="button"
              onClick={() => onSelectProject(null)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Back to projects"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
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

          <div className="flex items-center gap-3">
            <label htmlFor="ws-status" className="text-xs font-medium text-slate-500">
              Stage:
            </label>
            <select
              id="ws-status"
              value={p.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 11 Workspace Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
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
                    <div className="font-semibold mt-0.5">{p.clientName || 'Direct Client'}</div>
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
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">Site Zones &amp; Room Areas</h2>
                <form onSubmit={handleAddRoom} className="flex gap-2">
                  <input
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Room / Zone Name"
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    type="number"
                    required
                    value={roomArea}
                    onChange={(e) => setRoomArea(e.target.value)}
                    placeholder="Area (SFT)"
                    className="w-28 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] text-white">
                    Add Room
                  </button>
                </form>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                {(workspace.rooms || []).map((r: any) => (
                  <div key={r.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="font-semibold text-sm">{r.name}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      {r.floorLevel} · <span className="font-mono">{Number(r.areaSft)} SFT</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'BOQ' && (
            <div className="space-y-3">
              <h2 className="font-display text-sm font-bold">Project BOQ Schedules</h2>
              {(workspace.boqs || []).map((b: any) => (
                <div key={b.id} className="flex items-center justify-between p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="font-mono text-xs text-[#2563EB] font-semibold">{b.boqCode}</div>
                    <div className="font-semibold text-sm">{b.title}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenBoq(b.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white text-xs font-semibold"
                  >
                    Open BOQ Sheet
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Quotations' && (
            <div className="space-y-2 text-xs">
              {(workspace.quotations || []).map((q: any) => (
                <div key={q.id} className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="font-mono font-semibold text-[#2563EB]">{q.quotationNumber}</span> · {q.quotationType} ({q.quotationDate})
                  </div>
                  <div className="font-mono font-bold tabular-nums">{formatBDT(q.grandTotal)}</div>
                </div>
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
              <form onSubmit={handleAddDoc} className="flex flex-wrap gap-2">
                <input
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Document title (e.g. Kitchen Elevation CAD)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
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
                <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold">
                  Attach Record
                </button>
              </form>
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                {(workspace.documents || []).map((d: any) => (
                  <div key={d.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-[#2563EB]" />
                    <div>
                      <div className="font-semibold">{d.title}</div>
                      <div className="text-slate-500">{d.docType} · {d.fileName}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'Variations' && (
            <div className="space-y-4">
              <form onSubmit={handleAddVo} className="grid sm:grid-cols-5 gap-2">
                <input
                  required
                  value={voTitle}
                  onChange={(e) => setVoTitle(e.target.value)}
                  placeholder="Variation title"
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
                  placeholder="Est. Cost (BDT)"
                  className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    required
                    value={voSell}
                    onChange={(e) => setVoSell(e.target.value)}
                    placeholder="Selling (BDT)"
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold shrink-0">
                    Add VO
                  </button>
                </div>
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
        <div className="p-8 text-center text-xs text-slate-500">Loading projects...</div>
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
                  <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white">{p.name}</h2>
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
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <span className="text-xs text-slate-500 truncate">{p.clientName || 'Client'}</span>
                <button
                  type="button"
                  onClick={() => onSelectProject(p.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-90"
                >
                  Open Workspace
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-display text-base font-bold">Create New Interior Project</h3>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Project Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Uttara Sector-7 Residence Interior"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Client</label>
                <select
                  value={form.clientId}
                  onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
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
                  {PROJECT_TYPES.map((pt) => (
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
                  value={form.totalAreaSft}
                  onChange={(e) => setForm({ ...form, totalAreaSft: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Estimated Cost Budget (BDT)</label>
                <input
                  type="number"
                  value={form.estimatedBudget}
                  onChange={(e) => setForm({ ...form, estimatedBudget: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Contract Value (BDT)</label>
                <input
                  type="number"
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
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] text-white">
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
