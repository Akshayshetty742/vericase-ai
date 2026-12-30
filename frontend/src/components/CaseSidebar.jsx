import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Play, Search, Sparkles, X } from 'lucide-react';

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

function QueueContent({
  user,
  onSignOut,
  cases,
  totalCasesCount,
  selectedCaseId,
  onSelectCase,
  onAnalyzeAll,
  analyzingAll,
  searchQuery,
  onSearchChange,
  severityFilter,
  onFilterChange,
  onCloseMobile,
  isMobileDrawer = false,
}) {
  const checkedCount = cases.filter((c) => c.analyzed).length;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-4 border-b border-white/10 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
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
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-[#71717A] bg-white/[0.04] border border-white/10 rounded px-1.5 py-0.5">
              S1–S10
            </span>
            {isMobileDrawer && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close case queue"
                className="p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/[0.08] rounded-lg transition"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Search input inside drawer on narrow screens (<md) */}
        {isMobileDrawer && (
          <div className="relative md:hidden">
            <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Search cases, drugs, events…"
              className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#09090B] border border-white/10 text-[12.5px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#F97316]/70"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange?.('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#71717A] hover:text-[#FAFAFA]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Compact severity filter bar */}
        <div className="grid grid-cols-4 gap-1 bg-[#09090B]/70 border border-white/10 p-1 rounded-lg">
          {FILTER_OPTIONS.map((opt) => {
            const active = severityFilter === opt;
            const label =
              opt === 'ALL' ? 'All' : opt === 'HIGH' ? 'High' : opt === 'MEDIUM' ? 'Med' : 'Clean';
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onFilterChange(opt)}
                className={`h-7 sm:h-6 rounded-md text-[10.5px] font-semibold transition focus:outline-none ${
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
          onClick={() => {
            onAnalyzeAll();
            if (isMobileDrawer) onCloseMobile?.();
          }}
          disabled={analyzingAll}
          className="w-full h-10 lg:h-9 inline-flex items-center justify-center gap-2 rounded-lg text-[12px] font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-glow-orange transition disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/60"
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

      <nav className="flex-1 overflow-y-auto p-3 space-y-2.5 pb-6">
        {cases.length === 0 ? (
          <div className="py-10 px-3 text-center text-[12px] text-[#71717A]">
            No cases match current filter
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
                onClick={() => {
                  onSelectCase(c.case_id);
                  if (isMobileDrawer) onCloseMobile?.();
                }}
                className="relative w-full text-left p-3.5 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 group"
              >
                {isSelected && !isMobileDrawer ? (
                  <motion.span
                    layoutId="activeCaseGlow"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className={`absolute inset-0 rounded-xl bg-[#18181B] border pointer-events-none ${activeClass}`}
                  />
                ) : isSelected && isMobileDrawer ? (
                  <span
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

      <div className="px-4 py-3 border-t border-white/10 text-[11px] text-[#71717A] leading-relaxed shrink-0 space-y-2.5">
        {isMobileDrawer && user && (
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <div className="min-w-0">
              <div className="text-[12px] font-semibold text-[#FAFAFA] truncate">
                {user.name}
              </div>
              <div className="text-[10.5px] text-[#71717A] truncate">
                {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onCloseMobile?.();
                onSignOut?.();
              }}
              className="h-8 px-2.5 shrink-0 inline-flex items-center gap-1 rounded-lg text-[11px] font-medium text-[#D4D4D8] bg-[#18181B] border border-white/10 hover:border-rose-500/40 hover:text-[#F43F5E]"
            >
              <LogOut className="w-3 h-3" />
              Sign out
            </button>
          </div>
        )}
        <div>Zero write-back to source records. Human always decides.</div>
      </div>
    </div>
  );
}

export default function CaseSidebar(props) {
  const { mobileOpen, onCloseMobile } = props;

  return (
    <>
      {/* Desktop fixed 280px left rail (lg+) */}
      <aside className="hidden lg:flex lg:w-[280px] bg-[#111114] border-r border-white/10 flex-col shrink-0 min-h-0">
        <QueueContent {...props} isMobileDrawer={false} />
      </aside>

      {/* Mobile / Tablet slide-over drawer (<lg) */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-[86vw] max-w-[300px] h-full bg-[#111114] border-r border-white/10 shadow-2xl"
            >
              <QueueContent {...props} isMobileDrawer />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
