from __future__ import annotations

import hashlib
import json
from pathlib import Path

from fastapi.testclient import TestClient

from backend.main import DATA_PATH, create_app
from backend.models import FindingEvidence, ICSRCase, RawFinding
from backend.verifier import verify_findings


def _make_test_client(tmp_path: Path) -> TestClient:
    audit_path = tmp_path / "test_audit_log.jsonl"
    app = create_app(data_path=DATA_PATH, audit_log_path=audit_path)
    return TestClient(app)


def _load_demo_case(case_id: str) -> ICSRCase:
    with DATA_PATH.open("r", encoding="utf-8") as handle:
        raw_cases = json.load(handle)
    for item in raw_cases:
        if item["case_id"] == case_id:
            return ICSRCase(**item)
    raise AssertionError(f"Case {case_id} not found in {DATA_PATH}")


def test_list_cases_returns_all_four_demo_cases(tmp_path: Path) -> None:
    client = _make_test_client(tmp_path)
    res = client.get("/api/cases")
    assert res.status_code == 200
    cases = res.json()
    assert [c["case_id"] for c in cases] == ["DEMO-001", "DEMO-002", "DEMO-003", "DEMO-004"]
    assert all(c["review_status"] == "OPEN" for c in cases)
    assert all(c["is_synthetic"] is True for c in cases)


def test_demo_001_detects_s1_strength_conflict_with_low_ocr(tmp_path: Path) -> None:
    client = _make_test_client(tmp_path)
    res = client.post("/api/cases/DEMO-001/analyze")
    assert res.status_code == 200
    body = res.json()
    assert body["source_data_modified"] is False
    assert body["verification"]["dropped_count"] == 0
    assert len(body["findings"]) == 1

    f = body["findings"][0]
    assert f["rule_id"] == "S1"
    assert f["severity"] == "HIGH"
    assert f["verified"] is True
    assert f["citation_match"] == "EXACT_VERBATIM"
    assert f["evidence"]["passage_id"] == "DEMO-001-P03"
    assert f["evidence"]["doc_name"] == "Follow-up Letter"
    assert f["evidence"]["version"] == "v1"
    assert f["evidence"]["page"] == 2
    assert f["evidence"]["paragraph"] == 3
    assert f["evidence"]["ocr_confidence"] < 0.80
    assert "5 mg" in f["evidence"]["quote"]
    assert "50 mg" in f["what_was_found"]
    # All 5 parts populated
    for field in ("what_was_found", "why_flagged", "evidence", "what_remains_uncertain", "what_needs_review"):
        assert f[field]


def test_demo_002_detects_s2_and_s3(tmp_path: Path) -> None:
    client = _make_test_client(tmp_path)
    res = client.post("/api/cases/DEMO-002/analyze")
    assert res.status_code == 200
    body = res.json()
    rule_ids = {f["rule_id"] for f in body["findings"]}
    assert rule_ids == {"S2", "S3"}
    assert body["verification"]["dropped_count"] == 0

    s2 = next(f for f in body["findings"] if f["rule_id"] == "S2")
    assert "Itching and a raised rash" in s2["evidence"]["quote"]
    assert s2["severity"] == "MEDIUM"

    s3 = next(f for f in body["findings"] if f["rule_id"] == "S3")
    assert "Hospitalisation" in s3["what_was_found"]
    assert "Recovered" in s3["what_was_found"]
    assert s3["severity"] == "MEDIUM"


def test_demo_003_detects_s4_onset_date_conflict(tmp_path: Path) -> None:
    client = _make_test_client(tmp_path)
    res = client.post("/api/cases/DEMO-003/analyze")
    assert res.status_code == 200
    body = res.json()
    assert len(body["findings"]) == 1

    f = body["findings"][0]
    assert f["rule_id"] == "S4"
    assert f["severity"] == "HIGH"
    assert "12 May 2026" in f["evidence"]["quote"]
    assert "21 May 2026" in f["what_was_found"]
    assert "2 days" in f["what_was_found"]
    assert "11 days" in f["what_was_found"]


def test_demo_004_clean_control_returns_zero_flags(tmp_path: Path) -> None:
    client = _make_test_client(tmp_path)
    res = client.post("/api/cases/DEMO-004/analyze")
    assert res.status_code == 200
    body = res.json()
    assert body["findings"] == []
    assert body["verification"]["total_candidates"] == 0
    assert body["verification"]["verified_count"] == 0
    assert body["verification"]["dropped_count"] == 0
    assert body["review_status"] == "CHECKED"


def test_verifier_drops_hallucinated_and_uncited_findings() -> None:
    case = _load_demo_case("DEMO-001")
    valid_passage = case.passages[2]  # DEMO-001-P03

    candidates = [
        # Valid verbatim quote -> MUST PASS
        RawFinding(
            finding_id="TEST-VALID",
            case_id=case.case_id,
            rule_id="S1",
            rule_name="Strength / Unit Conflict",
            rule_version="1.2.0",
            severity_hint="HIGH",
            what_was_found="Valid finding",
            why_flagged="Test reason",
            evidence=FindingEvidence(
                passage_id=valid_passage.passage_id,
                doc_name=valid_passage.doc_name,
                version=valid_passage.version,
                page=valid_passage.page,
                paragraph=valid_passage.paragraph,
                quote="amlodipine 5 mg once daily",
                ocr_confidence=valid_passage.ocr_confidence,
            ),
            what_remains_uncertain="OCR check needed",
            what_needs_review="Verify scan",
        ),
        # Hallucinated / paraphrased quote not verbatim in passage -> MUST DROP
        RawFinding(
            finding_id="TEST-HALLUCINATED",
            case_id=case.case_id,
            rule_id="S1",
            rule_name="Strength / Unit Conflict",
            rule_version="1.2.0",
            severity_hint="HIGH",
            what_was_found="Paraphrased finding",
            why_flagged="Test reason",
            evidence=FindingEvidence(
                passage_id=valid_passage.passage_id,
                doc_name=valid_passage.doc_name,
                version=valid_passage.version,
                page=valid_passage.page,
                paragraph=valid_passage.paragraph,
                quote="Patient took 500 mg of amlodipine yesterday.",
                ocr_confidence=valid_passage.ocr_confidence,
            ),
            what_remains_uncertain="Unknown",
            what_needs_review="Drop me",
        ),
        # Unknown passage_id -> MUST DROP
        RawFinding(
            finding_id="TEST-UNKNOWN-PASSAGE",
            case_id=case.case_id,
            rule_id="S2",
            rule_name="Uncoded Symptom Term",
            rule_version="1.2.0",
            severity_hint="MEDIUM",
            what_was_found="Bad citation",
            why_flagged="Test reason",
            evidence=FindingEvidence(
                passage_id="DEMO-001-P99",
                doc_name="Imaginary Doc",
                version="v1",
                page=1,
                paragraph=1,
                quote="amlodipine 5 mg once daily",
                ocr_confidence=0.9,
            ),
            what_remains_uncertain="Unknown",
            what_needs_review="Drop me",
        ),
        # Empty quote -> MUST DROP
        RawFinding(
            finding_id="TEST-EMPTY-QUOTE",
            case_id=case.case_id,
            rule_id="S3",
            rule_name="Seriousness / Outcome Tension",
            rule_version="1.2.0",
            severity_hint="MEDIUM",
            what_was_found="Empty quote",
            why_flagged="Test reason",
            evidence=FindingEvidence(
                passage_id=valid_passage.passage_id,
                doc_name=valid_passage.doc_name,
                version=valid_passage.version,
                page=valid_passage.page,
                paragraph=valid_passage.paragraph,
                quote="   ",
                ocr_confidence=valid_passage.ocr_confidence,
            ),
            what_remains_uncertain="Unknown",
            what_needs_review="Drop me",
        ),
    ]

    verified, summary = verify_findings(case, candidates)
    assert summary.total_candidates == 4
    assert summary.verified_count == 1
    assert summary.dropped_count == 3
    assert [f.finding_id for f in verified] == ["TEST-VALID"]
    dropped_ids = {d.finding_id for d in summary.dropped_findings}
    assert dropped_ids == {"TEST-HALLUCINATED", "TEST-UNKNOWN-PASSAGE", "TEST-EMPTY-QUOTE"}


def test_decision_requires_reason_on_dismiss_and_never_modifies_source(tmp_path: Path) -> None:
    before_hash = hashlib.sha256(DATA_PATH.read_bytes()).hexdigest()
    client = _make_test_client(tmp_path)

    analyze_res = client.post("/api/cases/DEMO-001/analyze")
    finding_id = analyze_res.json()["findings"][0]["finding_id"]

    # Dismiss without reason -> 422
    bad_dismiss = client.post(
        f"/api/findings/{finding_id}/decision",
        json={"decision": "DISMISS", "reason": "   "},
    )
    assert bad_dismiss.status_code == 422

    # Dismiss with reason -> 200 and updates review_status to REVIEWED
    good_dismiss = client.post(
        f"/api/findings/{finding_id}/decision",
        json={
            "decision": "DISMISS",
            "reason": "Verified original scan shows 50 mg; OCR misread smudge.",
            "reviewer": "Dr. Mehta",
        },
    )
    assert good_dismiss.status_code == 200
    body = good_dismiss.json()
    assert body["status"] == "DISMISSED"
    assert body["review_status"] == "REVIEWED"
    assert body["source_data_modified"] is False

    # Audit log is append-only and hash-chain valid
    audit_res = client.get("/api/audit")
    assert audit_res.status_code == 200
    audit = audit_res.json()
    assert audit["chain_valid"] is True
    assert audit["total_entries"] == 2
    assert audit["entries"][0]["event_type"] == "CASE_ANALYZED"
    assert audit["entries"][1]["event_type"] == "DECISION_RECORDED"
    assert audit["entries"][1]["decision"] == "DISMISS"
    assert audit["entries"][1]["reviewer"] == "Dr. Mehta"

    # Source cases.json byte-for-byte unchanged
    after_hash = hashlib.sha256(DATA_PATH.read_bytes()).hexdigest()
    assert after_hash == before_hash
