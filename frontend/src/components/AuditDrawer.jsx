import { useState } from 'react';
import { X, ScrollText, ShieldCheck, AlertTriangle } from 'lucide-react';

const EVENT_STYLE = {
  CASE_ANALYZED: 'text-[#F97316] bg-orange-500/10 border-orange-500/25',
  DECISION_RECORDED: 'text-[#10B981] bg-emerald-500/10 border-emerald-500/25',
  FINDING_DROPPED_BY_VERIFIER: 'text-[#F59E0B] bg-amber-500/10 border-amber-500/25',
};

const EVENT_LABEL = {
  CASE_ANALYZED: 'Case Analyzed',
  DECISION_RECORDED: 'Decision Recorded',
  FINDING_DROPPED_BY_VERIFIER: 'Dropped by Verifier',
};

export default function AuditDrawer({ open, onClose, auditData, cases }) {
  const [filterCase, setFilterCase] = useState('ALL');

  if (!open) return null;

  const entries = (auditData?.entries || [])
    .slice()
    .reverse()
    .filter((e) => (filterCase === 'ALL' ? true : e.case_id === filterCase));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <aside className="relative z-10 w-full sm:max-w-2xl bg-[#111114] h-full border-l border-white/10 flex flex-col">
        {/* Header */}
        <div className="h-14 px-5 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ScrollText className="w-4 h-4 text-[#F97316]" />
            <h2 className="text-[14px] font-semibold text-[#FAFAFA]">Audit Log</h2>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[#A1A1AA] tabular-nums">
              {auditData?.total_entries || 0} entries
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit log"
            className="p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/[0.08] rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Integrity + filter bar */}
        <div className="px-5 py-3 border-b border-white/10 bg-[#09090B]/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div
            className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium px-2.5 py-1 rounded-full border ${
              auditData?.chain_valid
                ? 'text-[#10B981] bg-emerald-500/10 border-emerald-500/25'
                : 'text-[#F43F5E] bg-rose-500/10 border-rose-500/25'
            }`}
          >
            {auditData?.chain_valid ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" />
            )}
            {auditData?.chain_valid
              ? 'SHA-256 hash chain verified'
              : 'Hash chain warning'}
          </div>

          <select
            value={filterCase}
            onChange={(e) => setFilterCase(e.target.value)}
            className="h-8 text-[12px] bg-[#18181B] border border-white/10 rounded-lg px-2.5 text-[#FAFAFA] focus:outline-none focus:border-[#F97316]/70 focus:ring-2 focus:ring-[#F97316]/20"
          >
            <option value="ALL">All cases</option>
            {cases.map((c) => (
              <option key={c.case_id} value={c.case_id}>
                {c.case_id}
              </option>
            ))}
          </select>
        </div>

        {/* Entries list */}
        <div className="flex-1 overflow-y-auto p-4 pb-10 space-y-3">
          {entries.length === 0 ? (
            <div className="py-16 text-center text-[13px] text-[#71717A]">
              No audit entries recorded yet.
            </div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.audit_id}
                className="rounded-xl bg-[#18181B] border border-white/10 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                        EVENT_STYLE[entry.event_type] ||
                        'text-[#A1A1AA] bg-white/[0.06] border-white/10'
                      }`}
                    >
                      {EVENT_LABEL[entry.event_type] || entry.event_type}
                    </span>
                    <span className="font-mono text-[12px] font-semibold text-[#FAFAFA] tabular-nums">
                      {entry.case_id}
                    </span>
                    <span className="font-mono text-[10.5px] text-[#71717A]">
                      v{entry.rule_version}
                    </span>
                  </div>

                  <span className="font-mono text-[10.5px] text-[#71717A] tabular-nums">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10.5px] text-[#A1A1AA]">
                  <span>{entry.audit_id}</span>
                  <span className="text-zinc-700">·</span>
                  <span className="text-[#F97316]" title={entry.entry_hash}>
                    sha256:{entry.entry_hash.slice(0, 12)}…
                  </span>
                  {entry.decision && (
                    <>
                      <span className="text-zinc-700">·</span>
                      <span className="text-[#FAFAFA] font-semibold">{entry.decision}</span>
                    </>
                  )}
                  {entry.reviewer && (
                    <>
                      <span className="text-zinc-700">·</span>
                      <span className="font-sans text-[#D4D4D8]">{entry.reviewer}</span>
                    </>
                  )}
                </div>

                {(entry.finding_id || entry.passage_ids?.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono text-[#71717A]">
                    {entry.finding_id && (
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08]">
                        {entry.finding_id}
                      </span>
                    )}
                    {entry.passage_ids?.map((pid) => (
                      <span
                        key={pid}
                        className="px-1.5 py-0.5 rounded bg-orange-500/[0.08] border border-orange-500/20 text-[#F97316]"
                      >
                        {pid}
                      </span>
                    ))}
                  </div>
                )}

                {entry.reason && (
                  <p className="text-[12.5px] text-[#D4D4D8] pl-3 border-l-2 border-[#F97316]/60 leading-relaxed">
                    {entry.reason}
                  </p>
                )}

                <details className="text-[11px] text-[#71717A]">
                  <summary className="cursor-pointer hover:text-[#FAFAFA] select-none transition">
                    Inputs snapshot & full hash
                  </summary>
                  <pre className="mt-2 p-3 rounded-lg bg-[#09090B] border border-white/10 text-[#D4D4D8] overflow-x-auto text-[10.5px] leading-relaxed font-mono">
{JSON.stringify(entry.inputs_snapshot, null, 2)}
                  </pre>
                  <div className="mt-1.5 font-mono text-[10px] text-[#71717A] break-all">
                    prev: {entry.previous_hash}
                    <br />
                    hash: {entry.entry_hash}
                  </div>
                </details>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
