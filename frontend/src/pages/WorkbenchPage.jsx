import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { Play, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  fetchCases,
  analyzeCase,
  submitDecision,
  fetchAuditLog,
  fetchMetrics,
  uploadCaseDocument,
} from '../api';
import { useAuth } from '../auth';
import Header from '../components/Header';
import CaseSidebar from '../components/CaseSidebar';
import CaseSummaryBar from '../components/CaseSummaryBar';
import FindingCard from '../components/FindingCard';
import SourceInspector from '../components/SourceInspector';
import TelemetryStrip from '../components/TelemetryStrip';
import DismissModal from '../components/DismissModal';
import AuditDrawer from '../components/AuditDrawer';
import SourceViewerModal from '../components/SourceViewerModal';
import UploadDocModal from '../components/UploadDocModal';

const SEVERITY_DOT = {
  HIGH: 'bg-[#F43F5E]',
  MEDIUM: 'bg-[#F59E0B]',
  LOW: 'bg-[#38BDF8]',
};

export default function WorkbenchPage() {
  const { user, logout } = useAuth();
  const [cases, setCases] = useState([]);
  const [selectedCaseId, setSelectedCaseId] = useState('DEMO-001');
  const [selectedFindingId, setSelectedFindingId] = useState(null);
  const [manualPassageId, setManualPassageId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [metrics, setMetrics] = useState(null);
  const [auditData, setAuditData] = useState({ total_entries: 0, chain_valid: true, entries: [] });
  const [loading, setLoading] = useState(true);
  const [analyzingCaseId, setAnalyzingCaseId] = useState(null);
  const [analyzingAll, setAnalyzingAll] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyFindingId, setBusyFindingId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [dismissTarget, setDismissTarget] = useState(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [mobileQueueOpen, setMobileQueueOpen] = useState(false);
  const [mobileSourceOpen, setMobileSourceOpen] = useState(false);
  const [reverifyKey, setReverifyKey] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const toastTimerRef = useRef(null);
  const scanTimerRef = useRef(null);

  const triggerScanSweep = useCallback(() => {
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    setIsScanning(true);
    scanTimerRef.current = setTimeout(() => {
      setIsScanning(false);
      scanTimerRef.current = null;
    }, 1150);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast('');
  }, []);

  const showToast = useCallback((message) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast(message);
    toastTimerRef.current = setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [caseList, audit, metricsData] = await Promise.all([
        fetchCases(),
        fetchAuditLog(),
        fetchMetrics(),
      ]);
      setCases(caseList);
      setAuditData(audit);
      setMetrics(metricsData);
      if (caseList.length > 0 && !caseList.some((c) => c.case_id === selectedCaseId)) {
        setSelectedCaseId(caseList[0].case_id);
      }
    } catch (err) {
      setError(`Backend unreachable: ${err.message}. Ensure uvicorn is running on port 8000.`);
    } finally {
      setLoading(false);
    }
  }, [selectedCaseId]);

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter((c) => {
      if (severityFilter === 'HIGH' && c.highest_severity !== 'HIGH') return false;
      if (severityFilter === 'MEDIUM' && c.highest_severity !== 'MEDIUM') return false;
      if (severityFilter === 'CLEAN' && !(c.analyzed && c.finding_count === 0)) return false;

      if (!q) return true;
      const haystack = [
        c.case_id,
        c.title,
        c.suspect_drug.name,
        `${c.suspect_drug.dose_value} ${c.suspect_drug.dose_unit}`,
        c.coded_events.join(' '),
        c.outcome,
        c.reporter,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [cases, searchQuery, severityFilter]);

  const selectedCase = cases.find((c) => c.case_id === selectedCaseId) || cases[0] || null;
  const findings = selectedCase?.findings || [];
  const activeFinding =
    findings.find((f) => f.finding_id === selectedFindingId) || findings[0] || null;

  useEffect(() => {
    if (!selectedCase) return;
    setManualPassageId(null);
    if (selectedCase.findings?.length > 0) {
      setSelectedFindingId((curr) =>
        selectedCase.findings.some((f) => f.finding_id === curr)
          ? curr
          : selectedCase.findings[0].finding_id
      );
    } else {
      setSelectedFindingId(null);
    }
  }, [selectedCase?.case_id, selectedCase?.findings?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDismissTarget(null);
        setAuditOpen(false);
        setUploadOpen(false);
        setMobileQueueOpen(false);
        setMobileSourceOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const focusPassageId = manualPassageId || activeFinding?.evidence?.passage_id || null;
  const highlightQuote =
    activeFinding && activeFinding.evidence.passage_id === focusPassageId
      ? activeFinding.evidence.quote
      : '';

  const handleSelectCase = (caseId) => {
    setSelectedCaseId(caseId);
    setManualPassageId(null);
  };

  const handleJumpToFirstMatch = () => {
    if (filteredCases.length > 0) {
      handleSelectCase(filteredCases[0].case_id);
    }
  };

  const handleAnalyzeCase = async (caseId) => {
    setAnalyzingCaseId(caseId);
    triggerScanSweep();
    setError('');
    try {
      const result = await analyzeCase(caseId);
      await loadAll();
      setReverifyKey((k) => k + 1);
      if (result.findings?.length > 0) {
        setSelectedFindingId(result.findings[0].finding_id);
        setManualPassageId(null);
      }
      showToast(
        `${caseId} verified · ${result.verification.verified_count} finding${
          result.verification.verified_count !== 1 ? 's' : ''
        } (${result.verification.dropped_count} dropped)`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzingCaseId(null);
    }
  };

  const handleAnalyzeAll = async () => {
    setAnalyzingAll(true);
    triggerScanSweep();
    setError('');
    try {
      for (const c of cases) {
        await analyzeCase(c.case_id);
      }
      await loadAll();
      setReverifyKey((k) => k + 1);
      showToast(`All ${cases.length} cases analyzed and verified`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzingAll(false);
    }
  };

  const handleUploadDocument = async (formData) => {
    setUploading(true);
    triggerScanSweep();
    try {
      const res = await uploadCaseDocument(formData);
      await loadAll();
      setSeverityFilter('ALL');
      setSearchQuery('');
      setSelectedCaseId(res.case.case_id);
      setReverifyKey((k) => k + 1);
      if (res.analysis.findings?.length > 0) {
        setSelectedFindingId(res.analysis.findings[0].finding_id);
      }
      showToast(
        `${res.case.case_id} uploaded (${res.parser_used}) · ${res.analysis.verification.verified_count} finding${
          res.analysis.verification.verified_count !== 1 ? 's' : ''
        }`
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDecision = async (
    finding,
    decision,
    reason = '',
    reviewer = user ? `${user.name} (${user.email})` : 'PV Reviewer (Demo)'
  ) => {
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
      showToast(`${label} · ${res.audit_id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyFindingId(null);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-hidden lg:h-screen lg:overflow-hidden flex flex-col bg-[#09090B] text-[#FAFAFA]">
        <Header
          user={user}
          onSignOut={logout}
          casesCount={cases.length}
          auditCount={auditData.total_entries}
          chainValid={auditData.chain_valid}
          onOpenMobileQueue={() => setMobileQueueOpen(true)}
          onOpenAudit={() => setAuditOpen(true)}
          onOpenUpload={() => setUploadOpen(true)}
          onToggleTelemetry={() => setTelemetryOpen((prev) => !prev)}
          telemetryOpen={telemetryOpen}
          onRefresh={loadAll}
          loading={loading}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onJumpToFirstMatch={handleJumpToFirstMatch}
        />

        <TelemetryStrip
          open={telemetryOpen}
          cases={cases}
          activeCase={selectedCase}
          auditData={auditData}
          metrics={metrics}
        />

        {error && (
          <div className="bg-rose-500/10 border-b border-rose-500/30 px-5 py-2 text-[12px] text-[#F43F5E] font-medium shrink-0">
            {error}
          </div>
        )}

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[#18181B]/95 backdrop-blur-md text-[#FAFAFA] text-[12px] sm:text-[12.5px] font-medium pl-3.5 pr-2 py-2.5 rounded-full border border-white/15 shadow-2xl inline-flex items-center gap-2.5 max-w-[calc(100vw-2rem)]"
          >
            <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
            <span className="truncate">{toast}</span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="p-1 text-[#A1A1AA] hover:text-[#FAFAFA] rounded-full hover:bg-white/10 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          <CaseSidebar
            user={user}
            onSignOut={logout}
            cases={filteredCases}
            totalCasesCount={cases.length}
            selectedCaseId={selectedCaseId}
            onSelectCase={handleSelectCase}
            onAnalyzeAll={handleAnalyzeAll}
            analyzingAll={analyzingAll}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            severityFilter={severityFilter}
            onFilterChange={setSeverityFilter}
            mobileOpen={mobileQueueOpen}
            onCloseMobile={() => setMobileQueueOpen(false)}
          />

          {loading && cases.length === 0 ? (
            <main className="flex-1 flex items-center justify-center p-12 text-[13px] text-[#71717A]">
              Loading clinical command center…
            </main>
          ) : !selectedCase ? (
            <main className="flex-1 flex items-center justify-center p-12 text-[13px] text-[#71717A]">
              No cases available.
            </main>
          ) : (
            <div className="flex-1 flex min-w-0 min-h-0">
              <main className="flex-1 lg:overflow-y-auto p-3.5 sm:p-5 lg:p-6 pb-16 sm:pb-12 min-w-0">
                <div className="max-w-4xl mx-auto space-y-5">
                  <CaseSummaryBar
                    caseItem={selectedCase}
                    activeFindingId={activeFinding?.finding_id}
                    analyzing={analyzingCaseId === selectedCase.case_id || analyzingAll}
                    isScanning={isScanning}
                    onAnalyze={() => handleAnalyzeCase(selectedCase.case_id)}
                    onOpenMobileSources={() => setMobileSourceOpen(true)}
                  />

                  {!selectedCase.analyzed ? (
                    <section className="rounded-xl bg-[#111114] border border-dashed border-white/15 p-12 text-center">
                      <div className="w-11 h-11 rounded-xl bg-orange-500/10 border border-orange-500/25 flex items-center justify-center mx-auto mb-3.5">
                        <Sparkles className="w-5 h-5 text-[#F97316]" />
                      </div>
                      <h2 className="text-[16px] font-semibold text-[#FAFAFA]">
                        Ready to verify {selectedCase.case_id}
                      </h2>
                      <p className="mt-1.5 text-[13px] text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
                        Run deterministic checks S1–S10 with strict verbatim-substring verification across {selectedCase.passages.length} source documents.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleAnalyzeCase(selectedCase.case_id)}
                        disabled={analyzingCaseId === selectedCase.case_id}
                        className="mt-5 h-9 px-5 inline-flex items-center gap-2 rounded-lg text-[12.5px] font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-glow-orange transition disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        {analyzingCaseId === selectedCase.case_id
                          ? 'Verifying…'
                          : `Analyze ${selectedCase.case_id}`}
                      </button>
                    </section>
                  ) : findings.length === 0 ? (
                    <section className="rounded-xl bg-emerald-500/[0.06] border border-emerald-500/25 p-10 text-center">
                      <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3.5 shadow-glow-emerald">
                        <ShieldCheck className="w-6 h-6 text-[#10B981]" />
                      </div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                        Clean Control Case · 0 Flags
                      </div>
                      <h2 className="mt-1.5 text-[18px] font-semibold text-[#FAFAFA]">
                        Zero discrepancies detected
                      </h2>
                      <p className="mt-2 text-[13px] text-[#A1A1AA] max-w-lg mx-auto leading-relaxed">
                        Structured fields and all {selectedCase.passages.length} versioned source passages align across all 10 deterministic checks (S1–S10).
                      </p>
                      <div className="mt-4 inline-flex items-center gap-2 font-mono text-[11px] text-[#10B981] bg-[#09090B]/60 border border-emerald-500/25 px-3 py-1.5 rounded-full tabular-nums">
                        0 candidates · 0 false positives · Logged to audit chain
                      </div>
                    </section>
                  ) : (
                    <div className="space-y-4">
                      {findings.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#71717A] mr-1">
                            Findings ({findings.length})
                          </span>
                          {findings.map((f) => {
                            const isActive = activeFinding?.finding_id === f.finding_id;
                            return (
                              <button
                                key={f.finding_id}
                                type="button"
                                onClick={() => {
                                  setSelectedFindingId(f.finding_id);
                                  setManualPassageId(null);
                                }}
                                className={`relative px-3 py-1.5 inline-flex items-center gap-2 rounded-lg text-[12px] whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 ${
                                  isActive
                                    ? 'text-[#FAFAFA] font-semibold'
                                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                                }`}
                              >
                                {isActive ? (
                                  <motion.span
                                    layoutId="activeFindingTab"
                                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                                    className="absolute inset-0 rounded-lg bg-[#18181B] border border-[#F97316]/60 shadow-glow-orange pointer-events-none"
                                  />
                                ) : (
                                  <span className="absolute inset-0 rounded-lg bg-[#111114] border border-white/10 hover:border-white/20 pointer-events-none" />
                                )}
                                <span
                                  className={`relative z-10 w-1.5 h-1.5 rounded-full shrink-0 ${
                                    SEVERITY_DOT[f.severity]
                                  }`}
                                />
                                <span className="relative z-10 font-mono text-[11px]">{f.rule_id}</span>
                                <span className="relative z-10 text-zinc-600">·</span>
                                <span className="relative z-10">{f.rule_name}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {activeFinding && (
                        <FindingCard
                          finding={activeFinding}
                          reverifyKey={reverifyKey}
                          busy={busyFindingId === activeFinding.finding_id}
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
                          onFocusPassage={(passageId) => {
                            setManualPassageId(passageId);
                            if (window.innerWidth < 1280) {
                              setMobileSourceOpen(true);
                            }
                          }}
                        />
                      )}
                    </div>
                  )}
                </div>
              </main>

              <SourceInspector
                caseItem={selectedCase}
                focusPassageId={focusPassageId}
                highlightQuote={highlightQuote}
                isScanning={isScanning || analyzingCaseId === selectedCase.case_id || analyzingAll}
                onSelectPassage={(pid) => setManualPassageId(pid)}
              />
            </div>
          )}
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

        <UploadDocModal
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          onUpload={handleUploadDocument}
          busy={uploading}
        />

        <SourceViewerModal
          open={mobileSourceOpen}
          onClose={() => setMobileSourceOpen(false)}
          caseItem={selectedCase}
          focusPassageId={focusPassageId}
          highlightQuote={highlightQuote}
        />
      </div>
    </MotionConfig>
  );
}
