from __future__ import annotations

from .models import (
    DroppedFindingInfo,
    ICSRCase,
    RawFinding,
    SeverityLevel,
    VerificationSummary,
    VerifiedFinding,
)
from .rules import RULE_VERSION

SEVERITY_ORDER: dict[SeverityLevel, int] = {
    "HIGH": 0,
    "MEDIUM": 1,
    "LOW": 2,
}


def rank_severity(finding: RawFinding) -> SeverityLevel:
    """Deterministic severity ranking for verified findings (S1–S10)."""
    if finding.rule_id in {"S1", "S4", "S6", "S8", "S9"}:
        return finding.severity_hint if finding.severity_hint in SEVERITY_ORDER else "HIGH"
    if finding.rule_id == "S5":
        return finding.severity_hint if finding.severity_hint in SEVERITY_ORDER else "HIGH"
    if finding.rule_id in {"S2", "S3", "S7", "S10"}:
        return "MEDIUM"
    return finding.severity_hint if finding.severity_hint in SEVERITY_ORDER else "LOW"


def verify_findings(
    case: ICSRCase,
    candidates: list[RawFinding],
    rule_version: str = RULE_VERSION,
) -> tuple[list[VerifiedFinding], VerificationSummary]:
    """Strict grounding verifier.

    Drops any candidate finding whose cited `evidence.passage_id` does not exist in
    the case OR whose `evidence.quote` does not appear verbatim inside that passage's
    text (exact substring match, zero fuzzy leniency).
    """
    passage_map = {p.passage_id: p for p in case.passages}
    verified: list[VerifiedFinding] = []
    dropped: list[DroppedFindingInfo] = []

    for candidate in candidates:
        passage_id = (candidate.evidence.passage_id or "").strip()
        quote = candidate.evidence.quote or ""

        if not passage_id:
            dropped.append(
                DroppedFindingInfo(
                    finding_id=candidate.finding_id,
                    rule_id=candidate.rule_id,
                    passage_id="",
                    reason="Missing passage_id citation.",
                )
            )
            continue

        passage = passage_map.get(passage_id)
        if passage is None:
            dropped.append(
                DroppedFindingInfo(
                    finding_id=candidate.finding_id,
                    rule_id=candidate.rule_id,
                    passage_id=passage_id,
                    reason=f"Cited passage_id '{passage_id}' does not exist in case {case.case_id}.",
                )
            )
            continue

        if not quote.strip():
            dropped.append(
                DroppedFindingInfo(
                    finding_id=candidate.finding_id,
                    rule_id=candidate.rule_id,
                    passage_id=passage_id,
                    reason="Empty quote — cannot verify verbatim grounding.",
                )
            )
            continue

        # STRICT exact verbatim substring check
        if quote not in passage.text:
            dropped.append(
                DroppedFindingInfo(
                    finding_id=candidate.finding_id,
                    rule_id=candidate.rule_id,
                    passage_id=passage_id,
                    reason="Cited quote does not appear verbatim in the source passage text.",
                )
            )
            continue

        # Ground evidence metadata strictly from the authoritative passage object
        grounded_evidence = candidate.evidence.model_copy(
            update={
                "doc_name": passage.doc_name,
                "version": passage.version,
                "page": passage.page,
                "paragraph": passage.paragraph,
                "ocr_confidence": passage.ocr_confidence,
            }
        )

        severity = rank_severity(candidate)
        verified.append(
            VerifiedFinding(
                **candidate.model_dump(exclude={"evidence"}),
                evidence=grounded_evidence,
                severity=severity,
                verified=True,
                citation_match="EXACT_VERBATIM",
                status="OPEN",
            )
        )

    # Sort HIGH -> MEDIUM -> LOW, then rule_id, then finding_id
    verified.sort(key=lambda f: (SEVERITY_ORDER[f.severity], f.rule_id, f.finding_id))

    summary = VerificationSummary(
        total_candidates=len(candidates),
        verified_count=len(verified),
        dropped_count=len(dropped),
        dropped_findings=dropped,
        rule_version=rule_version,
    )
    return verified, summary
