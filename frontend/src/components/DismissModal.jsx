import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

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
      setError('A dismissal reason is required for the audit log.');
      return;
    }
    setError('');
    onConfirm(finding, reason.trim(), reviewer.trim() || 'PV Reviewer (Demo)');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#18181B] w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-white/10 shadow-2xl">
        <div className="px-5 py-4 border-b border-white/10 bg-[#111114] flex items-center justify-between">
          <div>
            <h3 className="text-[14px] font-semibold text-[#FAFAFA]">
              Dismiss finding
            </h3>
            <p className="text-[11px] text-[#71717A] mt-0.5 font-mono">
              {finding.finding_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/[0.08] rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-5 space-y-4">
            <p className="text-[12.5px] text-[#A1A1AA] leading-relaxed">
              Dismissing{' '}
              <span className="font-semibold text-[#FAFAFA]">
                {finding.rule_id} · {finding.rule_name}
              </span>{' '}
              permanently logs your rationale. Source case data remains untouched.
            </p>

            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#71717A] mb-2">
                Quick-fill rationale
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REASONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setReason(preset);
                      setError('');
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-orange-500/15 text-[#D4D4D8] hover:text-[#F97316] border border-white/10 hover:border-orange-500/30 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="dismiss-reason"
                className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#A1A1AA] mb-1.5"
              >
                Dismissal Reason <span className="text-[#F43F5E]">*</span>
              </label>
              <textarea
                id="dismiss-reason"
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error && e.target.value.trim()) setError('');
                }}
                placeholder="Document the clinical or source-verification rationale…"
                className="w-full rounded-lg bg-[#09090B] border border-white/10 px-3 py-2 text-[13px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#F97316]/70 focus:ring-2 focus:ring-[#F97316]/20"
              />
              {error && (
                <p className="mt-1.5 text-[12px] text-[#F43F5E] font-medium">
                  {error}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="dismiss-reviewer"
                className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#A1A1AA] mb-1.5"
              >
                Reviewer
              </label>
              <input
                id="dismiss-reviewer"
                type="text"
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
                className="w-full rounded-lg bg-[#09090B] border border-white/10 px-3 py-2 text-[13px] text-[#FAFAFA] focus:outline-none focus:border-[#F97316]/70 focus:ring-2 focus:ring-[#F97316]/20"
              />
            </div>
          </div>

          <div className="px-4 sm:px-5 py-3.5 bg-[#111114] border-t border-white/10 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-3.5 text-[12px] font-medium text-[#D4D4D8] hover:text-[#FAFAFA] bg-[#18181B] hover:bg-[#222227] border border-white/10 rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-4 text-[12px] font-semibold text-white bg-[#F43F5E] hover:bg-rose-500 rounded-lg shadow-glow-rose transition disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
            >
              {busy ? 'Recording…' : 'Confirm Dismissal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
