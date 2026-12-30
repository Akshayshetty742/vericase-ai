import { X, FileText, AlertTriangle } from 'lucide-react';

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
      <mark className="bg-amber-200/80 text-slate-900 px-0.5 rounded font-medium">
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-3xl max-h-[85vh] rounded-xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-navy-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-accent-500" />
            <div>
              <h3 className="text-sm font-bold">
                Versioned Source Documents — {caseItem.case_id}
              </h3>
              <p className="text-xs text-slate-300">
                Read-only source passages with OCR confidence scores
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 bg-slate-50">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Structured Case Narrative (Read-only)
            </div>
            <p className="text-sm text-slate-800 leading-relaxed">{caseItem.narrative}</p>
          </div>

          {caseItem.passages.map((p) => {
            const isFocused = p.passage_id === focusPassageId;
            const ocrPct = Math.round(p.ocr_confidence * 100);
            const lowOcr = p.ocr_confidence < 0.8;

            return (
              <div
                key={p.passage_id}
                className={`bg-white rounded-lg p-4 border transition ${
                  isFocused
                    ? 'border-accent-500 ring-2 ring-accent-500/20 shadow-md'
                    : 'border-slate-200 shadow-sm'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center flex-wrap gap-2 text-xs">
                    <span className="font-mono font-bold text-white bg-navy-900 px-2 py-0.5 rounded">
                      {p.passage_id}
                    </span>
                    <span className="font-semibold text-navy-900">{p.doc_name}</span>
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                      {p.version}
                    </span>
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                      p{p.page} para {p.paragraph}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                      lowOcr
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {lowOcr && <AlertTriangle className="w-3 h-3" />}
                    OCR {ocrPct}%{lowOcr ? ' (LOW)' : ''}
                  </span>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed bg-slate-50 border border-slate-100 rounded p-3">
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
