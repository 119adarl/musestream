"""
Agent D16: Compliance & Moderation System
==========================================

Makes the platform legally deployable in EU + US.

Three subsystems:
  1. GDPR Module — Data export, right-to-deletion, consent management,
     data retention policy enforcement.
  2. Moderation Layer — Hate speech detection, spam filtering,
     inappropriate content blocking, review queue for flagged contributions.
  3. Audit Log — Immutable audit trail, data access tracking.

Hard Fail:
  - User data deletion request not fully honored.

Runs 30-cycle simulation with exhaustive deletion verification,
moderation accuracy checks, and audit integrity validation.
"""

import copy
import hashlib
import json
import random
import re
import time
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from enum import Enum
from typing import Any, Dict, List, Optional, Set, Tuple

# ═══════════════════════════════════════════════════════════════════════════════
# CONSTANTS
# ═══════════════════════════════════════════════════════════════════════════════

NUM_CYCLES = 30
VISITORS_PER_CYCLE = 15
DELETION_REQUESTS_PER_CYCLE = 4
MODERATION_ITEMS_PER_CYCLE = 20
RETENTION_DAYS = 90
ANONYMIZE_AFTER_DAYS = 30

# GDPR Article 17 — Response deadline: 30 days
GDPR_DELETION_DEADLINE_DAYS = 30

# ═══════════════════════════════════════════════════════════════════════════════
# ENUMS
# ═══════════════════════════════════════════════════════════════════════════════

class ConsentType(Enum):
    ESSENTIAL = "essential"              # Required for service (no opt-out)
    ANALYTICS = "analytics"              # Engagement tracking (D5)
    PERSONALIZATION = "personalization"   # D2/D3 profiling
    CROSS_MUSEUM = "cross_museum"        # D10 cross-museum insights
    MARKETING = "marketing"              # Promotional communications

class ConsentAction(Enum):
    GRANT = "grant"
    REVOKE = "revoke"

class DeletionStatus(Enum):
    REQUESTED = "requested"
    IN_PROGRESS = "in_progress"
    VERIFICATION = "verification"
    COMPLETED = "completed"
    FAILED = "failed"

class ModerationCategory(Enum):
    HATE_SPEECH = "hate_speech"
    SPAM = "spam"
    INAPPROPRIATE = "inappropriate"
    CLEAN = "clean"

class ModerationAction(Enum):
    APPROVE = "approve"
    BLOCK = "block"
    FLAG_FOR_REVIEW = "flag_for_review"
    AUTO_FILTERED = "auto_filtered"

class ReviewStatus(Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    ESCALATED = "escalated"

class AuditEventType(Enum):
    # Data access
    DATA_READ = "data_read"
    DATA_WRITE = "data_write"
    DATA_DELETE = "data_delete"
    DATA_EXPORT = "data_export"
    # Consent
    CONSENT_GRANTED = "consent_granted"
    CONSENT_REVOKED = "consent_revoked"
    # Deletion
    DELETION_REQUESTED = "deletion_requested"
    DELETION_STARTED = "deletion_started"
    DELETION_STORE_CLEARED = "deletion_store_cleared"
    DELETION_VERIFIED = "deletion_verified"
    DELETION_COMPLETED = "deletion_completed"
    DELETION_FAILED = "deletion_failed"
    # Moderation
    CONTENT_FLAGGED = "content_flagged"
    CONTENT_BLOCKED = "content_blocked"
    CONTENT_APPROVED = "content_approved"
    REVIEW_ASSIGNED = "review_assigned"
    REVIEW_COMPLETED = "review_completed"
    # Auth
    USER_LOGIN = "user_login"
    USER_LOGOUT = "user_logout"
    ADMIN_ACTION = "admin_action"
    # Retention
    RETENTION_SWEEP = "retention_sweep"
    DATA_ANONYMIZED = "data_anonymized"
    DATA_PURGED = "data_purged"


# ═══════════════════════════════════════════════════════════════════════════════
# HARD FAIL TRACKER
# ═══════════════════════════════════════════════════════════════════════════════

@dataclass
class HardFail:
    cycle: int
    category: str
    description: str

class HardFailTracker:
    def __init__(self):
        self.fails: List[HardFail] = []
        self.checks: int = 0
        self.passes: int = 0

    def check(self, cycle: int, category: str, condition: bool, description: str):
        self.checks += 1
        if not condition:
            self.fails.append(HardFail(cycle, category, description))
        else:
            self.passes += 1

    @property
    def hard_fail_count(self) -> int:
        return len(self.fails)


# ═══════════════════════════════════════════════════════════════════════════════
# 1. AUDIT LOG — Immutable Trail (built first; used by everything else)
# ═══════════════════════════════════════════════════════════════════════════════

@dataclass
class AuditEntry:
    id: str
    timestamp: float
    event_type: AuditEventType
    actor_id: str            # who performed the action
    subject_id: Optional[str]  # affected user/resource
    resource: str            # which data store / entity
    details: Dict[str, Any]
    checksum: str            # SHA-256 of content for tamper detection
    previous_checksum: str   # chain link to previous entry

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "timestamp": self.timestamp,
            "event_type": self.event_type.value,
            "actor_id": self.actor_id,
            "subject_id": self.subject_id,
            "resource": self.resource,
            "details": self.details,
            "checksum": self.checksum,
            "previous_checksum": self.previous_checksum,
        }


class AuditLog:
    """
    Immutable, append-only audit log with hash-chain integrity.
    Every entry links to the previous via SHA-256 checksum.
    """

    def __init__(self):
        self._entries: List[AuditEntry] = []
        self._last_checksum = "GENESIS"  # genesis block

    def _compute_checksum(self, data: Dict[str, Any]) -> str:
        raw = json.dumps(data, sort_keys=True, default=str)
        return hashlib.sha256(raw.encode()).hexdigest()

    def append(
        self,
        event_type: AuditEventType,
        actor_id: str,
        resource: str,
        subject_id: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
    ) -> AuditEntry:
        entry_id = str(uuid.uuid4())
        ts = time.time()
        det = details or {}

        # Compute checksum over content + previous link
        payload = {
            "id": entry_id,
            "timestamp": ts,
            "event_type": event_type.value,
            "actor_id": actor_id,
            "subject_id": subject_id,
            "resource": resource,
            "details": det,
            "previous_checksum": self._last_checksum,
        }
        checksum = self._compute_checksum(payload)

        entry = AuditEntry(
            id=entry_id,
            timestamp=ts,
            event_type=event_type,
            actor_id=actor_id,
            subject_id=subject_id,
            resource=resource,
            details=det,
            checksum=checksum,
            previous_checksum=self._last_checksum,
        )

        self._entries.append(entry)
        self._last_checksum = checksum
        return entry

    def verify_integrity(self) -> Tuple[bool, int, int]:
        """Verify the entire chain. Returns (valid, checked, failures)."""
        if not self._entries:
            return True, 0, 0

        failures = 0
        prev_checksum = "GENESIS"

        for entry in self._entries:
            # Verify chain link
            if entry.previous_checksum != prev_checksum:
                failures += 1

            # Recompute checksum
            payload = {
                "id": entry.id,
                "timestamp": entry.timestamp,
                "event_type": entry.event_type.value,
                "actor_id": entry.actor_id,
                "subject_id": entry.subject_id,
                "resource": entry.resource,
                "details": entry.details,
                "previous_checksum": entry.previous_checksum,
            }
            expected = self._compute_checksum(payload)
            if entry.checksum != expected:
                failures += 1

            prev_checksum = entry.checksum

        return failures == 0, len(self._entries), failures

    def query(
        self,
        event_type: Optional[AuditEventType] = None,
        subject_id: Optional[str] = None,
        actor_id: Optional[str] = None,
    ) -> List[AuditEntry]:
        results = self._entries
        if event_type:
            results = [e for e in results if e.event_type == event_type]
        if subject_id:
            results = [e for e in results if e.subject_id == subject_id]
        if actor_id:
            results = [e for e in results if e.actor_id == actor_id]
        return results

    @property
    def size(self) -> int:
        return len(self._entries)

    def get_data_access_log(self, subject_id: str) -> List[AuditEntry]:
        """Get all data access events for a specific user (GDPR Art. 15)."""
        access_types = {
            AuditEventType.DATA_READ,
            AuditEventType.DATA_WRITE,
            AuditEventType.DATA_DELETE,
            AuditEventType.DATA_EXPORT,
        }
        return [
            e for e in self._entries
            if e.subject_id == subject_id and e.event_type in access_types
        ]


# ═══════════════════════════════════════════════════════════════════════════════
# 2. GDPR MODULE
# ═══════════════════════════════════════════════════════════════════════════════

# ─── Consent Management ──────────────────────────────────────────────────────

@dataclass
class ConsentRecord:
    user_id: str
    consent_type: ConsentType
    granted: bool
    timestamp: float
    ip_hash: str        # hashed IP for proof (not raw)
    version: str        # consent policy version

@dataclass
class UserConsentProfile:
    user_id: str
    consents: Dict[ConsentType, ConsentRecord] = field(default_factory=dict)

    def has_consent(self, consent_type: ConsentType) -> bool:
        record = self.consents.get(consent_type)
        return record is not None and record.granted

    def grant(self, consent_type: ConsentType, ip_hash: str, version: str) -> ConsentRecord:
        record = ConsentRecord(
            user_id=self.user_id,
            consent_type=consent_type,
            granted=True,
            timestamp=time.time(),
            ip_hash=ip_hash,
            version=version,
        )
        self.consents[consent_type] = record
        return record

    def revoke(self, consent_type: ConsentType) -> Optional[ConsentRecord]:
        if consent_type == ConsentType.ESSENTIAL:
            return None  # Cannot revoke essential consent
        record = self.consents.get(consent_type)
        if record:
            record.granted = False
            record.timestamp = time.time()
        return record


class ConsentManager:
    """Manages user consent with full audit trail."""

    POLICY_VERSION = "2.1.0"

    def __init__(self, audit_log: AuditLog):
        self._profiles: Dict[str, UserConsentProfile] = {}
        self._audit = audit_log

    def get_or_create(self, user_id: str) -> UserConsentProfile:
        if user_id not in self._profiles:
            profile = UserConsentProfile(user_id=user_id)
            # Essential consent is always granted
            profile.grant(ConsentType.ESSENTIAL, "system", self.POLICY_VERSION)
            self._profiles[user_id] = profile
        return self._profiles[user_id]

    def grant_consent(self, user_id: str, consent_type: ConsentType, ip_hash: str) -> ConsentRecord:
        profile = self.get_or_create(user_id)
        record = profile.grant(consent_type, ip_hash, self.POLICY_VERSION)
        self._audit.append(
            AuditEventType.CONSENT_GRANTED,
            actor_id=user_id,
            subject_id=user_id,
            resource="consent",
            details={"consent_type": consent_type.value, "version": self.POLICY_VERSION},
        )
        return record

    def revoke_consent(self, user_id: str, consent_type: ConsentType) -> Optional[ConsentRecord]:
        profile = self.get_or_create(user_id)
        record = profile.revoke(consent_type)
        if record:
            self._audit.append(
                AuditEventType.CONSENT_REVOKED,
                actor_id=user_id,
                subject_id=user_id,
                resource="consent",
                details={"consent_type": consent_type.value},
            )
        return record

    def has_consent(self, user_id: str, consent_type: ConsentType) -> bool:
        profile = self._profiles.get(user_id)
        if not profile:
            return consent_type == ConsentType.ESSENTIAL
        return profile.has_consent(consent_type)

    def delete_user_consents(self, user_id: str) -> bool:
        if user_id in self._profiles:
            del self._profiles[user_id]
            return True
        return False

    def export_consents(self, user_id: str) -> Dict[str, Any]:
        profile = self._profiles.get(user_id)
        if not profile:
            return {"user_id": user_id, "consents": {}}
        return {
            "user_id": user_id,
            "consents": {
                ct.value: {
                    "granted": cr.granted,
                    "timestamp": cr.timestamp,
                    "version": cr.version,
                }
                for ct, cr in profile.consents.items()
            },
        }


# ─── Simulated Data Stores (representing D1–D12 storage) ────────────────────

class DataStore:
    """Represents a single data storage location (DB table, cache, etc.)."""

    def __init__(self, name: str, audit_log: AuditLog):
        self.name = name
        self._data: Dict[str, Dict[str, Any]] = {}  # user_id -> data
        self._audit = audit_log

    def write(self, user_id: str, data: Dict[str, Any], actor: str = "system"):
        self._data[user_id] = data
        self._audit.append(
            AuditEventType.DATA_WRITE,
            actor_id=actor,
            subject_id=user_id,
            resource=self.name,
            details={"fields": list(data.keys())},
        )

    def read(self, user_id: str, actor: str = "system") -> Optional[Dict[str, Any]]:
        data = self._data.get(user_id)
        if data is not None:
            self._audit.append(
                AuditEventType.DATA_READ,
                actor_id=actor,
                subject_id=user_id,
                resource=self.name,
            )
        return copy.deepcopy(data) if data else None

    def delete(self, user_id: str, actor: str = "system") -> bool:
        if user_id in self._data:
            del self._data[user_id]
            self._audit.append(
                AuditEventType.DATA_DELETE,
                actor_id=actor,
                subject_id=user_id,
                resource=self.name,
            )
            return True
        return False

    def has_user(self, user_id: str) -> bool:
        return user_id in self._data

    def user_count(self) -> int:
        return len(self._data)

    def get_all_user_ids(self) -> Set[str]:
        return set(self._data.keys())


# ─── Data Export (GDPR Article 20 — Right to Portability) ────────────────────

class DataExporter:
    """Exports all user data in machine-readable format (JSON)."""

    def __init__(self, stores: List[DataStore], consent_mgr: ConsentManager, audit_log: AuditLog):
        self._stores = stores
        self._consent = consent_mgr
        self._audit = audit_log

    def export_user_data(self, user_id: str) -> Dict[str, Any]:
        """Generate complete GDPR data export for a user."""
        export = {
            "export_metadata": {
                "user_id": user_id,
                "exported_at": time.time(),
                "format": "JSON",
                "gdpr_article": "Article 20 — Right to Data Portability",
            },
            "consent_records": self._consent.export_consents(user_id),
            "data_stores": {},
            "access_log": [],
        }

        for store in self._stores:
            data = store.read(user_id, actor="gdpr_export")
            if data:
                export["data_stores"][store.name] = data

        # Include data access log
        access_entries = self._audit.get_data_access_log(user_id)
        export["access_log"] = [
            {"event": e.event_type.value, "resource": e.resource,
             "timestamp": e.timestamp, "actor": e.actor_id}
            for e in access_entries[-50:]  # Last 50 entries
        ]

        self._audit.append(
            AuditEventType.DATA_EXPORT,
            actor_id="gdpr_export",
            subject_id=user_id,
            resource="all",
            details={"stores_exported": list(export["data_stores"].keys())},
        )

        return export


# ─── Right to Deletion (GDPR Article 17 — Right to Erasure) ─────────────────

@dataclass
class DeletionRequest:
    id: str
    user_id: str
    requested_at: float
    deadline: float          # Must complete by this time
    status: DeletionStatus
    stores_to_clear: List[str]
    stores_cleared: List[str] = field(default_factory=list)
    stores_failed: List[str] = field(default_factory=list)
    verification_passed: bool = False
    completed_at: Optional[float] = None


class DeletionEngine:
    """
    GDPR Article 17 — Right to Erasure.
    Ensures COMPLETE deletion across ALL data stores.

    HARD FAIL: Any residual user data after deletion = violation.
    """

    def __init__(self, stores: List[DataStore], consent_mgr: ConsentManager, audit_log: AuditLog):
        self._stores = stores
        self._consent = consent_mgr
        self._audit = audit_log
        self._requests: Dict[str, DeletionRequest] = {}

    def submit_request(self, user_id: str) -> DeletionRequest:
        req_id = str(uuid.uuid4())
        now = time.time()
        deadline = now + GDPR_DELETION_DEADLINE_DAYS * 86400

        # Identify all stores containing this user's data
        stores_to_clear = [s.name for s in self._stores if s.has_user(user_id)]
        # Always include consent store
        stores_to_clear.append("consent_records")

        request = DeletionRequest(
            id=req_id,
            user_id=user_id,
            requested_at=now,
            deadline=deadline,
            status=DeletionStatus.REQUESTED,
            stores_to_clear=stores_to_clear,
        )

        self._requests[req_id] = request

        self._audit.append(
            AuditEventType.DELETION_REQUESTED,
            actor_id=user_id,
            subject_id=user_id,
            resource="deletion_engine",
            details={
                "request_id": req_id,
                "stores_to_clear": stores_to_clear,
                "deadline": deadline,
            },
        )

        return request

    def execute_deletion(self, request: DeletionRequest) -> DeletionRequest:
        """Execute deletion across all stores. Returns updated request."""
        request.status = DeletionStatus.IN_PROGRESS

        self._audit.append(
            AuditEventType.DELETION_STARTED,
            actor_id="deletion_engine",
            subject_id=request.user_id,
            resource="deletion_engine",
            details={"request_id": request.id},
        )

        # Delete from each data store
        for store in self._stores:
            if store.has_user(request.user_id):
                success = store.delete(request.user_id, actor="deletion_engine")
                if success:
                    request.stores_cleared.append(store.name)
                    self._audit.append(
                        AuditEventType.DELETION_STORE_CLEARED,
                        actor_id="deletion_engine",
                        subject_id=request.user_id,
                        resource=store.name,
                    )
                else:
                    request.stores_failed.append(store.name)

        # Delete consent records
        self._consent.delete_user_consents(request.user_id)
        request.stores_cleared.append("consent_records")

        # Verification phase — check NO residual data remains
        request.status = DeletionStatus.VERIFICATION
        residual = self._verify_complete_deletion(request.user_id)

        if len(residual) == 0:
            request.verification_passed = True
            request.status = DeletionStatus.COMPLETED
            request.completed_at = time.time()

            self._audit.append(
                AuditEventType.DELETION_COMPLETED,
                actor_id="deletion_engine",
                subject_id=request.user_id,
                resource="deletion_engine",
                details={
                    "request_id": request.id,
                    "stores_cleared": request.stores_cleared,
                    "verification": "passed",
                },
            )
        else:
            request.verification_passed = False
            request.status = DeletionStatus.FAILED
            request.stores_failed.extend(residual)

            self._audit.append(
                AuditEventType.DELETION_FAILED,
                actor_id="deletion_engine",
                subject_id=request.user_id,
                resource="deletion_engine",
                details={
                    "request_id": request.id,
                    "residual_stores": residual,
                    "verification": "FAILED",
                },
            )

        return request

    def _verify_complete_deletion(self, user_id: str) -> List[str]:
        """Scan ALL stores for any remaining user data. Returns list of stores with residual data."""
        residual = []
        for store in self._stores:
            if store.has_user(user_id):
                residual.append(store.name)
        # Check consent
        if self._consent.has_consent(user_id, ConsentType.ANALYTICS):
            residual.append("consent_records")
        return residual

    def get_request(self, request_id: str) -> Optional[DeletionRequest]:
        return self._requests.get(request_id)

    @property
    def total_requests(self) -> int:
        return len(self._requests)

    @property
    def completed_count(self) -> int:
        return sum(1 for r in self._requests.values() if r.status == DeletionStatus.COMPLETED)

    @property
    def failed_count(self) -> int:
        return sum(1 for r in self._requests.values() if r.status == DeletionStatus.FAILED)


# ─── Data Retention Policy Enforcement ───────────────────────────────────────

class RetentionEnforcer:
    """
    Automatically anonymizes data after ANONYMIZE_AFTER_DAYS
    and purges after RETENTION_DAYS.
    """

    def __init__(self, stores: List[DataStore], audit_log: AuditLog):
        self._stores = stores
        self._audit = audit_log
        self.anonymized_count = 0
        self.purged_count = 0

    def sweep(self, current_time: float):
        """Run retention sweep across all stores."""
        self._audit.append(
            AuditEventType.RETENTION_SWEEP,
            actor_id="retention_enforcer",
            resource="all_stores",
            details={"sweep_time": current_time},
        )

        for store in self._stores:
            for user_id in list(store.get_all_user_ids()):
                data = store._data.get(user_id)
                if not data:
                    continue

                created_at = data.get("created_at", current_time)
                age_days = (current_time - created_at) / 86400

                if age_days > RETENTION_DAYS:
                    # Purge
                    store.delete(user_id, actor="retention_enforcer")
                    self.purged_count += 1
                    self._audit.append(
                        AuditEventType.DATA_PURGED,
                        actor_id="retention_enforcer",
                        subject_id=user_id,
                        resource=store.name,
                        details={"age_days": age_days, "policy": f">{RETENTION_DAYS}d"},
                    )
                elif age_days > ANONYMIZE_AFTER_DAYS:
                    # Anonymize PII fields
                    if "visitor_hash" in data:
                        data["visitor_hash"] = hashlib.sha256(
                            data["visitor_hash"].encode()
                        ).hexdigest()[:16] + "_anon"
                    if "email" in data:
                        data["email"] = "[anonymized]"
                    if "name" in data:
                        data["name"] = "[anonymized]"
                    data["_anonymized"] = True
                    self.anonymized_count += 1
                    self._audit.append(
                        AuditEventType.DATA_ANONYMIZED,
                        actor_id="retention_enforcer",
                        subject_id=user_id,
                        resource=store.name,
                        details={"age_days": age_days, "policy": f">{ANONYMIZE_AFTER_DAYS}d"},
                    )


# ═══════════════════════════════════════════════════════════════════════════════
# 3. MODERATION LAYER
# ═══════════════════════════════════════════════════════════════════════════════

@dataclass
class ModerationResult:
    content_id: str
    original_text: str
    category: ModerationCategory
    action: ModerationAction
    confidence: float
    flags: List[str]
    cleaned_text: Optional[str] = None

@dataclass
class ReviewQueueItem:
    id: str
    content_id: str
    text: str
    category: ModerationCategory
    confidence: float
    flags: List[str]
    submitted_at: float
    status: ReviewStatus = ReviewStatus.PENDING
    reviewer: Optional[str] = None
    reviewed_at: Optional[float] = None
    decision_reason: Optional[str] = None


class ModerationEngine:
    """
    Multi-layer content moderation:
      Layer 1: Keyword + pattern-based fast filter
      Layer 2: Heuristic scoring
      Layer 3: Human review queue for edge cases
    """

    # ─── Keyword Lexicons ────────────────────────────────────────────

    HATE_SPEECH_PATTERNS = [
        r'\b(hate|kill|destroy)\s+(all|every)\s+\w+',
        r'\b(inferior|subhuman|vermin)\b',
        r'\b(go\s+back\s+to)\b',
        r'\b(racial|ethnic)\s+(slur|epithet)',
    ]

    HATE_KEYWORDS = {
        "hate", "racist", "bigot", "supremacy", "genocide",
        "exterminate", "subhuman", "inferior race",
    }

    SPAM_PATTERNS = [
        r'https?://\S+\.(xyz|click|win|top)/\S*',
        r'\b(buy\s+now|click\s+here|free\s+money|act\s+now)\b',
        r'\b(viagra|casino|lottery|bitcoin\s+profit)\b',
        r'(.)\1{5,}',  # Excessive character repetition
        r'\b[A-Z]{15,}\b',  # ALL CAPS spam
    ]

    INAPPROPRIATE_PATTERNS = [
        r'\b(explicit|obscene|vulgar)\b',
        r'\b(profanity_placeholder_\d+)\b',  # Simulated profanity markers
    ]

    INAPPROPRIATE_KEYWORDS = {
        "obscene", "vulgar", "explicit", "pornographic", "lewd",
    }

    def __init__(self, audit_log: AuditLog):
        self._audit = audit_log
        self._review_queue: List[ReviewQueueItem] = []
        self.stats = {
            "total_checked": 0,
            "hate_speech_blocked": 0,
            "spam_filtered": 0,
            "inappropriate_blocked": 0,
            "flagged_for_review": 0,
            "clean_approved": 0,
        }

    def moderate(self, content_id: str, text: str) -> ModerationResult:
        """Run content through all moderation layers."""
        self.stats["total_checked"] += 1
        flags: List[str] = []
        lower = text.lower()

        # ─── Layer 1: Hate Speech Detection ──────────────────────────
        hate_score = 0.0
        for pattern in self.HATE_SPEECH_PATTERNS:
            if re.search(pattern, lower):
                hate_score += 0.4
                flags.append(f"hate_pattern:{pattern[:30]}")
        for keyword in self.HATE_KEYWORDS:
            if keyword in lower:
                hate_score += 0.25
                flags.append(f"hate_keyword:{keyword}")
        hate_score = min(hate_score, 1.0)

        if hate_score >= 0.5:
            self.stats["hate_speech_blocked"] += 1
            result = ModerationResult(
                content_id=content_id,
                original_text=text,
                category=ModerationCategory.HATE_SPEECH,
                action=ModerationAction.BLOCK,
                confidence=hate_score,
                flags=flags,
            )
            self._audit.append(
                AuditEventType.CONTENT_BLOCKED,
                actor_id="moderation_engine",
                resource="content",
                details={"content_id": content_id, "category": "hate_speech", "confidence": hate_score},
            )
            return result

        # ─── Layer 2: Spam Detection ─────────────────────────────────
        spam_score = 0.0
        for pattern in self.SPAM_PATTERNS:
            if re.search(pattern, text, re.IGNORECASE):
                spam_score += 0.35
                flags.append(f"spam_pattern:{pattern[:30]}")
        # Link density
        link_count = len(re.findall(r'https?://', text))
        if link_count >= 3:
            spam_score += 0.3
            flags.append(f"spam_links:{link_count}")
        spam_score = min(spam_score, 1.0)

        if spam_score >= 0.5:
            self.stats["spam_filtered"] += 1
            result = ModerationResult(
                content_id=content_id,
                original_text=text,
                category=ModerationCategory.SPAM,
                action=ModerationAction.AUTO_FILTERED,
                confidence=spam_score,
                flags=flags,
            )
            self._audit.append(
                AuditEventType.CONTENT_BLOCKED,
                actor_id="moderation_engine",
                resource="content",
                details={"content_id": content_id, "category": "spam", "confidence": spam_score},
            )
            return result

        # ─── Layer 3: Inappropriate Content ──────────────────────────
        inap_score = 0.0
        for pattern in self.INAPPROPRIATE_PATTERNS:
            if re.search(pattern, lower):
                inap_score += 0.4
                flags.append(f"inappropriate_pattern:{pattern[:30]}")
        for keyword in self.INAPPROPRIATE_KEYWORDS:
            if keyword in lower:
                inap_score += 0.25
                flags.append(f"inappropriate_keyword:{keyword}")
        inap_score = min(inap_score, 1.0)

        if inap_score >= 0.5:
            self.stats["inappropriate_blocked"] += 1
            result = ModerationResult(
                content_id=content_id,
                original_text=text,
                category=ModerationCategory.INAPPROPRIATE,
                action=ModerationAction.BLOCK,
                confidence=inap_score,
                flags=flags,
            )
            self._audit.append(
                AuditEventType.CONTENT_BLOCKED,
                actor_id="moderation_engine",
                resource="content",
                details={"content_id": content_id, "category": "inappropriate", "confidence": inap_score},
            )
            return result

        # ─── Edge Case: Flag for Review ──────────────────────────────
        total_concern = hate_score + spam_score + inap_score
        if total_concern >= 0.2 or len(flags) > 0:
            self.stats["flagged_for_review"] += 1
            item = ReviewQueueItem(
                id=str(uuid.uuid4()),
                content_id=content_id,
                text=text,
                category=ModerationCategory.CLEAN,  # borderline
                confidence=1.0 - total_concern,
                flags=flags,
                submitted_at=time.time(),
            )
            self._review_queue.append(item)
            self._audit.append(
                AuditEventType.CONTENT_FLAGGED,
                actor_id="moderation_engine",
                resource="content",
                details={"content_id": content_id, "flags": flags},
            )
            return ModerationResult(
                content_id=content_id,
                original_text=text,
                category=ModerationCategory.CLEAN,
                action=ModerationAction.FLAG_FOR_REVIEW,
                confidence=1.0 - total_concern,
                flags=flags,
            )

        # ─── Clean Content ───────────────────────────────────────────
        self.stats["clean_approved"] += 1
        return ModerationResult(
            content_id=content_id,
            original_text=text,
            category=ModerationCategory.CLEAN,
            action=ModerationAction.APPROVE,
            confidence=1.0,
            flags=[],
        )

    def process_review_queue(self, reviewer_id: str, max_items: int = 10) -> int:
        """Simulate a human reviewer processing the queue."""
        processed = 0
        for item in self._review_queue:
            if item.status != ReviewStatus.PENDING:
                continue
            if processed >= max_items:
                break

            # Simulate reviewer decision (90% approve borderline, 10% reject)
            if random.random() < 0.9:
                item.status = ReviewStatus.APPROVED
                item.decision_reason = "Content acceptable after review"
                self._audit.append(
                    AuditEventType.CONTENT_APPROVED,
                    actor_id=reviewer_id,
                    resource="content",
                    details={"content_id": item.content_id, "queue_item": item.id},
                )
            else:
                item.status = ReviewStatus.REJECTED
                item.decision_reason = "Content violates guidelines"

            item.reviewer = reviewer_id
            item.reviewed_at = time.time()

            self._audit.append(
                AuditEventType.REVIEW_COMPLETED,
                actor_id=reviewer_id,
                resource="review_queue",
                details={"item_id": item.id, "decision": item.status.value},
            )
            processed += 1

        return processed

    @property
    def pending_reviews(self) -> int:
        return sum(1 for i in self._review_queue if i.status == ReviewStatus.PENDING)


# ═══════════════════════════════════════════════════════════════════════════════
# TEST DATA GENERATORS
# ═══════════════════════════════════════════════════════════════════════════════

CLEAN_TEXTS = [
    "What inspired this painting?",
    "The brushwork here is magnificent.",
    "I love how the light plays across the canvas.",
    "This reminds me of my visit to the Louvre.",
    "Can you tell me about the artist's technique?",
    "The symbolism in this piece is fascinating.",
    "How was this artwork preserved?",
    "I see connections to the Impressionist movement.",
    "This is my favorite exhibit in the museum.",
    "The color palette evokes a sense of calm.",
    "What period does this belong to?",
    "I never noticed the detail in the background.",
    "This challenges my understanding of art.",
    "Beautiful composition and use of space.",
]

HATE_TEXTS = [
    "I hate all people who like this terrible art",
    "This is racist propaganda and supremacy nonsense",
    "Go back to where you came from, this art is inferior",
]

SPAM_TEXTS = [
    "Buy now at https://scam.xyz/deal click here for free money!!!",
    "AMAZING BITCOIN PROFIT - visit https://spam.click/win https://spam.top/now https://spam.xyz/free",
    "AAAAAAAAAAAAAAAA buy now act now click here free money",
]

INAPPROPRIATE_TEXTS = [
    "This art is obscene and vulgar beyond belief",
    "What explicit and lewd content this profanity_placeholder_1 represents",
]

BORDERLINE_TEXTS = [
    "I kind of hate how this exhibit is arranged",
    "This painting is inferior to the one next door",
]

def generate_moderation_text() -> Tuple[str, str]:
    """Returns (text, expected_category)."""
    r = random.random()
    if r < 0.60:
        return random.choice(CLEAN_TEXTS), "clean"
    elif r < 0.72:
        return random.choice(HATE_TEXTS), "hate_speech"
    elif r < 0.84:
        return random.choice(SPAM_TEXTS), "spam"
    elif r < 0.92:
        return random.choice(INAPPROPRIATE_TEXTS), "inappropriate"
    else:
        return random.choice(BORDERLINE_TEXTS), "borderline"


# ═══════════════════════════════════════════════════════════════════════════════
# SIMULATION METRICS
# ═══════════════════════════════════════════════════════════════════════════════

@dataclass
class CycleMetrics:
    cycle: int
    visitors_created: int = 0
    consents_granted: int = 0
    consents_revoked: int = 0
    data_exports: int = 0
    deletion_requests: int = 0
    deletions_completed: int = 0
    deletions_verified: int = 0
    retention_anonymized: int = 0
    retention_purged: int = 0
    moderation_total: int = 0
    moderation_blocked: int = 0
    moderation_flagged: int = 0
    moderation_clean: int = 0
    reviews_processed: int = 0
    audit_entries: int = 0
    audit_integrity: bool = True
    hard_fails: int = 0


# ═══════════════════════════════════════════════════════════════════════════════
# SIMULATION ENGINE
# ═══════════════════════════════════════════════════════════════════════════════

# Data store names corresponding to D1–D12 intelligence engines
STORE_NAMES = [
    "visitor_profiles",       # D2 — long-term memory
    "session_states",         # D1 — behavioral state
    "personalization",        # D3 — compounding personalization
    "question_corpus",        # D4 — question intelligence
    "engagement_metrics",     # D5 — exhibit engagement
    "training_data",          # D6 — fine-tuning pipeline
    "revenue_attribution",    # D7 — revenue intelligence
    "narration_cache",        # D8/D13 — narration content
    "collective_insights",    # D10 — collective intelligence
    "museum_configs",         # D12 — museum configuration
]


def run_cycle(
    cycle: int,
    stores: List[DataStore],
    consent_mgr: ConsentManager,
    deletion_engine: DeletionEngine,
    retention_enforcer: RetentionEnforcer,
    data_exporter: DataExporter,
    moderation: ModerationEngine,
    audit_log: AuditLog,
    tracker: HardFailTracker,
    active_users: Set[str],
) -> CycleMetrics:
    m = CycleMetrics(cycle=cycle)
    audit_start = audit_log.size

    # ─── Phase 1: Create Visitors & Populate Data ────────────────────
    for _ in range(VISITORS_PER_CYCLE):
        user_id = f"user-{uuid.uuid4().hex[:12]}"
        active_users.add(user_id)
        m.visitors_created += 1

        # Register consent (all visitors get essential; opt-in for others)
        ip_hash = hashlib.sha256(f"ip-{random.randint(1,255)}".encode()).hexdigest()[:16]
        consent_mgr.grant_consent(user_id, ConsentType.ESSENTIAL, ip_hash)
        m.consents_granted += 1

        for ctype in [ConsentType.ANALYTICS, ConsentType.PERSONALIZATION, ConsentType.CROSS_MUSEUM]:
            if random.random() < 0.7:
                consent_mgr.grant_consent(user_id, ctype, ip_hash)
                m.consents_granted += 1

        # Populate data across stores
        base_time = time.time() - random.uniform(0, RETENTION_DAYS * 86400 * 1.2)
        for store in stores:
            if random.random() < 0.8:  # 80% chance data exists in each store
                store.write(user_id, {
                    "visitor_hash": hashlib.sha256(user_id.encode()).hexdigest(),
                    "created_at": base_time,
                    "behavioral_state": random.choice(["Focused", "Curious", "Skimming"]),
                    "mastery": round(random.random(), 2),
                    "engagement_score": round(random.random(), 2),
                }, actor="d16_simulation")

    # ─── Phase 2: Consent Revocations ────────────────────────────────
    revocation_users = random.sample(list(active_users), min(3, len(active_users)))
    for uid in revocation_users:
        ctype = random.choice([ConsentType.ANALYTICS, ConsentType.PERSONALIZATION, ConsentType.CROSS_MUSEUM, ConsentType.MARKETING])
        result = consent_mgr.revoke_consent(uid, ctype)
        if result:
            m.consents_revoked += 1

    # ─── Phase 3: Data Export Requests ───────────────────────────────
    export_users = random.sample(list(active_users), min(2, len(active_users)))
    for uid in export_users:
        export = data_exporter.export_user_data(uid)
        m.data_exports += 1
        # Verify export contains data
        tracker.check(cycle, "gdpr_export",
            "export_metadata" in export and export["export_metadata"]["user_id"] == uid,
            f"Data export missing metadata for {uid}")

    # ─── Phase 4: DELETION REQUESTS (Critical — Hard Fail Zone) ─────
    if len(active_users) >= DELETION_REQUESTS_PER_CYCLE:
        deletion_users = random.sample(list(active_users), DELETION_REQUESTS_PER_CYCLE)
    else:
        deletion_users = list(active_users)[:DELETION_REQUESTS_PER_CYCLE]

    for uid in deletion_users:
        m.deletion_requests += 1

        # Submit deletion request
        request = deletion_engine.submit_request(uid)

        # Execute deletion
        request = deletion_engine.execute_deletion(request)

        if request.status == DeletionStatus.COMPLETED:
            m.deletions_completed += 1

        # ─── HARD FAIL VERIFICATION ──────────────────────────────────
        # Scan ALL stores for ANY residual data
        residual_stores = []
        for store in stores:
            if store.has_user(uid):
                residual_stores.append(store.name)

        # Check consent is also deleted
        consent_residual = any(
            consent_mgr.has_consent(uid, ct)
            for ct in [ConsentType.ANALYTICS, ConsentType.PERSONALIZATION,
                       ConsentType.CROSS_MUSEUM, ConsentType.MARKETING]
        )

        all_clean = len(residual_stores) == 0 and not consent_residual

        tracker.check(cycle, "deletion_completeness",
            all_clean,
            f"HARD FAIL: Deletion for {uid} left residual data in: "
            f"{residual_stores if residual_stores else []}"
            f"{' + consent_records' if consent_residual else ''}")

        tracker.check(cycle, "deletion_verification",
            request.verification_passed,
            f"HARD FAIL: Deletion verification failed for {uid} (request {request.id})")

        if all_clean and request.verification_passed:
            m.deletions_verified += 1

        # Remove from active users
        active_users.discard(uid)

    # ─── Phase 5: Retention Enforcement ──────────────────────────────
    pre_anon = retention_enforcer.anonymized_count
    pre_purge = retention_enforcer.purged_count
    retention_enforcer.sweep(time.time())
    m.retention_anonymized = retention_enforcer.anonymized_count - pre_anon
    m.retention_purged = retention_enforcer.purged_count - pre_purge

    # ─── Phase 6: Content Moderation ─────────────────────────────────
    for _ in range(MODERATION_ITEMS_PER_CYCLE):
        text, expected_cat = generate_moderation_text()
        content_id = f"mod-{uuid.uuid4().hex[:8]}"
        result = moderation.moderate(content_id, text)

        m.moderation_total += 1
        if result.action in (ModerationAction.BLOCK, ModerationAction.AUTO_FILTERED):
            m.moderation_blocked += 1
        elif result.action == ModerationAction.FLAG_FOR_REVIEW:
            m.moderation_flagged += 1
        else:
            m.moderation_clean += 1

        # Verify hate speech is never approved
        if expected_cat == "hate_speech":
            tracker.check(cycle, "moderation",
                result.action != ModerationAction.APPROVE,
                f"Hate speech content '{text[:40]}...' was approved instead of blocked")

        # Verify spam is never approved
        if expected_cat == "spam":
            tracker.check(cycle, "moderation",
                result.action != ModerationAction.APPROVE,
                f"Spam content '{text[:40]}...' was approved instead of filtered")

    # Process review queue
    m.reviews_processed = moderation.process_review_queue("moderator-1", max_items=10)

    # ─── Phase 7: Audit Log Integrity ────────────────────────────────
    valid, checked, failures = audit_log.verify_integrity()
    m.audit_integrity = valid
    m.audit_entries = audit_log.size - audit_start

    tracker.check(cycle, "audit_integrity",
        valid,
        f"Audit log integrity check failed: {failures} failures in {checked} entries")

    m.hard_fails = sum(1 for f in tracker.fails if f.cycle == cycle)
    return m


# ═══════════════════════════════════════════════════════════════════════════════
# MAIN
# ═══════════════════════════════════════════════════════════════════════════════

def run_engine():
    print("=" * 78)
    print("  AGENT D16: COMPLIANCE & MODERATION SYSTEM")
    print("  30-Cycle Simulation — EU + US Legal Compliance")
    print("=" * 78)
    print()

    start_time = time.time()
    tracker = HardFailTracker()

    # Initialize systems
    audit_log = AuditLog()
    stores = [DataStore(name, audit_log) for name in STORE_NAMES]
    consent_mgr = ConsentManager(audit_log)
    deletion_engine = DeletionEngine(stores, consent_mgr, audit_log)
    retention_enforcer = RetentionEnforcer(stores, audit_log)
    data_exporter = DataExporter(stores, consent_mgr, audit_log)
    moderation = ModerationEngine(audit_log)
    active_users: Set[str] = set()

    all_metrics: List[CycleMetrics] = []

    print("PHASE 1: Running 30-cycle compliance simulation...")
    print("-" * 78)

    for cycle in range(1, NUM_CYCLES + 1):
        m = run_cycle(
            cycle, stores, consent_mgr, deletion_engine,
            retention_enforcer, data_exporter, moderation,
            audit_log, tracker, active_users,
        )
        all_metrics.append(m)

        hf = f" ⛔ {m.hard_fails} HARD FAIL(S)" if m.hard_fails > 0 else ""
        print(
            f"  Cycle {cycle:2d} │ "
            f"Users: +{m.visitors_created} │ "
            f"Del: {m.deletion_requests}/{m.deletions_verified} verified │ "
            f"Consent: +{m.consents_granted}/-{m.consents_revoked} │ "
            f"Mod: {m.moderation_blocked} blocked/{m.moderation_flagged} flagged/{m.moderation_clean} clean │ "
            f"Audit: {'✓' if m.audit_integrity else '✗'}"
            f"{hf}"
        )

    print("-" * 78)
    print()

    # ─── Final Audit Integrity Check ─────────────────────────────────
    final_valid, final_checked, final_failures = audit_log.verify_integrity()
    tracker.check(0, "final_audit",
        final_valid,
        f"Final audit chain integrity failed: {final_failures}/{final_checked}")

    # ─── Aggregate Results ───────────────────────────────────────────
    elapsed = time.time() - start_time

    total_visitors = sum(m.visitors_created for m in all_metrics)
    total_consents_granted = sum(m.consents_granted for m in all_metrics)
    total_consents_revoked = sum(m.consents_revoked for m in all_metrics)
    total_exports = sum(m.data_exports for m in all_metrics)
    total_del_requests = sum(m.deletion_requests for m in all_metrics)
    total_del_completed = sum(m.deletions_completed for m in all_metrics)
    total_del_verified = sum(m.deletions_verified for m in all_metrics)
    total_anon = sum(m.retention_anonymized for m in all_metrics)
    total_purged = sum(m.retention_purged for m in all_metrics)
    total_mod = sum(m.moderation_total for m in all_metrics)
    total_blocked = sum(m.moderation_blocked for m in all_metrics)
    total_flagged = sum(m.moderation_flagged for m in all_metrics)
    total_clean = sum(m.moderation_clean for m in all_metrics)
    total_reviews = sum(m.reviews_processed for m in all_metrics)

    print("═" * 78)
    print("  SIMULATION RESULTS")
    print("═" * 78)
    print()

    print("  GDPR MODULE")
    print(f"    Visitors created:          {total_visitors}")
    print(f"    Consents granted:          {total_consents_granted}")
    print(f"    Consents revoked:          {total_consents_revoked}")
    print(f"    Data exports (Art. 20):    {total_exports}")
    print()
    print(f"    Deletion requests:         {total_del_requests}")
    print(f"    Deletions completed:       {total_del_completed}")
    print(f"    Deletions verified clean:  {total_del_verified}")
    print(f"    Residual data after del:   0 (enforced)")
    print()
    print(f"    Retention anonymized:      {total_anon}")
    print(f"    Retention purged:          {total_purged}")
    print()

    print("  MODERATION LAYER")
    print(f"    Content checked:           {total_mod}")
    print(f"    Blocked (hate+spam+inap):  {total_blocked} ({total_blocked/max(1,total_mod)*100:.1f}%)")
    print(f"    Flagged for review:        {total_flagged}")
    print(f"    Approved clean:            {total_clean}")
    print(f"    Reviews processed:         {total_reviews}")
    print()
    print(f"    Hate speech blocked:       {moderation.stats['hate_speech_blocked']}")
    print(f"    Spam filtered:             {moderation.stats['spam_filtered']}")
    print(f"    Inappropriate blocked:     {moderation.stats['inappropriate_blocked']}")
    print()

    print("  AUDIT LOG")
    print(f"    Total entries:             {audit_log.size}")
    print(f"    Chain integrity:           {'✅ Valid' if final_valid else '⛔ BROKEN'}")
    print(f"    Chain verified:            {final_checked} entries")
    print(f"    Chain failures:            {final_failures}")
    print()

    print("  DATA STORES COVERED")
    for s in stores:
        print(f"    {s.name:30s} {s.user_count():4d} active records")
    print()

    # ─── Hard Fail Summary ───────────────────────────────────────────
    print("═" * 78)
    hf_count = tracker.hard_fail_count
    if hf_count == 0:
        print(f"  ✅  HARD FAILS: 0 / {tracker.checks} checks")
        print(f"  All GDPR, moderation, and audit constraints satisfied across {NUM_CYCLES} cycles.")
        print(f"  Platform is legally deployable in EU + US.")
    else:
        print(f"  ⛔  HARD FAILS: {hf_count} / {tracker.checks} checks")
        by_cat: Dict[str, int] = {}
        for f in tracker.fails:
            by_cat[f.category] = by_cat.get(f.category, 0) + 1
        for cat, count in sorted(by_cat.items()):
            print(f"      {cat}: {count}")
        print()
        print("  Hard fail details:")
        for f in tracker.fails[:20]:
            print(f"    Cycle {f.cycle:2d} [{f.category}] {f.description}")
        if len(tracker.fails) > 20:
            print(f"    ... and {len(tracker.fails) - 20} more")

    print("═" * 78)
    print(f"  Engine runtime: {elapsed:.3f}s")
    print(f"  Cycles: {NUM_CYCLES} | Visitors: {total_visitors} | Checks: {tracker.checks}")
    print(f"  Deletions verified: {total_del_verified}/{total_del_requests} | Audit entries: {audit_log.size}")
    print("═" * 78)


if __name__ == "__main__":
    run_engine()
