import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../utils/accounting';
import { TableSkeleton } from './Skeleton';

interface DirectoryViewProps {
  entity: 'clients' | 'suppliers' | 'contractors';
  openCreate?: boolean;
  createKey?: string;
}

const emptyForm = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  city: 'Dhaka',
  extra: '',
  tinNumber: '',
  paymentTerms: '30 Days Credit',
  dailyOrRateInfo: '',
  openingBalance: '0',
  notes: '',
};

export const DirectoryView: React.FC<DirectoryViewProps> = ({ entity, openCreate, createKey }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(Boolean(openCreate));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (openCreate) {
      setShowAdd(true);
    }
  }, [openCreate, createKey]);

  const loadRows = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch(`/api/${entity}`);
      setRows(data);
    } catch (err: any) {
      setError(err.message || `Failed to load ${entity}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    const label = entity.slice(0, -1);
    if (!window.confirm(`Delete ${label} "${name}"? Related records will remain intact cleanly unlinked.`)) return;
    setError('');
    try {
      await apiFetch(`/api/${entity}/${id}`, { method: 'DELETE' });
      await loadRows();
    } catch (err: any) {
      setError(err.message || `Failed to delete ${label}`);
    }
  };

  useEffect(() => {
    setForm(emptyForm);
    loadRows();
  }, [entity]);

  const closeModal = () => {
    setShowAdd(false);
    setError('');
    if (new URLSearchParams(location.search).has('new')) {
      navigate(location.pathname, { replace: true });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload =
        entity === 'clients'
          ? {
              name: form.name,
              contactPerson: form.contactPerson,
              phone: form.phone,
              email: form.email,
              address: form.address,
              city: form.city || 'Dhaka',
              clientType: form.extra || 'Residential',
              tinNumber: form.tinNumber,
              notes: form.notes,
            }
          : entity === 'suppliers'
          ? {
              name: form.name,
              contactPerson: form.contactPerson,
              phone: form.phone,
              email: form.email,
              address: form.address,
              category: form.extra || 'Board & Laminate',
              paymentTerms: form.paymentTerms || '30 Days Credit',
              openingBalance: Number(form.openingBalance || 0),
            }
          : {
              name: form.name,
              specialty: form.extra || 'Carpentry & Joinery',
              phone: form.phone,
              email: form.email,
              address: form.address,
              dailyOrRateInfo: form.dailyOrRateInfo,
              openingBalance: Number(form.openingBalance || 0),
            };

      await apiFetch(`/api/${entity}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      closeModal();
      setForm(emptyForm);
      await loadRows();
    } catch (err: any) {
      setError(err.message || `Failed to save ${entity.slice(0, -1)}`);
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    entity === 'clients'
      ? 'Clients Directory'
      : entity === 'suppliers'
      ? 'Material Suppliers'
      : 'Site Contractors & Guilds';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">{title}</h1>
          <p className="text-xs text-slate-500 mt-0.5">Manage contact records and live BDT ledger balances.</p>
        </div>
        <div className="flex items-center gap-2">
          {entity === 'clients' && (
            <>
              <Link to="/projects" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
                Projects
              </Link>
              <Link to="/receivables" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
                Receivables
              </Link>
            </>
          )}
          {entity === 'suppliers' && (
            <>
              <Link to="/purchase-orders" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
                Purchase Orders
              </Link>
              <Link to="/payables" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
                Payables
              </Link>
            </>
          )}
          {entity === 'contractors' && (
            <>
              <Link to="/expenses" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
                Expenses
              </Link>
              <Link to="/payables" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
                Payables
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Add {entity.slice(0, -1)}</span>
          </button>
        </div>
      </div>

      {error && !showAdd && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {error && !showAdd && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={6} cols={entity === 'clients' ? 7 : 10} />
      ) : (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">{entity === 'contractors' ? 'Specialty' : 'Category / Type'}</th>
              <th className="py-3 px-4">Contact</th>
              <th className="py-3 px-4">Address</th>
              {entity === 'clients' ? (
                <th className="py-3 px-4">TIN / Notes</th>
              ) : (
                <>
                  <th className="py-3 px-4">Terms / Rate</th>
                  <th className="py-3 px-4 text-right">Total Billed</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Balance Due</th>
                </>
              )}
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={entity === 'clients' ? 7 : 10} className="py-8 text-center text-slate-400">
                  No {entity} recorded yet. Click Add {entity.slice(0, -1)} to create one.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">{r.code}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold">{r.name}</div>
                    {r.contactPerson && <div className="text-[11px] text-slate-400">Attn: {r.contactPerson}</div>}
                  </td>
                  <td className="py-3 px-4">{r.clientType || r.category || r.specialty}</td>
                  <td className="py-3 px-4">
                    <div className="font-mono">{r.phone || '—'}</div>
                    {r.email && <div className="text-[11px] text-slate-400">{r.email}</div>}
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {r.address}
                    {r.city ? `, ${r.city}` : ''}
                  </td>
                  {entity === 'clients' ? (
                    <td className="py-3 px-4 text-slate-500">
                      {r.tinNumber && <div className="font-mono">TIN: {r.tinNumber}</div>}
                      {r.notes && <div className="text-[11px]">{r.notes}</div>}
                    </td>
                  ) : (
                    <>
                      <td className="py-3 px-4 text-slate-500">{r.paymentTerms || r.dailyOrRateInfo || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(r.totalBilled || 0)}</td>
                      <td className="py-3 px-4 text-right font-mono text-[#10B981] tabular-nums">{formatBDT(r.totalPaid || 0)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-red-600 tabular-nums">{formatBDT(r.balanceDue || 0)}</td>
                    </>
                  )}
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(r.id, r.name)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      title={`Delete ${r.name}`}
                      aria-label={`Delete ${r.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs max-h-[90vh] overflow-y-auto">
            <h3 className="font-display text-base font-bold capitalize">Add {entity.slice(0, -1)}</h3>
            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Name / Business Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Name / Business Name"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  {entity === 'clients' ? 'Client Type' : entity === 'suppliers' ? 'Supply Category' : 'Work Specialty'}
                </label>
                <input
                  value={form.extra}
                  onChange={(e) => setForm({ ...form, extra: e.target.value })}
                  placeholder={entity === 'clients' ? 'e.g. Duplex, Corporate office' : entity === 'suppliers' ? 'e.g. Board & Laminate' : 'e.g. Carpentry & Joinery'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              {entity !== 'contractors' && (
                <div>
                  <label className="block font-medium mb-1">Contact Person</label>
                  <input
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                    placeholder="Key contact name"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
              )}
              <div>
                <label className="block font-medium mb-1">Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+8801..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@company.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className={entity === 'clients' ? '' : 'sm:col-span-2'}>
                <label className="block font-medium mb-1">Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Street / Area address"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              {entity === 'clients' && (
                <>
                  <div>
                    <label className="block font-medium mb-1">City</label>
                    <input
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="Dhaka"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">TIN Number</label>
                    <input
                      value={form.tinNumber}
                      onChange={(e) => setForm({ ...form, tinNumber: e.target.value })}
                      placeholder="12-digit TIN"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium mb-1">Notes</label>
                    <textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Billing preference or site notes"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                </>
              )}
              {entity === 'suppliers' && (
                <>
                  <div>
                    <label className="block font-medium mb-1">Payment Terms</label>
                    <input
                      value={form.paymentTerms}
                      onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                      placeholder="e.g. 30 Days Credit / Cash on Delivery"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Opening Balance (৳)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.openingBalance}
                      onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
                      className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                </>
              )}
              {entity === 'contractors' && (
                <>
                  <div>
                    <label className="block font-medium mb-1">Daily / Contract Rate Info</label>
                    <input
                      value={form.dailyOrRateInfo}
                      onChange={(e) => setForm({ ...form, dailyOrRateInfo: e.target.value })}
                      placeholder="e.g. ৳1,200/day or ৳280/SFT"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Opening Balance (৳)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.openingBalance}
                      onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
                      className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                </>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeModal} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold disabled:opacity-50">
                {submitting ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
