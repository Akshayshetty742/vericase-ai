import { Play, FileText, ShieldCheck, Calendar, Pill, AlertCircle, User } from 'lucide-react';

export default function CaseSummaryBar({ caseItem, onAnalyze, analyzing, onViewSources }) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center flex-wrap gap-2">
            <span className="font-mono text-sm font-bold text-white bg-navy-900 px-2.5 py-0.5 rounded">
              {caseItem.case_id}
            </span>
            <h2 className="text-lg font-bold text-navy-900 truncate">
              {caseItem.title}
            </h2>
            {caseItem.seriousness ? (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                Serious: {caseItem.seriousness_criteria.join(', ')}
              </span>
            ) : (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Non-Serious
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            Received {caseItem.received_date} · Reporter: {caseItem.reporter} · Indication:{' '}
            {caseItem.suspect_drug.indication}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onViewSources}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition"
          >
            <FileText className="w-3.5 h-3.5 text-navy-800" />
            Source Docs ({caseItem.passages.length})
          </button>

          <button
            type="button"
            onClick={onAnalyze}
            disabled={analyzing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg bg-accent-500 hover:bg-accent-600 text-white shadow-sm transition disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {analyzing
              ? 'Running Rules + Verifier…'
              : caseItem.analyzed
              ? 'Re-run Verification'
              : 'Analyze Case'}
          </button>
        </div>
      </div>

      {/* Structured ICSR Snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 bg-slate-50/60">
        <div className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <User className="w-3.5 h-3.5" />
            Patient
          </div>
          <div className="text-sm font-semibold text-slate-900 mt-1">
            {caseItem.patient.initials} · {caseItem.patient.age}y {caseItem.patient.sex} ({caseItem.patient.country})
          </div>
        </div>

        <div className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <Pill className="w-3.5 h-3.5" />
            Suspect Drug
          </div>
          <div className="text-sm font-semibold text-slate-900 mt-1">
            {caseItem.suspect_drug.name} {caseItem.suspect_drug.dose_value}{' '}
            {caseItem.suspect_drug.dose_unit}
          </div>
          <div className="text-[11px] text-slate-500">
            {caseItem.suspect_drug.route} · {caseItem.suspect_drug.frequency}
          </div>
        </div>

        <div className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <Calendar className="w-3.5 h-3.5" />
            Timeline (TTO)
          </div>
          <div className="text-sm font-semibold text-slate-900 mt-1 font-mono">
            {caseItem.therapy_start_date} → {caseItem.event_onset_date}
          </div>
          <div className="text-[11px] text-slate-500">
            Structured TTO: <span className="font-semibold text-slate-700">{caseItem.time_to_onset_days} days</span>
          </div>
        </div>

        <div className="p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <AlertCircle className="w-3.5 h-3.5" />
            Coded Events & Outcome
          </div>
          <div className="flex items-center flex-wrap gap-1 mt-1">
            {caseItem.coded_events.map((ev) => (
              <span
                key={ev}
                className="text-xs font-semibold px-2 py-0.5 rounded bg-navy-900/10 text-navy-900"
              >
                {ev}
              </span>
            ))}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Outcome: <span className="font-semibold text-slate-700">{caseItem.outcome}</span>
          </div>
        </div>
      </div>

      {/* Verifier Summary Strip */}
      {caseItem.analyzed && caseItem.verification && (
        <div className="px-5 py-2.5 bg-navy-900 text-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Strict Verifier: <strong className="text-white">{caseItem.verification.verified_count}</strong> verified of{' '}
              <strong className="text-white">{caseItem.verification.total_candidates}</strong> candidate findings
              {caseItem.verification.dropped_count > 0 && (
                <span className="text-amber-300 font-semibold">
                  {' '}({caseItem.verification.dropped_count} dropped — uncited/non-verbatim)
                </span>
              )}
              {caseItem.verification.dropped_count === 0 && (
                <span className="text-emerald-300"> · 100% verbatim-grounded</span>
              )}
            </span>
          </div>
          <div className="font-mono text-[11px] text-slate-300">
            Rules v{caseItem.verification.rule_version} · Exact Substring Check
          </div>
        </div>
      )}
    </section>
  );
}
