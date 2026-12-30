from __future__ import annotations

import hashlib
import json
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal, Optional

from .models import AuditEntry

DEFAULT_AUDIT_PATH = Path(__file__).resolve().parent / "audit_log.jsonl"
GENESIS_HASH = "0" * 64


def _compute_hash(payload: dict[str, Any], previous_hash: str) -> str:
    serialized = json.dumps(
        {"previous_hash": previous_hash, **payload},
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


class AuditLogStore:
    """Thread-safe, append-only JSONL audit log with SHA-256 hash chaining."""

    def __init__(self, log_path: Optional[Path] = None) -> None:
        self.log_path = Path(log_path) if log_path is not None else DEFAULT_AUDIT_PATH
        self._lock = threading.Lock()
        self._entries: list[AuditEntry] = []
        self._load_existing()

    def _load_existing(self) -> None:
        if not self.log_path.exists():
            return
        with self.log_path.open("r", encoding="utf-8") as handle:
            for line in handle:
                raw = line.strip()
                if not raw:
                    continue
                data = json.loads(raw)
                self._entries.append(AuditEntry(**data))

    def append(
        self,
        *,
        event_type: Literal[
            "CASE_ANALYZED",
            "FINDING_DROPPED_BY_VERIFIER",
            "DECISION_RECORDED",
        ],
        case_id: str,
        rule_version: str,
        passage_ids: Optional[list[str]] = None,
        inputs_snapshot: Optional[dict[str, Any]] = None,
        finding_id: Optional[str] = None,
        decision: Optional[str] = None,
        reason: Optional[str] = None,
        reviewer: Optional[str] = None,
    ) -> AuditEntry:
        with self._lock:
            previous_hash = self._entries[-1].entry_hash if self._entries else GENESIS_HASH
            audit_id = f"AUD-{uuid.uuid4().hex[:10].upper()}"
            timestamp = datetime.now(timezone.utc).isoformat()

            payload = {
                "audit_id": audit_id,
                "timestamp": timestamp,
                "event_type": event_type,
                "case_id": case_id,
                "finding_id": finding_id,
                "rule_version": rule_version,
                "passage_ids": sorted(set(passage_ids or [])),
                "inputs_snapshot": inputs_snapshot or {},
                "decision": decision,
                "reason": reason,
                "reviewer": reviewer,
            }
            entry_hash = _compute_hash(payload, previous_hash)

            entry = AuditEntry(
                **payload,
                previous_hash=previous_hash,
                entry_hash=entry_hash,
            )

            self.log_path.parent.mkdir(parents=True, exist_ok=True)
            with self.log_path.open("a", encoding="utf-8") as handle:
                handle.write(entry.model_dump_json() + "\n")

            self._entries.append(entry)
            return entry

    def get_entries(self, case_id: Optional[str] = None) -> list[AuditEntry]:
        with self._lock:
            if case_id:
                return [e for e in self._entries if e.case_id == case_id]
            return list(self._entries)

    def verify_chain(self) -> bool:
        with self._lock:
            expected_prev = GENESIS_HASH
            for entry in self._entries:
                if entry.previous_hash != expected_prev:
                    return False
                payload = {
                    "audit_id": entry.audit_id,
                    "timestamp": entry.timestamp,
                    "event_type": entry.event_type,
                    "case_id": entry.case_id,
                    "finding_id": entry.finding_id,
                    "rule_version": entry.rule_version,
                    "passage_ids": entry.passage_ids,
                    "inputs_snapshot": entry.inputs_snapshot,
                    "decision": entry.decision,
                    "reason": entry.reason,
                    "reviewer": entry.reviewer,
                }
                if _compute_hash(payload, entry.previous_hash) != entry.entry_hash:
                    return False
                expected_prev = entry.entry_hash
            return True
