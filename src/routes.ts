import { matchPath } from 'react-router-dom';

export type PageId =
  | 'dashboard'
  | 'quick_calculator'
  | 'recents'
  | 'notifications'
  | 'projects'
  | 'project_workspace'
  | 'site_measurements'
  | 'create_boq'
  | 'all_boqs'
  | 'boq_templates'
  | 'quotations'
  | 'variation_orders'
  | 'purchase_orders'
  | 'project_documents'
  | 'material_library'
  | 'rate_library'
  | 'clients'
  | 'suppliers'
  | 'contractors'
  | 'project_expenses'
  | 'company_ledger'
  | 'project_ledger'
  | 'cash_book'
  | 'bank_book'
  | 'accounts_receivable'
  | 'accounts_payable'
  | 'invoices'
  | 'payments'
  | 'profit_loss'
  | 'financial_statements'
  | 'reports'
  | 'recent_activities'
  | 'history'
  | 'audit_logs'
  | 'user_management'
  | 'settings'
  | 'help_support';

export interface RouteParams {
  projectId?: string | null;
  boqId?: string | null;
  versionId?: string | null;
  quotationId?: string | null;
  tab?: string | null;
  new?: boolean;
  report?: string | null;
  q?: string | null;
}

export const PAGE_PATHS: Record<Exclude<PageId, 'quick_calculator'>, string> = {
  dashboard: '/dashboard',
  recents: '/recents',
  notifications: '/notifications',
  projects: '/projects',
  project_workspace: '/projects',
  site_measurements: '/site-measurements',
  create_boq: '/boq-editor',
  all_boqs: '/boqs',
  boq_templates: '/boq-templates',
  quotations: '/quotations',
  variation_orders: '/variation-orders',
  purchase_orders: '/purchase-orders',
  project_documents: '/project-documents',
  material_library: '/materials',
  rate_library: '/rates',
  clients: '/clients',
  suppliers: '/suppliers',
  contractors: '/contractors',
  project_expenses: '/expenses',
  company_ledger: '/ledger',
  project_ledger: '/project-ledger',
  cash_book: '/cash-book',
  bank_book: '/bank-book',
  accounts_receivable: '/receivables',
  accounts_payable: '/payables',
  invoices: '/invoices',
  payments: '/payments',
  profit_loss: '/profit-loss',
  financial_statements: '/financial-statements',
  reports: '/reports',
  recent_activities: '/activities',
  history: '/history',
  audit_logs: '/audit-logs',
  user_management: '/users',
  settings: '/settings',
  help_support: '/help',
};

const ALIAS_MAP: Record<string, Exclude<PageId, 'quick_calculator'>> = {
  payables: 'accounts_payable',
  receivables: 'accounts_receivable',
  expenses: 'project_expenses',
  expense: 'project_expenses',
  ledger: 'company_ledger',
  boqs: 'all_boqs',
  boq: 'create_boq',
  project: 'projects',
  quotation: 'quotations',
  materials: 'material_library',
  rates: 'rate_library',
  users: 'user_management',
  help: 'help_support',
  activities: 'recent_activities',
  audit: 'audit_logs',
};

function appendQuery(path: string, qs: URLSearchParams): string {
  const str = qs.toString();
  return str ? `${path}?${str}` : path;
}

/** Build an application URL path from a logical page ID, legacy DB route token, or direct path. */
export function buildRoute(target: string, params?: RouteParams): string {
  if (!target) return '/dashboard';
  if (target.startsWith('/')) {
    return target;
  }

  const normalized = target.trim().toLowerCase();
  const mappedId = ALIAS_MAP[target] || ALIAS_MAP[normalized] || (target as PageId);
  const qs = new URLSearchParams();
  if (params?.tab) qs.set('tab', params.tab);
  if (params?.versionId) qs.set('versionId', params.versionId);
  if (params?.report) qs.set('report', params.report);
  if (params?.q) qs.set('q', params.q);

  if (mappedId === 'project_workspace' || (mappedId === 'projects' && params?.projectId)) {
    if (params?.projectId) {
      return appendQuery(`/projects/${encodeURIComponent(params.projectId)}`, qs);
    }
    return params?.new ? appendQuery('/projects/new', qs) : appendQuery('/projects', qs);
  }

  if (mappedId === 'projects') {
    return params?.new ? appendQuery('/projects/new', qs) : appendQuery('/projects', qs);
  }

  if (mappedId === 'create_boq') {
    if (params?.projectId) qs.set('projectId', params.projectId);
    if (params?.new) return appendQuery('/boqs/new', qs);
    if (params?.boqId) return appendQuery(`/boqs/${encodeURIComponent(params.boqId)}`, qs);
    return appendQuery('/boq-editor', qs);
  }

  if (mappedId === 'quotations') {
    if (params?.projectId) qs.set('projectId', params.projectId);
    if (params?.new) return appendQuery('/quotations/new', qs);
    if (params?.quotationId) return appendQuery(`/quotations/${encodeURIComponent(params.quotationId)}`, qs);
    return appendQuery('/quotations', qs);
  }

  if (mappedId === 'project_expenses') {
    if (params?.projectId) qs.set('projectId', params.projectId);
    return params?.new ? appendQuery('/expenses/new', qs) : appendQuery('/expenses', qs);
  }

  if (params?.projectId) qs.set('projectId', params.projectId);
  if (params?.new) qs.set('new', '1');

  const basePath =
    mappedId in PAGE_PATHS
      ? PAGE_PATHS[mappedId as Exclude<PageId, 'quick_calculator'>]
      : '/dashboard';
  return appendQuery(basePath, qs);
}

export interface ResolvedLocation {
  activePage: Exclude<PageId, 'quick_calculator'>;
  projectId?: string;
  boqId?: string;
  quotationId?: string;
  isNew: boolean;
}

const STATIC_PATH_TO_PAGE: Record<string, Exclude<PageId, 'quick_calculator'>> = Object.entries(
  PAGE_PATHS
).reduce((acc, [pageId, path]) => {
  if (pageId !== 'project_workspace') {
    acc[path] = pageId as Exclude<PageId, 'quick_calculator'>;
  }
  return acc;
}, {} as Record<string, Exclude<PageId, 'quick_calculator'>>);

/** Resolve the current browser pathname + search string into active page and URL entity parameters. */
export function resolveLocation(pathname: string, search: string): ResolvedLocation {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const qs = new URLSearchParams(search);
  const newQueryFlag = qs.get('new') === '1' || qs.get('new') === 'true';

  if (cleanPath === '/' || cleanPath === '/dashboard') {
    return { activePage: 'dashboard', isNew: false };
  }
  if (cleanPath === '/projects/new') {
    return { activePage: 'projects', isNew: true };
  }
  const projectMatch = matchPath('/projects/:projectId', cleanPath);
  if (projectMatch?.params.projectId) {
    return {
      activePage: 'project_workspace',
      projectId: decodeURIComponent(projectMatch.params.projectId),
      isNew: false,
    };
  }
  if (cleanPath === '/boqs/new' || cleanPath === '/create-boq') {
    return { activePage: 'create_boq', isNew: true };
  }
  const boqMatch = matchPath('/boqs/:boqId', cleanPath);
  if (boqMatch?.params.boqId) {
    return {
      activePage: 'create_boq',
      boqId: decodeURIComponent(boqMatch.params.boqId),
      isNew: newQueryFlag,
    };
  }
  if (cleanPath === '/quotations/new') {
    return { activePage: 'quotations', isNew: true };
  }
  const quotationMatch = matchPath('/quotations/:quotationId', cleanPath);
  if (quotationMatch?.params.quotationId) {
    return {
      activePage: 'quotations',
      quotationId: decodeURIComponent(quotationMatch.params.quotationId),
      isNew: false,
    };
  }
  if (cleanPath === '/expenses/new') {
    return { activePage: 'project_expenses', isNew: true };
  }

  const staticPage = STATIC_PATH_TO_PAGE[cleanPath];
  if (staticPage) {
    return {
      activePage: staticPage,
      isNew: newQueryFlag,
    };
  }

  return { activePage: 'dashboard', isNew: false };
}
