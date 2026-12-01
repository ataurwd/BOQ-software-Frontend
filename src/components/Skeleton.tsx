import React from 'react';

interface ShimmerBarProps {
  className?: string;
  dark?: boolean;
}

export const ShimmerBar: React.FC<ShimmerBarProps> = ({ className = '', dark = false }) => (
  <div
    aria-hidden="true"
    className={`${dark ? 'shimmer-box-dark' : 'shimmer-box'} rounded-md ${className}`}
  />
);

export const DashboardSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" aria-label="Loading dashboard" className="space-y-6">
    {/* Header & Filter Bar */}
    <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-2">
        <ShimmerBar className="h-6 w-56" />
        <ShimmerBar className="h-3.5 w-80 max-w-full" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ShimmerBar className="h-8 w-32 rounded-lg" />
        <ShimmerBar className="h-8 w-28 rounded-lg" />
        <ShimmerBar className="h-8 w-24 rounded-lg" />
        <ShimmerBar className="h-8 w-28 rounded-lg" />
      </div>
    </div>

    {/* KPI Grid */}
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={i}
          className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
        >
          <ShimmerBar className="h-3 w-28" />
          <ShimmerBar className="h-7 w-36" />
          <ShimmerBar className="h-2.5 w-24" />
        </div>
      ))}
    </div>

    {/* Charts Grid */}
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="space-y-1.5">
          <ShimmerBar className="h-4 w-48" />
          <ShimmerBar className="h-3 w-32" />
        </div>
        <div className="h-56 flex items-end gap-3 pt-4 px-2">
          {[55, 80, 42, 92, 66, 74, 48, 86].map((pct, idx) => (
            <div key={idx} className="flex-1 flex items-end gap-1 h-full">
              <div className="shimmer-box flex-1 rounded-t-md" style={{ height: `${pct}%` }} />
              <div className="shimmer-box flex-1 rounded-t-md" style={{ height: `${Math.max(20, pct - 22)}%` }} />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="space-y-1.5">
          <ShimmerBar className="h-4 w-52" />
          <ShimmerBar className="h-3 w-40" />
        </div>
        <div className="h-56 flex items-end gap-4 pt-4 px-3">
          {[70, 88, 60, 45, 76].map((pct, idx) => (
            <div key={idx} className="flex-1 flex flex-col justify-end gap-2 h-full">
              <div className="shimmer-box w-full rounded-t-md" style={{ height: `${pct}%` }} />
              <ShimmerBar className="h-2.5 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

export const WorkspaceShellSkeleton: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading BOQ WIZ workspace"
    className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex"
  >
    {/* Dark Navy Sidebar Skeleton */}
    <aside className="hidden lg:flex w-64 h-screen sticky top-0 bg-[#0F172A] border-r border-slate-800 flex-col shrink-0">
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <ShimmerBar dark className="w-8 h-8 rounded-lg" />
          <ShimmerBar dark className="w-24 h-4" />
        </div>
        <ShimmerBar dark className="w-6 h-6 rounded-md" />
      </div>
      <div className="flex-1 p-3 space-y-5 overflow-hidden">
        {[4, 6, 4, 5].map((count, gIdx) => (
          <div key={gIdx} className="space-y-2">
            <ShimmerBar dark className="h-2.5 w-20 ml-2" />
            {Array.from({ length: count }).map((_, i) => (
              <div key={i} className="flex items-center gap-2.5 px-2.5 py-2">
                <ShimmerBar dark className="w-4 h-4 rounded shrink-0" />
                <ShimmerBar dark className={`h-3.5 ${i % 2 === 0 ? 'w-32' : 'w-24'}`} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="p-3 border-t border-slate-800 flex items-center justify-between gap-2">
        <div className="space-y-1.5 flex-1">
          <ShimmerBar dark className="h-3 w-28" />
          <ShimmerBar dark className="h-2.5 w-20" />
        </div>
        <ShimmerBar dark className="w-7 h-7 rounded-lg" />
      </div>
    </aside>

    {/* Right Header + Workspace Area */}
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between gap-4">
        <ShimmerBar className="h-9 flex-1 max-w-md rounded-lg" />
        <div className="flex items-center gap-2">
          <ShimmerBar className="h-8 w-28 rounded-lg" />
          <ShimmerBar className="h-8 w-28 rounded-lg" />
          <ShimmerBar className="h-8 w-8 rounded-lg" />
          <ShimmerBar className="h-8 w-8 rounded-lg" />
        </div>
      </header>
      <main className="flex-1 p-4 md:p-6 max-w-[1600px] w-full mx-auto">
        <DashboardSkeleton />
      </main>
    </div>
  </div>
);

export const CardGridSkeleton: React.FC<{ cards?: number; showHeader?: boolean }> = ({
  cards = 6,
  showHeader = false,
}) => (
  <div role="status" aria-busy="true" aria-label="Loading cards" className="space-y-4">
    {showHeader && (
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="space-y-2">
          <ShimmerBar className="h-5 w-48" />
          <ShimmerBar className="h-3 w-72 max-w-full" />
        </div>
        <ShimmerBar className="h-9 w-32 rounded-lg" />
      </div>
    )}
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: cards }).map((_, i) => (
        <div
          key={i}
          className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4"
        >
          <div className="flex items-center justify-between">
            <ShimmerBar className="h-3 w-24" />
            <ShimmerBar className="h-5 w-20 rounded-full" />
          </div>
          <div className="space-y-2">
            <ShimmerBar className="h-5 w-3/4" />
            <ShimmerBar className="h-3 w-1/2" />
          </div>
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <ShimmerBar className="h-3.5 w-24" />
            <ShimmerBar className="h-3.5 w-20" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const TableSkeleton: React.FC<{
  rows?: number;
  cols?: number;
  summaryCards?: number;
}> = ({ rows = 6, cols = 6, summaryCards = 0 }) => {
  const colWidths = ['w-20', 'w-36', 'w-28', 'w-24', 'w-20', 'w-28', 'w-16', 'w-24'];
  return (
    <div role="status" aria-busy="true" aria-label="Loading records" className="space-y-4">
      {summaryCards > 0 && (
        <div className={`grid grid-cols-2 md:grid-cols-${Math.min(4, summaryCards)} gap-4`}>
          {Array.from({ length: summaryCards }).map((_, i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <ShimmerBar className="h-3 w-24" />
              <ShimmerBar className="h-6 w-32" />
            </div>
          ))}
        </div>
      )}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex items-center gap-4">
          {Array.from({ length: cols }).map((_, cIdx) => (
            <ShimmerBar key={cIdx} className={`h-3.5 ${colWidths[cIdx % colWidths.length]} flex-1 max-w-[140px]`} />
          ))}
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {Array.from({ length: rows }).map((_, rIdx) => (
            <div key={rIdx} className="px-4 py-3.5 flex items-center gap-4">
              {Array.from({ length: cols }).map((_, cIdx) => (
                <ShimmerBar
                  key={cIdx}
                  className={`h-3.5 flex-1 ${
                    cIdx === 1 ? 'max-w-[200px]' : colWidths[(cIdx + rIdx) % colWidths.length]
                  }`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SpreadsheetSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" aria-label="Loading BOQ sheet" className="space-y-4">
    <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <ShimmerBar className="h-9 w-64 rounded-lg" />
        <ShimmerBar className="h-9 w-36 rounded-lg" />
        <ShimmerBar className="h-9 w-28 rounded-lg" />
      </div>
      <div className="flex items-center gap-2">
        <ShimmerBar className="h-9 w-24 rounded-lg" />
        <ShimmerBar className="h-9 w-24 rounded-lg" />
        <ShimmerBar className="h-9 w-28 rounded-lg" />
      </div>
    </div>
    <TableSkeleton rows={8} cols={8} summaryCards={4} />
  </div>
);

export const DocumentSplitSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" aria-label="Loading document preview" className="grid lg:grid-cols-12 gap-5">
    <div className="lg:col-span-4 space-y-2.5">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <ShimmerBar className="h-3.5 w-28" />
            <ShimmerBar className="h-4 w-16 rounded-full" />
          </div>
          <ShimmerBar className="h-4 w-44" />
          <ShimmerBar className="h-3 w-32" />
        </div>
      ))}
    </div>
    <div className="lg:col-span-8 bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 space-y-6">
      <div className="flex justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-2">
          <ShimmerBar className="h-8 w-8 rounded-lg" />
          <ShimmerBar className="h-5 w-48" />
          <ShimmerBar className="h-3 w-64" />
        </div>
        <div className="space-y-2 flex flex-col items-end">
          <ShimmerBar className="h-5 w-28" />
          <ShimmerBar className="h-3.5 w-36" />
          <ShimmerBar className="h-3 w-40" />
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-4 bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-lg">
        <div className="space-y-2">
          <ShimmerBar className="h-3 w-20" />
          <ShimmerBar className="h-4 w-40" />
          <ShimmerBar className="h-3 w-52" />
        </div>
        <div className="space-y-2 sm:items-end flex flex-col">
          <ShimmerBar className="h-3 w-24" />
          <ShimmerBar className="h-4 w-36" />
          <ShimmerBar className="h-3 w-44" />
        </div>
      </div>
      <TableSkeleton rows={6} cols={5} />
    </div>
  </div>
);

export const DetailWorkspaceSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" aria-label="Loading workspace" className="space-y-5">
    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-2">
        <ShimmerBar className="h-3 w-28" />
        <ShimmerBar className="h-6 w-72" />
        <ShimmerBar className="h-3.5 w-56" />
      </div>
      <div className="flex items-center gap-2">
        <ShimmerBar className="h-8 w-28 rounded-lg" />
        <ShimmerBar className="h-8 w-28 rounded-lg" />
        <ShimmerBar className="h-8 w-32 rounded-lg" />
      </div>
    </div>
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
        >
          <ShimmerBar className="h-3 w-24" />
          <ShimmerBar className="h-6 w-28" />
        </div>
      ))}
    </div>
    <TableSkeleton rows={6} cols={5} />
  </div>
);
