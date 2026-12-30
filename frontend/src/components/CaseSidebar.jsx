import { motion } from 'framer-motion';
import { Play, Sparkles } from 'lucide-react';

const SEVERITY_BADGE = {
  HIGH: 'text-[#F43F5E] bg-rose-500/10 border-rose-500/25',
  MEDIUM: 'text-[#F59E0B] bg-amber-500/10 border-amber-500/25',
  LOW: 'text-[#38BDF8] bg-sky-500/10 border-sky-500/25',
};

const ACTIVE_CARD_RING = {
  HIGH: 'border-rose-500/60 shadow-glow-rose',
  MEDIUM: 'border-amber-500/60 shadow-[0_0_20px_-6px_rgba(245,158,11,0.28)]',
  CLEAN: 'border-emerald-500/60 shadow-glow-emerald',
  DEFAULT: 'border-[#F97316]/70 shadow-glow-orange',
};

const FILTER_OPTIONS = ['ALL', 'HIGH', 'MEDIUM', 'CLEAN'];

export default function CaseSidebar({
  cases,
  totalCasesCount,
  selectedCaseId,
  onSelectCase,
  onAnalyzeAll,
  analyzingAll,
  searchQuery,
  severityFilter,
  onFilterChange,
}) {
  const checkedCount = cases.filter((c) => c.analyzed).length;

  return (
    <aside className="w-full lg:w-[280px] bg-[#111114] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col shrink-0">
      <div className="p-4 border-b border-white/10 space-y-3 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Case Queue
            </h2>
            <p className="text-[11px] text-[#71717A] tabular-nums mt-0.5">
              {searchQuery
                ? `${cases.length} of ${totalCasesCount} match`
                : `${checkedCount} of ${totalCasesCount} verified`}
            </p>
          </div>
          <span className="font-mono text-[10px] text-[#71717A] bg-white/[0.04] border border-white/10 rounded px-1.5 py-0.5">
            S1–S10
          </span>
        </div>

        {/* Compact severity filter bar */}
        <div className="grid grid-cols-4 gap-1 bg-[#09090B]/70 border border-white/10 p-1 rounded-lg">
          {FILTER_OPTIONS.map((opt) => {
            const active = severityFilter === opt;
            const label = opt === 'ALL' ? 'All' : opt === 'HIGH' ? 'High' : opt === 'MEDIUM' ? 'Med' : 'Clean';
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onFilterChange(opt)}
                className={`h-6 rounded-md text-[10.5px] font-semibold transition focus:outline-none ${
                  active
                    ? 'bg-[#18181B] text-[#FAFAFA] border border-white/15'
                    : 'text-[#71717A] hover:text-[#D4D4D8] border border-transparent'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onAnalyzeAll}
          disabled={analyzingAll}
          className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-lg text-[12px] font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-glow-orange transition disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/60"
        >
          {analyzingAll ? (
            <>
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              Running Verification…
            </>
          ) : (
            <>
              <Play className="w-3 h-3 fill-current" />
              Analyze All Cases
            </>
          )}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {cases.length === 0 ? (
          <div className="py-10 px-3 text-center text-[12px] text-[#71717A]">
            No cases match &ldquo;{searchQuery}&rdquo;
          </div>
        ) : (
          cases.map((c) => {
            const isSelected = c.case_id === selectedCaseId;
            const isCleanControl = c.analyzed && c.finding_count === 0;
            const activeClass = isCleanControl
              ? ACTIVE_CARD_RING.CLEAN
              : c.highest_severity
              ? ACTIVE_CARD_RING[c.highest_severity] || ACTIVE_CARD_RING.DEFAULT
              : ACTIVE_CARD_RING.DEFAULT;

            return (
              <button
                key={c.case_id}
                type="button"
                onClick={() => onSelectCase(c.case_id)}
                className="relative w-full text-left p-3.5 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 group"
              >
                {/* Shared-element Framer Motion active highlight frame */}
                {isSelected ? (
                  <motion.span
                    layoutId="activeCaseGlow"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className={`absolute inset-0 rounded-xl bg-[#18181B] border pointer-events-none ${activeClass}`}
                  />
                ) : (
                  <span className="absolute inset-0 rounded-xl bg-[#18181B]/45 border border-white/[0.08] group-hover:bg-[#18181B] group-hover:border-white/20 transition-colors pointer-events-none" />
                )}

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[12px] font-semibold text-[#FAFAFA] tabular-nums">
                        {c.case_id}
                      </span>
                      {c.is_uploaded && (
                        <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-orange-500/15 text-[#F97316] border border-orange-500/30">
                          Up
                        </span>
                      )}
                    </div>

                    {!c.analyzed ? (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/[0.05] text-[#71717A] border border-white/10">
                        Pending
                      </span>
                    ) : isCleanControl ? (
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full text-[#10B981] bg-emerald-500/10 border border-emerald-500/25">
                        Clean
                      </span>
                    ) : (
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border ${
                          SEVERITY_BADGE[c.highest_severity] || SEVERITY_BADGE.MEDIUM
                        }`}
                      >
                        {c.highest_severity}
                      </span>
                    )}
                  </div>

                  {/* Drug + dose headline */}
                  <div className="mt-2 text-[14px] font-semibold text-[#FAFAFA] leading-snug">
                    {c.suspect_drug.name}{' '}
                    <span className="font-mono text-[12.5px] font-medium text-[#A1A1AA] tabular-nums">
                      {c.suspect_drug.dose_value} {c.suspect_drug.dose_unit}
                    </span>
                  </div>

                  <p className="mt-1 text-[11.5px] text-[#71717A] truncate">
                    {c.coded_events.join(', ')} · {c.patient.age}y {c.patient.sex}
                  </p>

                  <div className="mt-2.5 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-[#A1A1AA]">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          c.review_status === 'REVIEWED'
                            ? 'bg-[#10B981]'
                            : c.review_status === 'CHECKED'
                            ? 'bg-[#F97316]'
                            : 'bg-zinc-600'
                        }`}
                      />
                      {c.review_status === 'REVIEWED'
                        ? 'Reviewed'
                        : c.review_status === 'CHECKED'
                        ? 'Checked'
                        : 'Open'}
                    </span>

                    <span className="font-mono text-[10.5px] text-[#71717A] tabular-nums">
                      {c.analyzed
                        ? `${c.finding_count} flag${c.finding_count !== 1 ? 's' : ''}`
                        : `${c.passages.length} docs`}
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </nav>

      <div className="hidden lg:block px-4 py-3 border-t border-white/10 text-[11px] text-[#71717A] leading-relaxed">
        Zero write-back to source records. Every discrepancy requires explicit human sign-off.
      </div>
    </aside>
  );
}
