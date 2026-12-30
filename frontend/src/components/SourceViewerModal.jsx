import { X, FileText } from 'lucide-react';

function renderHighlightedText(text, highlightQuote) {
  if (!highlightQuote || !text.includes(highlightQuote)) {
    return text;
  }
  const idx = text.indexOf(highlightQuote);
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + highlightQuote.length);
  const after = text.slice(idx + highlightQuote.length);
  return (
    <>
      {before}
      <mark className="bg-orange-500/25 text-orange-100 px-1 py-0.5 rounded border-b border-[#F97316]">
        {match}
      </mark>
      {after}
    </>
  );
}

export default function SourceViewerModal({
  open,
  onClose,
  caseItem,
  focusPassageId,
  highlightQuote,
}) {
  if (!open || !caseItem) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#111114] w-full h-full sm:h-auto sm:max-w-2xl sm:max-h-[85vh] rounded-none sm:rounded-xl border-0 sm:border border-white/10 shadow-2xl flex flex-col overflow-hidden">
        <div className="h-14 px-5 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-[#F97316]" />
            <span className="text-[14px] font-semibold text-[#FAFAFA]">
              Source Documents
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-orange-500/15 text-[#F97316] border border-orange-500/30">
              {caseItem.case_id}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close source viewer"
            className="p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/[0.08] rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-8 space-y-3">
          <div className="rounded-xl bg-[#18181B]/60 border border-white/[0.08] p-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A] mb-1.5">
              Case Narrative
            </div>
            <p className="text-[12.5px] text-[#A1A1AA] leading-relaxed">
              {caseItem.narrative}
            </p>
          </div>

          {caseItem.passages.map((p) => {
            const isFocused = p.passage_id === focusPassageId;
            const ocrPct = Math.round(p.ocr_confidence * 100);
            const lowOcr = p.ocr_confidence < 0.8;

            return (
              <div
                key={p.passage_id}
                className={`rounded-xl p-4 border ${
                  isFocused
                    ? 'bg-[#18181B] border-[#F97316]/70 shadow-glow-orange'
                    : 'bg-[#18181B]/50 border-white/[0.08]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="text-[13px] font-semibold text-[#FAFAFA]">{p.doc_name}</div>
                    <div className="font-mono text-[10.5px] text-[#71717A] mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                      <span className={isFocused ? 'text-[#F97316]' : 'text-[#A1A1AA]'}>
                        {p.passage_id}
                      </span>
                      <span>·</span>
                      <span>{p.version}</span>
                      <span>·</span>
                      <span>p{p.page} para {p.paragraph}</span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-[10.5px] font-semibold px-2 py-0.5 rounded-full border tabular-nums ${
                      lowOcr
                        ? 'text-[#F59E0B] bg-amber-500/10 border-amber-500/30'
                        : 'text-[#10B981] bg-emerald-500/10 border-emerald-500/20'
                    }`}
                  >
                    {ocrPct}% OCR
                  </span>
                </div>

                <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden mb-3">
                  <div
                    className={`h-full rounded-full ${
                      lowOcr ? 'bg-[#F59E0B]' : 'bg-[#10B981]'
                    }`}
                    style={{ width: `${ocrPct}%` }}
                  />
                </div>

                <p className="text-[13px] text-[#D4D4D8] leading-relaxed">
                  {renderHighlightedText(p.text, isFocused ? highlightQuote : '')}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
