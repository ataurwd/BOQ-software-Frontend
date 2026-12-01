import React, { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Printer, Download, FileSpreadsheet, Lock, Eye } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../utils/accounting';
import { downloadExcelReport, downloadPdfReport } from '../utils/exporters';
import { hasPermission } from '../utils/rbac';
import { TableSkeleton } from './Skeleton';

interface ReportMeta {
  id: string;
  code: string;
  title: string;
  category: 'BOQ & Estimation' | 'Project Cost & Profit' | 'Financial Accounting' | 'Receivables & Payables';
  audience: 'Client-Facing' | 'Internal Confidential';
  orientation: 'portrait' | 'landscape';
}

const REPORT_CATALOG: ReportMeta[] = [
  { id: 'detailed_boq', code: 'RPT-01', title: 'Detailed BOQ Report', category: 'BOQ & Estimation', audience: 'Internal Confidential', orientation: 'landscape' },
  { id: 'measurement_sheet', code: 'RPT-02', title: 'Measurement Sheet (Feet-Inch)', category: 'BOQ & Estimation', audience: 'Client-Facing', orientation: 'landscape' },
  { id: 'client_quotation', code: 'RPT-03', title: 'Client Quotation Report', category: 'BOQ & Estimation', audience: 'Client-Facing', orientation: 'portrait' },
  { id: 'material_req', code: 'RPT-04', title: 'Material Requirement Report', category: 'BOQ & Estimation', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'project_cost_est', code: 'RPT-05', title: 'Project Cost Estimation Report', category: 'Project Cost & Profit', audience: 'Internal Confidential', orientation: 'landscape' },
  { id: 'labour_cost', code: 'RPT-06', title: 'Labour Cost Report', category: 'Project Cost & Profit', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'expense_statement', code: 'RPT-07', title: 'Project Expense Statement', category: 'Project Cost & Profit', audience: 'Internal Confidential', orientation: 'landscape' },
  { id: 'est_vs_actual', code: 'RPT-08', title: 'Estimated vs Actual Cost Report', category: 'Project Cost & Profit', audience: 'Internal Confidential', orientation: 'landscape' },
  { id: 'project_profitability', code: 'RPT-09', title: 'Project Profitability Report', category: 'Project Cost & Profit', audience: 'Internal Confidential', orientation: 'landscape' },
  { id: 'company_pl', code: 'RPT-10', title: 'Company Profit & Loss Statement', category: 'Financial Accounting', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'general_ledger', code: 'RPT-11', title: 'General Ledger Report', category: 'Financial Accounting', audience: 'Internal Confidential', orientation: 'landscape' },
  { id: 'cash_book', code: 'RPT-12', title: 'Cash Book Report', category: 'Financial Accounting', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'bank_book', code: 'RPT-13', title: 'Bank & MFS Book Report', category: 'Financial Accounting', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'trial_balance', code: 'RPT-14', title: 'Trial Balance', category: 'Financial Accounting', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'balance_sheet', code: 'RPT-15', title: 'Balance Sheet', category: 'Financial Accounting', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'cash_flow', code: 'RPT-16', title: 'Cash Flow Statement', category: 'Financial Accounting', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'client_payments', code: 'RPT-17', title: 'Client Payment Statement', category: 'Receivables & Payables', audience: 'Client-Facing', orientation: 'portrait' },
  { id: 'supplier_outstanding', code: 'RPT-18', title: 'Supplier Outstanding Report', category: 'Receivables & Payables', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'monthly_summary', code: 'RPT-19', title: 'Monthly Financial Summary', category: 'Financial Accounting', audience: 'Internal Confidential', orientation: 'portrait' },
  { id: 'annual_summary', code: 'RPT-20', title: 'Annual Business Summary', category: 'Financial Accounting', audience: 'Internal Confidential', orientation: 'landscape' },
];

export const ReportsView: React.FC<{ company: any; permissions: string[]; roleCode?: string }> = ({
  company,
  permissions,
  roleCode,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string>(searchParams.get('report') || 'detailed_boq');
  const [projectId, setProjectId] = useState<string>(searchParams.get('projectId') || 'all');
  const [bundle, setBundle] = useState<any>(null);
  const [boqDetail, setBoqDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const canViewInternal = hasPermission(permissions, 'reports.financial', roleCode);

  useEffect(() => {
    const rParam = searchParams.get('report');
    const pParam = searchParams.get('projectId');
    if (rParam && REPORT_CATALOG.some((r) => r.id === rParam)) setSelectedId(rParam);
    if (pParam) setProjectId(pParam);
  }, [searchParams]);

  useEffect(() => {
    setError('');
    Promise.all([
      apiFetch('/api/projects'),
      apiFetch('/api/boqs'),
      apiFetch('/api/expenses').catch(() => []),
      apiFetch('/api/invoices').catch(() => []),
      apiFetch('/api/payments').catch(() => []),
      apiFetch('/api/suppliers').catch(() => []),
      apiFetch('/api/profitability').catch(() => []),
      apiFetch('/api/ledger').catch(() => ({ accounts: [], entries: [], banks: [] })),
      apiFetch('/api/dashboard').catch(() => null),
      apiFetch('/api/quotations').catch(() => []),
    ])
      .then(([projects, boqs, expenses, invoices, payments, suppliers, profitability, ledger, dashboard, quotations]) => {
        setBundle({ projects, boqs, expenses, invoices, payments, suppliers, profitability, ledger, dashboard, quotations });
      })
      .catch((err: any) => setError(err.message || 'Failed to load reports dataset'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const boqs = bundle?.boqs || [];
    if (boqs.length === 0) {
      setBoqDetail(null);
      return;
    }
    const matchingBoq = projectId === 'all' ? boqs[0] : boqs.find((b: any) => b.projectId === projectId) || boqs[0];
    if (!matchingBoq) return;
    apiFetch(`/api/boqs/${matchingBoq.id}`)
      .then(setBoqDetail)
      .catch(() => setBoqDetail(null));
  }, [bundle, projectId]);

  const selectReport = (id: string) => {
    setSelectedId(id);
    const next = new URLSearchParams(searchParams);
    next.set('report', id);
    setSearchParams(next, { replace: true });
  };

  const selectProject = (pid: string) => {
    setProjectId(pid);
    const next = new URLSearchParams(searchParams);
    if (pid === 'all') next.delete('projectId');
    else next.set('projectId', pid);
    setSearchParams(next, { replace: true });
  };

  const selectedMeta = REPORT_CATALOG.find((r) => r.id === selectedId) || REPORT_CATALOG[0];

  const reportPayload = useMemo(() => {
    if (!bundle) return { columns: [], rows: [], footerSummary: [] };
    const { projects, expenses, invoices, payments, suppliers, profitability, ledger, dashboard, quotations } = bundle;
    const matchProj = (pid: string | null) => projectId === 'all' || pid === projectId;

    switch (selectedId) {
      case 'detailed_boq':
      case 'measurement_sheet':
      case 'material_req':
      case 'labour_cost':
      case 'project_cost_est': {
        const items = boqDetail?.items || [];
        return {
          columns: [
            { header: 'Code', key: 'code' },
            { header: 'Location', key: 'location' },
            { header: 'Description', key: 'description' },
            { header: 'Dims (L×W)', key: 'dims' },
            { header: 'Net Qty', key: 'qty', align: 'right' as const },
            { header: 'Unit', key: 'unit' },
            {
              header: selectedId === 'measurement_sheet' ? 'Sell Rate' : 'Cost Rate',
              key: 'rate',
              align: 'right' as const,
            },
            { header: 'Amount (BDT)', key: 'amount', align: 'right' as const },
          ],
          rows: items.map((it: any) => ({
            code: it.itemCode,
            location: it.location,
            description: it.description,
            dims: `${it.lengthInput} × ${it.widthHeightInput}`,
            qty: Number(it.netQty).toFixed(2),
            unit: it.unit,
            rate: formatBDT(selectedId === 'measurement_sheet' ? it.sellingRate : it.costRate),
            amount: formatBDT(selectedId === 'measurement_sheet' ? it.totalAmount : it.totalCost),
          })),
          footerSummary: [
            { label: 'BOQ Schedule', value: boqDetail?.header?.title || 'Primary BOQ' },
            { label: 'Total Selling', value: formatBDT(boqDetail?.activeVersion?.totalSellingAmount || 0) },
          ],
        };
      }
      case 'client_quotation': {
        const q = (quotations || []).find((x: any) => matchProj(x.projectId)) || quotations[0];
        const items = q?.items || [];
        return {
          columns: [
            { header: 'SL', key: 'sl' },
            { header: 'Work Item', key: 'desc' },
            { header: 'Qty', key: 'qty', align: 'right' as const },
            { header: 'Unit', key: 'unit' },
            { header: 'Unit Rate', key: 'rate', align: 'right' as const },
            { header: 'Amount', key: 'amount', align: 'right' as const },
          ],
          rows: items.map((it: any) => ({
            sl: it.slNumber,
            desc: `${it.location} — ${it.description}`,
            qty: Number(it.quantity).toFixed(2),
            unit: it.unit,
            rate: formatBDT(it.unitRate),
            amount: formatBDT(it.amount),
          })),
          footerSummary: q ? [{ label: 'Quotation Grand Total', value: formatBDT(q.grandTotal) }] : [],
        };
      }
      case 'expense_statement': {
        const fExps = expenses.filter((e: any) => matchProj(e.projectId));
        return {
          columns: [
            { header: 'Code', key: 'code' },
            { header: 'Date', key: 'date' },
            { header: 'Project', key: 'project' },
            { header: 'Category', key: 'cat' },
            { header: 'Description', key: 'desc' },
            { header: 'Status', key: 'status' },
            { header: 'Total (BDT)', key: 'total', align: 'right' as const },
          ],
          rows: fExps.map((e: any) => ({
            code: e.expenseCode,
            date: e.expenseDate,
            project: e.projectName || 'Overhead',
            cat: e.categoryName,
            desc: e.description,
            status: e.approvalStatus,
            total: formatBDT(e.totalAmount),
          })),
          footerSummary: [
            {
              label: 'Total Expenses',
              value: formatBDT(fExps.reduce((s: number, e: any) => s + Number(e.totalAmount), 0)),
            },
          ],
        };
      }
      case 'est_vs_actual':
      case 'project_profitability': {
        const fProf = profitability.filter((r: any) => matchProj(r.project.id));
        return {
          columns: [
            { header: 'Code', key: 'code' },
            { header: 'Project', key: 'name' },
            { header: 'Contract Value', key: 'contract', align: 'right' as const },
            { header: 'Est. Budget', key: 'est', align: 'right' as const },
            { header: 'Actual Cost', key: 'actual', align: 'right' as const },
            { header: 'Net Profit', key: 'profit', align: 'right' as const },
            { header: 'Margin %', key: 'margin', align: 'right' as const },
          ],
          rows: fProf.map(({ project, metrics }: any) => ({
            code: project.projectCode,
            name: project.name,
            contract: formatBDT(metrics.totalContractValue),
            est: formatBDT(metrics.revisedEstimatedCost),
            actual: formatBDT(metrics.actualDirectCost),
            profit: formatBDT(metrics.netProfit),
            margin: `${metrics.netMarginPct}%`,
          })),
          footerSummary: [],
        };
      }
      case 'trial_balance':
      case 'company_pl':
      case 'balance_sheet': {
        const accs = (ledger.accounts || []).filter((a: any) => {
          if (selectedId === 'company_pl') return a.accountType === 'Revenue' || a.accountType === 'Expense';
          if (selectedId === 'balance_sheet')
            return a.accountType === 'Asset' || a.accountType === 'Liability' || a.accountType === 'Equity';
          return true;
        });
        return {
          columns: [
            { header: 'Code', key: 'code' },
            { header: 'Account Name', key: 'name' },
            { header: 'Type', key: 'type' },
            { header: 'Debit', key: 'debit', align: 'right' as const },
            { header: 'Credit', key: 'credit', align: 'right' as const },
            { header: 'Net Balance', key: 'net', align: 'right' as const },
          ],
          rows: accs.map((a: any) => ({
            code: a.code,
            name: a.name,
            type: a.accountType,
            debit: formatBDT(a.totalDebit),
            credit: formatBDT(a.totalCredit),
            net: formatBDT(a.netBalance),
          })),
          footerSummary: [
            { label: 'Total Debit', value: formatBDT(accs.reduce((s: number, a: any) => s + a.totalDebit, 0)) },
            { label: 'Total Credit', value: formatBDT(accs.reduce((s: number, a: any) => s + a.totalCredit, 0)) },
          ],
        };
      }
      case 'general_ledger': {
        return {
          columns: [
            { header: 'Voucher #', key: 'voucher' },
            { header: 'Date', key: 'date' },
            { header: 'Type', key: 'type' },
            { header: 'Description', key: 'desc' },
            { header: 'Debit', key: 'debit', align: 'right' as const },
            { header: 'Credit', key: 'credit', align: 'right' as const },
          ],
          rows: (ledger.entries || []).map((e: any) => ({
            voucher: e.voucherNumber,
            date: e.entryDate,
            type: e.voucherType,
            desc: e.description,
            debit: formatBDT(e.totalDebit),
            credit: formatBDT(e.totalCredit),
          })),
          footerSummary: [],
        };
      }
      case 'cash_book':
      case 'bank_book': {
        const bRows = (ledger.banks || []).filter((b: any) =>
          selectedId === 'cash_book' ? b.accountType === 'Cash' : b.accountType !== 'Cash'
        );
        return {
          columns: [
            { header: 'Account Code', key: 'code' },
            { header: 'Account Name', key: 'name' },
            { header: 'Institution', key: 'bank' },
            { header: 'Current Balance', key: 'bal', align: 'right' as const },
          ],
          rows: bRows.map((b: any) => ({
            code: b.accountCode,
            name: b.accountName,
            bank: b.bankName,
            bal: formatBDT(b.currentBalance),
          })),
          footerSummary: [
            { label: 'Total Liquidity', value: formatBDT(bRows.reduce((s: number, b: any) => s + Number(b.currentBalance), 0)) },
          ],
        };
      }
      case 'client_payments': {
        const inPays = payments.filter((p: any) => p.paymentDirection === 'Inbound' && matchProj(p.projectId));
        return {
          columns: [
            { header: 'Receipt #', key: 'num' },
            { header: 'Date', key: 'date' },
            { header: 'Project', key: 'proj' },
            { header: 'Method', key: 'method' },
            { header: 'Amount', key: 'amt', align: 'right' as const },
          ],
          rows: inPays.map((p: any) => ({
            num: p.paymentNumber,
            date: p.paymentDate,
            proj: p.projectName || 'General',
            method: p.paymentMethod,
            amt: formatBDT(p.amount),
          })),
          footerSummary: [
            { label: 'Total Client Receipts', value: formatBDT(inPays.reduce((s: number, p: any) => s + Number(p.amount), 0)) },
          ],
        };
      }
      case 'supplier_outstanding': {
        return {
          columns: [
            { header: 'Code', key: 'code' },
            { header: 'Supplier', key: 'name' },
            { header: 'Category', key: 'cat' },
            { header: 'Billed', key: 'billed', align: 'right' as const },
            { header: 'Paid', key: 'paid', align: 'right' as const },
            { header: 'Balance Due', key: 'due', align: 'right' as const },
          ],
          rows: suppliers.map((s: any) => ({
            code: s.code,
            name: s.name,
            cat: s.category,
            billed: formatBDT(s.totalBilled),
            paid: formatBDT(s.totalPaid),
            due: formatBDT(s.balanceDue),
          })),
          footerSummary: [
            { label: 'Total Payable', value: formatBDT(suppliers.reduce((s: number, x: any) => s + Number(x.balanceDue), 0)) },
          ],
        };
      }
      default: {
        const series = dashboard?.charts?.monthlySeries || [];
        return {
          columns: [
            { header: 'Month', key: 'month' },
            { header: 'Recognized Income', key: 'income', align: 'right' as const },
            { header: 'Expenses', key: 'expense', align: 'right' as const },
            { header: 'Profit', key: 'profit', align: 'right' as const },
            { header: 'Cash In', key: 'cashIn', align: 'right' as const },
            { header: 'Cash Out', key: 'cashOut', align: 'right' as const },
          ],
          rows: series.map((m: any) => ({
            month: m.month,
            income: formatBDT(m.income),
            expense: formatBDT(m.expense),
            profit: formatBDT(m.profit),
            cashIn: formatBDT(m.cashIn),
            cashOut: formatBDT(m.cashOut),
          })),
          footerSummary: [],
        };
      }
    }
  }, [bundle, boqDetail, selectedId, projectId]);

  const logAndExport = async (type: 'pdf' | 'excel') => {
    const cfg = {
      reportCode: selectedMeta.code,
      title: selectedMeta.title,
      subtitle: `${selectedMeta.category} · ${selectedMeta.audience}`,
      companyName: company?.name || 'BOQ WIZ Firm',
      companyAddress: company?.address || 'Dhaka, Bangladesh',
      orientation: selectedMeta.orientation,
      columns: reportPayload.columns,
      rows: reportPayload.rows,
      footerSummary: reportPayload.footerSummary,
    };
    if (type === 'pdf') downloadPdfReport(cfg);
    else await downloadExcelReport(cfg);

    apiFetch('/api/reports/log', {
      method: 'POST',
      body: JSON.stringify({
        reportType: selectedMeta.category,
        title: selectedMeta.title,
        parameters: { projectId, format: type },
      }),
    }).catch(() => {});
  };

  const accessibleCatalog = REPORT_CATALOG.filter(
    (r) => r.audience === 'Client-Facing' || canViewInternal
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 print:hidden">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Reports &amp; Document Generation Center
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            20 audit-ready interior estimation, project profitability, and double-entry financial reports.
          </p>
        </div>
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
          <select
            value={projectId}
            onChange={(e) => selectProject(e.target.value)}
            className="text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 max-w-[240px]"
          >
            <option value="all">All Projects</option>
            {(bundle?.projects || []).map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} — {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print A4</span>
          </button>
          <button
            type="button"
            onClick={() => logAndExport('excel')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => logAndExport('pdf')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1 max-h-[680px] overflow-y-auto print:hidden">
          {accessibleCatalog.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => selectReport(r.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition flex items-center justify-between gap-2 ${
                selectedId === r.id
                  ? 'bg-[#0F172A] text-white'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div>
                <div className="font-semibold">
                  <span className="font-mono opacity-75 mr-1.5">{r.code}</span>
                  {r.title}
                </div>
                <div className="text-[11px] opacity-70">{r.category}</div>
              </div>
              {r.audience === 'Internal Confidential' ? (
                <Lock className="w-3.5 h-3.5 opacity-70 shrink-0" />
              ) : (
                <Eye className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              )}
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 overflow-x-auto">
          <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4 mb-4">
            <div>
              <div className="text-xs font-mono text-[#2563EB] font-semibold">
                {selectedMeta.code} · {selectedMeta.audience}
              </div>
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white mt-0.5">
                {selectedMeta.title}
              </h2>
              <div className="text-xs text-slate-500 mt-0.5">
                {company?.name || 'BOQ WIZ'} · Generated {new Date().toLocaleDateString('en-GB')}
              </div>
            </div>
            <div className="text-right text-xs text-slate-500">
              <div>A4 {selectedMeta.orientation.toUpperCase()}</div>
              <div>Currency: BDT (৳)</div>
              {boqDetail?.header?.id && (
                <Link
                  to={`/boqs/${boqDetail.header.id}`}
                  className="text-[#2563EB] hover:underline font-semibold inline-block mt-1 print:hidden"
                >
                  Open Source BOQ
                </Link>
              )}
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={8} cols={5} />
          ) : (
            <>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                    {reportPayload.columns.map((c) => (
                      <th
                        key={c.key}
                        className={`py-2.5 px-3 font-semibold ${c.align === 'right' ? 'text-right' : 'text-left'}`}
                      >
                        {c.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reportPayload.rows.length === 0 ? (
                    <tr>
                      <td colSpan={reportPayload.columns.length} className="py-8 text-center text-slate-400">
                        No records match the current filter.
                      </td>
                    </tr>
                  ) : (
                    reportPayload.rows.map((row: any, i: number) => (
                      <tr key={i}>
                        {reportPayload.columns.map((c) => (
                          <td
                            key={c.key}
                            className={`py-2.5 px-3 ${c.align === 'right' ? 'text-right tabular-nums whitespace-nowrap' : 'text-left'}`}
                          >
                            {row[c.key]}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {reportPayload.footerSummary && reportPayload.footerSummary.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap justify-end gap-6 text-xs">
                  {reportPayload.footerSummary.map((f: any) => (
                    <div key={f.label} className="text-right">
                      <span className="text-slate-500 mr-2">{f.label}:</span>
                      <span className="font-bold tabular-nums text-[#0F172A] dark:text-white">{f.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
