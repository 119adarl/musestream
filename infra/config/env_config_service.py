"""
=============================================================================
D17 Environment Configuration Service
=============================================================================
Centralized configuration management for the Museum Intelligence Platform.

Features:
- Hierarchical config: defaults → environment → overrides
- Runtime config reload without restart
- Secret reference resolution (from K8s secrets / Vault)
- Feature flags for gradual rollouts
- Config validation against schema
- Audit trail for config changes
=============================================================================
"""

import os
import json
import time
import hashlib
import threading
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Callable, Tuple
from copy import deepcopy


# ─── Enums ──────────────────────────────────────────────────────────────────

class Environment(Enum):
    DEVELOPMENT = "development"
    STAGING = "staging"
    PRODUCTION = "production"
    TEST = "test"


class ConfigSource(Enum):
    DEFAULT = "default"
    ENVIRONMENT_VAR = "env"
    CONFIG_FILE = "file"
    KUBERNETES = "k8s"
    RUNTIME_OVERRIDE = "runtime"
    FEATURE_FLAG = "feature_flag"


class SecretProvider(Enum):
    ENV_VAR = "env"
    K8S_SECRET = "k8s_secret"
    VAULT = "vault"
    ENCRYPTED_FILE = "encrypted_file"


# ─── Data Models ────────────────────────────────────────────────────────────

@dataclass
class ConfigEntry:
    key: str
    value: Any
    source: ConfigSource
    is_secret: bool = False
    description: str = ""
    schema_type: str = "string"
    required: bool = False
    last_modified: float = 0.0
    modified_by: str = "system"

    def __post_init__(self):
        if self.last_modified == 0.0:
            self.last_modified = time.time()


@dataclass
class ConfigChangeEvent:
    timestamp: float
    key: str
    old_value: Any
    new_value: Any
    source: ConfigSource
    actor: str
    checksum: str


@dataclass
class FeatureFlag:
    name: str
    enabled: bool
    rollout_percentage: float = 100.0
    environments: List[str] = field(default_factory=lambda: ["development", "staging", "production"])
    description: str = ""
    created_at: float = 0.0
    modified_at: float = 0.0

    def __post_init__(self):
        now = time.time()
        if self.created_at == 0.0:
            self.created_at = now
        if self.modified_at == 0.0:
            self.modified_at = now

    def is_active(self, environment: str, user_hash: Optional[str] = None) -> bool:
        if not self.enabled:
            return False
        if environment not in self.environments:
            return False
        if self.rollout_percentage >= 100.0:
            return True
        if user_hash:
            hash_val = int(hashlib.md5(user_hash.encode()).hexdigest()[:8], 16)
            return (hash_val % 100) < self.rollout_percentage
        return True


# ─── Config Schema Validation ───────────────────────────────────────────────

CONFIG_SCHEMA: Dict[str, Dict[str, Any]] = {
    # Core service config
    "SERVICE_NAME": {"type": "string", "required": True},
    "ENVIRONMENT": {"type": "string", "required": True, "enum": ["development", "staging", "production", "test"]},
    "LOG_LEVEL": {"type": "string", "required": True, "enum": ["debug", "info", "warning", "error"]},

    # Database
    "DATABASE_URL": {"type": "string", "required": True, "secret": True},
    "DB_POOL_SIZE": {"type": "int", "required": False, "default": 10, "min": 1, "max": 100},
    "DB_MAX_OVERFLOW": {"type": "int", "required": False, "default": 20, "min": 0, "max": 100},

    # Redis
    "REDIS_URL": {"type": "string", "required": True, "secret": True},
    "REDIS_MAX_CONNECTIONS": {"type": "int", "required": False, "default": 50},

    # Event Bus (D11)
    "EVENT_BUS_MAX_QUEUE": {"type": "int", "required": False, "default": 10000, "min": 100},
    "CIRCUIT_BREAKER_THRESHOLD": {"type": "int", "required": False, "default": 5, "min": 1},

    # LLM / Narration (D13)
    "LLM_PROVIDER": {"type": "string", "required": False, "default": "openai", "enum": ["openai", "anthropic", "local"]},
    "LLM_API_KEY": {"type": "string", "required": False, "secret": True},
    "LLM_TIMEOUT_S": {"type": "int", "required": False, "default": 30, "min": 5, "max": 120},
    "LLM_MAX_RETRIES": {"type": "int", "required": False, "default": 2, "min": 0, "max": 5},
    "GUARD_HALLUCINATION_THRESHOLD": {"type": "float", "required": False, "default": 0.8, "min": 0.5, "max": 1.0},
    "GUARD_TONE_TOLERANCE": {"type": "float", "required": False, "default": 0.2, "min": 0.05, "max": 0.5},

    # GDPR / Compliance (D16)
    "GDPR_DELETION_DEADLINE_DAYS": {"type": "int", "required": False, "default": 30, "min": 1},
    "RETENTION_DAYS": {"type": "int", "required": False, "default": 90, "min": 30},
    "ANONYMIZE_AFTER_DAYS": {"type": "int", "required": False, "default": 30, "min": 7},
    "AUDIT_CHAIN_VERIFY_INTERVAL_S": {"type": "int", "required": False, "default": 300, "min": 60},

    # Workers (D1–D10)
    "WORKER_CONCURRENCY": {"type": "int", "required": False, "default": 4, "min": 1, "max": 32},
    "AGENT_ENGINES": {"type": "string", "required": False, "default": "d1,d2,d3,d4,d5,d6,d7,d8,d9,d10"},

    # Security
    "PII_ENCRYPTION_KEY": {"type": "string", "required": True, "secret": True},
    "JWT_SECRET": {"type": "string", "required": True, "secret": True},

    # Monitoring
    "PROMETHEUS_METRICS_ENABLED": {"type": "bool", "required": False, "default": True},
    "ALERTMANAGER_WEBHOOK_URL": {"type": "string", "required": False, "secret": True},
}


# ─── Environment Config Service ────────────────────────────────────────────

class EnvironmentConfigService:
    """
    Centralized configuration management with:
    - Hierarchical layering (default → env → file → k8s → runtime)
    - Schema validation
    - Secret masking
    - Feature flags
    - Change audit trail
    - Thread-safe runtime updates
    """

    def __init__(self, environment: Optional[str] = None):
        self._environment = Environment(
            environment or os.environ.get("ENVIRONMENT", "development")
        )
        self._config: Dict[str, ConfigEntry] = {}
        self._feature_flags: Dict[str, FeatureFlag] = {}
        self._change_log: List[ConfigChangeEvent] = []
        self._watchers: Dict[str, List[Callable]] = {}
        self._lock = threading.RLock()
        self._version = 0
        self._checksum = "GENESIS"

        # Load config layers
        self._load_defaults()
        self._load_env_vars()

    @property
    def environment(self) -> Environment:
        return self._environment

    @property
    def version(self) -> int:
        return self._version

    # ─── Config Loading ─────────────────────────────────────────────

    def _load_defaults(self):
        """Layer 1: Load defaults from schema."""
        for key, schema in CONFIG_SCHEMA.items():
            if "default" in schema:
                self._config[key] = ConfigEntry(
                    key=key,
                    value=schema["default"],
                    source=ConfigSource.DEFAULT,
                    is_secret=schema.get("secret", False),
                    schema_type=schema.get("type", "string"),
                    required=schema.get("required", False),
                    description=f"Default for {key}",
                )

    def _load_env_vars(self):
        """Layer 2: Override with environment variables."""
        for key, schema in CONFIG_SCHEMA.items():
            env_val = os.environ.get(key)
            if env_val is not None:
                coerced = self._coerce_value(env_val, schema.get("type", "string"))
                self._config[key] = ConfigEntry(
                    key=key,
                    value=coerced,
                    source=ConfigSource.ENVIRONMENT_VAR,
                    is_secret=schema.get("secret", False),
                    schema_type=schema.get("type", "string"),
                    required=schema.get("required", False),
                )

    def load_from_dict(self, data: Dict[str, Any], source: ConfigSource = ConfigSource.CONFIG_FILE):
        """Layer 3+: Load from a dictionary (file, K8s configmap, etc.)."""
        with self._lock:
            for key, value in data.items():
                schema = CONFIG_SCHEMA.get(key, {})
                old = self._config.get(key)
                entry = ConfigEntry(
                    key=key,
                    value=value,
                    source=source,
                    is_secret=schema.get("secret", False),
                    schema_type=schema.get("type", "string"),
                    required=schema.get("required", False),
                )
                self._config[key] = entry
                self._log_change(key, old.value if old else None, value, source, "config_loader")
            self._version += 1

    # ─── Config Access ──────────────────────────────────────────────

    def get(self, key: str, default: Any = None) -> Any:
        """Get a config value by key."""
        entry = self._config.get(key)
        if entry is None:
            return default
        return entry.value

    def get_int(self, key: str, default: int = 0) -> int:
        val = self.get(key, default)
        return int(val) if val is not None else default

    def get_float(self, key: str, default: float = 0.0) -> float:
        val = self.get(key, default)
        return float(val) if val is not None else default

    def get_bool(self, key: str, default: bool = False) -> bool:
        val = self.get(key, default)
        if isinstance(val, bool):
            return val
        if isinstance(val, str):
            return val.lower() in ("true", "1", "yes")
        return bool(val)

    def get_entry(self, key: str) -> Optional[ConfigEntry]:
        return self._config.get(key)

    def get_all(self, mask_secrets: bool = True) -> Dict[str, Any]:
        """Get all config values, optionally masking secrets."""
        result = {}
        for key, entry in self._config.items():
            if mask_secrets and entry.is_secret:
                result[key] = "***REDACTED***"
            else:
                result[key] = entry.value
        return result

    # ─── Runtime Override ───────────────────────────────────────────

    def set_runtime(self, key: str, value: Any, actor: str = "admin") -> bool:
        """Set a runtime override. Returns True if validated."""
        with self._lock:
            validation = self._validate_key(key, value)
            if not validation[0]:
                return False

            old = self._config.get(key)
            schema = CONFIG_SCHEMA.get(key, {})

            self._config[key] = ConfigEntry(
                key=key,
                value=value,
                source=ConfigSource.RUNTIME_OVERRIDE,
                is_secret=schema.get("secret", False),
                schema_type=schema.get("type", "string"),
                required=schema.get("required", False),
                modified_by=actor,
            )

            self._log_change(key, old.value if old else None, value,
                             ConfigSource.RUNTIME_OVERRIDE, actor)
            self._version += 1

            # Notify watchers
            if key in self._watchers:
                for callback in self._watchers[key]:
                    try:
                        callback(key, value)
                    except Exception:
                        pass

            return True

    # ─── Feature Flags ──────────────────────────────────────────────

    def register_feature_flag(self, flag: FeatureFlag):
        """Register a feature flag."""
        with self._lock:
            self._feature_flags[flag.name] = flag

    def is_feature_enabled(self, name: str, user_hash: Optional[str] = None) -> bool:
        """Check if a feature flag is active."""
        flag = self._feature_flags.get(name)
        if flag is None:
            return False
        return flag.is_active(self._environment.value, user_hash)

    def get_feature_flags(self) -> Dict[str, FeatureFlag]:
        return deepcopy(self._feature_flags)

    def toggle_feature(self, name: str, enabled: bool, actor: str = "admin") -> bool:
        with self._lock:
            flag = self._feature_flags.get(name)
            if flag is None:
                return False
            old_state = flag.enabled
            flag.enabled = enabled
            flag.modified_at = time.time()
            self._log_change(
                f"feature_flag:{name}",
                {"enabled": old_state},
                {"enabled": enabled},
                ConfigSource.FEATURE_FLAG,
                actor,
            )
            return True

    # ─── Validation ─────────────────────────────────────────────────

    def _validate_key(self, key: str, value: Any) -> Tuple[bool, str]:
        schema = CONFIG_SCHEMA.get(key)
        if schema is None:
            return (True, "No schema — accepted as custom key")

        expected_type = schema.get("type", "string")

        # Type check
        try:
            self._coerce_value(str(value), expected_type)
        except (ValueError, TypeError):
            return (False, f"Type mismatch: expected {expected_type}")

        # Enum check
        if "enum" in schema:
            if str(value) not in schema["enum"]:
                return (False, f"Value must be one of {schema['enum']}")

        # Range check
        if "min" in schema:
            if float(value) < schema["min"]:
                return (False, f"Value must be >= {schema['min']}")
        if "max" in schema:
            if float(value) > schema["max"]:
                return (False, f"Value must be <= {schema['max']}")

        return (True, "Valid")

    def validate_all(self) -> List[str]:
        """Validate entire configuration. Returns list of errors."""
        errors = []
        for key, schema in CONFIG_SCHEMA.items():
            if schema.get("required", False):
                entry = self._config.get(key)
                if entry is None or entry.value is None:
                    errors.append(f"Missing required config: {key}")
                    continue

            entry = self._config.get(key)
            if entry is not None and entry.value is not None:
                valid, msg = self._validate_key(key, entry.value)
                if not valid:
                    errors.append(f"{key}: {msg}")

        return errors

    # ─── Watchers ───────────────────────────────────────────────────

    def watch(self, key: str, callback: Callable):
        """Register a callback for config changes."""
        with self._lock:
            if key not in self._watchers:
                self._watchers[key] = []
            self._watchers[key].append(callback)

    # ─── Change Audit ───────────────────────────────────────────────

    def _log_change(self, key: str, old_value: Any, new_value: Any,
                    source: ConfigSource, actor: str):
        safe_old = "***" if self._is_secret(key) else old_value
        safe_new = "***" if self._is_secret(key) else new_value

        content = f"{key}:{safe_old}:{safe_new}:{self._checksum}"
        checksum = hashlib.sha256(content.encode()).hexdigest()[:16]

        event = ConfigChangeEvent(
            timestamp=time.time(),
            key=key,
            old_value=safe_old,
            new_value=safe_new,
            source=source,
            actor=actor,
            checksum=checksum,
        )
        self._change_log.append(event)
        self._checksum = checksum

    def get_change_log(self) -> List[ConfigChangeEvent]:
        return list(self._change_log)

    # ─── Helpers ────────────────────────────────────────────────────

    def _is_secret(self, key: str) -> bool:
        entry = self._config.get(key)
        if entry:
            return entry.is_secret
        schema = CONFIG_SCHEMA.get(key, {})
        return schema.get("secret", False)

    @staticmethod
    def _coerce_value(value: str, type_name: str) -> Any:
        if type_name == "int":
            return int(value)
        elif type_name == "float":
            return float(value)
        elif type_name == "bool":
            return value.lower() in ("true", "1", "yes")
        return value

    # ─── Export ──────────────────────────────────────────────────────

    def export_config(self, include_secrets: bool = False) -> Dict[str, Any]:
        """Export full config state for backup/audit."""
        return {
            "environment": self._environment.value,
            "version": self._version,
            "checksum": self._checksum,
            "entries": {
                key: {
                    "value": "***REDACTED***" if (entry.is_secret and not include_secrets) else entry.value,
                    "source": entry.source.value,
                    "type": entry.schema_type,
                    "required": entry.required,
                    "last_modified": entry.last_modified,
                }
                for key, entry in self._config.items()
            },
            "feature_flags": {
                name: {
                    "enabled": flag.enabled,
                    "rollout_percentage": flag.rollout_percentage,
                    "environments": flag.environments,
                }
                for name, flag in self._feature_flags.items()
            },
            "change_log_size": len(self._change_log),
        }

    def snapshot(self) -> str:
        """Create a JSON snapshot of current config state."""
        return json.dumps(self.export_config(), indent=2, default=str)


# ─── Pre-defined Feature Flags ──────────────────────────────────────────────

DEFAULT_FEATURE_FLAGS = [
    FeatureFlag(
        name="d13_llm_narration",
        enabled=True,
        rollout_percentage=100.0,
        description="Enable LLM-powered narration (D13). Disable to use safe templates only.",
    ),
    FeatureFlag(
        name="d10_collective_intelligence",
        enabled=True,
        rollout_percentage=50.0,
        description="Enable anonymous collective intelligence sharing (D10). Gradual rollout.",
    ),
    FeatureFlag(
        name="d7_revenue_attribution",
        enabled=True,
        rollout_percentage=100.0,
        description="Enable revenue attribution engine (D7).",
    ),
    FeatureFlag(
        name="d3_advanced_personalization",
        enabled=True,
        rollout_percentage=25.0,
        description="Enable advanced compounding personalization (D3). Testing phase.",
    ),
    FeatureFlag(
        name="d9_location_expansion",
        enabled=False,
        rollout_percentage=0.0,
        environments=["development", "staging"],
        description="Enable non-museum location support (D9). Not yet production-ready.",
    ),
    FeatureFlag(
        name="realtime_engagement_heatmap",
        enabled=True,
        rollout_percentage=100.0,
        description="Enable real-time engagement heatmap on curator dashboard (D15).",
    ),
    FeatureFlag(
        name="gdpr_auto_purge",
        enabled=True,
        rollout_percentage=100.0,
        description="Enable automatic data retention purge (D16). Required for EU compliance.",
    ),
]


# ─── Factory ────────────────────────────────────────────────────────────────

def create_config_service(environment: Optional[str] = None) -> EnvironmentConfigService:
    """Factory function to create a fully initialized config service."""
    service = EnvironmentConfigService(environment=environment)

    # Register default feature flags
    for flag in DEFAULT_FEATURE_FLAGS:
        service.register_feature_flag(flag)

    return service
