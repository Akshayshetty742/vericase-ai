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
    users_path = tmp_path / "test_users.json"
    app = create_app(data_path=DATA_PATH, audit_log_path=audit_path, users_path=users_path)
    return TestClient(app)


def _load_demo_case(case_id: str) -> ICSRCase:
    with DATA_PATH.open("r", encoding="utf-8") as handle:
        raw_cases = json.load(handle)
    for item in raw_cases:
        if item["case_id"] == case_id:
            return ICSRCase(**item)
    raise AssertionError(f"Case {case_id} not found in {DATA_PATH}")


def test_list_cases_returns_all_ten_demo_cases(tmp_path: Path) -> None:
    client = _make_test_client(tmp_path)
    res = client.get("/api/cases")
    assert res.status_code == 200
    cases = res.json()
    expected = [f"DEMO-{i:03d}" for i in range(1, 11)]
    assert [c["case_id"] for c in cases] == expected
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


def test_demo_005_to_010_trigger_exact_rules_s5_to_s10(tmp_path: Path) -> None:
    client = _make_test_client(tmp_path)
    expected_rules = {
        "DEMO-005": "S5",
        "DEMO-006": "S6",
        "DEMO-007": "S7",
        "DEMO-008": "S8",
        "DEMO-009": "S9",
        "DEMO-010": "S10",
    }
    for case_id, rule_id in expected_rules.items():
        res = client.post(f"/api/cases/{case_id}/analyze")
        assert res.status_code == 200, f"{case_id} failed: {res.text}"
        body = res.json()
        assert body["rule_version"] == "2.0.0"
        assert body["verification"]["dropped_count"] == 0
        rule_ids = [f["rule_id"] for f in body["findings"]]
        assert rule_ids == [rule_id], f"{case_id} expected [{rule_id}], got {rule_ids}"
        assert body["findings"][0]["citation_match"] == "EXACT_VERBATIM"


def test_upload_txt_document_and_metrics_without_mutating_source(tmp_path: Path) -> None:
    before_hash = hashlib.sha256(DATA_PATH.read_bytes()).hexdigest()
    client = _make_test_client(tmp_path)

    # Analyze all 10 baseline cases first
    for i in range(1, 11):
        assert client.post(f"/api/cases/DEMO-{i:03d}/analyze").status_code == 200

    txt_content = (
        "Follow-up Letter from GP clinic.\n\n"
        "Patient had been taking amlodipine 5 mg once daily prior to admission."
    ).encode("utf-8")

    upload_res = client.post(
        "/api/cases/upload",
        files={"file": ("gp_followup.txt", txt_content, "text/plain")},
        data={
            "drug_name": "Amlodipine",
            "dose_value": "50",
            "dose_unit": "mg",
            "frequency": "once daily",
            "therapy_start_date": "2026-04-01",
            "event_onset_date": "2026-04-03",
            "coded_events": "Hypotension",
            "outcome": "Recovering",
            "seriousness_criteria": "Hospitalisation",
        },
    )
    assert upload_res.status_code == 200
    uploaded = upload_res.json()
    assert uploaded["source_data_modified"] is False
    assert uploaded["case"]["is_uploaded"] is True
    assert uploaded["case"]["case_id"].startswith("UPL-")
    assert len(uploaded["analysis"]["findings"]) == 1
    assert uploaded["analysis"]["findings"][0]["rule_id"] == "S1"

    metrics_res = client.get("/api/metrics")
    assert metrics_res.status_code == 200
    metrics = metrics_res.json()
    assert metrics["rule_version"] == "2.0.0"
    assert metrics["total_cases"] == 11
    assert metrics["analyzed_cases"] == 11
    assert metrics["uploaded_cases"] == 1
    assert metrics["clean_cases"] == 1  # DEMO-004
    assert metrics["flagged_cases"] == 10
    assert metrics["verbatim_verification_rate"] == 100.0
    for i in range(1, 11):
        assert metrics["counts_by_rule"][f"S{i}"] >= 1

    # Confirm data/cases.json is still byte-for-byte unchanged
    after_hash = hashlib.sha256(DATA_PATH.read_bytes()).hexdigest()
    assert after_hash == before_hash


def test_auth_demo_login_register_me_and_audit_stamping(tmp_path: Path) -> None:
    client = _make_test_client(tmp_path)

    # Unauthenticated /me -> 401
    assert client.get("/api/auth/me").status_code == 401

    # Seeded demo login works
    demo_login = client.post(
        "/api/auth/login",
        json={"email": "reviewer@vericase.ai", "password": "demo-password-123"},
    )
    assert demo_login.status_code == 200
    demo_data = demo_login.json()
    assert demo_data["user"]["name"] == "Dr. Demo Reviewer"
    assert demo_data["user"]["role"] == "PV Reviewer"
    demo_token = demo_data["token"]

    # Wrong password -> 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "reviewer@vericase.ai", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    # Register new user -> 201
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Dr. Ananya Rao",
            "email": "ananya@vericase.ai",
            "password": "secure-password-456",
            "role": "Safety Physician",
        },
    )
    assert reg.status_code == 201
    reg_token = reg.json()["token"]

    # Duplicate email -> 409
    dup = client.post(
        "/api/auth/register",
        json={
            "name": "Duplicate User",
            "email": "ananya@vericase.ai",
            "password": "another-password",
            "role": "PV Reviewer",
        },
    )
    assert dup.status_code == 409

    # /me returns authenticated profile
    me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {reg_token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "ananya@vericase.ai"
    assert me_res.json()["role"] == "Safety Physician"

    # Authenticated decision stamps user's name + email into audit log
    analyze_res = client.post("/api/cases/DEMO-001/analyze")
    fid = analyze_res.json()["findings"][0]["finding_id"]
    dec_res = client.post(
        f"/api/findings/{fid}/decision",
        headers={"Authorization": f"Bearer {demo_token}"},
        json={"decision": "ACCEPT", "reason": "Confirmed discrepancy"},
    )
    assert dec_res.status_code == 200
    assert dec_res.json()["decision_record"]["reviewer"] == "Dr. Demo Reviewer (reviewer@vericase.ai)"

    audit_entries = client.get("/api/audit").json()["entries"]
    decision_entry = next(e for e in audit_entries if e["event_type"] == "DECISION_RECORDED")
    assert decision_entry["reviewer"] == "Dr. Demo Reviewer (reviewer@vericase.ai)"
