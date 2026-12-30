import { useState } from 'react';
import { X, ShieldCheck, AlertTriangle, ScrollText, Filter } from 'lucide-react';

const EVENT_BADGE = {
  CASE_ANALYZED: 'bg-navy-900/10 text-navy-900 border-navy-900/20',
  DECISION_RECORDED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FINDING_DROPPED_BY_VERIFIER: 'bg-amber-50 text-amber-800 border-amber-200',
};

export default function AuditDrawer({ open, onClose, auditData, cases }) {
  const [filterCase, setFilterCase] = useState('ALL');

  if (!open) return null;

  const entries = (auditData?.entries || []).slice().reverse().filter((e) =>
    filterCase === 'ALL' ? true : e.case_id === filterCase
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-navy-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <aside className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-navy-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-navy-800 border border-navy-700 flex items-center justify-center">
              <ScrollText className="w-4 h-4 text-accent-500" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Append-Only Audit Log</h2>
              <p className="text-xs text-slate-300">
                {auditData?.total_entries || 0} immutable records · Hash-chained JSONL
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-navy-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Integrity + Filter Bar */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
              auditData?.chain_valid
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            {auditData?.chain_valid ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" />
            )}
            {auditData?.chain_valid
              ? 'SHA-256 Hash Chain Valid'
              : 'Hash Chain Warning'}
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={filterCase}
              onChange={(e) => setFilterCase(e.target.value)}
              className="text-xs font-medium border border-slate-300 rounded-md px-2.5 py-1 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-accent-500"
            >
              <option value="ALL">All Cases</option>
              {cases.map((c) => (
                <option key={c.case_id} value={c.case_id}>
                  {c.case_id}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Entries List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/40">
          {entries.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">
              No audit events recorded yet. Analyze a case or record a finding decision to see immutable log entries.
            </div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.audit_id}
                className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                        EVENT_BADGE[entry.event_type] || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {entry.event_type.replaceAll('_', ' ')}
                    </span>
                    <span className="font-mono text-xs font-bold text-navy-900">
                      {entry.case_id}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>
                    ID: <code className="text-slate-800">{entry.audit_id}</code>
                  </span>
                  <span>
                    Rules: <code className="text-slate-800">v{entry.rule_version}</code>
                  </span>
                  {entry.finding_id && (
                    <span>
                      Finding: <code className="text-slate-800">{entry.finding_id}</code>
                    </span>
                  )}
                  {entry.decision && (
                    <span>
                      Decision: <strong className="text-navy-900">{entry.decision}</strong>
                    </span>
                  )}
                  {entry.reviewer && (
                    <span>
                      Reviewer: <strong className="text-slate-800">{entry.reviewer}</strong>
                    </span>
                  )}
                </div>

                {entry.passage_ids && entry.passage_ids.length > 0 && (
                  <div className="flex items-center flex-wrap gap-1.5 text-[11px]">
                    <span className="text-slate-500 font-medium">Passages:</span>
                    {entry.passage_ids.map((pid) => (
                      <span
                        key={pid}
                        className="font-mono px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700"
                      >
                        {pid}
                      </span>
                    ))}
                  </div>
                )}

                {entry.reason && (
                  <div className="text-xs text-slate-700 bg-slate-50 border-l-2 border-accent-500 px-3 py-1.5 rounded-r">
                    {entry.reason}
                  </div>
                )}

                <details className="text-[11px] text-slate-500 pt-1">
                  <summary className="cursor-pointer font-medium hover:text-navy-900">
                    Snapshot & SHA-256 hash
                  </summary>
                  <pre className="mt-1.5 p-2.5 rounded bg-slate-900 text-slate-200 overflow-x-auto text-[10px] leading-relaxed">
{JSON.stringify(entry.inputs_snapshot, null, 2)}
                  </pre>
                  <div className="mt-1 font-mono text-[10px] text-slate-400 break-all">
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
