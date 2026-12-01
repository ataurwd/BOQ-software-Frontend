import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Bell,
  Ruler,
  Layers,
  GitBranch,
  ShoppingCart,
  FolderOpen,
  Plus,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Calculator,
  Check,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { getSafeHttpUrl } from '../utils/security';
import { buildRoute } from '../routes';
import { formatBDT } from '../utils/accounting';
import { CardGridSkeleton, TableSkeleton } from './Skeleton';

/* -------------------------------------------------------------------------- */
/* 1. RECENTS (QUICK RESUME)                                                  */
/* -------------------------------------------------------------------------- */
export const RecentsView: React.FC<{ onNavigate?: (page: string, params?: any) => void }> = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/api/recents')
      .then(setItems)
      .catch((e) => setError(e.message || 'Failed to load recent items'))
      .finally(() => setLoading(false));
  }, []);

  const resolveRecentRoute = (it: any) => {
    const kind = String(it.entityType || '').toLowerCase();
    const rawRoute = String(it.route || 'dashboard');
    if (kind === 'boq') {
      return buildRoute('create_boq', { boqId: it.entityId });
    }
    if (kind === 'project') {
      return buildRoute('project_workspace', { projectId: it.entityId });
    }
    if (kind === 'quotation') {
      return buildRoute('quotations', { quotationId: it.entityId });
    }
    return buildRoute(rawRoute);
  };

  const handleDeleteRecent = async (id: string) => {
    setError('');
    try {
      await apiFetch(`/api/recents/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((it) => it.id !== id));
    } catch (err: any) {
      setError(err.message || 'Failed to remove recent item');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Recently Accessed Workspaces
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Resume your latest BOQ schedules, projects, and active estimates in one click.
          </p>
        </div>
        <Clock className="w-5 h-5 text-[#2563EB]" />
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <TableSkeleton rows={5} cols={3} />
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 space-y-2">
            <div>No recent BOQs or projects recorded yet.</div>
            <Link to="/boqs" className="inline-block text-[#2563EB] font-semibold hover:underline">
              Open a BOQ Schedule to start tracking
            </Link>
          </div>
        ) : (
          items.map((it) => (
            <div
              key={it.id}
              className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-mono font-semibold text-[#2563EB] uppercase">
                  {it.entityType}
                </div>
                <Link
                  to={resolveRecentRoute(it)}
                  className="font-semibold text-sm text-[#0F172A] dark:text-white truncate hover:text-[#2563EB] hover:underline block"
                >
                  {it.title}
                </Link>
                {it.subtitle && (
                  <div className="text-xs text-slate-500 mt-0.5 truncate">{it.subtitle}</div>
                )}
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className="text-[11px] text-slate-400 tabular-nums hidden sm:inline">
                  {new Date(it.accessedAt).toLocaleString('en-GB')}
                </span>
                <Link
                  to={resolveRecentRoute(it)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-90"
                >
                  <span>Resume</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => handleDeleteRecent(it.id)}
                  className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  title="Remove from Recents"
                  aria-label={`Remove ${it.title} from Recents`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. NOTIFICATIONS & ALERTS CENTER                                           */
/* -------------------------------------------------------------------------- */
export const NotificationsView: React.FC<{ onNavigate?: (page: string, params?: any) => void }> = () => {
  const [notifs, setNotifs] = useState<any[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);

  const loadNotifs = async () => {
    try {
      const res = await apiFetch('/api/history');
      setNotifs(res.notifications || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifs();
  }, []);

  const markRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'POST' });
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleDeleteNotif = async (id: string) => {
    await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
    setNotifs((prev) => prev.filter((n) => n.id !== id));
  };

  const unreadCount = notifs.filter((n) => !n.isRead).length;
  const visible = filter === 'unread' ? notifs.filter((n) => !n.isRead) : notifs;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Notifications &amp; Operational Alerts
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {unreadCount} unread alerts · {notifs.length} total notifications
          </p>
        </div>
        <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 font-medium ${
              filter === 'all' ? 'bg-[#0F172A] text-white' : 'bg-white dark:bg-slate-800'
            }`}
          >
            All ({notifs.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`px-3 py-1.5 font-medium ${
              filter === 'unread' ? 'bg-[#0F172A] text-white' : 'bg-white dark:bg-slate-800'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <TableSkeleton rows={5} cols={3} />
        ) : visible.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {filter === 'unread' ? 'All notifications are caught up.' : 'No notifications found.'}
          </div>
        ) : (
          visible.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex items-start justify-between gap-4 text-xs ${
                n.isRead ? 'opacity-65' : 'bg-blue-50/30 dark:bg-blue-950/10'
              }`}
            >
              <div className="flex items-start gap-3">
                <Bell
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    n.isRead ? 'text-slate-400' : 'text-[#2563EB]'
                  }`}
                />
                <div>
                  <div className="font-semibold text-[#0F172A] dark:text-white">
                    {n.title}
                    <span className="ml-2 text-[11px] font-normal text-slate-400">
                      · {n.category || 'System'}
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</div>
                  <div className="text-[11px] text-slate-400 mt-1 tabular-nums flex items-center gap-3">
                    <span>{new Date(n.createdAt).toLocaleString('en-GB')}</span>
                    {n.linkUrl && (
                      <Link
                        to={buildRoute(n.linkUrl)}
                        onClick={() => {
                          if (!n.isRead) markRead(n.id);
                        }}
                        className="text-[#2563EB] font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        <span>Open Related Page</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium shrink-0"
                  >
                    <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>Mark Read</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteNotif(n.id)}
                  className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  title="Delete notification"
                  aria-label="Delete notification"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. SITE MEASUREMENTS & BD FEET-INCH VERIFIER                               */
/* -------------------------------------------------------------------------- */
export const SiteMeasurementsView: React.FC<{ openCreate?: boolean; createKey?: string }> = () => {
  const [projects, setProjects] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('all');

  const [roomForm, setRoomForm] = useState({
    projectId: '',
    roomName: '',
    floorLevel: '1st Floor',
    areaSft: '',
    notes: '',
  });

  const [calcInput, setCalcInput] = useState({
    calcMethod: 'face_area',
    measurementMode: 'shorthand',
    lengthInput: '9.4',
    widthHeightInput: '5.11',
    depthInput: '0',
    quantity: '1',
    deductionQty: '0',
    deductionScope: 'total_line',
    wastagePct: '5',
    costingMode: 'detailed',
    allInclusiveRate: '1150',
    materialRate: '850',
    labourRate: '300',
    sellingRate: '1500',
  });
  const [calcResult, setCalcResult] = useState<any>(null);
  const [calcError, setCalcError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const res = await apiFetch('/api/measurements');
      setProjects(res.projects || []);
      setRooms(res.rooms || []);
      if (!roomForm.projectId && res.projects?.length > 0) {
        setRoomForm((f) => ({ ...f, projectId: res.projects[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunVerify = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setCalcError('');
    try {
      const res = await apiFetch('/api/measurements/calculate', {
        method: 'POST',
        body: JSON.stringify({
          ...calcInput,
          quantity: Number(calcInput.quantity) || 1,
          deductionQty: Number(calcInput.deductionQty) || 0,
          wastagePct: Number(calcInput.wastagePct) || 0,
          allInclusiveRate: Number(calcInput.allInclusiveRate) || 0,
          materialRate: Number(calcInput.materialRate) || 0,
          labourRate: Number(calcInput.labourRate) || 0,
          sellingRate: Number(calcInput.sellingRate) || 0,
        }),
      });
      setCalcResult(res);
    } catch (err: any) {
      setCalcResult(null);
      setCalcError(err.message || 'Measurement error');
    }
  };

  useEffect(() => {
    handleRunVerify();
  }, []);

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomForm.projectId || !roomForm.roomName) return;
    await apiFetch(`/api/projects/${roomForm.projectId}/rooms`, {
      method: 'POST',
      body: JSON.stringify({
        name: roomForm.roomName,
        floorLevel: roomForm.floorLevel,
        areaSft: Number(roomForm.areaSft) || 0,
        notes: roomForm.notes,
      }),
    });
    setRoomForm((f) => ({ ...f, roomName: '', areaSft: '', notes: '' }));
    await loadData();
  };

  const handleDeleteRoom = async (roomId: string, roomNameLabel: string) => {
    if (!window.confirm(`Delete room measurement "${roomNameLabel}"?`)) return;
    setCalcError('');
    try {
      await apiFetch(`/api/rooms/${roomId}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setCalcError(err.message || 'Failed to delete room');
    }
  };

  const projMap = new Map(projects.map((p) => [p.id, p]));
  const visibleRooms =
    selectedProjectId === 'all' ? rooms : rooms.filter((r) => r.projectId === selectedProjectId);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Site Measurements &amp; Feet-Inch Verification Lab
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Capture room/zone survey dimensions and verify Bangladeshi feet-inch arithmetic directly against the server engine.
          </p>
        </div>
        <Ruler className="w-5 h-5 text-[#2563EB]" />
      </div>

      {/* Live Server Feet-Inch Verifier */}
      <form
        onSubmit={handleRunVerify}
        className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <div className="font-display font-bold text-sm flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#10B981]" />
            <span>Server-Authoritative BD Feet-Inch Engine Verifier</span>
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold"
          >
            Calculate Exact Output
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block font-medium mb-1">Input Mode</label>
            <select
              value={calcInput.measurementMode}
              onChange={(e) => setCalcInput({ ...calcInput, measurementMode: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="shorthand">BD Shorthand (9.4)</option>
              <option value="architectural">Architectural (9′-4″)</option>
              <option value="decimal_feet">Decimal Feet</option>
              <option value="total_inches">Inches</option>
              <option value="mm">Millimeters</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Method</label>
            <select
              value={calcInput.calcMethod}
              onChange={(e) => setCalcInput({ ...calcInput, calcMethod: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="face_area">Face Area (SFT)</option>
              <option value="floor_area">Floor Area (SFT)</option>
              <option value="running_feet">Running Feet (RFT)</option>
              <option value="cubic_feet">Cubic Feet (CFT)</option>
              <option value="surface_area">Surface Area (SFT)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Length</label>
            <input
              value={calcInput.lengthInput}
              onChange={(e) => setCalcInput({ ...calcInput, lengthInput: e.target.value })}
              className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Width / Height</label>
            <input
              value={calcInput.widthHeightInput}
              onChange={(e) => setCalcInput({ ...calcInput, widthHeightInput: e.target.value })}
              className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Qty &amp; Ded. Scope</label>
            <div className="flex gap-1">
              <input
                type="number"
                min="1"
                value={calcInput.quantity}
                onChange={(e) => setCalcInput({ ...calcInput, quantity: e.target.value })}
                className="w-14 px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <select
                value={calcInput.deductionScope}
                onChange={(e) => setCalcInput({ ...calcInput, deductionScope: e.target.value })}
                className="flex-1 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="total_line">Total Ded.</option>
                <option value="per_item">Per Item</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Deduction / Sell Rate</label>
            <div className="flex gap-1">
              <input
                type="number"
                step="0.01"
                value={calcInput.deductionQty}
                onChange={(e) => setCalcInput({ ...calcInput, deductionQty: e.target.value })}
                placeholder="Ded"
                className="w-16 px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <input
                type="number"
                value={calcInput.sellingRate}
                onChange={(e) => setCalcInput({ ...calcInput, sellingRate: e.target.value })}
                placeholder="Rate"
                className="flex-1 px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>
        </div>

        {calcError && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-medium">
            {calcError}
          </div>
        )}

        {calcResult && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 tabular-nums">
            <div>
              <div className="text-[11px] text-slate-400">Parsed Dimensions</div>
              <div className="font-mono font-semibold mt-0.5">
                {calcResult.lengthPreview} × {calcResult.widthHeightPreview}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Exact Net Quantity</div>
              <div className="font-mono font-bold text-[#2563EB] mt-0.5">
                {Number(calcResult.netQty).toFixed(6)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Internal Cost (w/ Wastage)</div>
              <div className="font-mono font-semibold mt-0.5">{formatBDT(calcResult.totalCost)}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Client Billing Total</div>
              <div className="font-mono font-bold text-[#0F172A] dark:text-white mt-0.5">
                {formatBDT(calcResult.totalAmount)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Gross Profit ({calcResult.marginDisplay})</div>
              <div className="font-mono font-bold text-[#10B981] mt-0.5">
                {formatBDT(calcResult.profit)}
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Project Rooms / Site Survey */}
      <div className="grid lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleAddRoom}
          className="lg:col-span-4 bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs h-fit"
        >
          <h2 className="font-display font-bold text-sm">Log Site Room / Zone Survey</h2>
          <div>
            <label className="block font-medium mb-1">Project *</label>
            <select
              required
              value={roomForm.projectId}
              onChange={(e) => setRoomForm({ ...roomForm, projectId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Room / Zone Name *</label>
            <input
              required
              value={roomForm.roomName}
              onChange={(e) => setRoomForm({ ...roomForm, roomName: e.target.value })}
              placeholder="e.g. Master Bedroom Wardrobe Wall"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium mb-1">Floor Level</label>
              <input
                value={roomForm.floorLevel}
                onChange={(e) => setRoomForm({ ...roomForm, floorLevel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Measured Area (SFT)</label>
              <input
                type="number"
                step="0.01"
                value={roomForm.areaSft}
                onChange={(e) => setRoomForm({ ...roomForm, areaSft: e.target.value })}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Site Notes</label>
            <input
              value={roomForm.notes}
              onChange={(e) => setRoomForm({ ...roomForm, notes: e.target.value })}
              placeholder="Beam drop, electrical points, dampness check"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white font-semibold"
          >
            Save Room Survey
          </button>
        </form>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
            <span className="font-display font-bold text-sm">
              Surveyed Rooms &amp; Zones ({visibleRooms.length})
            </span>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-4">
                <TableSkeleton rows={6} cols={5} />
              </div>
            ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                  <th className="py-2.5 px-4 font-semibold">Project</th>
                  <th className="py-2.5 px-4 font-semibold">Room / Zone</th>
                  <th className="py-2.5 px-4 font-semibold">Level</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Area (SFT)</th>
                  <th className="py-2.5 px-4 font-semibold">Field Notes</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleRooms.map((r) => {
                  const p = projMap.get(r.projectId);
                  return (
                    <tr key={r.id}>
                      <td className="py-2.5 px-4 font-mono text-[#2563EB]">
                        <Link to={`/projects/${r.projectId}`} className="hover:underline">
                          {p?.projectCode || 'PRJ'}
                        </Link>
                      </td>
                      <td className="py-2.5 px-4 font-semibold">{r.name}</td>
                      <td className="py-2.5 px-4 text-slate-500">{r.floorLevel || '—'}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {Number(r.areaSft || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">{r.notes || '—'}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRoom(r.id, r.name)}
                          className="p-1.5 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          title={`Delete ${r.name}`}
                          aria-label={`Delete ${r.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. BOQ TEMPLATES LIBRARY & APPLY-TO-BOQ                                    */
/* -------------------------------------------------------------------------- */
export const BoqTemplatesView: React.FC<{
  onNavigate?: (page: string, params?: any) => void;
  openCreate?: boolean;
  createKey?: string;
}> = ({ openCreate, createKey }) => {
  const [templates, setTemplates] = useState<any[]>([]);
  const [boqs, setBoqs] = useState<any[]>([]);
  const [projectTypes, setProjectTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [targetBoqId, setTargetBoqId] = useState('');
  const [showAdd, setShowAdd] = useState(Boolean(openCreate));
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (openCreate) setShowAdd(true);
  }, [openCreate, createKey]);

  const [form, setForm] = useState({
    name: '',
    projectType: '',
    description: '',
    items: [
      {
        itemCode: 'TPL-01',
        workCategory: '',
        location: '',
        description: '',
        calcMethod: 'face_area',
        unit: 'SFT',
        wastagePct: '5',
        materialRate: '0',
        labourRate: '0',
        sellingRate: '0',
      },
    ],
  });

  const loadData = async () => {
    try {
      const [tRows, bRows, lookupRes, catRows] = await Promise.all([
        apiFetch('/api/boq-templates'),
        apiFetch('/api/boqs'),
        apiFetch('/api/lookups').catch(() => ({ projectTypes: [] })),
        apiFetch('/api/categories').catch(() => []),
      ]);
      setTemplates(tRows);
      setBoqs(bRows);
      const pTypes: string[] = lookupRes?.projectTypes || [];
      setProjectTypes(pTypes);
      if (!targetBoqId && bRows.length > 0) setTargetBoqId(bRows[0].id);
      setForm((f) => ({
        ...f,
        projectType: f.projectType || pTypes[0] || '',
        items: f.items.map((it, i) =>
          i === 0 && !it.workCategory && catRows?.length > 0 ? { ...it, workCategory: catRows[0].name } : it
        ),
      }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch('/api/boq-templates', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          projectType: form.projectType,
          description: form.description,
          items: form.items.map((it, idx) => ({
            itemCode: it.itemCode || `TPL-${String(idx + 1).padStart(2, '0')}`,
            workCategory: it.workCategory,
            location: it.location || 'General',
            description: it.description,
            calcMethod: it.calcMethod || 'face_area',
            unit: it.unit || 'SFT',
            wastagePct: Number(it.wastagePct) || 5,
            materialRate: Number(it.materialRate) || 0,
            labourRate: Number(it.labourRate) || 0,
            sellingRate: Number(it.sellingRate) || 0,
          })),
        }),
      });
      setShowAdd(false);
      setForm((f) => ({ ...f, name: '', description: '' }));
      setMsg('Reusable BOQ template created.');
      await loadData();
    } catch (e: any) {
      setErr(e.message || 'Failed to create template');
    }
  };

  const handleApply = async (templateId: string) => {
    if (!targetBoqId) return;
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch(`/api/boqs/${targetBoqId}/apply-template`, {
        method: 'POST',
        body: JSON.stringify({ templateId }),
      });
      setMsg(`Added ${res.added} template line items to selected BOQ.`);
    } catch (e: any) {
      setErr(e.message || 'Could not apply template (check if BOQ version is locked)');
    }
  };

  const handleDeleteTemplate = async (templateId: string, name: string) => {
    if (!window.confirm(`Delete BOQ template "${name}"?`)) return;
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/api/boq-templates/${templateId}`, { method: 'DELETE' });
      setMsg(`Template "${name}" deleted.`);
      await loadData();
    } catch (e: any) {
      setErr(e.message || 'Failed to delete BOQ template');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Reusable BOQ Templates
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Standardized residential apartment, corporate office, and retail interior packages ready to inject into any draft BOQ.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Target BOQ for Template"
            value={targetBoqId}
            onChange={(e) => setTargetBoqId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {boqs.map((b) => (
              <option key={b.id} value={b.id}>
                Target: {b.boqCode} · {b.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>New Template</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <span>{msg}</span>
          {targetBoqId && (
            <Link to={`/boqs/${targetBoqId}`} className="font-semibold underline">
              Open BOQ Sheet
            </Link>
          )}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {err}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Template Name *"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <select
              value={form.projectType}
              onChange={(e) => setForm({ ...form, projectType: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {projectTypes.length === 0 && <option value="">Select project type</option>}
              {projectTypes.map((pt) => (
                <option key={pt} value={pt}>
                  {pt}
                </option>
              ))}
            </select>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Scope summary"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div className="space-y-2">
            {form.items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-2 md:grid-cols-12 gap-2 items-center">
                <input
                  value={it.itemCode}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].itemCode = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Code"
                  className="md:col-span-1 px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  required
                  value={it.workCategory}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].workCategory = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Work Category *"
                  className="md:col-span-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  value={it.location}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].location = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Location / Room"
                  className="md:col-span-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  required
                  value={it.description}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].description = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Specification *"
                  className="col-span-2 md:col-span-3 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <select
                  value={it.unit}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].unit = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  className="md:col-span-1 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option>SFT</option>
                  <option>RFT</option>
                  <option>CFT</option>
                  <option>Pcs</option>
                  <option>LS</option>
                </select>
                <input
                  type="number"
                  value={it.materialRate}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].materialRate = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Mat"
                  className="md:col-span-1 px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  type="number"
                  value={it.labourRate}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].labourRate = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Lab"
                  className="md:col-span-1 px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <div className="md:col-span-1 flex items-center gap-1">
                  <input
                    type="number"
                    value={it.sellingRate}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].sellingRate = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    placeholder="Sell"
                    className="w-full px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  {form.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })
                      }
                      className="text-red-500 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  items: [
                    ...form.items,
                    {
                      itemCode: `TPL-${String(form.items.length + 1).padStart(2, '0')}`,
                      workCategory: 'Wall paneling',
                      location: 'Living Room',
                      description: '',
                      calcMethod: 'face_area',
                      unit: 'SFT',
                      wastagePct: '5',
                      materialRate: '800',
                      labourRate: '250',
                      sellingRate: '1400',
                    },
                  ],
                })
              }
              className="text-[#2563EB] font-semibold hover:underline"
            >
              + Add Template Item
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
                Save Template
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <CardGridSkeleton cards={4} />
      ) : (
      <div className="grid md:grid-cols-2 gap-4">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono font-semibold text-[#2563EB]">
                  {tpl.code} · {tpl.projectType}
                </div>
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white mt-0.5">
                  {tpl.name}
                </h2>
                <p className="text-slate-500 mt-0.5">{tpl.description}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleApply(tpl.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white font-semibold shrink-0"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Apply to BOQ</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTemplate(tpl.id, tpl.name)}
                  className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  title={`Delete template ${tpl.name}`}
                  aria-label={`Delete template ${tpl.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 space-y-1.5">
              {(tpl.items || []).map((it: any) => (
                <div key={it.id} className="flex items-center justify-between gap-2">
                  <div className="truncate">
                    <span className="font-mono text-slate-400 mr-1.5">{it.itemCode}</span>
                    <span className="font-medium">{it.description}</span>
                  </div>
                  <span className="font-mono tabular-nums text-[#10B981] shrink-0">
                    {formatBDT(it.sellingRate)}/{it.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. VARIATION ORDERS (CHANGE MANAGEMENT)                                    */
/* -------------------------------------------------------------------------- */
export const VariationsView: React.FC<{ openCreate?: boolean; createKey?: string }> = ({ openCreate, createKey }) => {
  const [variations, setVariations] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(Boolean(openCreate));
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (openCreate) setShowAdd(true);
  }, [openCreate, createKey]);

  const [form, setForm] = useState({
    projectId: '',
    title: '',
    variationType: 'Addition',
    additionalCost: '',
    additionalSelling: '',
    reason: '',
  });

  const loadData = async () => {
    try {
      const [vRows, pRows] = await Promise.all([
        apiFetch('/api/variations'),
        apiFetch('/api/projects'),
      ]);
      setVariations(vRows);
      setProjects(pRows);
      if (!form.projectId && pRows.length > 0) setForm((f) => ({ ...f, projectId: pRows[0].id }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch(`/api/projects/${form.projectId}/variations`, {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          variationType: form.variationType,
          additionalCost: Number(form.additionalCost) || 0,
          additionalSelling: Number(form.additionalSelling) || 0,
          description: form.reason,
          reason: form.reason,
        }),
      });
      setShowAdd(false);
      setForm((f) => ({ ...f, title: '', additionalCost: '', additionalSelling: '', reason: '' }));
      await loadData();
    } catch (e: any) {
      setErr(e.message || 'Failed to create variation order');
    }
  };

  const handleDecision = async (id: string, decision: 'approve' | 'reject') => {
    setErr('');
    try {
      await apiFetch(`/api/variations/${id}/${decision}`, { method: 'PATCH' });
      await loadData();
    } catch (e: any) {
      setErr(e.message || `Failed to ${decision} variation order`);
    }
  };

  const handleDeleteVo = async (id: string, voNum: string) => {
    if (!window.confirm(`Delete variation order "${voNum}"? If approved, its budget and contract value changes will be reversed.`)) return;
    setErr('');
    try {
      await apiFetch(`/api/variations/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (e: any) {
      setErr(e.message || 'Failed to delete variation order');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Variation Orders (Scope Change Management)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track post-contract additions and deductions without overwriting locked BOQ baselines.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>New Variation Order</span>
        </button>
      </div>

      {err && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {err}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
        >
          <select
            required
            value={form.projectId}
            onChange={(e) => setForm({ ...form, projectId: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} — {p.name}
              </option>
            ))}
          </select>
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Change Scope Title *"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          />
          <select
            value={form.variationType}
            onChange={(e) => setForm({ ...form, variationType: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="Addition">Addition (+)</option>
            <option value="Deduction">Deduction (-)</option>
          </select>
          <input
            type="number"
            required
            value={form.additionalCost}
            onChange={(e) => setForm({ ...form, additionalCost: e.target.value })}
            placeholder="Estimated Cost Impact (৳) *"
            className="px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          />
          <input
            type="number"
            required
            value={form.additionalSelling}
            onChange={(e) => setForm({ ...form, additionalSelling: e.target.value })}
            placeholder="Client Selling Impact (৳) *"
            className="px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          />
          <div className="flex gap-2">
            <input
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Client instruction ref"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
              Submit VO
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <TableSkeleton rows={6} cols={8} />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <th className="py-3 px-4 font-semibold">VO #</th>
              <th className="py-3 px-4 font-semibold">Project</th>
              <th className="py-3 px-4 font-semibold">Title &amp; Reason</th>
              <th className="py-3 px-4 font-semibold">Type</th>
              <th className="py-3 px-4 font-semibold text-right">Est. Cost</th>
              <th className="py-3 px-4 font-semibold text-right">Client Value</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {variations.map((v) => (
              <tr key={v.id}>
                <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">
                  <span className="inline-flex items-center gap-1">
                    <GitBranch className="w-3.5 h-3.5" />
                    {v.voNumber}
                  </span>
                </td>
                <td className="py-3 px-4 font-medium">
                  {v.projectId ? (
                    <Link to={`/projects/${v.projectId}`} className="hover:text-[#2563EB] hover:underline">
                      {v.projectName}
                    </Link>
                  ) : (
                    v.projectName
                  )}
                </td>
                <td className="py-3 px-4">
                  <div className="font-semibold">{v.title}</div>
                  <div className="text-[11px] text-slate-400">{v.reason || v.description || '—'}</div>
                </td>
                <td className="py-3 px-4">{v.variationType}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {formatBDT(v.additionalCost)}
                </td>
                <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                  {formatBDT(v.additionalSelling)}
                </td>
                <td
                  className={`py-3 px-4 font-semibold ${
                    v.status === 'Approved'
                      ? 'text-[#10B981]'
                      : v.status === 'Rejected'
                      ? 'text-red-600'
                      : 'text-amber-600'
                  }`}
                >
                  {v.status}
                </td>
                <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  {(v.status === 'Pending' || v.status === 'Pending Approval') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDecision(v.id, 'approve')}
                        className="inline-flex items-center gap-1 text-[#10B981] font-semibold hover:underline"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(v.id, 'reject')}
                        className="inline-flex items-center gap-1 text-red-600 font-semibold hover:underline"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteVo(v.id, v.voNumber)}
                    className="inline-flex items-center p-1 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 align-middle"
                    title={`Delete ${v.voNumber}`}
                    aria-label={`Delete ${v.voNumber}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. PURCHASE ORDERS (PROCUREMENT)                                           */
/* -------------------------------------------------------------------------- */
export const PurchaseOrdersView: React.FC<{ openCreate?: boolean; createKey?: string }> = ({ openCreate, createKey }) => {
  const [pos, setPos] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(Boolean(openCreate));
  const [poErr, setPoErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (openCreate) setShowAdd(true);
  }, [openCreate, createKey]);

  const [form, setForm] = useState({
    projectId: '',
    supplierId: '',
    expectedDate: '',
    notes: '',
    items: [{ description: '', unit: 'SFT', quantity: '1', unitRate: '0' }],
  });

  const loadData = async () => {
    try {
      const [poRows, pRows, sRows] = await Promise.all([
        apiFetch('/api/purchase-orders'),
        apiFetch('/api/projects'),
        apiFetch('/api/suppliers'),
      ]);
      setPos(poRows);
      setProjects(pRows);
      setSuppliers(sRows);
      if (!form.projectId && pRows.length > 0) setForm((f) => ({ ...f, projectId: pRows[0].id }));
      if (!form.supplierId && sRows.length > 0) setForm((f) => ({ ...f, supplierId: sRows[0].id }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPoErr('');
    try {
      await apiFetch('/api/purchase-orders', {
        method: 'POST',
        body: JSON.stringify({
          projectId: form.projectId,
          supplierId: form.supplierId || null,
          expectedDate: form.expectedDate,
          notes: form.notes,
          items: form.items.map((it) => ({
            ...it,
            quantity: Number(it.quantity) || 1,
            unitRate: Number(it.unitRate) || 0,
          })),
        }),
      });
      setShowAdd(false);
      await loadData();
    } catch (err: any) {
      setPoErr(err.message || 'Failed to issue purchase order');
    }
  };

  const handleDeletePo = async (id: string, poNumber: string) => {
    if (!window.confirm(`Delete purchase order "${poNumber}"?`)) return;
    setPoErr('');
    try {
      await apiFetch(`/api/purchase-orders/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setPoErr(err.message || 'Failed to delete purchase order');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Purchase Orders &amp; Procurement Commitments
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track supplier purchase orders feeding committed-cost forecasts in Project Profitability.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Issue Purchase Order</span>
        </button>
      </div>

      {poErr && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {poErr}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              required
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
            <select
              value={form.supplierId}
              onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">— Select Supplier —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={form.expectedDate}
              onChange={(e) => setForm({ ...form, expectedDate: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Delivery notes / site contact"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div className="space-y-2">
            {form.items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  required
                  value={it.description}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].description = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Material item"
                  className="col-span-6 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  value={it.unit}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].unit = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Unit"
                  className="col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  type="number"
                  value={it.quantity}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].quantity = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Qty"
                  className="col-span-2 px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  type="number"
                  value={it.unitRate}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].unitRate = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  placeholder="Rate"
                  className={`${form.items.length > 1 ? 'col-span-1' : 'col-span-2'} px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent`}
                />
                {form.items.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove PO line"
                    onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                    className="col-span-1 flex justify-center p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  items: [...form.items, { description: '', unit: 'Pcs', quantity: '1', unitRate: '0' }],
                })
              }
              className="text-[#2563EB] font-semibold hover:underline"
            >
              + Add Material Line
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold"
              >
                Issue PO
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <th className="py-3 px-4 font-semibold">PO #</th>
              <th className="py-3 px-4 font-semibold">Project</th>
              <th className="py-3 px-4 font-semibold">Supplier</th>
              <th className="py-3 px-4 font-semibold">PO Date</th>
              <th className="py-3 px-4 font-semibold">Expected Delivery</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Total Commitment</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {pos.map((po) => (
              <tr key={po.id}>
                <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShoppingCart className="w-3.5 h-3.5" />
                    {po.poNumber}
                  </span>
                </td>
                <td className="py-3 px-4 font-medium">
                  {po.projectId ? (
                    <Link to={`/projects/${po.projectId}`} className="hover:text-[#2563EB] hover:underline">
                      {po.projectName}
                    </Link>
                  ) : (
                    po.projectName
                  )}
                </td>
                <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                  {po.supplierId ? (
                    <Link to="/suppliers" className="hover:text-[#2563EB] hover:underline">
                      {po.supplierName || 'Direct Vendor'}
                    </Link>
                  ) : (
                    po.supplierName || 'Direct Vendor'
                  )}
                </td>
                <td className="py-3 px-4 tabular-nums">{po.poDate}</td>
                <td className="py-3 px-4 tabular-nums">{po.expectedDate || '—'}</td>
                <td className="py-3 px-4 font-semibold">{po.status}</td>
                <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                  {formatBDT(po.totalAmount)}
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleDeletePo(po.id, po.poNumber)}
                    className="p-1.5 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    title={`Delete ${po.poNumber}`}
                    aria-label={`Delete ${po.poNumber}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. PROJECT DOCUMENTS REGISTRY                                              */
/* -------------------------------------------------------------------------- */
export const DocumentsView: React.FC<{ openCreate?: boolean; createKey?: string }> = ({ openCreate, createKey }) => {
  const [docs, setDocs] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(Boolean(openCreate));
  const [docErr, setDocErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (openCreate) setShowAdd(true);
  }, [openCreate, createKey]);

  const [form, setForm] = useState({
    projectId: '',
    docType: 'Floor Plan',
    title: '',
    fileName: '',
    fileUrl: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      const [dRows, pRows] = await Promise.all([
        apiFetch('/api/documents'),
        apiFetch('/api/projects'),
      ]);
      setDocs(dRows);
      setProjects(pRows);
      if (!form.projectId && pRows.length > 0) setForm((f) => ({ ...f, projectId: pRows[0].id }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocErr('');
    try {
      await apiFetch('/api/documents', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowAdd(false);
      setForm((f) => ({ ...f, title: '', fileName: '', fileUrl: '', notes: '' }));
      await loadData();
    } catch (err: any) {
      setDocErr(err.message || 'Failed to save document');
    }
  };

  const handleDeleteDoc = async (id: string, title: string) => {
    if (!window.confirm(`Delete document record "${title}"?`)) return;
    setDocErr('');
    try {
      await apiFetch(`/api/documents/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setDocErr(err.message || 'Failed to delete document');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Project Drawings &amp; Documents
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Central registry of floor plans, 3D renders, working drawings, and signed client approvals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Register Document</span>
        </button>
      </div>

      {docErr && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {docErr}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
        >
          <select
            required
            value={form.projectId}
            onChange={(e) => setForm({ ...form, projectId: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} — {p.name}
              </option>
            ))}
          </select>
          <select
            value={form.docType}
            onChange={(e) => setForm({ ...form, docType: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option>Floor Plan</option>
            <option>3D Render</option>
            <option>Working Drawing</option>
            <option>Signed Agreement</option>
            <option>Site Survey Photo</option>
          </select>
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Drawing / Document Title *"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          />
          <input
            value={form.fileName}
            onChange={(e) => setForm({ ...form, fileName: e.target.value })}
            placeholder="File name (e.g. A-102-Kitchen-Elev.pdf)"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          />
          <input
            value={form.fileUrl}
            onChange={(e) => setForm({ ...form, fileUrl: e.target.value })}
            placeholder="File URL / Cloud Drive link (optional)"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          />
          <input
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Revision / handover notes"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          />
          <div className="md:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
              Save Document
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <th className="py-3 px-4 font-semibold">Project</th>
                <th className="py-3 px-4 font-semibold">Type</th>
                <th className="py-3 px-4 font-semibold">Title &amp; File</th>
              <th className="py-3 px-4 font-semibold">Notes</th>
              <th className="py-3 px-4 font-semibold text-right">Logged</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {docs.map((d) => (
              <tr key={d.id}>
                <td className="py-3 px-4 font-mono text-[#2563EB]">
                  {d.projectId ? (
                    <Link to={`/projects/${d.projectId}`} className="hover:underline">
                      {d.projectCode} · <span className="font-sans text-slate-700 dark:text-slate-200">{d.projectName}</span>
                    </Link>
                  ) : (
                    <span>{d.projectCode || '—'} · <span className="font-sans text-slate-700 dark:text-slate-200">{d.projectName || 'General'}</span></span>
                  )}
                </td>
                <td className="py-3 px-4 font-semibold">{d.docType}</td>
                <td className="py-3 px-4">
                  <div className="font-semibold flex items-center gap-1.5">
                    <FolderOpen className="w-3.5 h-3.5 text-[#2563EB]" />
                    {(() => {
                      const safeDocUrl = getSafeHttpUrl(d.fileUrl);
                      return safeDocUrl ? (
                        <a
                          href={safeDocUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#2563EB] hover:underline inline-flex items-center gap-1"
                        >
                          <span>{d.title}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span>{d.title}</span>
                      );
                    })()}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">{d.fileName}</div>
                </td>
                <td className="py-3 px-4 text-slate-500">{d.notes || '—'}</td>
                <td className="py-3 px-4 text-right tabular-nums text-slate-400">
                  {new Date(d.createdAt).toLocaleDateString('en-GB')}
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc(d.id, d.title)}
                    className="p-1.5 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    title={`Delete ${d.title}`}
                    aria-label={`Delete ${d.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
};
