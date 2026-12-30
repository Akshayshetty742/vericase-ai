import {
  CheckCircle2,
  XCircle,
  FileSearch,
  AlertTriangle,
  Quote,
  HelpCircle,
  ClipboardCheck,
  SearchCheck,
  ShieldCheck,
  Eye,
} from 'lucide-react';

const SEVERITY_STYLE = {
  HIGH: {
    border: 'border-l-red-600',
    badge: 'bg-red-100 text-red-800 border-red-200',
  },
  MEDIUM: {
    border: 'border-l-amber-500',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  LOW: {
    border: 'border-l-sky-500',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
  },
};

const STATUS_STYLE = {
  OPEN: 'bg-slate-100 text-slate-700 border-slate-200',
  ACCEPTED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  DISMISSED: 'bg-slate-200 text-slate-700 border-slate-300',
  SOURCE_REQUESTED: 'bg-blue-100 text-blue-800 border-blue-200',
};

const STATUS_LABEL = {
  OPEN: 'Open',
  ACCEPTED: 'Accepted — Will Correct',
  DISMISSED: 'Dismissed',
  SOURCE_REQUESTED: 'Source Requested',
};

export default function FindingCard({
  finding,
  onAccept,
  onOpenDismiss,
  onRequestSource,
  onInspectPassage,
  busy,
}) {
  const sev = SEVERITY_STYLE[finding.severity] || SEVERITY_STYLE.MEDIUM;
  const ocrPct = Math.round(finding.evidence.ocr_confidence * 100);
  const lowOcr = finding.evidence.ocr_confidence < 0.8;

  return (
    <article
      className={`bg-white border border-slate-200 border-l-4 ${sev.border} rounded-xl shadow-sm overflow-hidden`}
    >
      {/* Card Header */}
      <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center flex-wrap gap-2">
          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-navy-900 text-white">
            {finding.rule_id}
          </span>
          <h3 className="text-sm font-bold text-navy-900">{finding.rule_name}</h3>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${sev.badge}`}
          >
            <AlertTriangle className="w-3 h-3" />
            {finding.severity}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ShieldCheck className="w-3 h-3" />
            Verbatim Verified
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-slate-400">v{finding.rule_version}</span>
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${STATUS_STYLE[finding.status]}`}
          >
            {STATUS_LABEL[finding.status]}
          </span>
        </div>
      </div>

      {/* Comparison Strip */}
      {finding.comparison && Object.keys(finding.comparison).length > 0 && (
        <div className="px-5 py-2.5 bg-white border-b border-slate-100 flex flex-wrap gap-4">
          {Object.entries(finding.comparison).map(([label, value]) => (
            <div key={label} className="text-xs">
              <span className="text-slate-500 font-medium">{label}: </span>
              <span className="font-mono font-semibold text-navy-900">{value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Exact 5-Part Finding Card Body */}
      <div className="p-5 space-y-4">
        {/* Part 1 */}
        <div className="flex gap-3">
          <span className="w-6 h-6 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
            1
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900 flex items-center gap-1.5">
              <SearchCheck className="w-3.5 h-3.5 text-accent-500" />
              What was found
            </h4>
            <p className="text-sm text-slate-800 leading-relaxed mt-1">
              {finding.what_was_found}
            </p>
          </div>
        </div>

        {/* Part 2 */}
        <div className="flex gap-3">
          <span className="w-6 h-6 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
            2
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-accent-500" />
              Why flagged
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed mt-1">
              {finding.why_flagged}
            </p>
          </div>
        </div>

        {/* Part 3 */}
        <div className="flex gap-3">
          <span className="w-6 h-6 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
            3
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900 flex items-center gap-1.5">
                <Quote className="w-3.5 h-3.5 text-accent-500" />
                Where the evidence is
              </h4>
              <button
                type="button"
                onClick={() => onInspectPassage(finding.evidence.passage_id, finding.evidence.quote)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-600 hover:text-accent-700"
              >
                <Eye className="w-3.5 h-3.5" />
                Open in source doc
              </button>
            </div>

            <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
                <span className="font-semibold text-navy-900">
                  {finding.evidence.doc_name}
                </span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                  {finding.evidence.version}
                </span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                  p{finding.evidence.page} para {finding.evidence.paragraph}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  [{finding.evidence.passage_id}]
                </span>
                <span
                  className={`ml-auto inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                    lowOcr
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {lowOcr && <AlertTriangle className="w-3 h-3" />}
                  OCR Confidence: {ocrPct}%{lowOcr ? ' (LOW)' : ''}
                </span>
              </div>

              <blockquote className="text-sm text-slate-900 bg-white border-l-4 border-accent-500 rounded-r px-3.5 py-2.5 shadow-sm font-normal leading-relaxed">
                &ldquo;{finding.evidence.quote}&rdquo;
              </blockquote>
            </div>
          </div>
        </div>

        {/* Part 4 */}
        <div className="flex gap-3">
          <span className="w-6 h-6 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
            4
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
              What remains uncertain
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed mt-1">
              {finding.what_remains_uncertain}
            </p>
          </div>
        </div>

        {/* Part 5 */}
        <div className="flex gap-3">
          <span className="w-6 h-6 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
            5
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900 flex items-center gap-1.5">
              <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" />
              What needs review
            </h4>
            <p className="text-sm text-slate-800 leading-relaxed mt-1">
              {finding.what_needs_review}
            </p>
          </div>
        </div>
      </div>

      {/* Recorded Human Decision Banner */}
      {finding.decision_record && (
        <div className="mx-5 mb-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-navy-900">
              Latest Human Decision: {STATUS_LABEL[finding.status]}
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {finding.decision_record.reviewer} ·{' '}
              {new Date(finding.decision_record.decided_at).toLocaleString()}
            </span>
          </div>
          <p className="text-slate-700 mt-1">
            <span className="font-semibold">Note / Reason:</span> {finding.decision_record.reason}
          </p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] text-slate-500">
          Finding ID: <span className="font-mono">{finding.finding_id}</span>
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onAccept(finding)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Accept: I will correct
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onOpenDismiss(finding)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 shadow-sm transition disabled:opacity-50"
          >
            <XCircle className="w-3.5 h-3.5 text-red-600" />
            Dismiss + reason
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onRequestSource(finding)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white shadow-sm transition disabled:opacity-50"
          >
            <FileSearch className="w-3.5 h-3.5" />
            Request source
          </button>
        </div>
      </div>
    </article>
  );
}
