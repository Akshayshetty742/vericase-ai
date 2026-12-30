import { useState, useRef } from 'react';
import { UploadCloud, X, FileText, AlertCircle } from 'lucide-react';

const SAMPLE_TXT = `Follow-up Letter from GP Clinic (v1)

Patient had been taking amlodipine 5 mg once daily as prescribed prior to hospital admission.

Please verify against the intake dose of 50 mg once daily.`;

export default function UploadDocModal({ open, onClose, onUpload, busy }) {
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  const [drugName, setDrugName] = useState('Amlodipine');
  const [doseValue, setDoseValue] = useState('50');
  const [doseUnit, setDoseUnit] = useState('mg');
  const [frequency, setFrequency] = useState('once daily');
  const [startDate, setStartDate] = useState('2026-04-01');
  const [onsetDate, setOnsetDate] = useState('2026-04-03');
  const [codedEvents, setCodedEvents] = useState('Hypotension');
  const [outcome, setOutcome] = useState('Recovering');

  if (!open) return null;

  const handleFilePick = (picked) => {
    if (!picked) return;
    const ext = picked.name.toLowerCase();
    if (!ext.endsWith('.txt') && !ext.endsWith('.pdf')) {
      setError('Please upload a .txt or .pdf document.');
      return;
    }
    setError('');
    setFile(picked);
  };

  const handleUseSample = () => {
    const sampleFile = new File([SAMPLE_TXT], 'sample_followup_letter.txt', {
      type: 'text/plain',
    });
    setFile(sampleFile);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Select or drop a .txt or .pdf file first.');
      return;
    }
    setError('');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('drug_name', drugName);
    formData.append('dose_value', doseValue);
    formData.append('dose_unit', doseUnit);
    formData.append('frequency', frequency);
    formData.append('therapy_start_date', startDate);
    formData.append('event_onset_date', onsetDate);
    formData.append('coded_events', codedEvents);
    formData.append('outcome', outcome);
    formData.append('seriousness_criteria', 'Hospitalisation');

    try {
      await onUpload(formData);
      setFile(null);
      onClose();
    } catch (err) {
      setError(err.message);
    }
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
              Upload Source Document
            </h3>
            <p className="text-[11px] text-[#71717A] mt-0.5">
              Chunks .txt / .pdf into versioned passages & runs S1–S10 + strict verifier (in-memory only)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload modal"
            className="p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/[0.08] rounded-lg transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-5 space-y-4">
            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFilePick(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-xl border border-dashed p-5 text-center cursor-pointer transition ${
                dragOver
                  ? 'border-[#F97316] bg-orange-500/10'
                  : file
                  ? 'border-emerald-500/40 bg-emerald-500/[0.06]'
                  : 'border-white/15 bg-[#09090B]/60 hover:border-white/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.pdf"
                className="hidden"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
              />
              {file ? (
                <div className="flex items-center justify-center gap-2.5 text-[13px] text-[#10B981] font-medium">
                  <FileText className="w-5 h-5" />
                  <span className="truncate max-w-xs">{file.name}</span>
                  <span className="font-mono text-[11px] text-[#71717A]">
                    ({Math.max(1, Math.round(file.size / 1024))} KB)
                  </span>
                </div>
              ) : (
                <>
                  <UploadCloud className="w-7 h-7 text-[#F97316] mx-auto mb-2" />
                  <p className="text-[13px] text-[#FAFAFA] font-medium">
                    Drop a follow-up <span className="font-mono">.pdf</span> or{' '}
                    <span className="font-mono">.txt</span> here
                  </p>
                  <p className="text-[11px] text-[#71717A] mt-1">
                    Or click to browse local files · source data/cases.json is never modified
                  </p>
                </>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#71717A]">Optional structured intake context:</span>
              <button
                type="button"
                onClick={handleUseSample}
                className="text-[#F97316] hover:text-orange-300 font-medium transition"
              >
                Load sample S1 follow-up .txt
              </button>
            </div>

            {/* Metadata grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <label className="block">
                <span className="text-[10px] uppercase tracking-wider text-[#71717A] font-semibold">
                  Suspect Drug
                </span>
                <input
                  type="text"
                  value={drugName}
                  onChange={(e) => setDrugName(e.target.value)}
                  className="mt-1 w-full h-8 rounded-lg bg-[#09090B] border border-white/10 px-2.5 text-[12px] text-[#FAFAFA] focus:outline-none focus:border-[#F97316]/70"
                />
              </label>

              <label className="block">
                <span className="text-[10px] uppercase tracking-wider text-[#71717A] font-semibold">
                  Dose
                </span>
                <div className="mt-1 flex gap-1">
                  <input
                    type="number"
                    step="any"
                    value={doseValue}
                    onChange={(e) => setDoseValue(e.target.value)}
                    className="w-full h-8 rounded-lg bg-[#09090B] border border-white/10 px-2 text-[12px] text-[#FAFAFA] tabular-nums focus:outline-none focus:border-[#F97316]/70"
                  />
                  <input
                    type="text"
                    value={doseUnit}
                    onChange={(e) => setDoseUnit(e.target.value)}
                    className="w-12 h-8 rounded-lg bg-[#09090B] border border-white/10 px-1.5 text-[12px] text-[#FAFAFA] text-center focus:outline-none focus:border-[#F97316]/70"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-[10px] uppercase tracking-wider text-[#71717A] font-semibold">
                  Frequency
                </span>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="mt-1 w-full h-8 rounded-lg bg-[#09090B] border border-white/10 px-2 text-[12px] text-[#FAFAFA] focus:outline-none focus:border-[#F97316]/70"
                >
                  <option>once daily</option>
                  <option>twice daily</option>
                  <option>three times daily</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[10px] uppercase tracking-wider text-[#71717A] font-semibold">
                  Therapy Start
                </span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full h-8 rounded-lg bg-[#09090B] border border-white/10 px-2 text-[12px] text-[#FAFAFA] focus:outline-none focus:border-[#F97316]/70"
                />
              </label>

              <label className="block">
                <span className="text-[10px] uppercase tracking-wider text-[#71717A] font-semibold">
                  Event Onset
                </span>
                <input
                  type="date"
                  value={onsetDate}
                  onChange={(e) => setOnsetDate(e.target.value)}
                  className="mt-1 w-full h-8 rounded-lg bg-[#09090B] border border-white/10 px-2 text-[12px] text-[#FAFAFA] focus:outline-none focus:border-[#F97316]/70"
                />
              </label>

              <label className="block">
                <span className="text-[10px] uppercase tracking-wider text-[#71717A] font-semibold">
                  Outcome
                </span>
                <select
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  className="mt-1 w-full h-8 rounded-lg bg-[#09090B] border border-white/10 px-2 text-[12px] text-[#FAFAFA] focus:outline-none focus:border-[#F97316]/70"
                >
                  <option>Recovering</option>
                  <option>Recovered</option>
                  <option>Not recovered</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-[10px] uppercase tracking-wider text-[#71717A] font-semibold">
                Coded Events (comma-separated)
              </span>
              <input
                type="text"
                value={codedEvents}
                onChange={(e) => setCodedEvents(e.target.value)}
                className="mt-1 w-full h-8 rounded-lg bg-[#09090B] border border-white/10 px-2.5 text-[12px] text-[#FAFAFA] focus:outline-none focus:border-[#F97316]/70"
              />
            </label>

            {error && (
              <div className="flex items-center gap-2 text-[12px] text-[#F43F5E] bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="px-4 sm:px-5 py-3.5 bg-[#111114] border-t border-white/10 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-3.5 text-[12px] font-medium text-[#D4D4D8] hover:text-[#FAFAFA] bg-[#18181B] hover:bg-[#222227] border border-white/10 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-4 text-[12px] font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg shadow-glow-orange transition disabled:opacity-50"
            >
              {busy ? 'Analyzing Upload…' : 'Upload & Verify (S1–S10)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
