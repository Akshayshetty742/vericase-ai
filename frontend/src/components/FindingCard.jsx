import { motion } from 'framer-motion';
import { Check, AlertTriangle, FileSearch, ShieldCheck } from 'lucide-react';
import TiltCard from './TiltCard';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.055, delayChildren: 0.02 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 320, damping: 28 },
  },
};

const SEVERITY_BADGE = {
  HIGH: 'text-[#F43F5E] bg-rose-500/10 border-rose-500/30',
  MEDIUM: 'text-[#F59E0B] bg-amber-500/10 border-amber-500/30',
  LOW: 'text-[#38BDF8] bg-sky-500/10 border-sky-500/30',
};

const DECISION_BANNER_STYLE = {
  ACCEPTED: {
    label: 'Accepted · will correct',
    dot: 'bg-[#10B981]',
    container: 'bg-emerald-500/[0.08] border-emerald-500/30 text-emerald-100',
  },
  DISMISSED: {
    label: 'Dismissed with rationale',
    dot: 'bg-zinc-400',
    container: 'bg-white/[0.04] border-white/15 text-[#FAFAFA]',
  },
  SOURCE_REQUESTED: {
    label: 'Source verification requested',
    dot: 'bg-[#38BDF8]',
    container: 'bg-sky-500/[0.08] border-sky-500/30 text-sky-100',
  },
};

export default function FindingCard({
  finding,
  reverifyKey = 0,
  onAccept,
  onOpenDismiss,
  onRequestSource,
  onFocusPassage,
  busy,
}) {
  const ocrPct = Math.round(finding.evidence.ocr_confidence * 100);
  const lowOcr = finding.evidence.ocr_confidence < 0.8;
  const isAccepted = finding.status === 'ACCEPTED';
  const isDismissed = finding.status === 'DISMISSED';
  const isRequested = finding.status === 'SOURCE_REQUESTED';
  const bannerStyle = DECISION_BANNER_STYLE[finding.status];

  return (
    <div className="space-y-3.5">
      {/* Finding header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-white/[0.08] text-[#FAFAFA] border border-white/10">
            {finding.rule_id}
          </span>
          <h2 className="text-[14px] font-semibold text-[#FAFAFA]">
            {finding.rule_name}
          </h2>
          <span
            className={`text-[10.5px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border ${
              SEVERITY_BADGE[finding.severity] || SEVERITY_BADGE.MEDIUM
            }`}
          >
            {finding.severity}
          </span>
          <span className="inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-[#10B981] border border-emerald-500/20">
            <ShieldCheck className="w-3 h-3" />
            Verbatim Verified
          </span>
        </div>

        <span className="font-mono text-[11px] text-[#71717A]">
          {finding.finding_id} · v{finding.rule_version}
        </span>
      </div>

      {/* Stacked Dark 5-Part Review Cards with staggered spring entrance */}
      <motion.div
        key={`${finding.finding_id}-${reverifyKey}`}
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-3"
      >
        {/* 1. What was found */}
        <motion.article
          variants={cardVariants}
          className="rounded-xl bg-[#18181B] border border-white/10 p-4"
        >
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#F97316] mb-1.5">
            01 · What was found
          </div>
          <p className="text-[15px] font-semibold leading-snug text-[#FAFAFA]">
            {finding.what_was_found}
          </p>

          {finding.comparison && Object.keys(finding.comparison).length > 0 && (
            <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
              {Object.entries(finding.comparison).map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg bg-[#111114] border border-white/[0.08] px-3 py-2"
                >
                  <div className="text-[10px] font-medium uppercase tracking-wider text-[#71717A]">
                    {label}
                  </div>
                  <div className="mt-0.5 font-mono text-[12.5px] font-semibold text-[#FAFAFA] tabular-nums">
                    {value}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.article>

        {/* 2. Why flagged */}
        <motion.article
          variants={cardVariants}
          className="rounded-xl bg-[#18181B] border border-white/10 p-4"
        >
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
            02 · Why flagged
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#D4D4D8]">
            {finding.why_flagged}
          </p>
        </motion.article>

        {/* 3. Where the evidence is — with subtle 3D tilt & spotlight glow */}
        <motion.div variants={cardVariants}>
          <TiltCard
            maxTilt={2.5}
            glowColor="rgba(249, 115, 22, 0.2)"
            className="rounded-xl bg-[#18181B] border border-orange-500/35 p-4"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#F97316]">
                  03 · Where the evidence is
                </div>

                {/* Visual OCR Confidence bar + badge */}
                <div className="flex items-center gap-2.5">
                  <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${ocrPct}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                      className={`h-full rounded-full ${
                        lowOcr ? 'bg-[#F59E0B]' : 'bg-[#10B981]'
                      }`}
                    />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full border tabular-nums ${
                      lowOcr
                        ? 'text-[#F59E0B] bg-amber-500/10 border-amber-500/30'
                        : 'text-[#10B981] bg-emerald-500/10 border-emerald-500/25'
                    }`}
                  >
                    {lowOcr && <AlertTriangle className="w-3 h-3" />}
                    {ocrPct}% OCR{lowOcr ? ' · LOW' : ''}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#A1A1AA]">
                <span className="font-semibold text-[#FAFAFA]">{finding.evidence.doc_name}</span>
                <span className="text-zinc-600">·</span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[#D4D4D8]">
                  {finding.evidence.version}
                </span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[#D4D4D8]">
                  p{finding.evidence.page} para {finding.evidence.paragraph}
                </span>
                <button
                  type="button"
                  onClick={() => onFocusPassage(finding.evidence.passage_id, finding.evidence.quote)}
                  className="font-mono text-[11px] text-[#F97316] hover:text-orange-300 underline decoration-orange-500/40 underline-offset-2 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 rounded"
                >
                  {finding.evidence.passage_id}
                </button>
              </div>

              {/* Highlighted evidence quote block with vertical orange accent bar */}
              <blockquote className="rounded-r-lg border-l-[3px] border-[#F97316] bg-orange-500/[0.07] px-3.5 sm:px-4 py-3 text-[13px] sm:text-[13.5px] leading-relaxed text-[#FAFAFA] break-words">
                &ldquo;{finding.evidence.quote}&rdquo;
              </blockquote>

              {/* Prominent mobile/tablet evidence button (<xl where docked panel is hidden) */}
              <button
                type="button"
                onClick={() => onFocusPassage(finding.evidence.passage_id, finding.evidence.quote)}
                className="xl:hidden w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg text-[12.5px] font-semibold text-[#F97316] bg-orange-500/10 hover:bg-orange-500/15 border border-orange-500/35 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50"
              >
                <FileSearch className="w-4 h-4" />
                View Cited Evidence ({finding.evidence.passage_id})
              </button>
            </div>
          </TiltCard>
        </motion.div>

        {/* 4 & 5 stack vertically on mobile, 2-col on md+ */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <motion.article
            variants={cardVariants}
            className="rounded-xl bg-[#18181B] border border-white/10 p-4"
          >
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#F59E0B] mb-1.5">
              04 · What remains uncertain
            </div>
            <p className="text-[13px] leading-relaxed text-[#D4D4D8]">
              {finding.what_remains_uncertain}
            </p>
          </motion.article>

          <motion.article
            variants={cardVariants}
            className="rounded-xl bg-[#18181B] border border-white/10 p-4"
          >
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#10B981] mb-1.5">
              05 · What needs review
            </div>
            <p className="text-[13px] leading-relaxed text-[#FAFAFA]">
              {finding.what_needs_review}
            </p>
          </motion.article>
        </div>
      </motion.div>

      {/* Single crisp recorded-decision banner directly above action bar */}
      {finding.decision_record && bannerStyle && (
        <div className={`rounded-xl border px-4 py-3 ${bannerStyle.container}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-2 font-semibold uppercase tracking-wider">
              <span className={`w-1.5 h-1.5 rounded-full ${bannerStyle.dot}`} />
              {bannerStyle.label}
            </span>
            <span className="font-mono text-[10.5px] opacity-75 tabular-nums">
              {finding.decision_record.reviewer} ·{' '}
              {new Date(finding.decision_record.decided_at).toLocaleString()}
            </span>
          </div>
          <p className="mt-1 text-[12.5px] opacity-90 leading-snug">
            {finding.decision_record.reason}
          </p>
        </div>
      )}

      {/* Prominent Dark-Mode Decision Bar — stacks cleanly on mobile with 44px tap targets */}
      <div className="rounded-xl bg-[#111114] border border-white/10 p-3.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <span className="text-[11.5px] text-[#71717A]">
          Human-in-the-loop required · Source records stay unmodified
        </span>

        <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={busy || isRequested}
            onClick={() => onRequestSource(finding)}
            className={`w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-[12.5px] sm:text-[12px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 ${
              isRequested
                ? 'bg-sky-500/15 text-[#38BDF8] border border-sky-500/30 cursor-default'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/[0.06] border border-white/10 sm:border-transparent disabled:opacity-50'
            }`}
          >
            {isRequested ? (
              <>
                Source requested
                <Check className="w-3.5 h-3.5" />
              </>
            ) : (
              'Request source'
            )}
          </button>

          <button
            type="button"
            disabled={busy || isDismissed}
            onClick={() => onOpenDismiss(finding)}
            className={`w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-[12.5px] sm:text-[12px] font-medium border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 ${
              isDismissed
                ? 'bg-white/[0.08] text-[#D4D4D8] border-white/20 cursor-default'
                : 'text-[#FAFAFA] bg-[#18181B] hover:bg-[#222227] border-white/15 hover:border-white/25 disabled:opacity-50'
            }`}
          >
            {isDismissed ? (
              <>
                Dismissed
                <Check className="w-3.5 h-3.5" />
              </>
            ) : (
              'Dismiss + reason'
            )}
          </button>

          <button
            type="button"
            disabled={busy || isAccepted}
            onClick={() => onAccept(finding)}
            className={`w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-4 inline-flex items-center justify-center gap-1.5 rounded-lg text-[12.5px] sm:text-[12px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
              isAccepted
                ? 'bg-emerald-500/15 text-[#10B981] border border-emerald-500/35 cursor-default'
                : 'bg-[#10B981] hover:bg-emerald-400 text-[#09090B] shadow-glow-emerald disabled:opacity-50'
            }`}
          >
            {isAccepted ? (
              <>
                Accepted
                <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
              </>
            ) : (
              'Accept: I will correct'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
