import { useState, useEffect } from 'react';
import { X, AlertCircle } from 'lucide-react';

const QUICK_REASONS = [
  'OCR misread confirmed against original scan',
  'Already captured under existing MedDRA term',
  'Confirmed outpatient / non-qualifying stay',
  'Alternate date reflects prodrome, not primary onset',
];

export default function DismissModal({ finding, onClose, onConfirm, busy }) {
  const [reason, setReason] = useState('');
  const [reviewer, setReviewer] = useState('PV Reviewer (Demo)');
  const [error, setError] = useState('');

  useEffect(() => {
    setReason('');
    setError('');
  }, [finding]);

  if (!finding) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('A dismissal reason is strictly required for the audit log.');
      return;
    }
    setError('');
    onConfirm(finding, reason.trim(), reviewer.trim() || 'PV Reviewer (Demo)');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-lg rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 bg-navy-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">Dismiss Finding — Reason Required</h3>
            <p className="text-xs text-slate-300 font-mono mt-0.5">{finding.finding_id}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
            Dismissing <strong className="text-navy-900">{finding.rule_id}: {finding.rule_name}</strong>{' '}
            will record your justification permanently in the append-only audit log. Source case data is never modified.
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Quick-fill rationale
            </label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setReason(preset);
                    setError('');
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-accent-50 hover:text-accent-700 hover:border-accent-200 border border-slate-200 text-slate-700 transition"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="dismiss-reason" className="block text-xs font-semibold text-slate-700 mb-1">
              Dismissal Reason <span className="text-red-600">*</span>
            </label>
            <textarea
              id="dismiss-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error && e.target.value.trim()) setError('');
              }}
              placeholder="Document the clinical or source-verification reason for dismissing this finding..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
            />
            {error && (
              <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                {error}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="dismiss-reviewer" className="block text-xs font-semibold text-slate-700 mb-1">
              Reviewer Name / Role
            </label>
            <input
              id="dismiss-reviewer"
              type="text"
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm disabled:opacity-50"
            >
              {busy ? 'Recording…' : 'Confirm Dismissal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
