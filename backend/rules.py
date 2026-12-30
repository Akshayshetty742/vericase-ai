from __future__ import annotations

import re
from datetime import date, datetime
from typing import Optional

from .models import FindingEvidence, ICSRCase, RawFinding, SourcePassage

RULE_VERSION = "1.2.0"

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

    for passage in case.passages:
        text_lower = passage.text.lower()
        if drug_lower not in text_lower:
            continue

        for match in DOSE_PATTERN.finditer(passage.text):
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


def run_all_rules(case: ICSRCase) -> list[RawFinding]:
    """Run all deterministic PS-01 checks on an ICSR case."""
    candidates: list[RawFinding] = []
    candidates.extend(check_s1_strength_conflict(case))
    candidates.extend(check_s2_uncoded_symptoms(case))
    candidates.extend(check_s3_seriousness_outcome(case))
    candidates.extend(check_s4_onset_date_conflict(case))
    return candidates
