import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Lock,
  Unlock,
  FileText,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../utils/accounting';
import { TableSkeleton } from './Skeleton';

/* -------------------------------------------------------------------------- */
/* 1. PROJECT EXPENSES & APPROVAL WORKFLOW                                    */
/* -------------------------------------------------------------------------- */
export const ExpensesView: React.FC<{
  onNavigate?: (p: string) => void;
  openCreate?: boolean;
  createKey?: string;
  initialProjectId?: string;
  onCloseCreate?: () => void;
}> = ({ openCreate, createKey, initialProjectId, onCloseCreate }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [contractors, setContractors] = useState<any[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterProjectId, setFilterProjectId] = useState<string>(initialProjectId || 'ALL');
  const [showAdd, setShowAdd] = useState(Boolean(openCreate));
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    projectId: initialProjectId || '',
    categoryName: '',
    supplierId: '',
    contractorId: '',
    invoiceNumber: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    description: '',
    amount: '',
    vatAmount: '0',
    paymentMethod: 'Bank Transfer',
    isCreditPurchase: false,
    receiptUrl: '',
    remarks: '',
  });

  useEffect(() => {
    if (openCreate) {
      setShowAdd(true);
    }
  }, [openCreate, createKey]);

  useEffect(() => {
    if (initialProjectId) {
      setFilterProjectId(initialProjectId);
      setForm((f) => ({ ...f, projectId: initialProjectId }));
    }
  }, [initialProjectId]);

  const closeAdd = () => {
    setShowAdd(false);
    if (openCreate) {
      if (onCloseCreate) onCloseCreate();
      else navigate('/expenses', { replace: true });
    } else if (new URLSearchParams(location.search).has('new')) {
      navigate(location.pathname, { replace: true });
    }
  };

  const loadAll = async () => {
    try {
      const [expRows, projRows, supRows, conRows, catRows] = await Promise.all([
        apiFetch('/api/expenses'),
        apiFetch('/api/projects'),
        apiFetch('/api/suppliers'),
        apiFetch('/api/contractors'),
        apiFetch('/api/expense-categories').catch(() => []),
      ]);
      setExpenses(expRows);
      setProjects(projRows);
      setSuppliers(supRows);
      setContractors(conRows);
      setExpenseCategories(catRows || []);
      setForm((f) => ({
        ...f,
        projectId: f.projectId || (!initialProjectId && projRows.length > 0 ? projRows[0].id : f.projectId),
        categoryName: f.categoryName || (catRows?.length > 0 ? catRows[0].name : ''),
      }));
    } catch (err: any) {
      setError(err.message || 'Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setWarning(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          projectId: form.projectId || null,
          supplierId: form.supplierId || null,
          contractorId: form.contractorId || null,
          amount: Number(form.amount),
          vatAmount: Number(form.vatAmount || 0),
        }),
      });
      if (res.budgetWarning) setWarning(res.budgetWarning);
      closeAdd();
      setForm((f) => ({
        ...f,
        invoiceNumber: '',
        description: '',
        amount: '',
        vatAmount: '0',
        receiptUrl: '',
        remarks: '',
      }));
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Failed to record expense');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWorkflow = async (id: string, action: 'Approve' | 'Reject' | 'Post' | 'Pay') => {
    setError('');
    try {
      await apiFetch(`/api/expenses/${id}/workflow`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Failed to update expense status');
    }
  };

  const handleDeleteExpense = async (id: string, code: string) => {
    if (!window.confirm(`Delete expense "${code}"? Any posted ledger vouchers and direct bank deductions will also be reversed.`)) return;
    setError('');
    try {
      await apiFetch(`/api/expenses/${id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Failed to delete expense');
    }
  };

  const isPosted = (e: any) => e.postingStatus === 'Posted' || e.approvalStatus === 'Posted';
  const visible = expenses.filter((e) => {
    if (filterProjectId !== 'ALL' && e.projectId !== filterProjectId) return false;
    if (filterStatus === 'ALL') return true;
    if (filterStatus === 'Posted') return isPosted(e);
    return e.approvalStatus === filterStatus;
  });
  const totalPosted = expenses
    .filter((e) => isPosted(e))
    .reduce((s, e) => s + Number(e.totalAmount), 0);
  const pendingApproval = expenses.filter((e) => e.approvalStatus === 'Submitted').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Project Expenditure &amp; Site Vouchers
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Posted Cost: {formatBDT(totalPosted)} · Pending Approval: {pendingApproval} vouchers · Duplicate invoice protection active
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterProjectId}
            onChange={(e) => setFilterProjectId(e.target.value)}
            className="text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 max-w-[200px]"
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} — {p.name}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="ALL">All Statuses</option>
            <option value="Submitted">Submitted</option>
            <option value="Approved">Approved</option>
            <option value="Posted">Posted to Ledger</option>
            <option value="Rejected">Rejected</option>
          </select>
          <button
            type="button"
            onClick={() => (showAdd ? closeAdd() : setShowAdd(true))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Record Expense</span>
          </button>
        </div>
      </div>

      {warning && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
        >
          <div>
            <label className="block font-medium mb-1">Project / Cost Center</label>
            <select
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">Company Overhead (Non-Project)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Expense Category *</label>
            <select
              required
              value={form.categoryName}
              onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {expenseCategories.length === 0 && <option value="">Select category</option>}
              {expenseCategories.map((c) => (
                <option key={c.id || c.code} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Expense Date *</label>
            <input
              type="date"
              required
              value={form.expenseDate}
              onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Supplier (Optional)</label>
            <select
              value={form.supplierId}
              onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">— None —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Contractor (Optional)</label>
            <select
              value={form.contractorId}
              onChange={(e) => setForm({ ...form, contractorId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">— None —</option>
              {contractors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Supplier Invoice / Challan #</label>
            <input
              value={form.invoiceNumber}
              onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
              placeholder="Invoice or challan number"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Work / Purchase Description *</label>
            <input
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Enter material purchase or work item description"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium mb-1">Base Amount (৳) *</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">VAT / Tax (৳)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.vatAmount}
                onChange={(e) => setForm({ ...form, vatAmount: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Payment Channel</label>
            <select
              disabled={form.isCreditPurchase}
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-50"
            >
              <option>Bank Transfer</option>
              <option>Cash</option>
              <option>bKash</option>
              <option>Nagad</option>
              <option>Cheque</option>
            </select>
          </div>
          <div className="flex items-center gap-2 pt-5">
            <input
              id="creditPurchase"
              type="checkbox"
              checked={form.isCreditPurchase}
              onChange={(e) => setForm({ ...form, isCreditPurchase: e.target.checked })}
              className="rounded border-slate-300"
            />
            <label htmlFor="creditPurchase" className="font-medium">
              Credit Purchase (Post to Accounts Payable)
            </label>
          </div>
          <div>
            <label className="block font-medium mb-1">Receipt / Voucher Link (Optional)</label>
            <input
              value={form.receiptUrl}
              onChange={(e) => setForm({ ...form, receiptUrl: e.target.value })}
              placeholder="https://... or Challan Scan ref"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Remarks / Site Notes</label>
            <input
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              placeholder="Additional verification remarks"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="flex items-end justify-end gap-2">
            <button
              type="button"
              onClick={closeAdd}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white font-semibold"
            >
              {submitting ? 'Saving...' : 'Submit Expense'}
            </button>
          </div>
        </form>
      )}

      {loading && expenses.length === 0 ? (
        <TableSkeleton rows={7} cols={8} />
      ) : (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              <th className="py-3 px-4 font-semibold">Code / Date</th>
              <th className="py-3 px-4 font-semibold">Project &amp; Category</th>
              <th className="py-3 px-4 font-semibold">Description &amp; Party</th>
              <th className="py-3 px-4 font-semibold">Invoice #</th>
              <th className="py-3 px-4 font-semibold text-right">Total Amount</th>
              <th className="py-3 px-4 font-semibold text-right">Paid</th>
              <th className="py-3 px-4 font-semibold">Workflow</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4">
                  <div className="font-mono font-semibold text-[#2563EB]">{e.expenseCode}</div>
                  <div className="text-[11px] text-slate-400 tabular-nums">{e.expenseDate}</div>
                </td>
                <td className="py-3 px-4">
                  {e.projectId ? (
                    <Link
                      to={`/projects/${e.projectId}`}
                      className="font-medium text-[#0F172A] dark:text-white hover:text-[#2563EB] hover:underline"
                    >
                      {e.projectName || 'View Project'}
                    </Link>
                  ) : (
                    <div className="font-medium text-[#0F172A] dark:text-white">Company Overhead</div>
                  )}
                  <div className="text-[11px] text-slate-500">{e.categoryName}</div>
                </td>
                <td className="py-3 px-4 max-w-xs">
                  <div className="text-slate-700 dark:text-slate-200">{e.description}</div>
                  <div className="text-[11px] text-slate-400">
                    {e.supplierId ? (
                      <Link to="/suppliers" className="hover:underline text-[#2563EB]">
                        {e.supplierName}
                      </Link>
                    ) : e.contractorId ? (
                      <Link to="/contractors" className="hover:underline text-[#2563EB]">
                        {e.contractorName}
                      </Link>
                    ) : (
                      e.supplierName || e.contractorName || e.paymentMethod
                    )}
                    {e.voucherNumber ? ` · Voucher ${e.voucherNumber}` : ''}
                    {e.remarks ? ` · ${e.remarks}` : ''}
                  </div>
                </td>
                <td className="py-3 px-4 font-mono">{e.invoiceNumber || '—'}</td>
                <td className="py-3 px-4 text-right font-semibold tabular-nums">
                  {formatBDT(e.totalAmount)}
                </td>
                <td className="py-3 px-4 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatBDT(e.paidAmount)}
                </td>
                <td className="py-3 px-4">
                  <div className="font-semibold">
                    <span
                      className={
                        e.approvalStatus === 'Rejected'
                          ? 'text-red-600'
                          : e.approvalStatus === 'Approved' || isPosted(e)
                          ? 'text-[#10B981]'
                          : 'text-amber-600 dark:text-amber-400'
                      }
                    >
                      {e.approvalStatus}
                    </span>
                    <span className="text-slate-400"> · </span>
                    <span className={isPosted(e) ? 'text-[#2563EB]' : 'text-slate-500'}>
                      {isPosted(e) ? 'Posted' : 'Unposted'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">{e.paymentStatus}</div>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                  {e.approvalStatus === 'Submitted' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleWorkflow(e.id, 'Approve')}
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleWorkflow(e.id, 'Reject')}
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {!isPosted(e) && e.approvalStatus !== 'Rejected' && (
                    <button
                      type="button"
                      onClick={() => handleWorkflow(e.id, 'Post')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#10B981] hover:bg-emerald-600 text-white text-[11px] font-semibold"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Post to Ledger</span>
                    </button>
                  )}
                  {isPosted(e) && e.paymentStatus !== 'Paid' && (
                    <button
                      type="button"
                      onClick={() => handleWorkflow(e.id, 'Pay')}
                      className="text-xs font-semibold text-[#10B981] hover:underline"
                    >
                      Mark Paid
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteExpense(e.id, e.expenseCode)}
                    className="inline-flex items-center p-1 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 align-middle"
                    title={`Delete ${e.expenseCode}`}
                    aria-label={`Delete ${e.expenseCode}`}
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
/* 2. DOUBLE-ENTRY COMPANY LEDGER, TRIAL BALANCE & BANK ACCOUNTS              */
/* -------------------------------------------------------------------------- */
export const LedgerView: React.FC<{
  mode?: 'company' | 'project' | 'cash' | 'bank';
  openCreate?: boolean;
  createKey?: string;
}> = ({ mode = 'company', openCreate, createKey }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [ledger, setLedger] = useState<any>({ accounts: [], entries: [], banks: [], reconciliations: [] });
  const [projects, setProjects] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [filterProjectId, setFilterProjectId] = useState<string>(searchParams.get('projectId') || 'all');
  const defaultTab = mode === 'cash' || mode === 'bank' ? 'banks' : 'journal';
  const [tab, setTab] = useState<'journal' | 'trial' | 'banks' | 'periods'>(
    (searchParams.get('tab') as any) || defaultTab
  );
  const [showVoucher, setShowVoucher] = useState(Boolean(openCreate));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [periodForm, setPeriodForm] = useState({
    name: '',
    startDate: new Date().toISOString().slice(0, 7) + '-01',
    endDate: new Date().toISOString().slice(0, 10),
  });

  const [voucherType, setVoucherType] = useState<'Journal' | 'Payment' | 'Receipt' | 'Contra'>('Journal');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [projectId, setProjectId] = useState('');
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState([
    { accountId: '', description: '', debit: '0', credit: '0' },
    { accountId: '', description: '', debit: '0', credit: '0' },
  ]);

  useEffect(() => {
    const tParam = searchParams.get('tab') as 'journal' | 'trial' | 'banks' | 'periods' | null;
    if (tParam) setTab(tParam);
    else setTab(mode === 'cash' || mode === 'bank' ? 'banks' : 'journal');
  }, [mode, searchParams]);

  useEffect(() => {
    if (openCreate) {
      setShowVoucher(true);
    }
  }, [openCreate, createKey]);

  const switchTab = (nextTab: 'journal' | 'trial' | 'banks' | 'periods') => {
    setTab(nextTab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const loadLedger = async () => {
    try {
      const [data, projRows, periodRows] = await Promise.all([
        apiFetch('/api/ledger'),
        apiFetch('/api/projects'),
        apiFetch('/api/fiscal-periods').catch(() => []),
      ]);
      setLedger(data);
      setProjects(projRows);
      setPeriods(periodRows);
      if (mode === 'project' && filterProjectId === 'all' && projRows.length > 0) {
        setFilterProjectId(projRows[0].id);
      }
      if (data.accounts?.length >= 2 && !lines[0].accountId) {
        setLines([
          { accountId: data.accounts[0].id, description: '', debit: '10000', credit: '0' },
          { accountId: data.accounts[1].id, description: '', debit: '0', credit: '10000' },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedger();
  }, []);

  const totalDebit = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.005 && totalDebit > 0;

  const handlePostVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/ledger/journal', {
        method: 'POST',
        body: JSON.stringify({
          voucherType,
          entryDate,
          projectId: projectId || null,
          description,
          lines: lines.map((l) => ({
            accountId: l.accountId,
            description: l.description || description,
            debit: Number(l.debit || 0),
            credit: Number(l.credit || 0),
          })),
        }),
      });
      setShowVoucher(false);
      setDescription('');
      await loadLedger();
    } catch (err: any) {
      setError(err.message || 'Failed to post voucher');
    }
  };

  const handleReverse = async (id: string) => {
    setError('');
    try {
      await apiFetch(`/api/ledger/journal/${id}/reverse`, { method: 'POST' });
      await loadLedger();
    } catch (err: any) {
      setError(err.message || 'Failed to reverse entry');
    }
  };

  const handleCreatePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/fiscal-periods', {
        method: 'POST',
        body: JSON.stringify(periodForm),
      });
      setPeriodForm((f) => ({ ...f, name: '' }));
      await loadLedger();
    } catch (err: any) {
      setError(err.message || 'Failed to create fiscal period');
    }
  };

  const handleTogglePeriod = async (id: string) => {
    setError('');
    try {
      await apiFetch(`/api/fiscal-periods/${id}/toggle`, { method: 'PATCH' });
      await loadLedger();
    } catch (err: any) {
      setError(err.message || 'Failed to update fiscal period');
    }
  };

  const handleDeleteJournal = async (id: string, voucherNumber: string) => {
    if (!window.confirm(`Delete journal voucher "${voucherNumber}" permanently?`)) return;
    setError('');
    try {
      await apiFetch(`/api/ledger/journal/${id}`, { method: 'DELETE' });
      await loadLedger();
    } catch (err: any) {
      setError(err.message || 'Failed to delete journal entry');
    }
  };

  const handleDeleteBank = async (id: string, accountName: string) => {
    if (!window.confirm(`Delete cash/bank account "${accountName}"?`)) return;
    setError('');
    try {
      await apiFetch(`/api/ledger/banks/${id}`, { method: 'DELETE' });
      await loadLedger();
    } catch (err: any) {
      setError(err.message || 'Failed to delete bank account');
    }
  };

  const handleDeletePeriod = async (id: string, name: string) => {
    if (!window.confirm(`Delete fiscal period "${name}"?`)) return;
    setError('');
    try {
      await apiFetch(`/api/fiscal-periods/${id}`, { method: 'DELETE' });
      await loadLedger();
    } catch (err: any) {
      setError(err.message || 'Failed to delete fiscal period');
    }
  };

  const tbDebit = ledger.accounts.reduce((s: number, a: any) => s + Number(a.totalDebit || 0), 0);
  const tbCredit = ledger.accounts.reduce((s: number, a: any) => s + Number(a.totalCredit || 0), 0);

  const visibleEntries =
    mode === 'project' && filterProjectId !== 'all'
      ? ledger.entries.filter((e: any) => e.projectId === filterProjectId)
      : ledger.entries;

  const visibleBanks = ledger.banks.filter((b: any) => {
    if (mode === 'cash') return b.accountType === 'Cash';
    if (mode === 'bank') return b.accountType !== 'Cash';
    return true;
  });

  const heading =
    mode === 'project'
      ? 'Project Sub-Ledger & Cost Audit'
      : mode === 'cash'
      ? 'Cash Book & Petty Cash Register'
      : mode === 'bank'
      ? 'Bank & MFS Accounts (bKash / Nagad)'
      : 'Company Double-Entry Financial Ledger';

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">{heading}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Immutable Journal · Trial Balance Debit {formatBDT(tbDebit)} = Credit {formatBDT(tbCredit)} · Reversal-only corrections
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'project' && (
            <select
              value={filterProjectId}
              onChange={(e) => setFilterProjectId(e.target.value)}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
          )}
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => switchTab('journal')}
              className={`px-3 py-1.5 font-medium ${tab === 'journal' ? 'bg-[#0F172A] text-white' : 'bg-white dark:bg-slate-800'}`}
            >
              Journal Entries
            </button>
            <button
              type="button"
              onClick={() => switchTab('trial')}
              className={`px-3 py-1.5 font-medium ${tab === 'trial' ? 'bg-[#0F172A] text-white' : 'bg-white dark:bg-slate-800'}`}
            >
              Trial Balance
            </button>
            <button
              type="button"
              onClick={() => switchTab('banks')}
              className={`px-3 py-1.5 font-medium ${tab === 'banks' ? 'bg-[#0F172A] text-white' : 'bg-white dark:bg-slate-800'}`}
            >
              Cash &amp; Bank
            </button>
            <button
              type="button"
              onClick={() => switchTab('periods')}
              className={`px-3 py-1.5 font-medium ${tab === 'periods' ? 'bg-[#0F172A] text-white' : 'bg-white dark:bg-slate-800'}`}
            >
              Fiscal Periods
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowVoucher(!showVoucher)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Voucher</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {showVoucher && (
        <form
          onSubmit={handlePostVoucher}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block font-medium mb-1">Voucher Type</label>
              <select
                value={voucherType}
                onChange={(e) => setVoucherType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="Journal">Journal Voucher (JV)</option>
                <option value="Payment">Payment Voucher (PV)</option>
                <option value="Receipt">Receipt Voucher (RV)</option>
                <option value="Contra">Contra Transfer (CV)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Date</label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Project Allocation</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">General Company</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectCode} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Narration *</label>
              <input
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Monthly office rent & studio overhead"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="space-y-2">
            {lines.map((l, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={l.accountId}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].accountId = e.target.value;
                    setLines(next);
                  }}
                  className="col-span-5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {ledger.accounts.map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {a.code} — {a.name} ({a.accountType})
                    </option>
                  ))}
                </select>
                <input
                  value={l.description}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].description = e.target.value;
                    setLines(next);
                  }}
                  placeholder="Line memo"
                  className="col-span-3 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={l.debit}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].debit = e.target.value;
                    setLines(next);
                  }}
                  placeholder="Debit"
                  className="col-span-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right tabular-nums"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={l.credit}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].credit = e.target.value;
                    setLines(next);
                  }}
                  placeholder="Credit"
                  className={`${lines.length > 2 ? 'col-span-1' : 'col-span-2'} px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right tabular-nums`}
                />
                {lines.length > 2 && (
                  <button
                    type="button"
                    aria-label="Remove journal line"
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4 tabular-nums">
              <button
                type="button"
                onClick={() =>
                  setLines([...lines, { accountId: ledger.accounts[0]?.id || '', description: '', debit: '0', credit: '0' }])
                }
                className="text-[#2563EB] font-semibold hover:underline"
              >
                + Add Line
              </button>
              <span>Total Debit: {formatBDT(totalDebit)}</span>
              <span>Total Credit: {formatBDT(totalCredit)}</span>
              <span className={isBalanced ? 'text-emerald-600 font-semibold' : 'text-red-600 font-semibold'}>
                {isBalanced ? 'Balanced' : 'Unbalanced'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowVoucher(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isBalanced}
                className="px-4 py-1.5 rounded-lg bg-[#10B981] hover:bg-emerald-600 disabled:opacity-40 text-white font-semibold"
              >
                Post Balanced Voucher
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <TableSkeleton rows={7} cols={6} summaryCards={3} />
      ) : (
        <>
          {tab === 'journal' && (
        <div className="space-y-3">
          {visibleEntries.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              No journal entries match the selected filter.
            </div>
          ) : (
            visibleEntries.map((je: any) => (
              <div
                key={je.id}
                className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs"
              >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-[#2563EB]">{je.voucherNumber}</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-medium">{je.voucherType}</span>
                  <span className="text-slate-400">·</span>
                  <span className="tabular-nums text-slate-500">{je.entryDate}</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-semibold text-[#0F172A] dark:text-white">{je.description}</span>
                  {je.projectId && (
                    <>
                      <span className="text-slate-400">·</span>
                      <Link to={`/projects/${je.projectId}`} className="text-[#2563EB] hover:underline font-medium">
                        {projects.find((p) => p.id === je.projectId)?.name || 'Project'}
                      </Link>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-semibold ${
                      je.status === 'Reversed' ? 'text-amber-600' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {je.status}
                  </span>
                  {je.status === 'Posted' && !je.isReversal && (
                    <button
                      type="button"
                      onClick={() => handleReverse(je.id)}
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 font-medium"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reverse</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteJournal(je.id, je.voucherNumber)}
                    className="p-1 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    title={`Delete ${je.voucherNumber}`}
                    aria-label={`Delete ${je.voucherNumber}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <table className="w-full mt-2">
                <tbody>
                  {(je.lines || []).map((ln: any) => (
                    <tr key={ln.id} className="border-b last:border-0 border-slate-50 dark:border-slate-800/60">
                      <td className="py-1.5 font-mono text-slate-500 w-24">{ln.accountCode}</td>
                      <td className="py-1.5 font-medium">{ln.accountName}</td>
                      <td className="py-1.5 text-slate-500">{ln.description}</td>
                      <td className="py-1.5 text-right tabular-nums w-32">
                        {Number(ln.debit) > 0 ? formatBDT(ln.debit) : '—'}
                      </td>
                      <td className="py-1.5 text-right tabular-nums w-32">
                        {Number(ln.credit) > 0 ? formatBDT(ln.credit) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )))}
        </div>
      )}

      {tab === 'trial' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <th className="py-3 px-4 font-semibold">Code</th>
                <th className="py-3 px-4 font-semibold">Account Name</th>
                <th className="py-3 px-4 font-semibold">Type</th>
                <th className="py-3 px-4 font-semibold text-right">Total Debit</th>
                <th className="py-3 px-4 font-semibold text-right">Total Credit</th>
                <th className="py-3 px-4 font-semibold text-right">Net Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ledger.accounts.map((a: any) => (
                <tr key={a.id}>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#2563EB]">{a.code}</td>
                  <td className="py-2.5 px-4 font-medium">{a.name}</td>
                  <td className="py-2.5 px-4 text-slate-500">{a.accountType}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{formatBDT(a.totalDebit)}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{formatBDT(a.totalCredit)}</td>
                  <td className="py-2.5 px-4 text-right font-semibold tabular-nums">{formatBDT(a.netBalance)}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-800/70 font-bold">
                <td colSpan={3} className="py-3 px-4">
                  Trial Balance Verification Totals
                </td>
                <td className="py-3 px-4 text-right tabular-nums">{formatBDT(tbDebit)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{formatBDT(tbCredit)}</td>
                <td className="py-3 px-4 text-right tabular-nums text-emerald-600">
                  Diff: {formatBDT(Math.abs(tbDebit - tbCredit))}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {tab === 'banks' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleBanks.map((b: any) => (
            <div
              key={b.id}
              className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#2563EB] font-semibold">{b.accountCode}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">{b.accountType}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteBank(b.id, b.accountName)}
                      className="p-1 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      title={`Delete ${b.accountName}`}
                      aria-label={`Delete ${b.accountName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="font-display font-bold text-base mt-1 text-[#0F172A] dark:text-white">
                  {b.accountName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {b.bankName} {b.accountNumber ? `· ${b.accountNumber}` : ''}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Available Balance</div>
                <div className="text-xl font-bold tabular-nums text-[#10B981] mt-0.5">
                  {formatBDT(b.currentBalance)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'periods' && (
        <div className="space-y-4 text-xs">
          <form
            onSubmit={handleCreatePeriod}
            className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <input
              required
              value={periodForm.name}
              onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })}
              placeholder="Period Name (e.g. FY 2026-11)"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <input
              type="date"
              required
              value={periodForm.startDate}
              onChange={(e) => setPeriodForm({ ...periodForm, startDate: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <input
              type="date"
              required
              value={periodForm.endDate}
              onChange={(e) => setPeriodForm({ ...periodForm, endDate: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold">
              Create Fiscal Period
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                  <th className="py-3 px-4 font-semibold">Period</th>
                  <th className="py-3 px-4 font-semibold">Start Date</th>
                  <th className="py-3 px-4 font-semibold">End Date</th>
                  <th className="py-3 px-4 font-semibold">Posting Lock</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {periods.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-semibold">{p.name}</td>
                    <td className="py-3 px-4 tabular-nums">{p.startDate}</td>
                    <td className="py-3 px-4 tabular-nums">{p.endDate}</td>
                    <td className={`py-3 px-4 font-semibold ${p.isClosed ? 'text-red-600' : 'text-[#10B981]'}`}>
                      {p.isClosed ? 'Closed (Locked)' : 'Open for Posting'}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleTogglePeriod(p.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 font-semibold"
                      >
                        {p.isClosed ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>{p.isClosed ? 'Reopen Period' : 'Close Period'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePeriod(p.id, p.name)}
                        className="inline-flex items-center p-1.5 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 align-middle"
                        title={`Delete ${p.name}`}
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. INVOICES & ACCOUNTS RECEIVABLE                                          */
/* -------------------------------------------------------------------------- */
export const InvoicesView: React.FC<{
  mode?: 'invoices' | 'receivable';
  openCreate?: boolean;
  createKey?: string;
}> = ({ mode = 'invoices', openCreate, createKey }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [creditNotes, setCreditNotes] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [banks, setBanks] = useState<any[]>([]);
  const [subTab, setSubTab] = useState<'invoices' | 'credits'>(
    searchParams.get('tab') === 'credits' ? 'credits' : 'invoices'
  );
  const [showCreate, setShowCreate] = useState(Boolean(openCreate));
  const [showCreateCn, setShowCreateCn] = useState(false);
  const [payingInv, setPayingInv] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Bank Transfer');
  const [bankId, setBankId] = useState('');
  const [payRef, setPayRef] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    projectId: '',
    invoiceType: 'Progress Payment',
    invoiceDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    subtotal: '',
    taxRate: '7.5',
    retentionAmount: '0',
    notes: '',
  });

  const [cnForm, setCnForm] = useState({
    invoiceId: '',
    creditDate: new Date().toISOString().slice(0, 10),
    amount: '',
    reason: 'Scope adjustment / client credit',
  });

  useEffect(() => {
    if (openCreate) {
      setShowCreate(true);
      setSubTab('invoices');
    }
  }, [openCreate, createKey]);

  useEffect(() => {
    const tParam = searchParams.get('tab');
    if (tParam === 'credits' || tParam === 'invoices') {
      setSubTab(tParam);
    }
  }, [searchParams]);

  const switchSubTab = (nextTab: 'invoices' | 'credits') => {
    setSubTab(nextTab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const loadData = async () => {
    try {
      const [invRows, cnRows, projRows, ledgerData] = await Promise.all([
        apiFetch('/api/invoices'),
        apiFetch('/api/credit-notes').catch(() => []),
        apiFetch('/api/projects'),
        apiFetch('/api/ledger').catch(() => ({ banks: [] })),
      ]);
      setInvoices(invRows);
      setCreditNotes(cnRows);
      setProjects(projRows);
      setBanks(ledgerData.banks || []);
      if (!form.projectId && projRows.length > 0) setForm((f) => ({ ...f, projectId: projRows[0].id }));
      if (!cnForm.invoiceId && invRows.length > 0) setCnForm((f) => ({ ...f, invoiceId: invRows[0].id }));
      if (!bankId && ledgerData.banks?.length > 0) setBankId(ledgerData.banks[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/invoices', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          subtotal: Number(form.subtotal),
          taxRate: Number(form.taxRate),
          retentionAmount: Number(form.retentionAmount || 0),
        }),
      });
      setShowCreate(false);
      setForm((f) => ({ ...f, subtotal: '', retentionAmount: '0', notes: '' }));
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to issue invoice');
    }
  };

  const handleCreateCreditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/credit-notes', {
        method: 'POST',
        body: JSON.stringify({
          invoiceId: cnForm.invoiceId,
          creditDate: cnForm.creditDate,
          amount: Number(cnForm.amount),
          reason: cnForm.reason,
        }),
      });
      setShowCreateCn(false);
      setCnForm((f) => ({ ...f, amount: '' }));
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to issue credit note');
    }
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInv) return;
    setError('');
    try {
      await apiFetch('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          projectId: payingInv.projectId,
          invoiceId: payingInv.id,
          paymentDirection: 'Inbound',
          paymentType: 'Invoice Settlement',
          amount: Number(payAmount),
          paymentMethod: payMethod,
          bankAccountId: bankId || undefined,
          referenceNumber: payRef,
          notes: `Receipt against ${payingInv.invoiceNumber}`,
        }),
      });
      setPayingInv(null);
      setPayAmount('');
      setPayRef('');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to record collection');
    }
  };

  const handleDeleteInvoice = async (id: string, invoiceNumber: string) => {
    if (!window.confirm(`Delete invoice "${invoiceNumber}" and its revenue journal entry?`)) return;
    setError('');
    try {
      await apiFetch(`/api/invoices/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to delete invoice');
    }
  };

  const handleDeleteCreditNote = async (id: string, creditNoteNumber: string) => {
    if (!window.confirm(`Delete credit note "${creditNoteNumber}" and its reversal journal entry?`)) return;
    setError('');
    try {
      await apiFetch(`/api/credit-notes/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to delete credit note');
    }
  };

  const displayed =
    mode === 'receivable'
      ? invoices.filter((i) => Number(i.totalAmount) - Number(i.paidAmount) > 0.01)
      : invoices;

  const totalBilled = invoices.reduce((s, i) => s + Number(i.totalAmount), 0);
  const totalCollected = invoices.reduce((s, i) => s + Number(i.paidAmount), 0);
  const totalCredits = creditNotes.reduce((s, c) => s + Number(c.amount), 0);
  const totalOutstanding = Math.max(0, totalBilled - totalCollected - totalCredits);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            {mode === 'receivable' ? 'Accounts Receivable (Client Dues)' : 'Client Invoices & Credit Notes'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Total Billed: {formatBDT(totalBilled)} · Collected: {formatBDT(totalCollected)} · Credit Notes: {formatBDT(totalCredits)} · Net AR: {formatBDT(totalOutstanding)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'invoices' && (
            <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => switchSubTab('invoices')}
                className={`px-3 py-1.5 font-medium ${subTab === 'invoices' ? 'bg-[#0F172A] text-white' : 'bg-white dark:bg-slate-800'}`}
              >
                Client Invoices ({invoices.length})
              </button>
              <button
                type="button"
                onClick={() => switchSubTab('credits')}
                className={`px-3 py-1.5 font-medium ${subTab === 'credits' ? 'bg-[#0F172A] text-white' : 'bg-white dark:bg-slate-800'}`}
              >
                Credit Notes ({creditNotes.length})
              </button>
            </div>
          )}
          {subTab === 'invoices' ? (
            <button
              type="button"
              onClick={() => setShowCreate(!showCreate)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Client Invoice</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowCreateCn(!showCreateCn)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Credit Note</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">{error}</div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
        >
          {projects.length === 0 && (
            <div className="md:col-span-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200">
              No projects found.{' '}
              <Link to="/projects/new" className="underline font-semibold">
                Create a Project first
              </Link>{' '}
              before issuing an invoice.
            </div>
          )}
          <div>
            <label className="block font-medium mb-1">Project *</label>
            <select
              required
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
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
            <label className="block font-medium mb-1">Milestone / Type</label>
            <select
              value={form.invoiceType}
              onChange={(e) => setForm({ ...form, invoiceType: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option>Booking Advance</option>
              <option>Progress Payment</option>
              <option>Milestone Bill</option>
              <option>Final Handover Invoice</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Taxable Subtotal (৳) *</label>
            <input
              type="number"
              required
              min="1"
              step="0.01"
              value={form.subtotal}
              onChange={(e) => setForm({ ...form, subtotal: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Issue Date *</label>
            <input
              type="date"
              required
              value={form.invoiceDate}
              onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Due Date *</label>
            <input
              type="date"
              required
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium mb-1">VAT Rate (%)</label>
              <input
                type="number"
                step="0.5"
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Retention (৳)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.retentionAmount}
                onChange={(e) => setForm({ ...form, retentionAmount: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Notes</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Stage reference & billing remarks"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="flex items-end justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" disabled={projects.length === 0} className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold disabled:opacity-50">
              Issue &amp; Post AR
            </button>
          </div>
        </form>
      )}

      {payingInv && (
        <form
          onSubmit={handleCollect}
          className="bg-blue-50/70 dark:bg-slate-900 p-4 rounded-xl border border-blue-200 dark:border-blue-800 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs"
        >
          <div className="md:col-span-5 font-semibold text-[#0F172A] dark:text-white">
            Collect Payment for {payingInv.invoiceNumber} — {payingInv.clientName || payingInv.projectName}
          </div>
          <input
            type="number"
            required
            step="0.01"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            placeholder="Receipt Amount (৳)"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 tabular-nums"
          />
          <select
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option>Bank Transfer</option>
            <option>Cheque</option>
            <option>Cash</option>
            <option>bKash</option>
            <option>Nagad</option>
          </select>
          <select
            value={bankId}
            onChange={(e) => setBankId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.accountName}
              </option>
            ))}
          </select>
          <input
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
            placeholder="Cheque / Txn Ref"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPayingInv(null)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
              Record Receipt
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <TableSkeleton rows={7} cols={7} />
      ) : subTab === 'credits' && mode === 'invoices' ? (
        <div className="space-y-4">
          {showCreateCn && (
            <form
              onSubmit={handleCreateCreditNote}
              className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs"
            >
              <select
                required
                value={cnForm.invoiceId}
                onChange={(e) => setCnForm({ ...cnForm, invoiceId: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} · {inv.projectName} ({formatBDT(inv.totalAmount)})
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={cnForm.creditDate}
                onChange={(e) => setCnForm({ ...cnForm, creditDate: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={cnForm.amount}
                onChange={(e) => setCnForm({ ...cnForm, amount: e.target.value })}
                placeholder="Credit Amount (৳) *"
                className="px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <input
                required
                value={cnForm.reason}
                onChange={(e) => setCnForm({ ...cnForm, reason: e.target.value })}
                placeholder="Credit Reason *"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateCn(false)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
                  Post Credit Note
                </button>
              </div>
            </form>
          )}

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                  <th className="py-3 px-4 font-semibold">Credit Note #</th>
                  <th className="py-3 px-4 font-semibold">Invoice Ref</th>
                  <th className="py-3 px-4 font-semibold">Project &amp; Client</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Reason</th>
                  <th className="py-3 px-4 font-semibold text-right">Amount</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {creditNotes.map((cn) => (
                  <tr key={cn.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">{cn.creditNoteNumber}</td>
                    <td className="py-3 px-4 font-mono">{cn.invoiceNumber || '—'}</td>
                    <td className="py-3 px-4">{cn.projectName || 'General'}</td>
                    <td className="py-3 px-4 tabular-nums">{cn.creditDate}</td>
                    <td className="py-3 px-4 text-slate-500">{cn.reason}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-amber-600">
                      {formatBDT(cn.amount)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteCreditNote(cn.id, cn.creditNoteNumber)}
                        className="p-1.5 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        title={`Delete ${cn.creditNoteNumber}`}
                        aria-label={`Delete ${cn.creditNoteNumber}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <th className="py-3 px-4 font-semibold">Invoice #</th>
                <th className="py-3 px-4 font-semibold">Project &amp; Client</th>
                <th className="py-3 px-4 font-semibold">Dates</th>
                <th className="py-3 px-4 font-semibold text-right">Subtotal</th>
                <th className="py-3 px-4 font-semibold text-right">VAT</th>
                <th className="py-3 px-4 font-semibold text-right">Total</th>
                <th className="py-3 px-4 font-semibold text-right">Due Balance</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {displayed.map((inv) => {
                const due = Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount));
                return (
                  <tr key={inv.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">{inv.invoiceNumber}</td>
                    <td className="py-3 px-4">
                      <Link to={`/projects/${inv.projectId}`} className="font-medium hover:text-[#2563EB] hover:underline">
                        {inv.projectName}
                      </Link>
                      <div className="text-[11px] text-slate-400">
                        <Link to="/clients" className="hover:underline">
                          {inv.clientName || 'Client'}
                        </Link>{' '}
                        · {inv.invoiceType}
                      </div>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-slate-500">
                      <div>Issued: {inv.invoiceDate}</div>
                      <div>Due: {inv.dueDate}</div>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">{formatBDT(inv.subtotal)}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{formatBDT(inv.taxAmount)}</td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">{formatBDT(inv.totalAmount)}</td>
                    <td className="py-3 px-4 text-right font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {formatBDT(due)}
                    </td>
                    <td className="py-3 px-4 font-semibold">{inv.status}</td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {due > 0.01 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingInv(inv);
                            setPayAmount(due.toFixed(2));
                          }}
                          className="text-xs font-semibold text-[#10B981] hover:underline"
                        >
                          Receive Payment
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteInvoice(inv.id, inv.invoiceNumber)}
                        className="inline-flex items-center p-1 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 align-middle"
                        title={`Delete ${inv.invoiceNumber}`}
                        aria-label={`Delete ${inv.invoiceNumber}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. ACCOUNTS PAYABLE (SUPPLIER & CONTRACTOR DUES)                           */
/* -------------------------------------------------------------------------- */
export const PayablesView: React.FC = () => {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [contractors, setContractors] = useState<any[]>([]);
  const [banks, setBanks] = useState<any[]>([]);
  const [settling, setSettling] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Bank Transfer');
  const [bankAccountId, setBankAccountId] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [exps, sups, cons, ledgerData] = await Promise.all([
        apiFetch('/api/expenses'),
        apiFetch('/api/suppliers'),
        apiFetch('/api/contractors'),
        apiFetch('/api/ledger').catch(() => ({ banks: [] })),
      ]);
      setExpenses(exps);
      setSuppliers(sups);
      setContractors(cons);
      setBanks(ledgerData.banks || []);
      if (!bankAccountId && ledgerData.banks?.length > 0) setBankAccountId(ledgerData.banks[0].id);
    } catch (err: any) {
      setError(err.message || 'Failed to load payables');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const unpaidBills = expenses.filter(
    (e) =>
      (e.approvalStatus === 'Posted' || e.approvalStatus === 'Approved') &&
      Number(e.totalAmount) - Number(e.paidAmount) > 0.01
  );

  const totalPayable = unpaidBills.reduce(
    (s, e) => s + Math.max(0, Number(e.totalAmount) - Number(e.paidAmount)),
    0
  );

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settling) return;
    setError('');
    try {
      await apiFetch('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          projectId: settling.projectId,
          expenseId: settling.id,
          supplierId: settling.supplierId || undefined,
          contractorId: settling.contractorId || undefined,
          paymentDirection: 'Outbound',
          paymentType: settling.contractorId ? 'Contractor Payout' : 'Supplier Settlement',
          amount: Number(amount),
          paymentMethod: method,
          bankAccountId: bankAccountId || undefined,
          referenceNumber,
          notes: `Settlement for ${settling.expenseCode}`,
        }),
      });
      setSettling(null);
      setReferenceNumber('');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to settle bill');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Accounts Payable — Supplier &amp; Contractor Dues
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Total Outstanding Payables: {formatBDT(totalPayable)} across {unpaidBills.length} open bills
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Link to="/suppliers" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
            Suppliers
          </Link>
          <Link to="/contractors" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
            Contractors
          </Link>
          <Link to="/expenses" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
            Expenses
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {settling && (
        <form
          onSubmit={handleSettle}
          className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-blue-300 dark:border-blue-800 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs"
        >
          <div className="md:col-span-5 font-semibold">
            Settle Bill {settling.expenseCode} ({settling.supplierName || settling.contractorName || settling.description})
          </div>
          <input
            type="number"
            required
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount (৳)"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
          />
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option>Bank Transfer</option>
            <option>Cheque</option>
            <option>Cash</option>
            <option>bKash</option>
            <option>Nagad</option>
          </select>
          <select
            value={bankAccountId}
            onChange={(e) => setBankAccountId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.accountName}
              </option>
            ))}
          </select>
          <input
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
            placeholder="Cheque / Txn Ref"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSettling(null)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
              Pay Vendor
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <h2 className="font-display font-bold text-sm mb-3">Supplier Balances</h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 text-left">Supplier</th>
                <th className="py-2 text-right">Billed</th>
                <th className="py-2 text-right">Paid</th>
                <th className="py-2 text-right">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 font-medium">{s.name}</td>
                  <td className="py-2 text-right tabular-nums">{formatBDT(s.totalBilled)}</td>
                  <td className="py-2 text-right tabular-nums">{formatBDT(s.totalPaid)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums text-red-600 dark:text-red-400">
                    {formatBDT(s.balanceDue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <h2 className="font-display font-bold text-sm mb-3">Contractor Balances</h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 text-left">Contractor</th>
                <th className="py-2 text-right">Billed</th>
                <th className="py-2 text-right">Paid</th>
                <th className="py-2 text-right">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {contractors.map((c) => (
                <tr key={c.id}>
                  <td className="py-2 font-medium">{c.name}</td>
                  <td className="py-2 text-right tabular-nums">{formatBDT(c.totalBilled)}</td>
                  <td className="py-2 text-right tabular-nums">{formatBDT(c.totalPaid)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums text-red-600 dark:text-red-400">
                    {formatBDT(c.balanceDue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              <th className="py-3 px-4 font-semibold">Expense #</th>
              <th className="py-3 px-4 font-semibold">Party</th>
              <th className="py-3 px-4 font-semibold">Description</th>
              <th className="py-3 px-4 font-semibold text-right">Total Bill</th>
              <th className="py-3 px-4 font-semibold text-right">Due Balance</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {unpaidBills.map((e) => {
              const due = Math.max(0, Number(e.totalAmount) - Number(e.paidAmount));
              return (
                <tr key={e.id}>
                  <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">{e.expenseCode}</td>
                  <td className="py-3 px-4">{e.supplierName || e.contractorName || 'Vendor'}</td>
                  <td className="py-3 px-4">{e.description}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{formatBDT(e.totalAmount)}</td>
                  <td className="py-3 px-4 text-right font-bold tabular-nums text-red-600">{formatBDT(due)}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSettling(e);
                        setAmount(due.toFixed(2));
                      }}
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Settle Bill
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
        </>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. PAYMENTS & RECEIPTS REGISTER                                            */
/* -------------------------------------------------------------------------- */
export const PaymentsView: React.FC<{ openCreate?: boolean; createKey?: string }> = ({ openCreate, createKey }) => {
  const [payments, setPayments] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [banks, setBanks] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(Boolean(openCreate));
  const [allocatingPay, setAllocatingPay] = useState<any>(null);
  const [allocInvoiceId, setAllocInvoiceId] = useState('');
  const [allocAmount, setAllocAmount] = useState('');
  const [payErr, setPayErr] = useState('');
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    projectId: '',
    paymentDirection: 'Inbound',
    paymentType: 'Client Advance',
    paymentDate: new Date().toISOString().slice(0, 10),
    amount: '',
    paymentMethod: 'Bank Transfer',
    bankAccountId: '',
    referenceNumber: '',
    isAdvance: true,
    notes: '',
  });

  useEffect(() => {
    if (openCreate) setShowAdd(true);
  }, [openCreate, createKey]);

  const loadData = async () => {
    try {
      const [payRows, projRows, invRows, ledgerData] = await Promise.all([
        apiFetch('/api/payments'),
        apiFetch('/api/projects'),
        apiFetch('/api/invoices').catch(() => []),
        apiFetch('/api/ledger').catch(() => ({ banks: [] })),
      ]);
      setPayments(payRows);
      setProjects(projRows);
      setInvoices(invRows);
      setBanks(ledgerData.banks || []);
      if (!form.projectId && projRows.length > 0) setForm((f) => ({ ...f, projectId: projRows[0].id }));
      if (!form.bankAccountId && ledgerData.banks?.length > 0)
        setForm((f) => ({ ...f, bankAccountId: ledgerData.banks[0].id }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayErr('');
    try {
      await apiFetch('/api/payments', {
        method: 'POST',
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      setShowAdd(false);
      setForm((f) => ({ ...f, amount: '', referenceNumber: '', notes: '' }));
      await loadData();
    } catch (err: any) {
      setPayErr(err.message || 'Failed to record payment');
    }
  };

  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocatingPay || !allocInvoiceId) return;
    setPayErr('');
    try {
      await apiFetch(`/api/payments/${allocatingPay.id}/allocate`, {
        method: 'POST',
        body: JSON.stringify({
          allocations: [{ invoiceId: allocInvoiceId, amount: Number(allocAmount) }],
        }),
      });
      setAllocatingPay(null);
      setAllocAmount('');
      await loadData();
    } catch (err: any) {
      setPayErr(err.message || 'Allocation failed');
    }
  };

  const handleDeletePayment = async (id: string, paymentNumber: string) => {
    if (!window.confirm(`Delete payment "${paymentNumber}"? Its bank balance impact and invoice/bill allocations will be reversed.`)) return;
    setPayErr('');
    try {
      await apiFetch(`/api/payments/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setPayErr(err.message || 'Failed to delete payment');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Payments, Advances &amp; Receipts Register
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Client advances post to Client Advance Liability (2100) until earned via progress invoices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Record Payment</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
        >
          <div>
            <label className="block font-medium mb-1">Direction</label>
            <select
              value={form.paymentDirection}
              onChange={(e) => {
                const dir = e.target.value;
                setForm({
                  ...form,
                  paymentDirection: dir,
                  isAdvance: dir === 'Inbound',
                  paymentType: dir === 'Inbound' ? 'Client Advance' : 'Supplier Settlement',
                });
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="Inbound">Inbound (Client Receipt / Advance)</option>
              <option value="Outbound">Outbound (Supplier / Contractor)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Payment Category / Type</label>
            <select
              value={form.paymentType}
              onChange={(e) => setForm({ ...form, paymentType: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option>Client Advance</option>
              <option>Progress Payment</option>
              <option>Invoice Settlement</option>
              <option>Supplier Settlement</option>
              <option>Contractor Payout</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Payment Date *</label>
            <input
              type="date"
              required
              value={form.paymentDate}
              onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Project</label>
            <select
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">General Company</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Amount (৳) *</label>
            <input
              type="number"
              required
              min="1"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Method</label>
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option>Bank Transfer</option>
              <option>Cheque</option>
              <option>Cash</option>
              <option>bKash</option>
              <option>Nagad</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Bank / Wallet Account</label>
            <select
              value={form.bankAccountId}
              onChange={(e) => setForm({ ...form, bankAccountId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.accountName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Cheque / Txn Reference #</label>
            <input
              value={form.referenceNumber}
              onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
              placeholder="e.g. CHQ-4410 / TXN9981"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="flex items-center gap-2 pt-5">
            <input
              id="isAdvPay"
              type="checkbox"
              checked={form.isAdvance}
              onChange={(e) => setForm({ ...form, isAdvance: e.target.checked })}
            />
            <label htmlFor="isAdvPay">Client Advance Liability (Unearned until billed)</label>
          </div>
          <div className="md:col-span-2">
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Notes / narration"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
              Save &amp; Post
            </button>
          </div>
        </form>
      )}

      {payErr && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {payErr}
        </div>
      )}

      {allocatingPay && (
        <form
          onSubmit={handleAllocate}
          className="bg-blue-50/70 dark:bg-slate-900 p-4 rounded-xl border border-blue-200 dark:border-blue-800 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
        >
          <div className="md:col-span-4 font-semibold">
            Allocate {allocatingPay.paymentNumber} (Unallocated: {formatBDT(allocatingPay.unallocatedAmount)})
          </div>
          <select
            required
            value={allocInvoiceId}
            onChange={(e) => setAllocInvoiceId(e.target.value)}
            className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="">Select Open Invoice...</option>
            {invoices
              .filter((i) => Number(i.totalAmount) - Number(i.paidAmount) > 0.01)
              .map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} · {inv.projectName} (Due {formatBDT(Number(inv.totalAmount) - Number(inv.paidAmount))})
                </option>
              ))}
          </select>
          <input
            type="number"
            required
            step="0.01"
            value={allocAmount}
            onChange={(e) => setAllocAmount(e.target.value)}
            placeholder="Allocation Amount (৳)"
            className="px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 tabular-nums"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAllocatingPay(null)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
              Apply Allocation
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <TableSkeleton rows={7} cols={8} />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              <th className="py-3 px-4 font-semibold">Receipt / Pay #</th>
              <th className="py-3 px-4 font-semibold">Direction</th>
              <th className="py-3 px-4 font-semibold">Project / Party</th>
              <th className="py-3 px-4 font-semibold">Channel</th>
              <th className="py-3 px-4 font-semibold">Date</th>
              <th className="py-3 px-4 font-semibold text-right">Amount</th>
              <th className="py-3 px-4 font-semibold text-right">Unallocated</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">
                  {p.paymentNumber}
                  {p.isAdvance ? ' · Advance' : ''}
                </td>
                <td className="py-3 px-4">
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      p.paymentDirection === 'Inbound' ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {p.paymentDirection === 'Inbound' ? (
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                    ) : (
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    )}
                    {p.paymentDirection}
                  </span>
                </td>
                <td className="py-3 px-4">
                  {p.projectId ? (
                    <Link to={`/projects/${p.projectId}`} className="font-medium hover:text-[#2563EB] hover:underline">
                      {p.projectName || 'View Project'}
                    </Link>
                  ) : (
                    <div className="font-medium">General</div>
                  )}
                  <div className="text-[11px] text-slate-400">
                    {p.clientId ? (
                      <Link to="/clients" className="hover:underline">
                        {p.clientName || p.paymentType}
                      </Link>
                    ) : p.supplierId ? (
                      <Link to="/suppliers" className="hover:underline">
                        {p.supplierName || p.paymentType}
                      </Link>
                    ) : (
                      p.clientName || p.supplierName || p.paymentType
                    )}
                  </div>
                </td>
                <td className="py-3 px-4">
                  {p.paymentMethod} {p.referenceNumber ? `· ${p.referenceNumber}` : ''}
                </td>
                <td className="py-3 px-4 tabular-nums">{p.paymentDate}</td>
                <td className="py-3 px-4 text-right font-bold tabular-nums">{formatBDT(p.amount)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                  {formatBDT(p.unallocatedAmount ?? 0)}
                </td>
                <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  {p.paymentDirection === 'Inbound' && Number(p.unallocatedAmount || 0) > 0.01 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAllocatingPay(p);
                        setAllocAmount(String(p.unallocatedAmount));
                        const openInv = invoices.find((i) => Number(i.totalAmount) - Number(i.paidAmount) > 0.01);
                        if (openInv) setAllocInvoiceId(openInv.id);
                      }}
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Allocate
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeletePayment(p.id, p.paymentNumber)}
                    className="inline-flex items-center p-1 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 align-middle"
                    title={`Delete ${p.paymentNumber}`}
                    aria-label={`Delete ${p.paymentNumber}`}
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
/* 6. PROFIT & LOSS & PROJECT PROFITABILITY ENGINE                            */
/* -------------------------------------------------------------------------- */
export const ProfitLossView: React.FC = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [dash, setDash] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([apiFetch('/api/profitability'), apiFetch('/api/dashboard')])
      .then(([p, d]) => {
        setRows(p);
        setDash(d);
      })
      .finally(() => setLoading(false));
  }, []);

  const k = dash?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
          Company Profit &amp; Loss &amp; Project Margin Analysis
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Separates unearned client advances from recognized revenue, tracks committed POs, and computes net margin after overheads.
        </p>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={8} summaryCards={4} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Recognized Revenue</div>
          <div className="text-lg font-bold tabular-nums mt-1">{formatBDT(k.recognizedRevenue || 0)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Actual Direct Cost</div>
          <div className="text-lg font-bold tabular-nums mt-1 text-amber-600">{formatBDT(k.totalActualExpenses || 0)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Gross Profit</div>
          <div className="text-lg font-bold tabular-nums mt-1 text-[#10B981]">{formatBDT(k.grossProfit || 0)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Net Profit ({k.profitMarginPct || 0}%)</div>
          <div className="text-lg font-bold tabular-nums mt-1 text-[#2563EB]">{formatBDT(k.netProfit || 0)}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              <th className="py-3 px-4 font-semibold">Project</th>
              <th className="py-3 px-4 font-semibold text-right">Contract Value</th>
              <th className="py-3 px-4 font-semibold text-right">Est. Cost</th>
              <th className="py-3 px-4 font-semibold text-right">Recognized Rev</th>
              <th className="py-3 px-4 font-semibold text-right">Client Advance</th>
              <th className="py-3 px-4 font-semibold text-right">Direct Cost</th>
              <th className="py-3 px-4 font-semibold text-right">Overheads</th>
              <th className="py-3 px-4 font-semibold text-right">Net Profit</th>
              <th className="py-3 px-4 font-semibold text-right">Margin %</th>
              <th className="py-3 px-4 font-semibold text-right">Forecast Final</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map(({ project, metrics }) => (
              <tr key={project.id}>
                <td className="py-3 px-4">
                  <Link to={`/projects/${project.id}`} className="font-semibold text-[#0F172A] dark:text-white hover:text-[#2563EB] hover:underline">
                    {project.name}
                  </Link>
                  <div className="text-[11px] font-mono text-slate-400">
                    <Link to={`/projects/${project.id}`} className="hover:underline">
                      {project.projectCode}
                    </Link>{' '}
                    · {project.status}
                  </div>
                </td>
                <td className="py-3 px-4 text-right tabular-nums">{formatBDT(metrics.totalContractValue)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{formatBDT(metrics.revisedEstimatedCost)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{formatBDT(metrics.recognizedRevenue)}</td>
                <td className="py-3 px-4 text-right tabular-nums text-blue-600">{formatBDT(metrics.clientAdvanceLiability)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{formatBDT(metrics.actualDirectCost)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{formatBDT(metrics.allocatedOverheads)}</td>
                <td className={`py-3 px-4 text-right font-bold tabular-nums ${metrics.netProfit >= 0 ? 'text-[#10B981]' : 'text-red-600'}`}>
                  {formatBDT(metrics.netProfit)}
                </td>
                <td className="py-3 px-4 text-right font-semibold tabular-nums">{metrics.netMarginPct}%</td>
                <td className="py-3 px-4 text-right font-semibold tabular-nums">{formatBDT(metrics.forecastFinalProfit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
        </>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. FINANCIAL STATEMENTS (TB, INCOME STATEMENT, BALANCE SHEET, CASH FLOW)   */
/* -------------------------------------------------------------------------- */
export const FinancialStatementsView: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [fromDate, setFromDate] = useState(searchParams.get('from') || '');
  const [toDate, setToDate] = useState(searchParams.get('to') || '');
  const [projectId, setProjectId] = useState(searchParams.get('projectId') || 'all');
  const [tab, setTab] = useState<'tb' | 'pnl' | 'bs' | 'cf'>((searchParams.get('tab') as any) || 'pnl');

  useEffect(() => {
    const tParam = searchParams.get('tab') as 'tb' | 'pnl' | 'bs' | 'cf' | null;
    if (tParam) setTab(tParam);
  }, [searchParams]);

  const switchTab = (nextTab: 'tb' | 'pnl' | 'bs' | 'cf') => {
    setTab(nextTab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const loadStatements = async () => {
    const qs = new URLSearchParams();
    if (fromDate) qs.set('from', fromDate);
    if (toDate) qs.set('to', toDate);
    if (projectId !== 'all') qs.set('projectId', projectId);
    const [stmt, projRows] = await Promise.all([
      apiFetch(`/api/financial-statements?${qs.toString()}`),
      projects.length ? Promise.resolve(projects) : apiFetch('/api/projects'),
    ]);
    setData(stmt);
    if (!projects.length) setProjects(projRows);
  };

  useEffect(() => {
    loadStatements();
  }, [fromDate, toDate, projectId]);

  const tb = data?.trialBalance;
  const pnl = data?.incomeStatement;
  const bs = data?.balanceSheet;
  const cf = data?.cashFlow;

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#2563EB]" />
              <span>Financial Statements</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated directly from Chart of Accounts &amp; Double-Entry General Ledger postings.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <select
              aria-label="Filter by Project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="all">Company-Wide</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          {[
            { id: 'pnl', label: 'Income Statement (P&L)' },
            { id: 'bs', label: 'Balance Sheet' },
            { id: 'tb', label: 'Trial Balance' },
            { id: 'cf', label: 'Cash Flow Statement' },
          ].map((tItem) => (
            <button
              key={tItem.id}
              type="button"
              onClick={() => switchTab(tItem.id as any)}
              className={`px-3.5 py-1.5 rounded-lg font-semibold ${
                tab === tItem.id
                  ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tItem.label}
            </button>
          ))}
        </div>
      </div>

      {!data ? (
        <TableSkeleton rows={8} cols={5} summaryCards={4} />
      ) : tab === 'tb' ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="font-bold">Trial Balance</span>
            <span className={`font-semibold ${tb.isBalanced ? 'text-[#10B981]' : 'text-red-600'}`}>
              {tb.isBalanced ? 'Balanced (Debit = Credit)' : 'Out of Balance'}
            </span>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <th className="py-2.5 px-4">Code</th>
                <th className="py-2.5 px-4">Account</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4 text-right">Total Debit</th>
                <th className="py-2.5 px-4 text-right">Total Credit</th>
                <th className="py-2.5 px-4 text-right">Net Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tb.rows.map((r: any) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-4 font-mono text-[#2563EB]">{r.code}</td>
                  <td className="py-2.5 px-4 font-medium">{r.name}</td>
                  <td className="py-2.5 px-4 text-slate-500">{r.accountType}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatBDT(r.totalDebit)}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatBDT(r.totalCredit)}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">{formatBDT(r.netBalance)}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-800/70 font-bold">
                <td colSpan={3} className="py-3 px-4">Totals</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(tb.totalDebit)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(tb.totalCredit)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#10B981]">
                  {formatBDT(Math.abs(tb.totalDebit - tb.totalCredit))}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : tab === 'pnl' ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="text-slate-500">Total Revenue</div>
              <div className="font-mono text-base font-bold tabular-nums mt-0.5">{formatBDT(pnl.totalRevenue)}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="text-slate-500">Cost of Goods Sold</div>
              <div className="font-mono text-base font-bold tabular-nums mt-0.5 text-amber-600">{formatBDT(pnl.totalCogs)}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="text-slate-500">Gross Profit</div>
              <div className="font-mono text-base font-bold tabular-nums mt-0.5 text-[#10B981]">{formatBDT(pnl.grossProfit)}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="text-slate-500">Net Profit (After OpEx)</div>
              <div className={`font-mono text-base font-bold tabular-nums mt-0.5 ${pnl.netProfit >= 0 ? 'text-[#2563EB]' : 'text-red-600'}`}>
                {formatBDT(pnl.netProfit)}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-bold text-slate-700 dark:text-slate-200">Revenue</h3>
            {pnl.revenueAccounts.map((a: any) => (
              <div key={a.id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span>{a.code} · {a.name}</span>
                <span className="font-mono tabular-nums">{formatBDT(a.netBalance)}</span>
              </div>
            ))}
            <h3 className="font-bold text-slate-700 dark:text-slate-200 pt-2">Direct Project Cost (COGS)</h3>
            {pnl.cogsAccounts.map((a: any) => (
              <div key={a.id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span>{a.code} · {a.name}</span>
                <span className="font-mono tabular-nums">{formatBDT(a.netBalance)}</span>
              </div>
            ))}
            <h3 className="font-bold text-slate-700 dark:text-slate-200 pt-2">Operating Expenses</h3>
            {pnl.opexAccounts.map((a: any) => (
              <div key={a.id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span>{a.code} · {a.name}</span>
                <span className="font-mono tabular-nums">{formatBDT(a.netBalance)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'bs' ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <span className="font-bold text-sm">Balance Sheet Equation Verification</span>
            <span className={`font-semibold ${bs.isBalanced ? 'text-[#10B981]' : 'text-amber-600'}`}>
              Assets {formatBDT(bs.totalAssets)} = L+E {formatBDT(bs.totalLiabilities + bs.totalEquityWithEarnings)}
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <h3 className="font-bold text-sm text-[#2563EB]">Assets</h3>
              {bs.assetAccounts.map((a: any) => (
                <div key={a.id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span>{a.code} · {a.name}</span>
                  <span className="font-mono tabular-nums">{formatBDT(a.netBalance)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 font-bold">
                <span>Total Assets</span>
                <span className="font-mono tabular-nums">{formatBDT(bs.totalAssets)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-sm text-[#0F172A] dark:text-white">Liabilities &amp; Equity</h3>
              {bs.liabilityAccounts.map((a: any) => (
                <div key={a.id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span>{a.code} · {a.name}</span>
                  <span className="font-mono tabular-nums">{formatBDT(a.netBalance)}</span>
                </div>
              ))}
              {bs.equityAccounts.map((a: any) => (
                <div key={a.id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span>{a.code} · {a.name}</span>
                  <span className="font-mono tabular-nums">{formatBDT(a.netBalance)}</span>
                </div>
              ))}
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 text-[#10B981] font-semibold">
                <span>Current Period Net Earnings</span>
                <span className="font-mono tabular-nums">{formatBDT(bs.currentYearEarnings)}</span>
              </div>
              <div className="flex justify-between pt-2 font-bold">
                <span>Total Liabilities &amp; Equity</span>
                <span className="font-mono tabular-nums">
                  {formatBDT(bs.totalLiabilities + bs.totalEquityWithEarnings)}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="text-slate-500">Opening Cash &amp; Bank</div>
              <div className="font-mono text-base font-bold tabular-nums mt-0.5">{formatBDT(cf.totalOpeningCash)}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="text-slate-500">Period Inflows</div>
              <div className="font-mono text-base font-bold tabular-nums mt-0.5 text-[#10B981]">{formatBDT(cf.totalInflows)}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="text-slate-500">Period Outflows</div>
              <div className="font-mono text-base font-bold tabular-nums mt-0.5 text-red-600">{formatBDT(cf.totalOutflows)}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="text-slate-500">Closing Cash &amp; Bank</div>
              <div className="font-mono text-base font-bold tabular-nums mt-0.5 text-[#2563EB]">{formatBDT(cf.totalClosingCash)}</div>
            </div>
          </div>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <th className="py-2.5 px-4">Wallet / Account</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4 text-right">Opening</th>
                <th className="py-2.5 px-4 text-right">Inflows</th>
                <th className="py-2.5 px-4 text-right">Outflows</th>
                <th className="py-2.5 px-4 text-right">Closing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {cf.accounts.map((a: any) => (
                <tr key={a.id}>
                  <td className="py-2.5 px-4 font-medium">{a.code} · {a.name}</td>
                  <td className="py-2.5 px-4 text-slate-500">{a.subType}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatBDT(a.openingBalance)}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#10B981]">{formatBDT(a.periodDebit)}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-600">{formatBDT(a.periodCredit)}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">
                    {formatBDT(a.openingBalance + a.periodDebit - a.periodCredit)}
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
