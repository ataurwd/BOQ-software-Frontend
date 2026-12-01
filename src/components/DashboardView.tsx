import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { RefreshCw, FolderKanban, Plus, FileSpreadsheet } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../utils/accounting';
import { Lang, t } from '../utils/i18n';

interface DashboardViewProps {
  lang: Lang;
  onNavigate: (page: string, params?: any) => void;
}

const CHART_COLORS = ['#2563EB', '#10B981', '#0F172A', '#F59E0B', '#6366F1', '#EF4444'];

export const DashboardView: React.FC<DashboardViewProps> = ({ lang, onNavigate }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [projectId, setProjectId] = useState('all');
  const [clientId, setClientId] = useState('all');
  const [category, setCategory] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (projectId !== 'all') params.set('projectId', projectId);
      if (clientId !== 'all') params.set('clientId', clientId);
      if (category !== 'all') params.set('category', category);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await apiFetch(`/api/dashboard?${params.toString()}`);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [projectId, clientId, category, fromDate, toDate]);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
          ))}
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
          <div className="h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-900 text-red-700 dark:text-red-300">
        {error}
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const canSeeFinancials = data?.canSeeFinancials;

  const projectCategories = Array.from(
    new Set((data?.filterOptions?.projects || []).map((p: any) => p.type))
  ) as string[];

  const kpiItems = [
    { to: '/projects', label: t(lang, 'total_projects'), value: String(kpis.totalProjects ?? 0), sub: `${kpis.runningProjects ?? 0} Running · ${kpis.completedProjects ?? 0} Completed`, tone: 'text-[#0F172A] dark:text-white' },
    { to: '/projects', label: t(lang, 'contract_value'), value: canSeeFinancials ? formatBDT(kpis.totalApprovedContractValue) : 'Restricted', sub: 'Approved + Variation Orders', tone: 'text-[#2563EB]' },
    { to: '/boqs', label: t(lang, 'estimated_cost'), value: canSeeFinancials ? formatBDT(kpis.totalEstimatedCost) : 'Restricted', sub: 'BOQ Internal Budget', tone: 'text-slate-800 dark:text-slate-200' },
    { to: '/expenses', label: t(lang, 'actual_expenses'), value: canSeeFinancials ? formatBDT(kpis.totalActualExpenses) : 'Restricted', sub: 'Posted Site & Material Costs', tone: 'text-amber-600 dark:text-amber-400' },
    { to: '/invoices', label: t(lang, 'recognized_revenue'), value: canSeeFinancials ? formatBDT(kpis.recognizedRevenue) : 'Restricted', sub: 'Excludes VAT Pass-Through', tone: 'text-[#0F172A] dark:text-white' },
    { to: '/payments', label: t(lang, 'client_collections'), value: canSeeFinancials ? formatBDT(kpis.totalClientCollections) : 'Restricted', sub: 'Bank, Cheque & MFS Receipts', tone: 'text-[#10B981]' },
    { to: '/receivables', label: t(lang, 'outstanding_receivable'), value: canSeeFinancials ? formatBDT(kpis.outstandingClientPayments) : 'Restricted', sub: 'Issued Invoices Uncollected', tone: 'text-amber-600 dark:text-amber-400' },
    { to: '/payables', label: t(lang, 'supplier_dues'), value: canSeeFinancials ? formatBDT(kpis.supplierDues) : 'Restricted', sub: 'Payables to Vendors & Guilds', tone: 'text-red-600 dark:text-red-400' },
    { to: '/profit-loss', label: t(lang, 'gross_profit'), value: canSeeFinancials ? formatBDT(kpis.grossProfit) : 'Restricted', sub: 'Recognized Rev − Direct Cost', tone: 'text-[#10B981]' },
    { to: '/profit-loss', label: t(lang, 'net_profit'), value: canSeeFinancials ? formatBDT(kpis.netProfit) : 'Restricted', sub: 'After Allocated Overheads', tone: Number(kpis.netProfit) >= 0 ? 'text-[#10B981]' : 'text-red-600' },
    { to: '/financial-statements', label: t(lang, 'profit_margin'), value: canSeeFinancials ? `${kpis.profitMarginPct ?? 0}%` : 'Restricted', sub: 'Net Profit / Recognized Rev', tone: 'text-[#2563EB]' },
    { to: '/bank-book', label: t(lang, 'cash_bank_balance'), value: canSeeFinancials ? formatBDT(kpis.cashAndBankBalance) : 'Restricted', sub: 'Cash · DBBL · City · bKash · Nagad', tone: 'text-[#0F172A] dark:text-white' },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Executive Command Overview
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live database metrics across projects, BOQs, double-entry ledger, and cash accounts (BDT).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
          <select
            aria-label="Filter by project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full sm:w-auto max-w-full min-w-0 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="all">All Projects</option>
            {(data?.filterOptions?.projects || []).map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by client"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="w-full sm:w-auto max-w-full min-w-0 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="all">All Clients</option>
            {(data?.filterOptions?.clients || []).map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by project category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full sm:w-auto max-w-full min-w-0 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="all">All Types</option>
            {projectCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            aria-label="From date"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            aria-label="To date"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />

          <button
            type="button"
            onClick={loadDashboard}
            aria-label="Refresh dashboard"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <Link
            to="/boq-editor"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{t(lang, 'create_boq')}</span>
          </Link>
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t(lang, 'new_project')}</span>
          </Link>
        </div>
      </div>

      {/* 12 Executive KPI Cards (single-elevation hairline borders, tabular-nums) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {kpiItems.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className="block bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#2563EB]/60 transition-colors"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</div>
            <div className={`font-mono text-lg font-bold tabular-nums mt-1.5 ${item.tone}`}>{item.value}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{item.sub}</div>
          </Link>
        ))}
      </div>

      {/* Charts Grid */}
      {canSeeFinancials && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Monthly Income vs Expenses */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-white">
                  Monthly Recognized Income vs Project Expenses
                </h2>
                <p className="text-xs text-slate-500">Accrual basis (BDT)</p>
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.monthlySeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.5} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 100000).toFixed(1)}L`} />
                  <Tooltip
                    formatter={(val: any) => formatBDT(Number(val))}
                    contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', color: '#F8FAFC', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="income" name="Recognized Income" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" name="Direct Expenses" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Estimated vs Actual Project Costs */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="mb-4">
              <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-white">
                Estimated Budget vs Actual Project Cost
              </h2>
              <p className="text-xs text-slate-500">Budget variance tracking across projects</p>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.projectComparison || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.5} />
                  <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 100000).toFixed(1)}L`} />
                  <Tooltip formatter={(val: any) => formatBDT(Number(val))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="estimatedCost" name="Estimated Cost" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actualCost" name="Actual Posted Cost" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Monthly Cash Flow Trend */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="mb-4">
              <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-white">
                Cash Flow &amp; Monthly Profit Trend
              </h2>
              <p className="text-xs text-slate-500">Cash collected vs paid out &amp; monthly net profit</p>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.monthlySeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.5} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 100000).toFixed(1)}L`} />
                  <Tooltip formatter={(val: any) => formatBDT(Number(val))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="cashIn" name="Cash In" stroke="#10B981" fill="#10B981" fillOpacity={0.18} />
                  <Area type="monotone" dataKey="cashOut" name="Cash Out" stroke="#EF4444" fill="#EF4444" fillOpacity={0.12} />
                  <Line type="monotone" dataKey="profit" name="Monthly Profit" stroke="#2563EB" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Expense Distribution & Client Payment Status */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-white mb-2">
                Expense Distribution
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.expenseByCategory || []}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={70}
                    >
                      {(charts.expenseByCategory || []).map((_: any, idx: number) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => formatBDT(Number(val))} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-white mb-2">
                Client Payment Status
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.paymentStatusBreakdown || []}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={70}
                    >
                      <Cell fill="#10B981" />
                      <Cell fill="#F59E0B" />
                    </Pie>
                    <Tooltip formatter={(val: any) => formatBDT(Number(val))} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Project-wise Profitability Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-[#2563EB]" />
            <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-white">
              Project-Wise Costing &amp; Profitability Summary
            </h2>
          </div>
          <Link
            to="/projects"
            className="text-xs font-semibold text-[#2563EB] hover:underline"
          >
            View All Workspaces
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-4 font-semibold">Code</th>
                <th className="py-2.5 px-4 font-semibold">Project Name</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                {canSeeFinancials && (
                  <>
                    <th className="py-2.5 px-4 font-semibold text-right">Contract Value</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Est. Cost</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Actual Cost</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Recognized Rev</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Gross Profit</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(charts.projectComparison || []).map((p: any) => (
                <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono font-medium text-[#2563EB]">
                    <Link to={`/projects/${p.id}`} className="hover:underline">
                      {p.code}
                    </Link>
                  </td>
                  <td className="py-3 px-4 font-medium text-[#0F172A] dark:text-white">
                    <Link to={`/projects/${p.id}`} className="hover:text-[#2563EB] hover:underline">
                      {p.fullName}
                    </Link>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{p.status}</td>
                  {canSeeFinancials && (
                    <>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(p.contractValue)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(p.estimatedCost)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(p.actualCost)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(p.recognizedRevenue)}</td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                          p.netProfit >= 0 ? 'text-[#10B981]' : 'text-red-600'
                        }`}
                      >
                        {formatBDT(p.netProfit)}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
