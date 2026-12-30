import { CheckCircle2, AlertTriangle, Play, Clock, ShieldCheck } from 'lucide-react';

const SEVERITY_BADGE = {
  HIGH: 'bg-red-100 text-red-800 border-red-200',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
  LOW: 'bg-sky-100 text-sky-800 border-sky-200',
};

const STATUS_META = {
  OPEN: {
    label: 'Open',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: Clock,
  },
  CHECKED: {
    label: 'Checked',
    className: 'bg-navy-900/10 text-navy-900 border-navy-900/20',
    icon: ShieldCheck,
  },
  REVIEWED: {
    label: 'Reviewed',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
};

export default function CaseSidebar({
  cases,
  selectedCaseId,
  onSelectCase,
  onAnalyzeAll,
  analyzingAll,
}) {
  const checkedCount = cases.filter((c) => c.analyzed).length;

  return (
    <aside className="w-full lg:w-80 xl:w-[340px] bg-white border-r border-slate-200 flex flex-col shrink-0">
      <div className="p-4 border-b border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Case Queue
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {checkedCount} of {cases.length} analyzed
            </p>
          </div>
          <button
            type="button"
            onClick={onAnalyzeAll}
            disabled={analyzingAll}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-md bg-accent-500 hover:bg-accent-600 text-white shadow-sm transition disabled:opacity-50"
          >
            <Play className="w-3 h-3 fill-current" />
            {analyzingAll ? 'Analyzing…' : 'Analyze All'}
          </button>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {cases.map((c) => {
          const isSelected = c.case_id === selectedCaseId;
          const statusMeta = STATUS_META[c.review_status] || STATUS_META.OPEN;
          const StatusIcon = statusMeta.icon;
          const isCleanControl = c.analyzed && c.finding_count === 0;

          return (
            <button
              key={c.case_id}
              type="button"
              onClick={() => onSelectCase(c.case_id)}
              className={`w-full text-left px-4 py-3.5 transition relative border-l-4 ${
                isSelected
                  ? 'bg-accent-50/60 border-l-accent-500'
                  : 'bg-white hover:bg-slate-50 border-l-transparent'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-bold text-navy-900">
                  {c.case_id}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${statusMeta.className}`}
                >
                  <StatusIcon className="w-3 h-3" />
                  {statusMeta.label}
                </span>
              </div>

              <p className="text-xs font-medium text-slate-800 mt-1.5 line-clamp-1">
                {c.title}
              </p>

              <p className="text-[11px] text-slate-500 mt-1">
                {c.suspect_drug.name} {c.suspect_drug.dose_value} {c.suspect_drug.dose_unit} ·{' '}
                {c.patient.age}{c.patient.sex[0]} · {c.passages.length} docs
              </p>

              <div className="flex items-center flex-wrap gap-1.5 mt-2.5">
                {!c.analyzed && (
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                    Not yet analyzed
                  </span>
                )}

                {isCleanControl && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200">
                    <CheckCircle2 className="w-3 h-3" />
                    0 Flags · Clean
                  </span>
                )}

                {c.analyzed && c.finding_count > 0 && (
                  <>
                    {c.highest_severity && (
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${SEVERITY_BADGE[c.highest_severity]}`}
                      >
                        <AlertTriangle className="w-3 h-3" />
                        {c.highest_severity}
                      </span>
                    )}
                    <span className="text-[11px] font-medium text-slate-600">
                      {c.finding_count} finding{c.finding_count !== 1 ? 's' : ''}
                      {c.open_finding_count > 0
                        ? ` (${c.open_finding_count} open)`
                        : ' (all decided)'}
                    </span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500 space-y-1">
        <div className="font-semibold text-slate-700">Human-in-the-Loop Policy</div>
        <p className="leading-relaxed">
          Deterministic checks + strict verbatim citation verification. Every finding requires explicit human sign-off.
        </p>
      </div>
    </aside>
  );
}
