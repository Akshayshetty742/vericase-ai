from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .audit import AuditLogStore
from .models import (
    AnalyzeResponse,
    AuditLogResponse,
    CaseSummary,
    DecisionRecord,
    DecisionRequest,
    DecisionResponse,
    FindingStatus,
    ICSRCase,
    ReviewStatus,
    SeverityLevel,
    VerificationSummary,
    VerifiedFinding,
)
from .rules import RULE_VERSION, calculate_tto_days, run_all_rules
from .verifier import SEVERITY_ORDER, verify_findings

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "cases.json"

DECISION_TO_STATUS: dict[str, FindingStatus] = {
    "ACCEPT": "ACCEPTED",
    "DISMISS": "DISMISSED",
    "REQUEST_SOURCE": "SOURCE_REQUESTED",
}


class VeriCaseState:
    """In-memory analysis/review state. Source cases.json is strictly read-only."""

    def __init__(self, data_path: Path = DATA_PATH, audit_store: Optional[AuditLogStore] = None) -> None:
        self.data_path = data_path
        self.audit = audit_store or AuditLogStore()
        self.cases: dict[str, ICSRCase] = self._load_cases()
        self.findings_by_case: dict[str, list[VerifiedFinding]] = {}
        self.verification_by_case: dict[str, VerificationSummary] = {}
        self.last_analyzed_at: dict[str, str] = {}
        self.finding_index: dict[str, VerifiedFinding] = {}

    def _load_cases(self) -> dict[str, ICSRCase]:
        with self.data_path.open("r", encoding="utf-8") as handle:
            raw_cases = json.load(handle)
        return {item["case_id"]: ICSRCase(**item) for item in raw_cases}

    def compute_review_status(self, case_id: str) -> ReviewStatus:
        if case_id not in self.last_analyzed_at:
            return "OPEN"
        findings = self.findings_by_case.get(case_id, [])
        if not findings:
            return "CHECKED"
        if all(f.status != "OPEN" for f in findings):
            return "REVIEWED"
        return "CHECKED"

    def highest_severity(self, case_id: str) -> Optional[SeverityLevel]:
        findings = self.findings_by_case.get(case_id, [])
        if not findings:
            return None
        return min((f.severity for f in findings), key=lambda s: SEVERITY_ORDER[s])

    def build_case_summary(self, case_id: str) -> CaseSummary:
        case = self.cases[case_id]
        findings = self.findings_by_case.get(case_id, [])
        return CaseSummary(
            case_id=case.case_id,
            title=case.title,
            is_synthetic=case.is_synthetic,
            received_date=case.received_date,
            reporter=case.reporter,
            patient=case.patient,
            suspect_drug=case.suspect_drug,
            therapy_start_date=case.therapy_start_date,
            event_onset_date=case.event_onset_date,
            time_to_onset_days=calculate_tto_days(case),
            coded_events=case.coded_events,
            seriousness=case.seriousness,
            seriousness_criteria=case.seriousness_criteria,
            outcome=case.outcome,
            narrative=case.narrative,
            passages=case.passages,
            review_status=self.compute_review_status(case_id),
            analyzed=case_id in self.last_analyzed_at,
            finding_count=len(findings),
            open_finding_count=sum(1 for f in findings if f.status == "OPEN"),
            highest_severity=self.highest_severity(case_id),
            last_analyzed_at=self.last_analyzed_at.get(case_id),
            findings=findings,
            verification=self.verification_by_case.get(case_id),
        )


def create_app(
    data_path: Path = DATA_PATH,
    audit_log_path: Optional[Path] = None,
) -> FastAPI:
    app = FastAPI(
        title="VeriCase AI API",
        description="Deterministic, citation-verified pharmacovigilance ICSR discrepancy review (Novartis NEST 3.0 PS-01 · Apex Squad)",
        version=RULE_VERSION,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    audit_store = AuditLogStore(log_path=audit_log_path)
    state = VeriCaseState(data_path=data_path, audit_store=audit_store)
    app.state.vericase = state

    @app.get("/api/health")
    def health() -> dict:
        return {
            "status": "ok",
            "service": "VeriCase AI",
            "rule_version": RULE_VERSION,
            "cases_loaded": len(state.cases),
            "source_read_only": True,
        }

    @app.get("/api/cases", response_model=list[CaseSummary])
    def list_cases() -> list[CaseSummary]:
        return [state.build_case_summary(cid) for cid in state.cases]

    @app.get("/api/cases/{case_id}", response_model=CaseSummary)
    def get_case(case_id: str) -> CaseSummary:
        if case_id not in state.cases:
            raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found.")
        return state.build_case_summary(case_id)

    @app.post("/api/cases/{case_id}/analyze", response_model=AnalyzeResponse)
    def analyze_case(case_id: str) -> AnalyzeResponse:
        if case_id not in state.cases:
            raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found.")

        case = state.cases[case_id]
        candidates = run_all_rules(case)
        verified_findings, verification = verify_findings(case, candidates, rule_version=RULE_VERSION)

        # Preserve prior human decisions across re-analysis for identical finding IDs
        previous_by_id = {
            f.finding_id: f for f in state.findings_by_case.get(case_id, [])
        }
        merged_findings: list[VerifiedFinding] = []
        for finding in verified_findings:
            prev = previous_by_id.get(finding.finding_id)
            if prev and prev.decision_record is not None:
                finding = finding.model_copy(
                    update={
                        "status": prev.status,
                        "decision_record": prev.decision_record,
                    }
                )
            merged_findings.append(finding)
            state.finding_index[finding.finding_id] = finding

        analyzed_at = datetime.now(timezone.utc).isoformat()
        state.findings_by_case[case_id] = merged_findings
        state.verification_by_case[case_id] = verification
        state.last_analyzed_at[case_id] = analyzed_at

        # Record dropped findings (if any) for verifier transparency
        for dropped in verification.dropped_findings:
            state.audit.append(
                event_type="FINDING_DROPPED_BY_VERIFIER",
                case_id=case_id,
                finding_id=dropped.finding_id,
                rule_version=RULE_VERSION,
                passage_ids=[dropped.passage_id] if dropped.passage_id else [],
                inputs_snapshot={"rule_id": dropped.rule_id},
                reason=dropped.reason,
            )

        # Record analysis run in append-only audit log
        cited_passages = sorted({f.evidence.passage_id for f in merged_findings})
        state.audit.append(
            event_type="CASE_ANALYZED",
            case_id=case_id,
            rule_version=RULE_VERSION,
            passage_ids=cited_passages or [p.passage_id for p in case.passages],
            inputs_snapshot={
                "suspect_drug": f"{case.suspect_drug.name} {case.suspect_drug.dose_value:g} {case.suspect_drug.dose_unit}",
                "coded_events": case.coded_events,
                "seriousness_criteria": case.seriousness_criteria,
                "outcome": case.outcome,
                "therapy_start_date": case.therapy_start_date,
                "event_onset_date": case.event_onset_date,
                "candidate_count": verification.total_candidates,
                "verified_count": verification.verified_count,
                "dropped_count": verification.dropped_count,
            },
        )

        return AnalyzeResponse(
            case_id=case_id,
            rule_version=RULE_VERSION,
            analyzed_at=analyzed_at,
            review_status=state.compute_review_status(case_id),
            findings=merged_findings,
            verification=verification,
            time_to_onset_days=calculate_tto_days(case),
            source_data_modified=False,
        )

    @app.post("/api/findings/{finding_id}/decision", response_model=DecisionResponse)
    def record_decision(finding_id: str, payload: DecisionRequest) -> DecisionResponse:
        finding = state.finding_index.get(finding_id)
        if finding is None:
            raise HTTPException(
                status_code=404,
                detail=f"Finding '{finding_id}' not found. Run case analysis first.",
            )

        trimmed_reason = payload.reason.strip()
        if payload.decision == "DISMISS" and not trimmed_reason:
            raise HTTPException(
                status_code=422,
                detail="A non-empty reason is required when dismissing a finding.",
            )

        if not trimmed_reason:
            if payload.decision == "ACCEPT":
                trimmed_reason = "Accepted for manual correction in source safety database."
            elif payload.decision == "REQUEST_SOURCE":
                trimmed_reason = "Requested original source document / clarification from reporter."

        decided_at = datetime.now(timezone.utc).isoformat()
        new_status = DECISION_TO_STATUS[payload.decision]
        record = DecisionRecord(
            decision=payload.decision,
            reason=trimmed_reason,
            reviewer=payload.reviewer.strip() or "PV Reviewer (Demo)",
            decided_at=decided_at,
        )

        updated_finding = finding.model_copy(
            update={"status": new_status, "decision_record": record}
        )
        state.finding_index[finding_id] = updated_finding
        case_findings = state.findings_by_case.get(finding.case_id, [])
        state.findings_by_case[finding.case_id] = [
            updated_finding if f.finding_id == finding_id else f for f in case_findings
        ]

        audit_entry = state.audit.append(
            event_type="DECISION_RECORDED",
            case_id=finding.case_id,
            finding_id=finding_id,
            rule_version=finding.rule_version,
            passage_ids=[finding.evidence.passage_id],
            inputs_snapshot={
                "rule_id": finding.rule_id,
                "severity": finding.severity,
                "comparison": finding.comparison,
            },
            decision=payload.decision,
            reason=trimmed_reason,
            reviewer=record.reviewer,
        )

        return DecisionResponse(
            finding_id=finding_id,
            case_id=finding.case_id,
            status=new_status,
            decision_record=record,
            review_status=state.compute_review_status(finding.case_id),
            source_data_modified=False,
            audit_id=audit_entry.audit_id,
        )

    @app.get("/api/audit", response_model=AuditLogResponse)
    def get_audit_log(case_id: Optional[str] = Query(default=None)) -> AuditLogResponse:
        entries = state.audit.get_entries(case_id=case_id)
        return AuditLogResponse(
            total_entries=len(entries),
            chain_valid=state.audit.verify_chain(),
            entries=entries,
        )

    return app


app = create_app()
