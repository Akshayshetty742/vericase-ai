import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, FileText, Play, ShieldCheck, Minimize2 } from 'lucide-react';
import VerificationCore3D from './VerificationCore3D';
import TiltCard from './TiltCard';

export default function CaseSummaryBar({
  caseItem,
  activeFindingId,
  onAnalyze,
  analyzing,
  isScanning,
  onOpenMobileSources,
}) {
  const [graphExpanded, setGraphExpanded] = useState(false);

  const glowBySeverity = !caseItem.analyzed
    ? 'rgba(249, 115, 22, 0.14)'
    : caseItem.finding_count === 0
    ? 'rgba(16, 185, 129, 0.18)'
    : caseItem.highest_severity === 'HIGH'
    ? 'rgba(244, 63, 94, 0.18)'
    : 'rgba(245, 158, 11, 0.18)';

  return (
    <section className="relative rounded-xl bg-[#111114] border border-white/10 p-5 space-y-4 overflow-hidden">
      {/* Subtle verification scanline sweep during Analyze / Re-verify */}
      <AnimatePresence>
        {(analyzing || isScanning) && (
          <motion.div
            key="hero-scanline"
            initial={{ y: '-100%', opacity: 0 }}
            animate={{ y: '420%', opacity: [0, 0.9, 0.9, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.05, ease: 'easeInOut', repeat: analyzing ? Infinity : 0 }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 z-20 bg-gradient-to-b from-transparent via-[#F97316]/20 to-transparent border-b border-[#F97316]/60"
          />
        )}
      </AnimatePresence>

      {/* Hero header row + 3D Verification Orb centerpiece */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 relative z-10">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] font-semibold px-2.5 py-0.5 rounded-md bg-orange-500/15 text-[#F97316] border border-orange-500/30 tabular-nums">
              {caseItem.case_id}
            </span>
            {caseItem.seriousness ? (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-500/10 text-[#F43F5E] border border-rose-500/25">
                Serious · {caseItem.seriousness_criteria.join(', ')}
              </span>
            ) : (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-[#10B981] border border-emerald-500/25">
                Non-Serious
              </span>
            )}
            {caseItem.analyzed && caseItem.verification && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#10B981] bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full font-medium tabular-nums">
                <ShieldCheck className="w-3 h-3" />
                {caseItem.verification.verified_count}/{caseItem.verification.total_candidates} verified
                {caseItem.verification.dropped_count > 0
                  ? ` · ${caseItem.verification.dropped_count} dropped`
                  : ''}
                <span className="font-mono text-[10px] text-emerald-300/80">
                  v{caseItem.verification.rule_version}
                </span>
              </span>
            )}
          </div>

          <h1 className="mt-2.5 text-xl sm:text-2xl font-semibold tracking-tight text-[#FAFAFA] leading-snug break-words">
            {caseItem.title}
          </h1>

          <p className="mt-1 text-[12px] text-[#71717A] tabular-nums">
            Received {caseItem.received_date} · Reporter: {caseItem.reporter} · Indication:{' '}
            {caseItem.suspect_drug.indication}
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAnalyze}
              disabled={analyzing}
              className="h-9 px-4 inline-flex items-center gap-2 rounded-lg text-[12px] font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-glow-orange transition disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/60"
            >
              <Play className="w-3 h-3 fill-current" />
              {analyzing
                ? 'Scanning…'
                : caseItem.analyzed
                ? 'Re-verify Case'
                : 'Analyze Case'}
            </button>

            <button
              type="button"
              onClick={() => setGraphExpanded((prev) => !prev)}
              className={`h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg text-[12px] font-medium border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 ${
                graphExpanded
                  ? 'bg-orange-500/15 text-[#F97316] border-orange-500/40'
                  : 'text-[#D4D4D8] bg-[#18181B] hover:bg-[#222227] border-white/10 hover:border-white/20'
              }`}
            >
              {graphExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5 text-[#F97316]" />}
              {graphExpanded ? 'Collapse 3D Graph' : '3D Evidence Graph'}
            </button>

            <button
              type="button"
              onClick={onOpenMobileSources}
              className="xl:hidden h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg text-[12px] font-medium text-[#FAFAFA] bg-[#18181B] hover:bg-[#222227] border border-white/10 transition"
            >
              <FileText className="w-3.5 h-3.5 text-[#F97316]" />
              Sources ({caseItem.passages.length})
            </button>
          </div>
        </div>

        {/* Compact live 3D Verification Orb in hero banner (md+) */}
        {!graphExpanded && (
          <div
            onClick={() => setGraphExpanded(true)}
            title="Click to expand interactive 3D Evidence Graph"
            className="hidden md:flex flex-col items-center justify-center w-[132px] h-[116px] shrink-0 rounded-xl bg-[#09090B]/70 border border-white/10 hover:border-[#F97316]/45 transition cursor-pointer relative overflow-hidden"
          >
            <VerificationCore3D
              caseItem={caseItem}
              activeFindingId={activeFindingId}
              className="w-[128px] h-[100px]"
            />
            <span className="absolute bottom-1.5 font-mono text-[9px] uppercase tracking-wider text-[#71717A]">
              3D Topology
            </span>
          </div>
        )}
      </div>

      {/* Expandable Interactive 3D Evidence Graph Panel */}
      <AnimatePresence initial={false}>
        {graphExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden relative z-10"
          >
            <div className="rounded-xl bg-[#09090B] border border-white/10 p-3.5 sm:p-4 flex flex-col md:flex-row items-center gap-4">
              <div className="w-full md:flex-1 h-[200px] sm:h-[240px] rounded-lg overflow-hidden">
                <VerificationCore3D
                  caseItem={caseItem}
                  activeFindingId={activeFindingId}
                  expanded
                  className="w-full h-full"
                />
              </div>

              <div className="w-full md:w-64 shrink-0 space-y-3 text-[12px]">
                <div>
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#F97316]">
                    Interactive Citation Topology
                  </div>
                  <p className="mt-1 text-[#A1A1AA] text-[11.5px] leading-relaxed">
                    Drag to rotate the 3D verification lattice. Glowing edges connect the rule engine core directly to cited verbatim source passages.
                  </p>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-white/10 text-[11px] text-[#D4D4D8]">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E]" />
                    <span>High conflict cited passage</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                    <span>Medium discrepancy cited passage</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                    <span>Clean verified control lattice</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#A1A1AA]" />
                    <span>Uncited supporting passage</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 font-mono text-[10.5px] text-[#71717A] tabular-nums space-y-1">
                  <div>
                    {caseItem.passages.length} source node{caseItem.passages.length !== 1 ? 's' : ''} · {caseItem.findings?.length || 0} active link{(caseItem.findings?.length || 0) !== 1 ? 's' : ''}
                  </div>
                  {caseItem.findings?.length > 0 && (
                    <div className="text-[#F97316]">
                      Rules: {Array.from(new Set(caseItem.findings.map((f) => f.rule_id))).join(', ')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4-metric KPI row: 2-col mobile, 4-col desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 relative z-10">
        <TiltCard
          glowColor={glowBySeverity}
          className="rounded-xl bg-[#18181B]/80 backdrop-blur-sm border border-white/10 px-3 py-2.5 sm:px-3.5 sm:py-3"
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Patient
          </div>
          <div className="mt-1 text-[12.5px] sm:text-[13.5px] font-semibold text-[#FAFAFA] tabular-nums break-words">
            {caseItem.patient.initials} · {caseItem.patient.age}y {caseItem.patient.sex}
          </div>
          <div className="text-[11px] text-[#A1A1AA] mt-0.5">
            Country: {caseItem.patient.country}
          </div>
        </TiltCard>

        <TiltCard
          glowColor={glowBySeverity}
          className="rounded-xl bg-[#18181B]/80 backdrop-blur-sm border border-white/10 px-3 py-2.5 sm:px-3.5 sm:py-3"
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Suspect Drug
          </div>
          <div className="mt-1 text-[12.5px] sm:text-[13.5px] font-semibold text-[#FAFAFA] break-words">
            {caseItem.suspect_drug.name}{' '}
            <span className="font-mono text-[#F97316] tabular-nums whitespace-nowrap">
              {caseItem.suspect_drug.dose_value} {caseItem.suspect_drug.dose_unit}
            </span>
          </div>
          <div className="text-[11px] text-[#A1A1AA] mt-0.5 break-words">
            {caseItem.suspect_drug.route} · {caseItem.suspect_drug.frequency}
          </div>
        </TiltCard>

        <TiltCard
          glowColor={glowBySeverity}
          className="rounded-xl bg-[#18181B]/80 backdrop-blur-sm border border-white/10 px-3 py-2.5 sm:px-3.5 sm:py-3"
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Timeline / TTO
          </div>
          <div className="mt-1 font-mono text-[11px] sm:text-[12px] font-semibold text-[#FAFAFA] tabular-nums flex flex-wrap items-center gap-x-1 gap-y-0.5 leading-snug">
            <span className="whitespace-nowrap">{caseItem.therapy_start_date}</span>
            <span className="text-[#F97316]">→</span>
            <span className="whitespace-nowrap">{caseItem.event_onset_date}</span>
          </div>
          <div className="text-[11px] text-[#A1A1AA] mt-1 tabular-nums">
            Onset: <span className="text-[#FAFAFA] font-medium">{caseItem.time_to_onset_days} days</span>
          </div>
        </TiltCard>

        <TiltCard
          glowColor={glowBySeverity}
          className="rounded-xl bg-[#18181B]/80 backdrop-blur-sm border border-white/10 px-3 py-2.5 sm:px-3.5 sm:py-3"
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Coded Events · Outcome
          </div>
          <div className="mt-1 text-[12.5px] sm:text-[13.5px] font-semibold text-[#FAFAFA] leading-snug break-words">
            {caseItem.coded_events.join(', ')}
          </div>
          <div className="text-[11px] text-[#A1A1AA] mt-0.5">
            Outcome: <span className="text-[#FAFAFA] font-medium">{caseItem.outcome}</span>
          </div>
        </TiltCard>
      </div>
    </section>
  );
}
