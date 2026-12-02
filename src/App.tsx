import React, { Suspense, lazy, useEffect, useState, useMemo } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard,
  Calculator,
  FolderKanban,
  FilePlus2,
  Files,
  Activity,
  History,
  FileText,
  Users,
  Boxes,
  BadgeDollarSign,
  Truck,
  HardHat,
  Receipt,
  BookOpen,
  ArrowDownCircle,
  ArrowUpCircle,
  FileSpreadsheet,
  CreditCard,
  TrendingUp,
  BarChart3,
  UserCog,
  Settings,
  HelpCircle,
  Search,
  Bell,
  Plus,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Ruler,
  Layers,
  GitBranch,
  ShoppingCart,
  FolderOpen,
  Wallet,
  Landmark,
  FileCheck2,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch, clearSessionContext, setSessionContext } from './lib/api';
import { buildRoute, resolveLocation } from './routes';
import { Lang, t } from './utils/i18n';
import { hasPermission } from './utils/rbac';
import { BoqWizLogo } from './components/BoqWizLogo';
import { DetailWorkspaceSkeleton, WorkspaceShellSkeleton } from './components/Skeleton';
import { AuthScreen } from './components/AuthScreen';
import type { CalculatorTransferPayload } from './components/QuickCalculatorModal';

// Route-level code splitting keeps initial JS payload lean while preserving instant navigation
const QuickCalculatorModal = lazy(() =>
  import('./components/QuickCalculatorModal').then((m) => ({ default: m.QuickCalculatorModal }))
);
const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const AllBoqsView = lazy(() =>
  import('./components/BoqEditorView').then((m) => ({ default: m.AllBoqsView }))
);
const BoqEditorView = lazy(() =>
  import('./components/BoqEditorView').then((m) => ({ default: m.BoqEditorView }))
);
const ProjectsView = lazy(() =>
  import('./components/ProjectsView').then((m) => ({ default: m.ProjectsView }))
);
const QuotationsView = lazy(() =>
  import('./components/QuotationsView').then((m) => ({ default: m.QuotationsView }))
);
const MaterialsLibraryView = lazy(() =>
  import('./components/MaterialsLibraryView').then((m) => ({ default: m.MaterialsLibraryView }))
);
const DirectoryView = lazy(() =>
  import('./components/DirectoryView').then((m) => ({ default: m.DirectoryView }))
);
const ExpensesView = lazy(() =>
  import('./components/FinanceViews').then((m) => ({ default: m.ExpensesView }))
);
const LedgerView = lazy(() =>
  import('./components/FinanceViews').then((m) => ({ default: m.LedgerView }))
);
const InvoicesView = lazy(() =>
  import('./components/FinanceViews').then((m) => ({ default: m.InvoicesView }))
);
const PayablesView = lazy(() =>
  import('./components/FinanceViews').then((m) => ({ default: m.PayablesView }))
);
const PaymentsView = lazy(() =>
  import('./components/FinanceViews').then((m) => ({ default: m.PaymentsView }))
);
const ProfitLossView = lazy(() =>
  import('./components/FinanceViews').then((m) => ({ default: m.ProfitLossView }))
);
const FinancialStatementsView = lazy(() =>
  import('./components/FinanceViews').then((m) => ({ default: m.FinancialStatementsView }))
);
const RecentsView = lazy(() =>
  import('./components/OperationsViews').then((m) => ({ default: m.RecentsView }))
);
const NotificationsView = lazy(() =>
  import('./components/OperationsViews').then((m) => ({ default: m.NotificationsView }))
);
const SiteMeasurementsView = lazy(() =>
  import('./components/OperationsViews').then((m) => ({ default: m.SiteMeasurementsView }))
);
const BoqTemplatesView = lazy(() =>
  import('./components/OperationsViews').then((m) => ({ default: m.BoqTemplatesView }))
);
const VariationsView = lazy(() =>
  import('./components/OperationsViews').then((m) => ({ default: m.VariationsView }))
);
const PurchaseOrdersView = lazy(() =>
  import('./components/OperationsViews').then((m) => ({ default: m.PurchaseOrdersView }))
);
const DocumentsView = lazy(() =>
  import('./components/OperationsViews').then((m) => ({ default: m.DocumentsView }))
);
const ReportsView = lazy(() =>
  import('./components/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const HistoryView = lazy(() =>
  import('./components/AdminViews').then((m) => ({ default: m.HistoryView }))
);
const UsersView = lazy(() =>
  import('./components/AdminViews').then((m) => ({ default: m.UsersView }))
);
const SettingsView = lazy(() =>
  import('./components/AdminViews').then((m) => ({ default: m.SettingsView }))
);
const HelpView = lazy(() =>
  import('./components/AdminViews').then((m) => ({ default: m.HelpView }))
);

type NavItem = {
  id: string;
  labelKey: keyof typeof import('./utils/i18n').TRANSLATIONS.en;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
  permission?: string;
};

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'quick_calculator', labelKey: 'quick_calculator', icon: Calculator, group: 'Workspace' },
  { id: 'recents', labelKey: 'recents', icon: Clock, group: 'Workspace' },
  { id: 'notifications', labelKey: 'notifications', icon: Bell, group: 'Workspace' },
  { id: 'projects', labelKey: 'projects', icon: FolderKanban, group: 'Workspace', permission: 'projects.view' },
  { id: 'site_measurements', labelKey: 'site_measurements', icon: Ruler, group: 'Estimation & BOQ', permission: 'boq.view' },
  { id: 'create_boq', labelKey: 'create_boq', icon: FilePlus2, group: 'Estimation & BOQ', permission: 'boq.view' },
  { id: 'all_boqs', labelKey: 'all_boqs', icon: Files, group: 'Estimation & BOQ', permission: 'boq.view' },
  { id: 'boq_templates', labelKey: 'boq_templates', icon: Layers, group: 'Estimation & BOQ', permission: 'boq.view' },
  { id: 'quotations', labelKey: 'quotations', icon: FileText, group: 'Estimation & BOQ', permission: 'quotations.view' },
  { id: 'variation_orders', labelKey: 'variation_orders', icon: GitBranch, group: 'Estimation & BOQ', permission: 'projects.view' },
  { id: 'purchase_orders', labelKey: 'purchase_orders', icon: ShoppingCart, group: 'Estimation & BOQ', permission: 'projects.view' },
  { id: 'project_documents', labelKey: 'project_documents', icon: FolderOpen, group: 'Estimation & BOQ', permission: 'projects.view' },
  { id: 'material_library', labelKey: 'material_library', icon: Boxes, group: 'Estimation & BOQ', permission: 'materials.view' },
  { id: 'rate_library', labelKey: 'rate_library', icon: BadgeDollarSign, group: 'Estimation & BOQ', permission: 'materials.view' },
  { id: 'clients', labelKey: 'clients', icon: Users, group: 'Directories', permission: 'projects.view' },
  { id: 'suppliers', labelKey: 'suppliers', icon: Truck, group: 'Directories', permission: 'materials.view' },
  { id: 'contractors', labelKey: 'contractors', icon: HardHat, group: 'Directories', permission: 'projects.view' },
  { id: 'project_expenses', labelKey: 'project_expenses', icon: Receipt, group: 'Financials & Ledger', permission: 'expenses.view' },
  { id: 'company_ledger', labelKey: 'company_ledger', icon: BookOpen, group: 'Financials & Ledger', permission: 'ledger.view' },
  { id: 'project_ledger', labelKey: 'project_ledger', icon: BookOpen, group: 'Financials & Ledger', permission: 'ledger.view' },
  { id: 'cash_book', labelKey: 'cash_book', icon: Wallet, group: 'Financials & Ledger', permission: 'ledger.view' },
  { id: 'bank_book', labelKey: 'bank_book', icon: Landmark, group: 'Financials & Ledger', permission: 'ledger.view' },
  { id: 'accounts_receivable', labelKey: 'accounts_receivable', icon: ArrowDownCircle, group: 'Financials & Ledger', permission: 'invoices.view' },
  { id: 'accounts_payable', labelKey: 'accounts_payable', icon: ArrowUpCircle, group: 'Financials & Ledger', permission: 'expenses.view' },
  { id: 'invoices', labelKey: 'invoices', icon: FileSpreadsheet, group: 'Financials & Ledger', permission: 'invoices.view' },
  { id: 'payments', labelKey: 'payments', icon: CreditCard, group: 'Financials & Ledger', permission: 'invoices.view' },
  { id: 'profit_loss', labelKey: 'profit_loss', icon: TrendingUp, group: 'Financials & Ledger', permission: 'profitability.view' },
  { id: 'financial_statements', labelKey: 'financial_statements', icon: FileCheck2, group: 'Financials & Ledger', permission: 'ledger.view' },
  { id: 'reports', labelKey: 'reports', icon: BarChart3, group: 'Reports & Audit', permission: 'reports.client' },
  { id: 'recent_activities', labelKey: 'recent_activities', icon: Activity, group: 'Reports & Audit' },
  { id: 'history', labelKey: 'history', icon: History, group: 'Reports & Audit' },
  { id: 'audit_logs', labelKey: 'audit_logs', icon: ShieldCheck, group: 'Reports & Audit', permission: 'ledger.view' },
  { id: 'user_management', labelKey: 'user_management', icon: UserCog, group: 'Administration', permission: 'users.manage' },
  { id: 'settings', labelKey: 'settings', icon: Settings, group: 'Administration', permission: 'settings.manage' },
  { id: 'help_support', labelKey: 'help_support', icon: HelpCircle, group: 'Administration' },
];

export default function App() {
  const location = useLocation();
  const routerNavigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [sessionLoading, setSessionLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [company, setCompany] = useState<any>(null);
  const [quickActionSeq, setQuickActionSeq] = useState(0);

  const routeInfo = useMemo(
    () => resolveLocation(location.pathname, location.search),
    [location.pathname, location.search]
  );
  const activePage = routeInfo.activePage;
  const selectedProjectId = routeInfo.projectId || null;
  const selectedBoqId = routeInfo.boqId;
  const createKey = `${location.key}:${quickActionSeq}`;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [lang, setLang] = useState<Lang>('en');

  const [calcOpen, setCalcOpen] = useState(false);
  const [pendingCalcTransfer, setPendingCalcTransfer] = useState<CalculatorTransferPayload | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchData, setSearchData] = useState<{ projects: any[]; boqs: any[]; clients: any[] }>({
    projects: [],
    boqs: [],
    clients: [],
  });
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showQuickCreate, setShowQuickCreate] = useState(false);

  const loadWorkspaceMeta = async (opts?: { refreshIdentity?: boolean }) => {
    const refreshIdentity = opts?.refreshIdentity ?? false;
    try {
      const [me, hist, projs, boqs, clis] = await Promise.all([
        refreshIdentity ? apiFetch('/api/auth/me') : Promise.resolve(null),
        apiFetch('/api/history').catch(() => ({ notifications: [] })),
        apiFetch('/api/projects').catch(() => []),
        apiFetch('/api/boqs').catch(() => []),
        apiFetch('/api/clients').catch(() => []),
      ]);
      if (me) {
        setUser(me.user);
        setCompany(me.company);
      }
      setNotifications(hist.notifications || []);
      setSearchData({ projects: projs, boqs, clients: clis });
    } catch {
      if (refreshIdentity) {
        clearSessionContext();
        setUser(null);
      }
    }
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const init = async () => {
      try {
        const session = await apiFetch('/api/auth/session');
        if (session?.authenticated) {
          setSessionContext({
            csrfToken: session.csrfToken,
            companyId: session.company?.id,
          });
          setUser(session.user);
          setCompany(session.company);
          await loadWorkspaceMeta({ refreshIdentity: false });
          return;
        }
        clearSessionContext();
        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1') {
          const cfg = await apiFetch('/api/auth/config').catch(() => ({ demoModeEnabled: false }));
          if (cfg?.demoModeEnabled) {
            const demo = await apiFetch('/api/auth/demo-session', {
              method: 'POST',
              body: JSON.stringify({ roleCode: 'owner' }),
            });
            setSessionContext({
              csrfToken: demo.csrfToken,
              companyId: demo.company?.id,
              persistCompany: true,
            });
            setUser(demo.user);
            setCompany(demo.company);
            await loadWorkspaceMeta({ refreshIdentity: false });
          }
        }
      } catch {
        clearSessionContext();
        setUser(null);
      } finally {
        setSessionLoading(false);
      }
    };
    init();
  }, []);

  const handleAuthenticated = async (payload: any) => {
    setSessionContext({
      csrfToken: payload.csrfToken,
      companyId: payload.company?.id || payload.companyId,
    });
    setUser(payload.user);
    if (payload.company) setCompany(payload.company);
    await loadWorkspaceMeta({ refreshIdentity: false });
    const isAuthRoute = ['/', '/login', '/register', '/reset-password'].includes(location.pathname);
    if (isAuthRoute) {
      routerNavigate('/dashboard', { replace: true });
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearSessionContext();
    setUser(null);
    setCompany(null);
    routerNavigate('/login', { replace: true });
  };

  useEffect(() => {
    setMobileNavOpen(false);
    setShowQuickCreate(false);
    setShowNotifs(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!sessionLoading && user) {
      const cleanPath = location.pathname.replace(/\/+$/, '') || '/';
      if (cleanPath === '/' || cleanPath === '/login' || cleanPath === '/register' || cleanPath === '/reset-password') {
        routerNavigate('/dashboard', { replace: true });
      }
    }
  }, [sessionLoading, user, location.pathname, routerNavigate]);

  const navigate = (page: string, params?: any) => {
    if (page === 'quick_calculator') {
      setCalcOpen(true);
      setMobileNavOpen(false);
      return;
    }
    const targetUrl = buildRoute(page, params);
    if (params?.new) {
      setQuickActionSeq((n) => n + 1);
    }
    routerNavigate(targetUrl);
    setMobileNavOpen(false);
    setShowQuickCreate(false);
    setSearchQuery('');
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ kind: string; title: string; sub: string; page: string; params?: any }> = [];
    for (const p of searchData.projects) {
      if (p.name?.toLowerCase().includes(q) || p.projectCode?.toLowerCase().includes(q)) {
        results.push({ kind: 'Project', title: p.name, sub: p.projectCode, page: 'projects', params: { projectId: p.id } });
      }
    }
    for (const b of searchData.boqs) {
      if (b.title?.toLowerCase().includes(q) || b.boqCode?.toLowerCase().includes(q)) {
        results.push({ kind: 'BOQ', title: b.title, sub: `${b.boqCode} · ${b.projectName}`, page: 'create_boq', params: { boqId: b.id } });
      }
    }
    for (const c of searchData.clients) {
      if (c.name?.toLowerCase().includes(q)) {
        results.push({ kind: 'Client', title: c.name, sub: c.phone || c.city, page: 'clients' });
      }
    }
    return results.slice(0, 8);
  }, [searchQuery, searchData]);

  const visibleNavItems = useMemo(() => {
    if (!user) return [];
    return NAV_ITEMS.filter((item) => !item.permission || hasPermission(user.permissions, item.permission, user.roleCode));
  }, [user]);

  const groupedNav = useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const item of visibleNavItems) {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group)!.push(item);
    }
    return Array.from(map.entries());
  }, [visibleNavItems]);

  if (sessionLoading) {
    return <WorkspaceShellSkeleton />;
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 z-40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Collapsible Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen bg-[#0F172A] text-slate-200 flex flex-col border-r border-slate-800 transition-all duration-200 print:hidden ${
          sidebarCollapsed ? 'w-[70px]' : 'w-64'
        } ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-slate-800 shrink-0">
          <Link to="/dashboard" className="min-w-0">
            <BoqWizLogo size={30} showWordmark={!sidebarCollapsed} lightText />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="sidebar-scroll flex-1 overflow-y-auto overscroll-contain py-3 px-2 space-y-4">
          {groupedNav.map(([group, items]) => (
            <div key={group}>
              {!sidebarCollapsed && (
                <div className="px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {group}
                </div>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    activePage === item.id ||
                    (item.id === 'projects' && activePage === 'project_workspace');
                  const itemClass = `w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                    isActive
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`;

                  if (item.id === 'quick_calculator') {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setCalcOpen(true);
                          setMobileNavOpen(false);
                        }}
                        title={t(lang, item.labelKey)}
                        className={itemClass}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{t(lang, item.labelKey)}</span>}
                      </button>
                    );
                  }

                  return (
                    <Link
                      key={item.id}
                      to={buildRoute(item.id)}
                      onClick={() => {
                        setMobileNavOpen(false);
                        setShowQuickCreate(false);
                      }}
                      title={t(lang, item.labelKey)}
                      className={itemClass}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!sidebarCollapsed && <span className="truncate">{t(lang, item.labelKey)}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {!sidebarCollapsed && (
          <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400 shrink-0">
            <div className="font-semibold text-slate-200 truncate">{company?.name || 'BOQ WIZ Studio'}</div>
            <div className="truncate">{user.roleName} · Asia/Dhaka</div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects, BOQ codes, clients..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800">
                  {searchResults.map((r, i) => (
                    <Link
                      key={i}
                      to={buildRoute(r.page, r.params)}
                      onClick={() => setSearchQuery('')}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                    >
                      <span className="font-medium">{r.title}</span>
                      <span className="text-[11px] text-slate-400">
                        {r.kind} · {r.sub}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCalcOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981]/20 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t(lang, 'quick_calculator')}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowQuickCreate(!showQuickCreate)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Quick Create</span>
              </button>
              {showQuickCreate && (
                <div className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1 z-50 text-xs">
                  <Link
                    to="/projects/new"
                    onClick={() => {
                      setShowQuickCreate(false);
                      setMobileNavOpen(false);
                      setQuickActionSeq((n) => n + 1);
                    }}
                    className="block w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    + New Project
                  </Link>
                  <Link
                    to="/boqs/new"
                    onClick={() => {
                      setShowQuickCreate(false);
                      setMobileNavOpen(false);
                      setQuickActionSeq((n) => n + 1);
                    }}
                    className="block w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    + New BOQ Schedule
                  </Link>
                  <Link
                    to="/quotations/new"
                    onClick={() => {
                      setShowQuickCreate(false);
                      setMobileNavOpen(false);
                      setQuickActionSeq((n) => n + 1);
                    }}
                    className="block w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    + Client Quotation
                  </Link>
                  <Link
                    to="/expenses/new"
                    onClick={() => {
                      setShowQuickCreate(false);
                      setMobileNavOpen(false);
                      setQuickActionSeq((n) => n + 1);
                    }}
                    className="block w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    + Record Expense
                  </Link>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {lang === 'en' ? 'বাংলা' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              aria-label="Toggle dark mode"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifs(!showNotifs)}
                className="relative p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-1.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-2 z-50 text-xs space-y-1">
                  <div className="px-2 py-1 font-semibold border-b border-slate-100 dark:border-slate-800">
                    Notifications ({notifications.length})
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-3 text-center text-slate-400">No unread alerts</div>
                  ) : (
                    notifications.slice(0, 5).map((n) => (
                      <Link
                        key={n.id}
                        to={buildRoute(n.linkUrl || 'notifications')}
                        onClick={async () => {
                          setShowNotifs(false);
                          await apiFetch(`/api/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
                          setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
                        }}
                        className={`block p-2 rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 ${
                          n.isRead ? 'opacity-60' : 'font-medium'
                        }`}
                      >
                        <div>{n.title}</div>
                        <div className="text-[11px] text-slate-400">{n.message}</div>
                      </Link>
                    ))
                  )}
                  <Link
                    to="/notifications"
                    onClick={() => setShowNotifs(false)}
                    className="block text-center py-1.5 mt-1 border-t border-slate-100 dark:border-slate-800 text-[#2563EB] font-semibold hover:underline"
                  >
                    View All Notifications
                  </Link>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-600 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Workspace View Router */}
        <main className="flex-1 p-4 md:p-6 max-w-[1600px] w-full mx-auto">
          <Suspense fallback={<DetailWorkspaceSkeleton />}>
          {activePage === 'dashboard' && <DashboardView lang={lang} onNavigate={navigate} />}
          {activePage === 'recents' && <RecentsView onNavigate={navigate} />}
          {activePage === 'notifications' && <NotificationsView onNavigate={navigate} />}
          {(activePage === 'projects' || activePage === 'project_workspace') && (
            <ProjectsView
              selectedProjectId={selectedProjectId}
              openCreate={routeInfo.isNew}
              createKey={createKey}
              onSelectProject={(id) => routerNavigate(id ? buildRoute('project_workspace', { projectId: id }) : '/projects')}
              onOpenBoq={(boqId) => routerNavigate(buildRoute('create_boq', { boqId }))}
              onCloseCreate={() => routerNavigate('/projects', { replace: true })}
            />
          )}
          {activePage === 'site_measurements' && (
            <SiteMeasurementsView openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'all_boqs' && (
            <AllBoqsView
              onOpenBoq={(boqId) => routerNavigate(buildRoute('create_boq', { boqId }))}
              onCreateNew={() => {
                setQuickActionSeq((n) => n + 1);
                routerNavigate('/boqs/new');
              }}
            />
          )}
          {activePage === 'boq_templates' && (
            <BoqTemplatesView onNavigate={navigate} openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'create_boq' && (
            <BoqEditorView
              companyName={company?.name || 'BOQ WIZ'}
              initialBoqId={selectedBoqId}
              openNewModal={routeInfo.isNew}
              createKey={createKey}
              initialProjectId={searchParams.get('projectId') || undefined}
              initialVersionId={searchParams.get('versionId') || undefined}
              pendingCalcTransfer={pendingCalcTransfer}
              onClearTransfer={() => setPendingCalcTransfer(null)}
              onNavigate={navigate}
              onSelectBoqId={(boqId) => routerNavigate(buildRoute('create_boq', { boqId }))}
              onCloseNewModal={(fallbackBoqId) =>
                routerNavigate(
                  fallbackBoqId ? buildRoute('create_boq', { boqId: fallbackBoqId }) : '/boq-editor',
                  { replace: true }
                )
              }
            />
          )}
          {activePage === 'quotations' && (
            <QuotationsView
              company={company}
              canExposeCost={hasPermission(user.permissions, 'quotations.expose_cost', user.roleCode)}
              openCreate={routeInfo.isNew}
              createKey={createKey}
              initialQuotationId={routeInfo.quotationId}
              initialProjectId={searchParams.get('projectId') || undefined}
              onCloseCreate={() => routerNavigate('/quotations', { replace: true })}
            />
          )}
          {activePage === 'variation_orders' && (
            <VariationsView openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'purchase_orders' && (
            <PurchaseOrdersView openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'project_documents' && (
            <DocumentsView openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'material_library' && (
            <MaterialsLibraryView mode="materials" openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'rate_library' && (
            <MaterialsLibraryView mode="rates" openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'clients' && (
            <DirectoryView entity="clients" openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'suppliers' && (
            <DirectoryView entity="suppliers" openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'contractors' && (
            <DirectoryView entity="contractors" openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'project_expenses' && (
            <ExpensesView
              onNavigate={navigate}
              openCreate={routeInfo.isNew}
              createKey={createKey}
              initialProjectId={searchParams.get('projectId') || undefined}
              onCloseCreate={() => routerNavigate('/expenses', { replace: true })}
            />
          )}
          {activePage === 'company_ledger' && (
            <LedgerView mode="company" openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'project_ledger' && <LedgerView mode="project" />}
          {activePage === 'cash_book' && <LedgerView mode="cash" />}
          {activePage === 'bank_book' && <LedgerView mode="bank" />}
          {activePage === 'accounts_receivable' && (
            <InvoicesView mode="receivable" openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'accounts_payable' && <PayablesView />}
          {activePage === 'invoices' && (
            <InvoicesView mode="invoices" openCreate={routeInfo.isNew} createKey={createKey} />
          )}
          {activePage === 'payments' && <PaymentsView openCreate={routeInfo.isNew} createKey={createKey} />}
          {activePage === 'profit_loss' && <ProfitLossView />}
          {activePage === 'financial_statements' && <FinancialStatementsView />}
          {activePage === 'reports' && (
            <ReportsView company={company} permissions={user.permissions || []} roleCode={user.roleCode} />
          )}
          {activePage === 'recent_activities' && <HistoryView mode="recent" />}
          {activePage === 'history' && <HistoryView mode="history" />}
          {activePage === 'audit_logs' && <HistoryView mode="audit" />}
          {activePage === 'user_management' && <UsersView currentUser={user} />}
          {activePage === 'settings' && <SettingsView onUpdated={() => loadWorkspaceMeta({ refreshIdentity: true })} />}
          {activePage === 'help_support' && <HelpView />}
          </Suspense>
        </main>
      </div>

      {calcOpen && (
        <Suspense fallback={null}>
          <QuickCalculatorModal
            isOpen={calcOpen}
            onClose={() => setCalcOpen(false)}
            onTransferToBoq={(payload) => {
              setPendingCalcTransfer(payload);
              setCalcOpen(false);
              routerNavigate(selectedBoqId ? buildRoute('create_boq', { boqId: selectedBoqId }) : '/boq-editor');
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
