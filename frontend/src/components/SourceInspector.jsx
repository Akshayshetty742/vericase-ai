import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FileText } from 'lucide-react';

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

export default function SourceInspector({
  caseItem,
  focusPassageId,
  highlightQuote,
  onSelectPassage,
  isScanning = false,
}) {
  const passageRefs = useRef({});

  useEffect(() => {
    if (focusPassageId && passageRefs.current[focusPassageId]) {
      passageRefs.current[focusPassageId].scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [focusPassageId, caseItem?.case_id]);

  if (!caseItem) return null;

  return (
    <aside className="relative hidden xl:flex xl:w-[380px] flex-col bg-[#111114] border-l border-white/10 shrink-0 min-h-0 overflow-hidden">
      {/* Subtle verification scanline sweep */}
      <AnimatePresence>
        {isScanning && (
          <motion.div
            key="inspector-scanline"
            initial={{ y: '-100%', opacity: 0 }}
            animate={{ y: '900%', opacity: [0, 0.85, 0.85, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.15, ease: 'easeInOut' }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-20 z-20 bg-gradient-to-b from-transparent via-[#F97316]/15 to-transparent border-b border-[#F97316]/50"
          />
        )}
      </AnimatePresence>

      <div className="h-12 px-4 border-b border-white/10 flex items-center justify-between shrink-0 relative z-10">
        <div className="flex items-center gap-2">
          <FileText className="w-3.5 h-3.5 text-[#F97316]" />
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
            Source Inspector
          </h2>
        </div>
        <span className="font-mono text-[10.5px] text-[#71717A] tabular-nums">
          {caseItem.passages.length} docs · RO
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-10 space-y-3">
        {/* Read-only narrative card */}
        <div className="rounded-xl bg-[#18181B]/60 border border-white/[0.08] p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A] mb-1.5">
            Case Narrative
          </div>
          <p className="text-[12px] leading-relaxed text-[#A1A1AA]">
            {caseItem.narrative}
          </p>
        </div>

        {/* Versioned source passages */}
        {caseItem.passages.map((p) => {
          const isFocused = p.passage_id === focusPassageId;
          const ocrPct = Math.round(p.ocr_confidence * 100);
          const lowOcr = p.ocr_confidence < 0.8;

          return (
            <div
              key={p.passage_id}
              ref={(el) => {
                passageRefs.current[p.passage_id] = el;
              }}
              onClick={() => onSelectPassage?.(p.passage_id)}
              className={`rounded-xl p-4 border transition-all cursor-pointer ${
                isFocused
                  ? 'bg-[#18181B] border-[#F97316]/70 shadow-glow-orange'
                  : 'bg-[#18181B]/50 border-white/[0.08] hover:bg-[#18181B] hover:border-white/20'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[#FAFAFA] truncate">
                    {p.doc_name}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1 font-mono text-[10px] text-[#71717A] tabular-nums">
                    <span className={isFocused ? 'text-[#F97316]' : 'text-[#A1A1AA]'}>
                      {p.passage_id}
                    </span>
                    <span>·</span>
                    <span>{p.version}</span>
                    <span>·</span>
                    <span>
                      p{p.page} para {p.paragraph}
                    </span>
                  </div>
                </div>

                <span
                  className={`shrink-0 font-mono text-[10.5px] font-semibold px-2 py-0.5 rounded-full border tabular-nums ${
                    lowOcr
                      ? 'text-[#F59E0B] bg-amber-500/10 border-amber-500/30'
                      : 'text-[#10B981] bg-emerald-500/10 border-emerald-500/20'
                  }`}
                >
                  {ocrPct}%
                </span>
              </div>

              {/* Mini OCR confidence bar */}
              <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden mb-3">
                <div
                  className={`h-full rounded-full ${
                    lowOcr ? 'bg-[#F59E0B]' : 'bg-[#10B981]'
                  }`}
                  style={{ width: `${ocrPct}%` }}
                />
              </div>

              <p className="text-[12.5px] leading-[1.65] text-[#D4D4D8]">
                {renderHighlightedText(p.text, isFocused ? highlightQuote : '')}
              </p>

              {isFocused && highlightQuote && (
                <div className="mt-2.5 pt-2 border-t border-white/[0.08] flex items-center gap-2 text-[10.5px] font-medium text-[#F97316]">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F97316] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F97316] shadow-[0_0_8px_rgba(249,115,22,0.9)]" />
                  </span>
                  <span>Verbatim contradiction cited</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
