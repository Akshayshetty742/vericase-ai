from __future__ import annotations

import re
from datetime import date, datetime
from typing import Optional

from .models import FindingEvidence, ICSRCase, RawFinding, SourcePassage

RULE_VERSION = "2.0.0"

FREQUENCY_TO_DAILY: dict[str, float] = {
    "once daily": 1.0,
    "qd": 1.0,
    "od": 1.0,
    "twice daily": 2.0,
    "bid": 2.0,
    "three times daily": 3.0,
    "tid": 3.0,
    "four times daily": 4.0,
    "qid": 4.0,
}

FREQUENCY_PATTERN = re.compile(
    r"\b(once daily|twice daily|three times daily|four times daily)\b",
    re.IGNORECASE,
)

NUMBERED_FACT_PATTERN = re.compile(r"\(\d+\)\s*([^;.(]+(?:\([^)]*\))?[^;.]*)")

# Normalization factors to milligrams (for comparable mass units)
UNIT_TO_MG = {
    "mcg": 0.001,
    "ug": 0.001,
    "µg": 0.001,
    "mg": 1.0,
    "g": 1000.0,
}

# Controlled symptom lexicon mapping natural-language phrase -> canonical MedDRA-like PT
SYMPTOM_LEXICON: list[tuple[str, str, Optional[str]]] = [
    ("itching and a raised rash", "Pruritus", "Also review qualifier 'raised rash' for potential Urticaria specificity."),
    ("itching", "Pruritus", None),
    ("pruritus", "Pruritus", None),
    ("hives", "Urticaria", None),
    ("urticaria", "Urticaria", None),
    ("rash", "Rash", None),
    ("hypotension", "Hypotension", None),
    ("acute kidney injury", "Acute kidney injury", None),
    ("cough", "Cough", None),
    ("shortness of breath", "Dyspnoea", None),
    ("dyspnoea", "Dyspnoea", None),
    ("dyspnea", "Dyspnoea", None),
    ("dizziness", "Dizziness", None),
    ("nausea", "Nausea", None),
    ("vomiting", "Vomiting", None),
    ("headache", "Headache", None),
    ("swelling", "Oedema", None),
    ("angioedema", "Angioedema", None),
]

DATE_PATTERNS = [
    re.compile(r"\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{4})\b", re.IGNORECASE),
    re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b"),
]

MONTH_MAP = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}

DOSE_PATTERN = re.compile(
    r"\b(\d+(?:\.\d+)?)\s*(mcg|ug|µg|mg|g|mL|ml|IU)\b",
    re.IGNORECASE,
)

ONSET_CUE_WORDS = (
    "onset",
    "rose",
    "elevat",
    "developed",
    "presented",
    "started having",
    "admitted",
    "creatinine",
    "reaction",
    "symptom",
    "event",
)

START_CUE_WORDS = (
    "starting",
    "started",
    "initiating",
    "initiated",
    "commenced",
    "therapy initiation",
)


def parse_iso_date(value: str) -> date:
    return datetime.strptime(value, "%Y-%m-%d").date()


def calculate_tto_days(case: ICSRCase) -> int:
    start = parse_iso_date(case.therapy_start_date)
    onset = parse_iso_date(case.event_onset_date)
    return (onset - start).days


def _extract_sentence_containing(text: str, start: int, end: int) -> str:
    """Return the exact verbatim sentence substring containing [start:end]."""
    left = text.rfind(". ", 0, start)
    sent_start = 0 if left == -1 else left + 2
    right = text.find(".", end)
    sent_end = len(text) if right == -1 else right + 1
    return text[sent_start:sent_end].strip()


def _format_dose(value: float, unit: str) -> str:
    display_val = int(value) if float(value).is_integer() else value
    return f"{display_val} {unit}"


def _format_date_human(d: date) -> str:
    return d.strftime("%d %b %Y")


def _normalize_to_mg(value: float, unit: str) -> Optional[float]:
    factor = UNIT_TO_MG.get(unit.lower())
    if factor is None:
        return None
    return round(value * factor, 6)


def _ocr_note(passage: SourcePassage) -> str:
    pct = int(round(passage.ocr_confidence * 100))
    if passage.ocr_confidence < 0.80:
        return (
            f"OCR confidence on {passage.doc_name} ({passage.version}, p{passage.page} para {passage.paragraph}) "
            f"is LOW ({pct}%), so the scanned digit/character could reflect an OCR misread rather than a true source discrepancy."
        )
    return (
        f"OCR confidence is adequate ({pct}%), though source document intent and any later amendments "
        f"should still be verified by a qualified pharmacovigilance specialist."
    )


def _build_evidence(passage: SourcePassage, quote: str) -> FindingEvidence:
    return FindingEvidence(
        passage_id=passage.passage_id,
        doc_name=passage.doc_name,
        version=passage.version,
        page=passage.page,
        paragraph=passage.paragraph,
        quote=quote,
        ocr_confidence=passage.ocr_confidence,
    )


def check_s1_strength_conflict(case: ICSRCase) -> list[RawFinding]:
    """S1: Deterministic check for suspect drug strength / unit conflicts."""
    findings: list[RawFinding] = []
    structured_val = float(case.suspect_drug.dose_value)
    structured_unit = case.suspect_drug.dose_unit
    structured_mg = _normalize_to_mg(structured_val, structured_unit)
    drug_lower = case.suspect_drug.name.lower()

    # If a v2+ correction passage explicitly supersedes v1 and matches the structured dose,
    # treat v1 mismatch as S6 (correction propagation) rather than S1.
    has_v2_correction = any(
        p.version.lower() not in {"v1", "1", "1.0"}
        and "correction" in p.text.lower()
        and drug_lower in p.text.lower()
        for p in case.passages
    )

    for passage in case.passages:
        if has_v2_correction and passage.version.lower() in {"v1", "1", "1.0"}:
            continue
        text_lower = passage.text.lower()
        if drug_lower not in text_lower:
            continue

        for match in DOSE_PATTERN.finditer(passage.text):
            # In correction passages, skip historical values explicitly superseded ("rather than 2 mg")
            prefix = text_lower[max(0, match.start() - 28):match.start()]
            suffix = text_lower[match.end():min(len(text_lower), match.end() + 28)]
            if "rather than" in prefix or "instead of" in prefix or "previously reported" in suffix:
                continue
            # Ensure this dose belongs to the suspect drug (not a concomitant medication mentioned nearby)
            drug_window = text_lower[max(0, match.start() - 32):match.start()]
            if drug_lower not in drug_window:
                continue
            found_val = float(match.group(1))
            found_unit = match.group(2)
            found_mg = _normalize_to_mg(found_val, found_unit)

            is_conflict = False
            if structured_mg is not None and found_mg is not None:
                if abs(structured_mg - found_mg) > 1e-6:
                    is_conflict = True
            elif found_unit.lower() != structured_unit.lower() or abs(found_val - structured_val) > 1e-6:
                is_conflict = True

            if not is_conflict:
                continue

            quote = _extract_sentence_containing(passage.text, match.start(), match.end())
            structured_str = _format_dose(structured_val, structured_unit)
            found_str = _format_dose(found_val, found_unit)

            ratio_note = ""
            if structured_mg and found_mg and found_mg > 0:
                ratio = structured_mg / found_mg
                if ratio >= 2 or ratio <= 0.5:
                    display_ratio = ratio if ratio >= 1 else (1 / ratio)
                    direction = "higher" if ratio > 1 else "lower"
                    ratio_note = f" ({display_ratio:g}× {direction} in structured case)"

            ocr_pct = int(round(passage.ocr_confidence * 100))
            severity_hint = "HIGH" if (
                structured_mg and found_mg and (max(structured_mg / found_mg, found_mg / structured_mg) >= 2.0)
            ) else "MEDIUM"

            findings.append(
                RawFinding(
                    finding_id=f"{case.case_id}-S1-{passage.passage_id}",
                    case_id=case.case_id,
                    rule_id="S1",
                    rule_name="Strength / Unit Conflict",
                    rule_version=RULE_VERSION,
                    severity_hint=severity_hint,
                    what_was_found=(
                        f"Dose strength mismatch for {case.suspect_drug.name}: structured case lists "
                        f"{structured_str} {case.suspect_drug.frequency}, while {passage.doc_name} "
                        f"({passage.version}, p{passage.page} para {passage.paragraph}) states {found_str}{ratio_note}."
                    ),
                    why_flagged=(
                        f"A strength or unit discrepancy directly impacts exposure assessment, overdose evaluation, "
                        f"and regulatory seriousness reporting under ICH E2B(R3). Automated comparison normalized "
                        f"units and detected {structured_str} ≠ {found_str}."
                    ),
                    evidence=_build_evidence(passage, quote),
                    what_remains_uncertain=(
                        f"{_ocr_note(passage)} It is also unconfirmed whether the patient took a different dose "
                        f"than originally prescribed prior to the event."
                    ),
                    what_needs_review=(
                        f"Inspect the original scanned {passage.doc_name} ({passage.version}, p{passage.page} para {passage.paragraph}) "
                        f"at full resolution (OCR {ocr_pct}%). Confirm the true administered dose with the reporter or GP "
                        f"before making any case correction; do not auto-overwrite structured data."
                    ),
                    comparison={
                        "Structured Case": structured_str,
                        "Source Passage": found_str,
                        "OCR Confidence": f"{ocr_pct}%",
                    },
                )
            )
            break  # One finding per conflicting passage

    return findings


def check_s2_uncoded_symptoms(case: ICSRCase) -> list[RawFinding]:
    """S2: Deterministic check for narrative/source symptom terms not present in coded_events."""
    findings: list[RawFinding] = []
    coded_lower = {event.strip().lower() for event in case.coded_events}

    # Map canonical PT equivalents so coded "Rash" recognizes "rash"
    covered_terms = set(coded_lower)
    if "rash" in coded_lower:
        covered_terms.add("rash")

    for passage in case.passages:
        text_lower = passage.text.lower()
        # Check combined phrase first for crisp, non-duplicative reporting
        combined_idx = text_lower.find("itching and a raised rash")
        if combined_idx != -1 and "pruritus" not in covered_terms and "itching" not in covered_terms:
            quote = _extract_sentence_containing(
                passage.text,
                combined_idx,
                combined_idx + len("itching and a raised rash"),
            )
            findings.append(
                RawFinding(
                    finding_id=f"{case.case_id}-S2-{passage.passage_id}",
                    case_id=case.case_id,
                    rule_id="S2",
                    rule_name="Uncoded Symptom Term",
                    rule_version=RULE_VERSION,
                    severity_hint="MEDIUM",
                    what_was_found=(
                        f"Source passage describes \"Itching and a raised rash\", but only "
                        f"{', '.join(case.coded_events)} is coded in the structured event list. "
                        f"\"Itching\" (candidate term: Pruritus) is uncoded, and \"raised rash\" should be checked for specificity."
                    ),
                    why_flagged=(
                        f"Incomplete MedDRA event coding can under-report hypersensitivity features and weaken "
                        f"aggregate signal detection for cutaneous drug reactions."
                    ),
                    evidence=_build_evidence(passage, quote),
                    what_remains_uncertain=(
                        f"Whether the reporter intended \"raised rash\" as a simple descriptor of Rash or a distinct "
                        f"morphological entity (e.g., Urticaria / maculopapular rash) requires clinical judgment, "
                        f"as does whether itching warrants a separate PT (Pruritus)."
                    ),
                    what_needs_review=(
                        f"Review MedDRA coding guidelines with the case processor: evaluate adding PT 'Pruritus' "
                        f"and confirm whether 'Rash' adequately captures 'raised rash' or should be refined/queried."
                    ),
                    comparison={
                        "Coded Events": ", ".join(case.coded_events) or "None",
                        "Source Phrase": "Itching and a raised rash",
                        "Candidate Missing Term": "Pruritus (+ Urticaria check)",
                    },
                )
            )
            continue

        # General lexicon scan for any other uncoded symptoms
        seen_canonicals: set[str] = set()
        for phrase, canonical, extra_note in SYMPTOM_LEXICON:
            if phrase == "itching and a raised rash":
                continue
            if canonical.lower() in covered_terms or canonical.lower() in seen_canonicals:
                continue
            match = re.search(rf"\b{re.escape(phrase)}\b", passage.text, re.IGNORECASE)
            if not match:
                continue
            seen_canonicals.add(canonical.lower())
            quote = _extract_sentence_containing(passage.text, match.start(), match.end())
            note_suffix = f" {extra_note}" if extra_note else ""
            findings.append(
                RawFinding(
                    finding_id=f"{case.case_id}-S2-{passage.passage_id}-{canonical.upper().replace(' ', '_')}",
                    case_id=case.case_id,
                    rule_id="S2",
                    rule_name="Uncoded Symptom Term",
                    rule_version=RULE_VERSION,
                    severity_hint="MEDIUM",
                    what_was_found=(
                        f"Source passage mentions \"{match.group(0)}\" (candidate term: {canonical}), "
                        f"which is not present in coded events ({', '.join(case.coded_events) or 'None'})."
                    ),
                    why_flagged=(
                        f"Every clinically distinct adverse symptom documented in source text should be assessed "
                        f"for MedDRA coding to preserve safety signal completeness."
                    ),
                    evidence=_build_evidence(passage, quote),
                    what_remains_uncertain=(
                        f"Context may indicate a symptom attributable to the underlying condition, medical history, "
                        f"or an umbrella term already represented in the case.{note_suffix}"
                    ),
                    what_needs_review=(
                        f"Verify clinical attribution in the source document and confirm whether '{canonical}' "
                        f"should be added to coded events."
                    ),
                    comparison={
                        "Coded Events": ", ".join(case.coded_events) or "None",
                        "Source Term": match.group(0),
                        "Candidate Term": canonical,
                    },
                )
            )

    return findings


def check_s3_seriousness_outcome(case: ICSRCase) -> list[RawFinding]:
    """S3: Deterministic check for seriousness vs. outcome alignment requiring verification."""
    findings: list[RawFinding] = []
    criteria_lower = {c.strip().lower() for c in case.seriousness_criteria}
    outcome_lower = case.outcome.strip().lower()

    has_hospitalisation = any("hospitalis" in c or "hospitaliz" in c for c in criteria_lower)
    is_recovered = outcome_lower in {"recovered", "resolved", "recovered/resolved"}

    if not (case.seriousness and has_hospitalisation and is_recovered):
        return findings

    # Find best supporting passage mentioning hospitalised/discharged/recovered
    chosen_passage: Optional[SourcePassage] = None
    chosen_quote: str = ""
    for passage in case.passages:
        text_lower = passage.text.lower()
        if ("hospital" in text_lower or "admitted" in text_lower) and (
            "recovered" in text_lower or "discharged" in text_lower
        ):
            chosen_passage = passage
            chosen_quote = passage.text.strip()
            break

    if chosen_passage is None:
        return findings

    findings.append(
        RawFinding(
            finding_id=f"{case.case_id}-S3-{chosen_passage.passage_id}",
            case_id=case.case_id,
            rule_id="S3",
            rule_name="Seriousness / Outcome Tension",
            rule_version=RULE_VERSION,
            severity_hint="MEDIUM",
            what_was_found=(
                f"Structured case marks seriousness as Hospitalisation alongside final outcome "
                f"\"{case.outcome}\". Both fields appear together in {chosen_passage.doc_name} "
                f"({chosen_passage.version}, p{chosen_passage.page} para {chosen_passage.paragraph})."
            ),
            why_flagged=(
                f"Pairing Hospitalisation seriousness with a Recovered outcome requires verification that "
                f"the admission qualified as an inpatient hospitalisation (vs. brief ER observation) and that "
                f"recovery date, discharge timing, and seriousness classification remain accurate."
            ),
            evidence=_build_evidence(chosen_passage, chosen_quote),
            what_remains_uncertain=(
                f"The passage notes an overnight stay and recovery, but does not provide exact admission/discharge "
                f"timestamps or confirm whether recovery occurred strictly after formal inpatient discharge."
            ),
            what_needs_review=(
                f"Confirm inpatient admission criteria (midnight/overnight stay vs. short observation), "
                f"verify recovery date aligns with discharge summary, and keep Hospitalisation flagged if inpatient "
                f"criteria were genuinely met even though the patient recovered."
            ),
            comparison={
                "Seriousness Criterion": ", ".join(case.seriousness_criteria),
                "Structured Outcome": case.outcome,
                "Check Focus": "Admission vs. recovery alignment",
            },
        )
    )

    return findings


def _extract_dates_with_spans(text: str) -> list[tuple[date, int, int, str]]:
    results: list[tuple[date, int, int, str]] = []
    # Pattern 1: DD Mon YYYY
    for m in DATE_PATTERNS[0].finditer(text):
        day = int(m.group(1))
        month = MONTH_MAP[m.group(2)[:3].lower()]
        year = int(m.group(3))
        try:
            results.append((date(year, month, day), m.start(), m.end(), m.group(0)))
        except ValueError:
            continue
    # Pattern 2: YYYY-MM-DD
    for m in DATE_PATTERNS[1].finditer(text):
        try:
            d = date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            results.append((d, m.start(), m.end(), m.group(0)))
        except ValueError:
            continue
    results.sort(key=lambda item: item[1])
    return results


def check_s4_onset_date_conflict(case: ICSRCase) -> list[RawFinding]:
    """S4: Deterministic check for event onset date and time-to-onset (TTO) conflicts."""
    findings: list[RawFinding] = []
    therapy_start = parse_iso_date(case.therapy_start_date)
    structured_onset = parse_iso_date(case.event_onset_date)
    structured_tto = (structured_onset - therapy_start).days

    for passage in case.passages:
        text_lower = passage.text.lower()
        date_hits = _extract_dates_with_spans(passage.text)
        if not date_hits:
            continue

        for found_date, start, end, raw_str in date_hits:
            # Skip dates that already match structured therapy start or onset
            if found_date == therapy_start or found_date == structured_onset:
                continue

            # Check local context before the date to ensure it relates to onset/reaction, not therapy start
            prefix = text_lower[max(0, start - 50):start]
            if any(cue in prefix for cue in START_CUE_WORDS) and not any(cue in prefix for cue in ONSET_CUE_WORDS):
                continue
            if not any(cue in text_lower for cue in ONSET_CUE_WORDS):
                continue

            source_tto = (found_date - therapy_start).days
            delta_days = abs(structured_tto - source_tto)
            if delta_days == 0:
                continue

            quote = _extract_sentence_containing(passage.text, start, end)
            severity_hint = "HIGH" if delta_days >= 7 else "MEDIUM"

            findings.append(
                RawFinding(
                    finding_id=f"{case.case_id}-S4-{passage.passage_id}",
                    case_id=case.case_id,
                    rule_id="S4",
                    rule_name="Onset Date / TTO Conflict",
                    rule_version=RULE_VERSION,
                    severity_hint=severity_hint,
                    what_was_found=(
                        f"Event onset date conflict for {case.coded_events[0] if case.coded_events else 'event'}: "
                        f"structured case lists {_format_date_human(structured_onset)} ({structured_tto} days to onset), "
                        f"while {passage.doc_name} ({passage.version}, p{passage.page} para {passage.paragraph}) "
                        f"cites {raw_str} ({source_tto} days to onset) — a {delta_days}-day discrepancy."
                    ),
                    why_flagged=(
                        f"Time-to-onset ({source_tto} vs. {structured_tto} days) materially alters causality "
                        f"assessment (WHO-UMC / Naranjo), clinical plausibility, and expectedness evaluation. "
                        f"This is also a frequent transposition error ({structured_onset.day} vs. {found_date.day})."
                    ),
                    evidence=_build_evidence(passage, quote),
                    what_remains_uncertain=(
                        f"Whether {raw_str} represents an earlier laboratory prodrome (creatinine rise) while "
                        f"{_format_date_human(structured_onset)} reflects formal diagnosis, or whether the day digits "
                        f"were transposed during data entry, cannot be settled automatically."
                    ),
                    what_needs_review=(
                        f"Compare {passage.doc_name} ({passage.version}) against primary clinical/lab records to "
                        f"confirm earliest objective onset date and verify whether causality scoring must be updated."
                    ),
                    comparison={
                        "Structured Onset (TTO)": f"{_format_date_human(structured_onset)} ({structured_tto} days)",
                        "Source Onset (TTO)": f"{raw_str} ({source_tto} days)",
                        "Discrepancy": f"{delta_days} days",
                    },
                )
            )
            break

    return findings


def check_s5_frequency_mismatch(case: ICSRCase) -> list[RawFinding]:
    """S5: Deterministic check for dosing frequency / calculated daily-dose mismatches."""
    findings: list[RawFinding] = []
    structured_freq = case.suspect_drug.frequency.strip().lower()
    structured_mult = FREQUENCY_TO_DAILY.get(structured_freq)
    if structured_mult is None:
        return findings

    drug_lower = case.suspect_drug.name.lower()
    dose_val = float(case.suspect_drug.dose_value)
    dose_unit = case.suspect_drug.dose_unit
    structured_daily = dose_val * structured_mult

    for passage in case.passages:
        if drug_lower not in passage.text.lower():
            continue
        for match in FREQUENCY_PATTERN.finditer(passage.text):
            found_freq = match.group(1).strip().lower()
            found_mult = FREQUENCY_TO_DAILY.get(found_freq)
            if found_mult is None or abs(found_mult - structured_mult) < 1e-6:
                continue

            found_daily = dose_val * found_mult
            quote = _extract_sentence_containing(passage.text, match.start(), match.end())
            s_daily_str = _format_dose(structured_daily, dose_unit) + "/day"
            f_daily_str = _format_dose(found_daily, dose_unit) + "/day"
            severity_hint = "HIGH" if max(found_daily / structured_daily, structured_daily / found_daily) >= 2.0 else "MEDIUM"

            findings.append(
                RawFinding(
                    finding_id=f"{case.case_id}-S5-{passage.passage_id}",
                    case_id=case.case_id,
                    rule_id="S5",
                    rule_name="Frequency / Daily-Dose Mismatch",
                    rule_version=RULE_VERSION,
                    severity_hint=severity_hint,
                    what_was_found=(
                        f"Dosing frequency mismatch for {case.suspect_drug.name}: structured case lists "
                        f"\"{case.suspect_drug.frequency}\" ({s_daily_str}), while {passage.doc_name} "
                        f"({passage.version}, p{passage.page} para {passage.paragraph}) states "
                        f"\"{match.group(1)}\" ({f_daily_str})."
                    ),
                    why_flagged=(
                        f"A frequency discrepancy changes total daily exposure ({s_daily_str} vs. {f_daily_str}), "
                        f"which directly affects dose-response evaluation, toxicity plausibility, and E2B(R3) accuracy."
                    ),
                    evidence=_build_evidence(passage, quote),
                    what_remains_uncertain=(
                        f"Whether the pharmacy dispensing record reflects an updated regimen or a prior "
                        f"prescription before dose tapering is not confirmed in structured fields."
                    ),
                    what_needs_review=(
                        f"Reconcile structured frequency against {passage.doc_name} ({passage.version}) and confirm "
                        f"actual patient adherence/total daily dose prior to modifying the case."
                    ),
                    comparison={
                        "Structured Frequency": f"{case.suspect_drug.frequency} ({s_daily_str})",
                        "Source Frequency": f"{match.group(1)} ({f_daily_str})",
                        "Exposure Delta": f"{max(found_daily / structured_daily, structured_daily / found_daily):g}×",
                    },
                )
            )
            break

    return findings


def check_s6_correction_not_carried(case: ICSRCase) -> list[RawFinding]:
    """S6: Deterministic check when a v2 correction is not propagated to narrative/summary."""
    findings: list[RawFinding] = []
    drug_lower = case.suspect_drug.name.lower()
    structured_dose_str = _format_dose(case.suspect_drug.dose_value, case.suspect_drug.dose_unit)
    structured_mg = _normalize_to_mg(case.suspect_drug.dose_value, case.suspect_drug.dose_unit)
    narrative_lower = case.narrative.lower()

    if drug_lower not in narrative_lower:
        return findings

    # Find v2+ passage explicitly noting a correction matching current structured dose
    correction_passage: Optional[SourcePassage] = None
    for passage in case.passages:
        if passage.version.lower() not in {"v1", "1", "1.0"} and "correction" in passage.text.lower():
            if structured_dose_str.lower() in passage.text.lower():
                correction_passage = passage
                break

    if correction_passage is None:
        return findings

    # Look for stale dose in structured narrative that disagrees with v2 structured dose
    for match in DOSE_PATTERN.finditer(case.narrative):
        narr_val = float(match.group(1))
        narr_unit = match.group(2)
        narr_mg = _normalize_to_mg(narr_val, narr_unit)
        if structured_mg is not None and narr_mg is not None and abs(narr_mg - structured_mg) <= 1e-6:
            continue

        stale_dose_str = _format_dose(narr_val, narr_unit)
        quote = correction_passage.text.strip()
        findings.append(
            RawFinding(
                finding_id=f"{case.case_id}-S6-{correction_passage.passage_id}",
                case_id=case.case_id,
                rule_id="S6",
                rule_name="Correction Not Carried Through",
                rule_version=RULE_VERSION,
                severity_hint="HIGH",
                what_was_found=(
                    f"Follow-up {correction_passage.version} updates {case.suspect_drug.name} to "
                    f"{structured_dose_str} (matching the structured dose field), but the structured case "
                    f"narrative still reflects the superseded v1 dose ({stale_dose_str})."
                ),
                why_flagged=(
                    f"Partial propagation of follow-up corrections creates internal contradictions across "
                    f"safety database fields and can mislead regulatory reviewers reading the case narrative."
                ),
                evidence=_build_evidence(correction_passage, quote),
                what_remains_uncertain=(
                    f"Other downstream fields (e.g., sender comment, causality text, or aggregate line listings) "
                    f"may also retain stale v1 references and should be audited alongside the narrative."
                ),
                what_needs_review=(
                    f"Update the structured case narrative and summary text to reflect the verified "
                    f"{correction_passage.version} value ({structured_dose_str}) and re-run medical QA."
                ),
                comparison={
                    "v2 Structured Dose": structured_dose_str,
                    "Stale Narrative Dose": stale_dose_str,
                    "Correction Source": f"{correction_passage.doc_name} ({correction_passage.version})",
                },
            )
        )
        break

    return findings


def check_s7_causality_inconsistency(case: ICSRCase) -> list[RawFinding]:
    """S7: Deterministic comparison of case causality against similar historical cases."""
    findings: list[RawFinding] = []
    if not case.causality_assessment or not case.similar_cases:
        return findings

    current = case.causality_assessment.strip().lower()
    # Count causality ratings in similar historical cases
    rating_counts: dict[str, int] = {}
    for ref in case.similar_cases:
        key = ref.causality.strip()
        rating_counts[key] = rating_counts.get(key, 0) + 1

    majority_rating, majority_count = max(rating_counts.items(), key=lambda kv: kv[1])
    if majority_rating.lower() == current:
        return findings

    # Find passage mentioning the assigned causality
    chosen_passage: Optional[SourcePassage] = None
    chosen_quote = ""
    for passage in case.passages:
        idx = passage.text.lower().find(current)
        if idx != -1:
            chosen_passage = passage
            chosen_quote = _extract_sentence_containing(passage.text, idx, idx + len(current))
            break

    if chosen_passage is None:
        return findings

    total_refs = len(case.similar_cases)
    ref_ids = ", ".join(r.case_id for r in case.similar_cases)
    tto_range = f"{min(r.tto_days for r in case.similar_cases)}–{max(r.tto_days for r in case.similar_cases)}d"

    findings.append(
        RawFinding(
            finding_id=f"{case.case_id}-S7-{chosen_passage.passage_id}",
            case_id=case.case_id,
            rule_id="S7",
            rule_name="Causality Differs in Similar Cases",
            rule_version=RULE_VERSION,
            severity_hint="MEDIUM",
            what_was_found=(
                f"Assigned causality is \"{case.causality_assessment}\" for {case.suspect_drug.name} / "
                f"{', '.join(case.coded_events)}, whereas {majority_count} of {total_refs} similar historical "
                f"cases ({ref_ids}; TTO {tto_range}) are rated \"{majority_rating}\"."
            ),
            why_flagged=(
                f"Divergent causality ratings across comparable drug-event pairs can introduce bias in "
                f"signal evaluation, aggregate benefit-risk reviews, and regulatory inspection readiness."
            ),
            evidence=_build_evidence(chosen_passage, chosen_quote),
            what_remains_uncertain=(
                f"Case-specific confounders (concomitant medications, mechanical strain, or medical history) "
                f"not summarized in the reference table may legitimately justify an \"{case.causality_assessment}\" rating."
            ),
            what_needs_review=(
                f"Ask the medical reviewer to compare against reference cases ({ref_ids}) and either "
                f"harmonize causality to \"{majority_rating}\" or explicitly document the differentiating confounder."
            ),
            comparison={
                "Current Causality": case.causality_assessment,
                "Similar Cases Majority": f"{majority_rating} ({majority_count}/{total_refs})",
                "Ref TTO Range": tto_range,
            },
        )
    )
    return findings


def check_s8_listedness_label_version(case: ICSRCase) -> list[RawFinding]:
    """S8: Deterministic check of listedness against the label version in force on onset date."""
    findings: list[RawFinding] = []
    if not case.label_version_evaluated or not case.label_references or not case.coded_events:
        return findings

    onset = parse_iso_date(case.event_onset_date)
    eval_label = next(
        (lr for lr in case.label_references if lr.version.lower() == case.label_version_evaluated.lower()),
        None,
    )
    in_force_label = next(
        (
            lr for lr in case.label_references
            if parse_iso_date(lr.effective_from) <= onset <= parse_iso_date(lr.effective_to)
        ),
        None,
    )
    if not eval_label or not in_force_label or eval_label.version == in_force_label.version:
        return findings

    event = case.coded_events[0]
    event_lower = event.lower()
    in_eval = any(e.lower() == event_lower for e in eval_label.listed_events)
    in_force = any(e.lower() == event_lower for e in in_force_label.listed_events)

    if in_eval == in_force:
        return findings

    chosen_passage = next(
        (p for p in case.passages if eval_label.version.lower() in p.text.lower() or "listed" in p.text.lower()),
        None,
    )
    if chosen_passage is None:
        return findings

    eval_status = "Listed" if in_eval else "Unlisted"
    force_status = "Listed" if in_force else "Unlisted"

    findings.append(
        RawFinding(
            finding_id=f"{case.case_id}-S8-{chosen_passage.passage_id}",
            case_id=case.case_id,
            rule_id="S8",
            rule_name="Listedness vs. Label Version in Force",
            rule_version=RULE_VERSION,
            severity_hint="HIGH",
            what_was_found=(
                f"{event} onset occurred on {_format_date_human(onset)}, when label {in_force_label.version} "
                f"({in_force_label.effective_from} to {in_force_label.effective_to}) was in force — status: "
                f"{force_status}. However, expectedness was evaluated using label {eval_label.version} "
                f"(status: {eval_status})."
            ),
            why_flagged=(
                f"Misclassifying an Unlisted event as Listed using a later Core Data Sheet version can "
                f"suppress expedited regulatory reporting (e.g., 15-day SUSAR/alert report obligations)."
            ),
            evidence=_build_evidence(chosen_passage, chosen_passage.text.strip()),
            what_remains_uncertain=(
                f"Regional label effective dates (EMA/FDA/CDSCO) may differ from the Core Data Sheet date; "
                f"confirm the authoritative local reference safety information (RSI) applicable at onset."
            ),
            what_needs_review=(
                f"Re-evaluate expectedness for {event} against label {in_force_label.version} (in force on "
                f"{_format_date_human(onset)}) and verify whether expedited reporting timelines are impacted."
            ),
            comparison={
                f"In-Force ({in_force_label.version})": force_status,
                f"Evaluated ({eval_label.version})": eval_status,
                "Event Onset": case.event_onset_date,
            },
        )
    )
    return findings


def check_s9_regimen_outside_label(case: ICSRCase) -> list[RawFinding]:
    """S9: Deterministic check of prescribed daily dose and duration against reference label limits."""
    findings: list[RawFinding] = []
    if not case.label_references:
        return findings

    onset = parse_iso_date(case.event_onset_date)
    label = next(
        (
            lr for lr in case.label_references
            if parse_iso_date(lr.effective_from) <= onset <= parse_iso_date(lr.effective_to)
        ),
        case.label_references[0],
    )

    mult = FREQUENCY_TO_DAILY.get(case.suspect_drug.frequency.strip().lower(), 1.0)
    dose_mg = _normalize_to_mg(case.suspect_drug.dose_value, case.suspect_drug.dose_unit)
    daily_mg = dose_mg * mult if dose_mg is not None else None

    exceeds_dose = label.max_daily_dose_mg is not None and daily_mg is not None and daily_mg > label.max_daily_dose_mg + 1e-6
    exceeds_duration = (
        label.max_duration_days is not None
        and case.duration_days is not None
        and case.duration_days > label.max_duration_days
    )
    if not (exceeds_dose or exceeds_duration):
        return findings

    chosen_passage = next(
        (
            p for p in case.passages
            if case.suspect_drug.name.lower() in p.text.lower()
            and ("day" in p.text.lower() or "consecutive" in p.text.lower() or _format_dose(case.suspect_drug.dose_value, case.suspect_drug.dose_unit).lower() in p.text.lower())
        ),
        None,
    )
    if chosen_passage is None:
        return findings

    issues: list[str] = []
    comparison: dict[str, str] = {"Label Version": label.version}
    if exceeds_dose and daily_mg is not None:
        issues.append(f"daily dose {daily_mg:g} mg/day exceeds label max {label.max_daily_dose_mg:g} mg/day")
        comparison["Daily Dose"] = f"{daily_mg:g} mg (max {label.max_daily_dose_mg:g} mg)"
    if exceeds_duration and case.duration_days is not None:
        issues.append(f"duration {case.duration_days} days exceeds label max {label.max_duration_days} days")
        comparison["Duration"] = f"{case.duration_days}d (max {label.max_duration_days}d)"

    findings.append(
        RawFinding(
            finding_id=f"{case.case_id}-S9-{chosen_passage.passage_id}",
            case_id=case.case_id,
            rule_id="S9",
            rule_name="Regimen Outside Label",
            rule_version=RULE_VERSION,
            severity_hint="HIGH",
            what_was_found=(
                f"Prescribed {case.suspect_drug.name} regimen exceeds reference label ({label.version}) limits: "
                + " and ".join(issues) + "."
            ),
            why_flagged=(
                f"Off-label dosing or extended duration indicates potential medication error, overdose, "
                f"or unapproved use — requiring dedicated special-situation coding in pharmacovigilance."
            ),
            evidence=_build_evidence(chosen_passage, chosen_passage.text.strip()),
            what_remains_uncertain=(
                f"Whether the excess regimen reflects intentional off-label prescribing, a prescribing error, "
                f"or incorrect intake dates requires direct confirmation with the reporter."
            ),
            what_needs_review=(
                f"Verify actual daily dose and treatment duration, and assess whether MedDRA special-situation "
                f"terms (e.g., Off label use / Overdose) should be added to the case."
            ),
            comparison=comparison,
        )
    )
    return findings


def check_s10_partial_followup(case: ICSRCase) -> list[RawFinding]:
    """S10: Deterministic check when a follow-up letter lists multiple facts and only a subset are applied."""
    findings: list[RawFinding] = []
    applied_lower = [f.strip().lower() for f in case.applied_followup_facts]

    for passage in case.passages:
        if "follow-up" not in passage.doc_name.lower() and "follow-up" not in passage.text.lower():
            continue
        fact_matches = NUMBERED_FACT_PATTERN.findall(passage.text)
        if len(fact_matches) < 2:
            continue

        facts = [m.strip() for m in fact_matches if m.strip()]
        applied_count = 0
        unapplied: list[str] = []
        for fact in facts:
            fact_lower = fact.lower()
            if any(a and a in fact_lower for a in applied_lower):
                applied_count += 1
            else:
                unapplied.append(fact)

        if not unapplied:
            continue

        findings.append(
            RawFinding(
                finding_id=f"{case.case_id}-S10-{passage.passage_id}",
                case_id=case.case_id,
                rule_id="S10",
                rule_name="Partial Follow-up Applied",
                rule_version=RULE_VERSION,
                severity_hint="MEDIUM",
                what_was_found=(
                    f"{passage.doc_name} ({passage.version}, p{passage.page} para {passage.paragraph}) contains "
                    f"{len(facts)} new follow-up facts, but only {applied_count} of {len(facts)} appear applied "
                    f"to the structured case. Missing: {'; '.join(unapplied[:3])}."
                ),
                why_flagged=(
                    f"Omitting follow-up details such as dechallenge results, baseline lab values, or updated "
                    f"outcomes degrades case completeness and alters causality and seriousness reassessment."
                ),
                evidence=_build_evidence(passage, passage.text.strip()),
                what_remains_uncertain=(
                    f"Some unapplied items may have been intentionally excluded as non-relevant or routed to a "
                    f"separate follow-up queue pending source verification."
                ),
                what_needs_review=(
                    f"Review each of the {len(unapplied)} unapplied facts from {passage.doc_name} ({passage.version}) "
                    f"and update the corresponding structured fields (e.g., dechallenge, lab data, outcome)."
                ),
                comparison={
                    "Total Facts in Follow-up": str(len(facts)),
                    "Applied to Case": f"{applied_count} / {len(facts)}",
                    "Pending Review": str(len(unapplied)),
                },
            )
        )
        break

    return findings


def run_all_rules(case: ICSRCase) -> list[RawFinding]:
    """Run all deterministic PS-01 checks (S1–S10) on an ICSR case."""
    candidates: list[RawFinding] = []
    candidates.extend(check_s1_strength_conflict(case))
    candidates.extend(check_s2_uncoded_symptoms(case))
    candidates.extend(check_s3_seriousness_outcome(case))
    candidates.extend(check_s4_onset_date_conflict(case))
    candidates.extend(check_s5_frequency_mismatch(case))
    candidates.extend(check_s6_correction_not_carried(case))
    candidates.extend(check_s7_causality_inconsistency(case))
    candidates.extend(check_s8_listedness_label_version(case))
    candidates.extend(check_s9_regimen_outside_label(case))
    candidates.extend(check_s10_partial_followup(case))
    return candidates
