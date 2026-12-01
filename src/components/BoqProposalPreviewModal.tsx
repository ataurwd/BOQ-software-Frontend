import React from 'react';
import { Printer, Download, X } from 'lucide-react';
import {
  ArchitecturalBoqDocument,
  ProposalCompanyBrand,
  ProposalLineItem,
  buildProposalHtml,
  downloadArchitecturalProposalPdf,
  printArchitecturalProposal,
} from '../utils/boqProposalPdf';

interface BoqProposalPreviewModalProps {
  doc: ArchitecturalBoqDocument;
  items: ProposalLineItem[];
  company: ProposalCompanyBrand;
  onClose: () => void;
}

export const BoqProposalPreviewModal: React.FC<BoqProposalPreviewModalProps> = ({
  doc,
  items,
  company,
  onClose,
}) => {
  const htmlDoc = React.useMemo(() => buildProposalHtml(doc, items, company), [doc, items, company]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/90 backdrop-blur-sm">
      <div className="bg-[#111827] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 shadow-lg">
        <div className="flex items-center gap-3">
          <span className="font-display font-bold text-sm">
            {doc.boqCode || 'BOQ Draft'} · Architectural Proposal Preview
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold uppercase tracking-wider">
            {doc.status || 'Draft'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => printArchitecturalProposal(doc, items, company)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print BOQ</span>
          </button>
          <button
            type="button"
            onClick={() => downloadArchitecturalProposalPdf(doc, items, company)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-medium"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 md:p-8 flex justify-center bg-slate-200/90 dark:bg-slate-950">
        <div className="w-full max-w-[215mm] bg-white shadow-2xl rounded-sm overflow-hidden min-h-[297mm]">
          <iframe
            title="BOQ Architectural Proposal Preview"
            srcDoc={htmlDoc}
            sandbox=""
            className="w-full h-full min-h-[1150px] border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
};
