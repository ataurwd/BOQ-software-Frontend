import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../utils/accounting';

interface DirectoryViewProps {
  entity: 'clients' | 'suppliers' | 'contractors';
}

export const DirectoryView: React.FC<DirectoryViewProps> = ({ entity }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    extra: '',
  });

  const loadRows = async () => {
    const data = await apiFetch(`/api/${entity}`);
    setRows(data);
  };

  useEffect(() => {
    loadRows();
  }, [entity]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload =
      entity === 'clients'
        ? { ...form, clientType: form.extra || 'Residential' }
        : entity === 'suppliers'
        ? { ...form, category: form.extra || 'Board & Laminate' }
        : { ...form, specialty: form.extra || 'Carpentry & Joinery' };

    await apiFetch(`/api/${entity}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setShowAdd(false);
    setForm({ name: '', contactPerson: '', phone: '', email: '', address: '', extra: '' });
    await loadRows();
  };

  const title = entity === 'clients' ? 'Clients Directory' : entity === 'suppliers' ? 'Material Suppliers' : 'Site Contractors & Guilds';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">{title}</h1>
          <p className="text-xs text-slate-500 mt-0.5">Manage contact records and live BDT ledger balances.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Add {entity.slice(0, -1)}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">{entity === 'contractors' ? 'Specialty' : 'Category / Type'}</th>
              <th className="py-3 px-4">Phone</th>
              <th className="py-3 px-4">Address</th>
              {entity !== 'clients' && (
                <>
                  <th className="py-3 px-4 text-right">Total Billed</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Balance Due</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">{r.code}</td>
                <td className="py-3 px-4 font-semibold">{r.name}</td>
                <td className="py-3 px-4">{r.clientType || r.category || r.specialty}</td>
                <td className="py-3 px-4 font-mono">{r.phone}</td>
                <td className="py-3 px-4 text-slate-500">{r.address}</td>
                {entity !== 'clients' && (
                  <>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(r.totalBilled || 0)}</td>
                    <td className="py-3 px-4 text-right font-mono text-[#10B981] tabular-nums">{formatBDT(r.totalPaid || 0)}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-red-600 tabular-nums">{formatBDT(r.balanceDue || 0)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs">
            <h3 className="font-display text-base font-bold capitalize">Add {entity.slice(0, -1)}</h3>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Name / Business Name"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <input
              value={form.extra}
              onChange={(e) => setForm({ ...form, extra: e.target.value })}
              placeholder={entity === 'clients' ? 'Type (e.g. Duplex, Corporate office)' : 'Category / Specialty'}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="Phone (+880...)"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Address"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
