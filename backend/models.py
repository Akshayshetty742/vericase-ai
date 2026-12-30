from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


SeverityLevel = Literal["HIGH", "MEDIUM", "LOW"]
DecisionType = Literal["ACCEPT", "DISMISS", "REQUEST_SOURCE"]
FindingStatus = Literal["OPEN", "ACCEPTED", "DISMISSED", "SOURCE_REQUESTED"]
ReviewStatus = Literal["OPEN", "CHECKED", "REVIEWED"]


class PatientInfo(BaseModel):
    initials: str
    age: int
    sex: str
    country: str


class SuspectDrug(BaseModel):
    name: str
    dose_value: float
    dose_unit: str
    frequency: str
    route: str
    indication: str


class SourcePassage(BaseModel):
    passage_id: str
    doc_name: str
    version: str
    page: int
    paragraph: int
    text: str
    ocr_confidence: float = Field(ge=0.0, le=1.0)


class SimilarCaseRef(BaseModel):
    case_id: str
    drug: str
    event: str
    causality: str
    tto_days: int
    outcome: str


class LabelReference(BaseModel):
    version: str
    effective_from: str
    effective_to: str
    listed_events: list[str] = Field(default_factory=list)
    max_daily_dose_mg: Optional[float] = None
    max_duration_days: Optional[int] = None


class ICSRCase(BaseModel):
    case_id: str
    title: str
    is_synthetic: bool = True
    is_uploaded: bool = False
    received_date: str
    reporter: str
    patient: PatientInfo
    suspect_drug: SuspectDrug
    duration_days: Optional[int] = None
    therapy_start_date: str
    event_onset_date: str
    coded_events: list[str]
    seriousness: bool
    seriousness_criteria: list[str]
    outcome: str
    causality_assessment: Optional[str] = None
    similar_cases: list[SimilarCaseRef] = Field(default_factory=list)
    label_version_evaluated: Optional[str] = None
    label_references: list[LabelReference] = Field(default_factory=list)
    applied_followup_facts: list[str] = Field(default_factory=list)
    narrative: str
    passages: list[SourcePassage]


class FindingEvidence(BaseModel):
    passage_id: str
    doc_name: str
    version: str
    page: int
    paragraph: int
    quote: str
    ocr_confidence: float = Field(ge=0.0, le=1.0)


class RawFinding(BaseModel):
    """Candidate finding emitted by deterministic rules before verification."""
    finding_id: str
    case_id: str
    rule_id: str
    rule_name: str
    rule_version: str
    severity_hint: SeverityLevel = "MEDIUM"
    what_was_found: str
    why_flagged: str
    evidence: FindingEvidence
    what_remains_uncertain: str
    what_needs_review: str
    comparison: dict[str, str] = Field(default_factory=dict)


class DecisionRecord(BaseModel):
    decision: DecisionType
    reason: str
    reviewer: str
    decided_at: str


class VerifiedFinding(RawFinding):
    """Finding that has passed strict verbatim-citation verification."""
    severity: SeverityLevel
    verified: bool = True
    citation_match: Literal["EXACT_VERBATIM"] = "EXACT_VERBATIM"
    status: FindingStatus = "OPEN"
    decision_record: Optional[DecisionRecord] = None


class DroppedFindingInfo(BaseModel):
    finding_id: str
    rule_id: str
    passage_id: str
    reason: str


class VerificationSummary(BaseModel):
    total_candidates: int
    verified_count: int
    dropped_count: int
    dropped_findings: list[DroppedFindingInfo] = Field(default_factory=list)
    rule_version: str


class AnalyzeResponse(BaseModel):
    case_id: str
    rule_version: str
    analyzed_at: str
    review_status: ReviewStatus
    findings: list[VerifiedFinding]
    verification: VerificationSummary
    time_to_onset_days: int
    source_data_modified: bool = False


class CaseSummary(BaseModel):
    case_id: str
    title: str
    is_synthetic: bool
    is_uploaded: bool = False
    received_date: str
    reporter: str
    patient: PatientInfo
    suspect_drug: SuspectDrug
    duration_days: Optional[int] = None
    therapy_start_date: str
    event_onset_date: str
    time_to_onset_days: int
    coded_events: list[str]
    seriousness: bool
    seriousness_criteria: list[str]
    outcome: str
    causality_assessment: Optional[str] = None
    similar_cases: list[SimilarCaseRef] = Field(default_factory=list)
    label_version_evaluated: Optional[str] = None
    label_references: list[LabelReference] = Field(default_factory=list)
    applied_followup_facts: list[str] = Field(default_factory=list)
    narrative: str
    passages: list[SourcePassage]
    review_status: ReviewStatus
    analyzed: bool
    finding_count: int
    open_finding_count: int
    highest_severity: Optional[SeverityLevel] = None
    last_analyzed_at: Optional[str] = None
    findings: list[VerifiedFinding] = Field(default_factory=list)
    verification: Optional[VerificationSummary] = None


class DecisionRequest(BaseModel):
    decision: DecisionType
    reason: str = ""
    reviewer: str = "PV Reviewer (Demo)"


class DecisionResponse(BaseModel):
    finding_id: str
    case_id: str
    status: FindingStatus
    decision_record: DecisionRecord
    review_status: ReviewStatus
    source_data_modified: bool = False
    audit_id: str


class AuditEntry(BaseModel):
    audit_id: str
    timestamp: str
    event_type: Literal[
        "CASE_ANALYZED",
        "FINDING_DROPPED_BY_VERIFIER",
        "DECISION_RECORDED",
    ]
    case_id: str
    finding_id: Optional[str] = None
    rule_version: str
    passage_ids: list[str] = Field(default_factory=list)
    inputs_snapshot: dict = Field(default_factory=dict)
    decision: Optional[str] = None
    reason: Optional[str] = None
    reviewer: Optional[str] = None
    previous_hash: str
    entry_hash: str


class AuditLogResponse(BaseModel):
    total_entries: int
    chain_valid: bool
    entries: list[AuditEntry]


class UploadCaseResponse(BaseModel):
    case: CaseSummary
    analysis: AnalyzeResponse
    extracted_chars: int
    parser_used: str
    source_data_modified: bool = False


class MetricsResponse(BaseModel):
    rule_version: str
    total_cases: int
    analyzed_cases: int
    flagged_cases: int
    clean_cases: int
    uploaded_cases: int
    total_verified_findings: int
    total_candidate_findings: int
    total_dropped_findings: int
    verbatim_verification_rate: float
    counts_by_rule: dict[str, int]
    counts_by_severity: dict[str, int]


class UserProfile(BaseModel):
    user_id: str
    name: str
    email: str
    role: str
    created_at: str


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(default="PV Reviewer", max_length=64)


class LoginRequest(BaseModel):
    email: str
    password: str


class AuthResponse(BaseModel):
    token: str
    user: UserProfile
