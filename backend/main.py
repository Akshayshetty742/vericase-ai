from __future__ import annotations

import io
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .audit import AuditLogStore
from .auth import UserStore, create_access_token, decode_access_token, public_user
from .models import (
    AnalyzeResponse,
    AuditLogResponse,
    AuthResponse,
    CaseSummary,
    DecisionRecord,
    DecisionRequest,
    DecisionResponse,
    FindingStatus,
    ICSRCase,
    LoginRequest,
    MetricsResponse,
    PatientInfo,
    RegisterRequest,
    ReviewStatus,
    SeverityLevel,
    SourcePassage,
    SuspectDrug,
    UploadCaseResponse,
    UserProfile,
    VerificationSummary,
    VerifiedFinding,
)
from .rules import RULE_VERSION, calculate_tto_days, run_all_rules
from .verifier import SEVERITY_ORDER, verify_findings

ALL_RULE_IDS = [f"S{i}" for i in range(1, 11)]


def _extract_uploaded_text(filename: str, content: bytes) -> tuple[str, str]:
    """Extract text from .txt or .pdf upload with graceful fallback if pypdf is unavailable."""
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        try:
            from pypdf import PdfReader  # type: ignore

            reader = PdfReader(io.BytesIO(content))
            pages = [page.extract_text() or "" for page in reader.pages]
            text = "\n\n".join(p.strip() for p in pages if p.strip())
            if text:
                return text, "pypdf"
        except ImportError:
            pass
        except Exception:
            pass

        # Graceful fallback: pull printable text runs if pypdf fails or is missing
        decoded = content.decode("latin-1", errors="ignore")
        chunks = re.findall(r"[A-Za-z0-9][A-Za-z0-9 ,.;:()/\-\n]{18,}", decoded)
        fallback_text = "\n\n".join(c.strip() for c in chunks if c.strip())
        if fallback_text:
            return fallback_text, "pdf-text-fallback"
        raise HTTPException(
            status_code=422,
            detail="Could not extract readable text from PDF. Upload a text-based PDF or .txt file.",
        )

    if ext in {".txt", ".md", ".log", ""}:
        try:
            text = content.decode("utf-8").strip()
        except UnicodeDecodeError:
            text = content.decode("latin-1", errors="replace").strip()
        if not text:
            raise HTTPException(status_code=422, detail="Uploaded text file is empty.")
        return text, "utf8-text"

    raise HTTPException(
        status_code=415,
        detail=f"Unsupported file type '{ext}'. Upload a .txt or .pdf document.",
    )


def _chunk_text_to_passages(
    case_id: str,
    doc_name: str,
    text: str,
    ocr_confidence: float,
) -> list[SourcePassage]:
    raw_blocks = [b.strip() for b in re.split(r"\n\s*\n+", text) if b.strip()]
    if not raw_blocks:
        raw_blocks = [text.strip()]

    passages: list[SourcePassage] = []
    for idx, block in enumerate(raw_blocks, start=1):
        passages.append(
            SourcePassage(
                passage_id=f"{case_id}-P{idx:02d}",
                doc_name=doc_name,
                version="v1",
                page=1,
                paragraph=idx,
                text=" ".join(block.split()),
                ocr_confidence=ocr_confidence,
            )
        )
    return passages

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "cases.json"
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"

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
            is_uploaded=case.is_uploaded,
            received_date=case.received_date,
            reporter=case.reporter,
            patient=case.patient,
            suspect_drug=case.suspect_drug,
            duration_days=case.duration_days,
            therapy_start_date=case.therapy_start_date,
            event_onset_date=case.event_onset_date,
            time_to_onset_days=calculate_tto_days(case),
            coded_events=case.coded_events,
            seriousness=case.seriousness,
            seriousness_criteria=case.seriousness_criteria,
            outcome=case.outcome,
            causality_assessment=case.causality_assessment,
            similar_cases=case.similar_cases,
            label_version_evaluated=case.label_version_evaluated,
            label_references=case.label_references,
            applied_followup_facts=case.applied_followup_facts,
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
    users_path: Optional[Path] = None,
) -> FastAPI:
    app = FastAPI(
        title="VeriCase AI API",
        description="Deterministic, citation-verified pharmacovigilance ICSR discrepancy review (Novartis NEST 3.0 PS-01 · Apex Squad)",
        version=RULE_VERSION,
    )

    raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
    if raw_origins == "*":
        allowed_origins = ["*"]
        allow_credentials = False
    else:
        allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
        allow_credentials = True

    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=allow_credentials,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    audit_store = AuditLogStore(log_path=audit_log_path)
    user_store = UserStore(users_path=users_path)
    state = VeriCaseState(data_path=data_path, audit_store=audit_store)
    app.state.vericase = state
    app.state.users = user_store

    def _get_optional_user(authorization: Optional[str]) -> Optional[dict]:
        if not authorization:
            return None
        parts = authorization.strip().split(" ", 1)
        if len(parts) != 2 or parts[0].lower() != "bearer":
            return None
        payload = decode_access_token(parts[1].strip())
        if not payload:
            return None
        record = user_store.get_by_id(str(payload.get("sub", "")))
        return public_user(record) if record else None

    @app.post("/api/auth/register", response_model=AuthResponse, status_code=201)
    def register(payload: RegisterRequest) -> AuthResponse:
        email = payload.email.strip().lower()
        if "@" not in email or "." not in email.split("@", 1)[-1]:
            raise HTTPException(status_code=422, detail="Please enter a valid email address.")
        try:
            user = user_store.create_user(
                name=payload.name,
                email=email,
                password=payload.password,
                role=payload.role,
            )
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc
        token = create_access_token(user)
        return AuthResponse(token=token, user=UserProfile(**user))

    @app.post("/api/auth/login", response_model=AuthResponse)
    def login(payload: LoginRequest) -> AuthResponse:
        user = user_store.authenticate(payload.email, payload.password)
        if not user:
            raise HTTPException(status_code=401, detail="Invalid email or password.")
        token = create_access_token(user)
        return AuthResponse(token=token, user=UserProfile(**user))

    @app.get("/api/auth/me", response_model=UserProfile)
    def me(authorization: Optional[str] = Header(default=None)) -> UserProfile:
        user = _get_optional_user(authorization)
        if not user:
            raise HTTPException(status_code=401, detail="Authentication required.")
        return UserProfile(**user)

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

    @app.get("/api/metrics", response_model=MetricsResponse)
    def get_metrics() -> MetricsResponse:
        counts_by_rule = {rid: 0 for rid in ALL_RULE_IDS}
        counts_by_severity = {"HIGH": 0, "MEDIUM": 0, "LOW": 0}
        analyzed_cases = 0
        flagged_cases = 0
        clean_cases = 0
        total_verified = 0
        total_candidates = 0
        total_dropped = 0
        uploaded_cases = sum(1 for c in state.cases.values() if c.is_uploaded)

        for cid in state.cases:
            if cid not in state.last_analyzed_at:
                continue
            analyzed_cases += 1
            findings = state.findings_by_case.get(cid, [])
            verification = state.verification_by_case.get(cid)
            if verification:
                total_verified += verification.verified_count
                total_candidates += verification.total_candidates
                total_dropped += verification.dropped_count
            if findings:
                flagged_cases += 1
                for f in findings:
                    if f.rule_id in counts_by_rule:
                        counts_by_rule[f.rule_id] += 1
                    counts_by_severity[f.severity] = counts_by_severity.get(f.severity, 0) + 1
            else:
                clean_cases += 1

        rate = (
            100.0
            if total_candidates == 0
            else round((total_verified / total_candidates) * 100.0, 2)
        )
        return MetricsResponse(
            rule_version=RULE_VERSION,
            total_cases=len(state.cases),
            analyzed_cases=analyzed_cases,
            flagged_cases=flagged_cases,
            clean_cases=clean_cases,
            uploaded_cases=uploaded_cases,
            total_verified_findings=total_verified,
            total_candidate_findings=total_candidates,
            total_dropped_findings=total_dropped,
            verbatim_verification_rate=rate,
            counts_by_rule=counts_by_rule,
            counts_by_severity=counts_by_severity,
        )

    @app.post("/api/cases/upload", response_model=UploadCaseResponse)
    async def upload_case(
        file: UploadFile = File(...),
        case_id: Optional[str] = Form(default=None),
        drug_name: str = Form(default="Amlodipine"),
        dose_value: float = Form(default=50.0),
        dose_unit: str = Form(default="mg"),
        frequency: str = Form(default="once daily"),
        therapy_start_date: str = Form(default="2026-04-01"),
        event_onset_date: str = Form(default="2026-04-03"),
        coded_events: str = Form(default="Hypotension"),
        outcome: str = Form(default="Recovering"),
        seriousness_criteria: str = Form(default="Hospitalisation"),
    ) -> UploadCaseResponse:
        raw_bytes = await file.read()
        if not raw_bytes:
            raise HTTPException(status_code=422, detail="Uploaded file is empty.")

        filename = file.filename or "uploaded_document.txt"
        extracted_text, parser_used = _extract_uploaded_text(filename, raw_bytes)

        # Generate collision-free in-memory case ID
        if case_id and case_id.strip():
            cid = re.sub(r"[^A-Za-z0-9\-_]", "-", case_id.strip().upper())
        else:
            idx = 1
            while f"UPL-{idx:03d}" in state.cases:
                idx += 1
            cid = f"UPL-{idx:03d}"

        ocr_conf = 0.88 if filename.lower().endswith(".pdf") else 0.96
        passages = _chunk_text_to_passages(cid, filename, extracted_text, ocr_conf)
        coded_list = [e.strip() for e in coded_events.split(",") if e.strip()] or ["Unspecified event"]
        serious_list = [s.strip() for s in seriousness_criteria.split(",") if s.strip()]

        # Validate dates gently
        for dval in (therapy_start_date, event_onset_date):
            try:
                datetime.strptime(dval, "%Y-%m-%d")
            except ValueError as exc:
                raise HTTPException(status_code=422, detail=f"Invalid ISO date '{dval}'. Use YYYY-MM-DD.") from exc

        new_case = ICSRCase(
            case_id=cid,
            title=f"{drug_name.strip() or 'Uploaded Drug'} — {Path(filename).name}",
            is_synthetic=False,
            is_uploaded=True,
            received_date=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            reporter=f"Uploaded Document ({parser_used})",
            patient=PatientInfo(initials="U.P.", age=50, sex="Unknown", country="IN"),
            suspect_drug=SuspectDrug(
                name=drug_name.strip() or "Uploaded Drug",
                dose_value=float(dose_value),
                dose_unit=dose_unit.strip() or "mg",
                frequency=frequency.strip() or "once daily",
                route="Oral",
                indication="Uploaded review",
            ),
            therapy_start_date=therapy_start_date,
            event_onset_date=event_onset_date,
            coded_events=coded_list,
            seriousness=bool(serious_list),
            seriousness_criteria=serious_list,
            outcome=outcome.strip() or "Recovering",
            narrative=f"Uploaded source document '{filename}' ({len(passages)} chunked passage(s)) evaluated against structured intake metadata.",
            passages=passages,
        )

        # Store strictly in memory — NEVER modify data/cases.json
        state.cases[cid] = new_case
        analysis = analyze_case(cid)
        return UploadCaseResponse(
            case=state.build_case_summary(cid),
            analysis=analysis,
            extracted_chars=len(extracted_text),
            parser_used=parser_used,
            source_data_modified=False,
        )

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
    def record_decision(
        finding_id: str,
        payload: DecisionRequest,
        authorization: Optional[str] = Header(default=None),
    ) -> DecisionResponse:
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
        auth_user = _get_optional_user(authorization)
        reviewer_stamp = (
            f"{auth_user['name']} ({auth_user['email']})"
            if auth_user
            else (payload.reviewer.strip() or "PV Reviewer (Demo)")
        )
        record = DecisionRecord(
            decision=payload.decision,
            reason=trimmed_reason,
            reviewer=reviewer_stamp,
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

    # Serve built React/Vite SPA when frontend/dist exists (single-server deployment)
    if FRONTEND_DIST.exists():
        assets_dir = FRONTEND_DIST / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        dist_root = FRONTEND_DIST.resolve()
        index_html = FRONTEND_DIST / "index.html"

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            if full_path == "api" or full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="API route not found.")

            if full_path:
                candidate = (dist_root / full_path).resolve()
                if dist_root in candidate.parents and candidate.is_file():
                    return FileResponse(str(candidate))

            return FileResponse(str(index_html))

    return app


app = create_app()
