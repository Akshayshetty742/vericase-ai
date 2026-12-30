import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  fetchCases,
  analyzeCase,
  submitDecision,
  fetchAuditLog,
} from './api';
import Header from './components/Header';
import CaseSidebar from './components/CaseSidebar';
import CaseSummaryBar from './components/CaseSummaryBar';
import FindingCard from './components/FindingCard';
import DismissModal from './components/DismissModal';
import AuditDrawer from './components/AuditDrawer';
import SourceViewerModal from './components/SourceViewerModal';

export default function App() {
  const [cases, setCases] = useState([]);
  const [selectedCaseId, setSelectedCaseId] = useState('DEMO-001');
  const [auditData, setAuditData] = useState({ total_entries: 0, chain_valid: true, entries: [] });
  const [loading, setLoading] = useState(true);
  const [analyzingCaseId, setAnalyzingCaseId] = useState(null);
  const [analyzingAll, setAnalyzingAll] = useState(false);
  const [busyFindingId, setBusyFindingId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [dismissTarget, setDismissTarget] = useState(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [sourceModal, setSourceModal] = useState({
    open: false,
    passageId: null,
    quote: '',
  });

  const showToast = useCallback((message) => {
    setToast(message);
    setTimeout(() => {
      setToast((curr) => (curr === message ? '' : curr));
    }, 3500);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [caseList, audit] = await Promise.all([
        fetchCases(),
        fetchAuditLog(),
      ]);
      setCases(caseList);
      setAuditData(audit);
      if (caseList.length > 0 && !caseList.some((c) => c.case_id === selectedCaseId)) {
        setSelectedCaseId(caseList[0].case_id);
      }
    } catch (err) {
      setError(`Could not connect to VeriCase AI backend: ${err.message}. Ensure uvicorn is running on port 8000.`);
    } finally {
      setLoading(false);
    }
  }, [selectedCaseId]);

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCase = cases.find((c) => c.case_id === selectedCaseId) || cases[0] || null;

  const handleAnalyzeCase = async (caseId) => {
    setAnalyzingCaseId(caseId);
    setError('');
    try {
      const result = await analyzeCase(caseId);
      await loadAll();
      showToast(
        `${caseId} analyzed — ${result.verification.verified_count} verified finding${
          result.verification.verified_count !== 1 ? 's' : ''
        } (${result.verification.dropped_count} dropped).`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzingCaseId(null);
    }
  };

  const handleAnalyzeAll = async () => {
    setAnalyzingAll(true);
    setError('');
    try {
      for (const c of cases) {
        await analyzeCase(c.case_id);
      }
      await loadAll();
      showToast(`All ${cases.length} cases analyzed and verified.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzingAll(false);
    }
  };

  const handleDecision = async (finding, decision, reason = '', reviewer = 'PV Reviewer (Demo)') => {
    setBusyFindingId(finding.finding_id);
    setError('');
    try {
      const res = await submitDecision(finding.finding_id, {
        decision,
        reason,
        reviewer,
      });
      await loadAll();
      setDismissTarget(null);
      const label =
        decision === 'ACCEPT'
          ? 'Accepted for correction'
          : decision === 'DISMISS'
          ? 'Dismissed with reason'
          : 'Source request logged';
      showToast(`${label} (${res.audit_id}) — source data unchanged.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyFindingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Header
        auditCount={auditData.total_entries}
        chainValid={auditData.chain_valid}
        onOpenAudit={() => setAuditOpen(true)}
        onRefresh={loadAll}
        loading={loading}
      />

      {error && (
        <div className="bg-red-50 border-b border-red-200 px-5 py-2.5 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-navy-900 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-xl border border-navy-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <CaseSidebar
          cases={cases}
          selectedCaseId={selectedCaseId}
          onSelectCase={(id) => setSelectedCaseId(id)}
          onAnalyzeAll={handleAnalyzeAll}
          analyzingAll={analyzingAll}
        />

        <main className="flex-1 overflow-y-auto p-5 lg:p-6">
          {loading && cases.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              Loading ICSR cases from VeriCase AI backend…
            </div>
          ) : !selectedCase ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              No cases available.
            </div>
          ) : (
            <div className="max-w-5xl mx-auto space-y-5">
              <CaseSummaryBar
                caseItem={selectedCase}
                analyzing={analyzingCaseId === selectedCase.case_id}
                onAnalyze={() => handleAnalyzeCase(selectedCase.case_id)}
                onViewSources={() =>
                  setSourceModal({ open: true, passageId: null, quote: '' })
                }
              />

              {/* Workspace Findings Area */}
              {!selectedCase.analyzed ? (
                <section className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center">
                  <div className="w-12 h-12 rounded-full bg-navy-900/5 text-navy-900 flex items-center justify-center mx-auto mb-3">
                    <Sparkles className="w-6 h-6 text-accent-500" />
                  </div>
                  <h3 className="text-base font-bold text-navy-900">
                    Ready to Verify {selectedCase.case_id}
                  </h3>
                  <p className="text-sm text-slate-600 max-w-md mx-auto mt-1.5">
                    Run deterministic PS-01 checks (S1–S4) followed by strict verbatim citation verification across all {selectedCase.passages.length} source passages.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleAnalyzeCase(selectedCase.case_id)}
                    disabled={analyzingCaseId === selectedCase.case_id}
                    className="mt-5 inline-flex items-center gap-2 text-sm font-semibold px-5 py-2.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-white shadow-sm transition disabled:opacity-50"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {analyzingCaseId === selectedCase.case_id
                      ? 'Analyzing…'
                      : `Analyze ${selectedCase.case_id}`}
                  </button>
                </section>
              ) : selectedCase.findings.length === 0 ? (
                <section className="bg-emerald-50 border border-emerald-200 rounded-xl p-10 text-center">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-3">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                  <h3 className="text-base font-bold text-emerald-900">
                    Clean Control Case — 0 Discrepancy Flags
                  </h3>
                  <p className="text-sm text-emerald-800 max-w-lg mx-auto mt-1.5">
                    All deterministic checks (S1 Strength, S2 Uncoded Terms, S3 Seriousness/Outcome, S4 Onset Date/TTO) passed with zero conflicts across structured fields and cited source passages.
                  </p>
                  <div className="mt-4 inline-flex items-center gap-2 text-xs font-mono text-emerald-800 bg-white border border-emerald-200 px-3 py-1.5 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    0 candidate flags · 0 false positives · Logged to audit trail
                  </div>
                </section>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      5-Part Verified Findings ({selectedCase.findings.length})
                    </h3>
                    <span className="text-xs text-slate-500">
                      Sorted by severity: HIGH → MEDIUM → LOW
                    </span>
                  </div>

                  {selectedCase.findings.map((finding) => (
                    <FindingCard
                      key={finding.finding_id}
                      finding={finding}
                      busy={busyFindingId === finding.finding_id}
                      onAccept={(f) =>
                        handleDecision(
                          f,
                          'ACCEPT',
                          'Accepted for manual correction in source safety database.'
                        )
                      }
                      onOpenDismiss={(f) => setDismissTarget(f)}
                      onRequestSource={(f) =>
                        handleDecision(
                          f,
                          'REQUEST_SOURCE',
                          `Requested original source verification for ${f.evidence.doc_name} (${f.evidence.version}, p${f.evidence.page} para ${f.evidence.paragraph}).`
                        )
                      }
                      onInspectPassage={(passageId, quote) =>
                        setSourceModal({ open: true, passageId, quote })
                      }
                    />
                  ))}
                </div>
              )}

              {/* Footer Disclaimer */}
              <footer className="pt-2 pb-4 text-center text-[11px] text-slate-400">
                VeriCase AI MVP · Team Apex Squad (Novartis NEST 3.0 PS-01) · Synthetic demonstration cases only · Human makes all final pharmacovigilance decisions.
              </footer>
            </div>
          )}
        </main>
      </div>

      <DismissModal
        finding={dismissTarget}
        busy={dismissTarget ? busyFindingId === dismissTarget.finding_id : false}
        onClose={() => setDismissTarget(null)}
        onConfirm={(f, reason, reviewer) => handleDecision(f, 'DISMISS', reason, reviewer)}
      />

      <AuditDrawer
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        auditData={auditData}
        cases={cases}
      />

      <SourceViewerModal
        open={sourceModal.open}
        onClose={() => setSourceModal({ open: false, passageId: null, quote: '' })}
        caseItem={selectedCase}
        focusPassageId={sourceModal.passageId}
        highlightQuote={sourceModal.quote}
      />
    </div>
  );
}
