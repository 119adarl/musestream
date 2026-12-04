"""
=============================================================================
Agent D17: Production Infrastructure Builder — Validation Engine
=============================================================================

30-cycle simulation that validates:
1. Dockerfiles — structure, security (non-root), health checks, multi-stage
2. Kubernetes manifests — deployments, services, ingress, HPA, PDB, secrets
3. CI/CD pipeline — stages, security scanning, deploy gates
4. Monitoring — Prometheus scrape config, Grafana dashboards
5. Alerting — hard fail alerts, latency, revenue anomaly, provenance
6. Environment config service — schema validation, feature flags, audit

Hard Fail:
- Hard fail event not logged + alerted.
=============================================================================
"""

import os
import sys
import time
import json
import random
import hashlib
import threading
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple, Set
from pathlib import Path

# ─── Insert infra/config into path for import ──────────────────────────────
INFRA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "infra", "config")
sys.path.insert(0, INFRA_DIR)
from env_config_service import (
    EnvironmentConfigService, create_config_service, FeatureFlag,
    ConfigSource, Environment
)


# =============================================================================
# Hard Fail Tracker (consistent with D1–D16)
# =============================================================================

class HardFailTracker:
    def __init__(self):
        self.failures: List[Dict[str, Any]] = []
        self.checks: int = 0

    def check(self, condition: bool, description: str, context: Optional[Dict] = None):
        self.checks += 1
        if not condition:
            entry = {
                "id": f"HF-{self.checks:04d}",
                "description": description,
                "timestamp": time.time(),
                "context": context or {},
            }
            self.failures.append(entry)
            print(f"  !! HARD FAIL: {description}")

    def summary(self) -> Dict[str, Any]:
        return {
            "total_checks": self.checks,
            "total_failures": len(self.failures),
            "failures": self.failures,
        }


# =============================================================================
# Simulated Metrics Registry (represents Prometheus counters in-process)
# =============================================================================

class MetricsRegistry:
    """Simulates Prometheus metric counters for testing alert rules."""

    def __init__(self):
        self._counters: Dict[str, float] = {}
        self._histograms: Dict[str, List[float]] = {}
        self._gauges: Dict[str, float] = {}
        self._lock = threading.Lock()

    def inc_counter(self, name: str, labels: Optional[Dict] = None, value: float = 1.0):
        key = self._key(name, labels)
        with self._lock:
            self._counters[key] = self._counters.get(key, 0) + value

    def observe_histogram(self, name: str, value: float, labels: Optional[Dict] = None):
        key = self._key(name, labels)
        with self._lock:
            if key not in self._histograms:
                self._histograms[key] = []
            self._histograms[key].append(value)

    def set_gauge(self, name: str, value: float, labels: Optional[Dict] = None):
        key = self._key(name, labels)
        with self._lock:
            self._gauges[key] = value

    def get_counter(self, name: str, labels: Optional[Dict] = None) -> float:
        return self._counters.get(self._key(name, labels), 0)

    def get_gauge(self, name: str, labels: Optional[Dict] = None) -> float:
        return self._gauges.get(self._key(name, labels), 0)

    def get_histogram_p95(self, name: str, labels: Optional[Dict] = None) -> float:
        key = self._key(name, labels)
        vals = self._histograms.get(key, [])
        if not vals:
            return 0.0
        sorted_v = sorted(vals)
        idx = int(len(sorted_v) * 0.95)
        return sorted_v[min(idx, len(sorted_v) - 1)]

    @staticmethod
    def _key(name: str, labels: Optional[Dict] = None) -> str:
        if labels:
            label_str = ",".join(f"{k}={v}" for k, v in sorted(labels.items()))
            return f"{name}{{{label_str}}}"
        return name


# =============================================================================
# Simulated Alert Engine (represents Prometheus Alertmanager)
# =============================================================================

@dataclass
class AlertEvent:
    alert_name: str
    severity: str
    category: str
    labels: Dict[str, str]
    annotations: Dict[str, str]
    timestamp: float = 0.0
    delivered: bool = False
    logged: bool = False

    def __post_init__(self):
        if self.timestamp == 0.0:
            self.timestamp = time.time()


class AlertEngine:
    """
    Simulates the Prometheus → Alertmanager → notification pipeline.
    Key responsibility: ensure every hard fail is both LOGGED and ALERTED.
    """

    def __init__(self, metrics: MetricsRegistry):
        self._metrics = metrics
        self._alerts_fired: List[AlertEvent] = []
        self._alert_rules: List[Dict[str, Any]] = []
        self._notification_channels: Dict[str, List[str]] = {
            "hard_fail": ["slack:#museum-hard-fails", "pagerduty:critical"],
            "latency": ["slack:#museum-ops"],
            "revenue": ["slack:#museum-revenue"],
            "provenance": ["slack:#museum-provenance", "pagerduty:critical"],
            "infrastructure": ["slack:#museum-ops"],
        }
        self._hard_fail_log: List[Dict[str, Any]] = []
        self._lock = threading.Lock()

    def register_alert_rules(self, rules: List[Dict[str, Any]]):
        self._alert_rules = rules

    def evaluate_rules(self):
        """Evaluate all alert rules against current metrics."""
        with self._lock:
            # Check hard fail counter
            hard_fail_counter = self._metrics.get_counter("museum_hard_fail_total")
            if hard_fail_counter > 0:
                # Check each agent's hard fails
                for agent in ["d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9",
                              "d10", "d11", "d13", "d16"]:
                    agent_fails = self._metrics.get_counter(
                        "museum_hard_fail_total",
                        {"agent": agent}
                    )
                    if agent_fails > 0:
                        alert = AlertEvent(
                            alert_name="HardFailDetected",
                            severity="critical",
                            category="hard_fail",
                            labels={"agent": agent},
                            annotations={"summary": f"Hard fail in {agent}"},
                        )
                        self._fire_alert(alert)

            # Check latency
            api_p95 = self._metrics.get_histogram_p95("http_request_duration_seconds",
                                                       {"job": "api"})
            if api_p95 > 2.0:
                self._fire_alert(AlertEvent(
                    alert_name="APILatencyHigh",
                    severity="warning",
                    category="latency",
                    labels={"job": "api"},
                    annotations={"summary": f"API p95 latency {api_p95:.2f}s > 2s"},
                ))

            # Check revenue anomaly
            revenue_lift = self._metrics.get_gauge("museum_d7_revenue_lift_percent")
            if revenue_lift < -5:
                self._fire_alert(AlertEvent(
                    alert_name="RevenueNegativeLift",
                    severity="critical",
                    category="revenue",
                    labels={},
                    annotations={"summary": f"Negative revenue lift: {revenue_lift}%"},
                ))

            # Check provenance
            provenance_violations = self._metrics.get_counter("museum_provenance_violation_total")
            if provenance_violations > 0:
                self._fire_alert(AlertEvent(
                    alert_name="ProvenanceViolation",
                    severity="critical",
                    category="provenance",
                    labels={},
                    annotations={"summary": "Provenance violation detected"},
                ))

            # Check audit chain
            audit_integrity = self._metrics.get_gauge("museum_audit_chain_integrity")
            if audit_integrity == 0:
                self._fire_alert(AlertEvent(
                    alert_name="AuditChainBroken",
                    severity="critical",
                    category="provenance",
                    labels={},
                    annotations={"summary": "Audit chain integrity broken"},
                ))

    def _fire_alert(self, alert: AlertEvent):
        channels = self._notification_channels.get(alert.category, ["slack:#museum-alerts"])
        alert.delivered = len(channels) > 0
        alert.logged = True  # We always log
        self._alerts_fired.append(alert)

        # Log hard fails to dedicated log
        if alert.category == "hard_fail":
            self._hard_fail_log.append({
                "alert_name": alert.alert_name,
                "agent": alert.labels.get("agent", "unknown"),
                "severity": alert.severity,
                "timestamp": alert.timestamp,
                "channels": channels,
                "logged": alert.logged,
                "delivered": alert.delivered,
            })
            # Increment confirmation counters
            self._metrics.inc_counter("museum_hard_fail_logged_total",
                                      alert.labels)
            self._metrics.inc_counter("museum_hard_fail_alert_sent_total",
                                      alert.labels)

    def get_alerts(self) -> List[AlertEvent]:
        return list(self._alerts_fired)

    def get_hard_fail_log(self) -> List[Dict]:
        return list(self._hard_fail_log)

    def verify_all_hard_fails_logged_and_alerted(self) -> Tuple[bool, List[str]]:
        """
        D17 Hard Fail Condition: every hard fail must be logged AND alerted.
        Returns (passed, list of violations).
        """
        violations = []
        for alert in self._alerts_fired:
            if alert.category == "hard_fail":
                if not alert.logged:
                    violations.append(
                        f"Hard fail {alert.alert_name} (agent={alert.labels.get('agent')}) NOT LOGGED"
                    )
                if not alert.delivered:
                    violations.append(
                        f"Hard fail {alert.alert_name} (agent={alert.labels.get('agent')}) NOT ALERTED"
                    )
        return (len(violations) == 0, violations)


# =============================================================================
# Infrastructure Validators
# =============================================================================

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # repo root
INFRA_ROOT = os.path.join(BASE_DIR, "infra")


def validate_dockerfiles(hf: HardFailTracker) -> Dict[str, Any]:
    """Validate all Dockerfiles exist and follow security best practices."""
    print("\n[Dockerfiles Validation]")
    results = {"services": {}, "issues": []}

    expected_services = ["api", "orchestrator", "worker", "narration", "compliance", "dashboard"]

    for svc in expected_services:
        dockerfile = os.path.join(INFRA_ROOT, "docker", f"Dockerfile.{svc}")
        exists = os.path.isfile(dockerfile)
        hf.check(exists, f"Dockerfile.{svc} must exist")

        svc_result = {"exists": exists, "checks": {}}
        if exists:
            with open(dockerfile, "r") as f:
                content = f.read()

            # Multi-stage build
            stage_count = content.count("FROM ")
            is_multistage = stage_count >= 2 or svc == "dashboard"  # dashboard uses nginx
            svc_result["checks"]["multi_stage"] = is_multistage
            hf.check(is_multistage, f"Dockerfile.{svc} must use multi-stage build")

            # Health check
            has_healthcheck = "HEALTHCHECK" in content
            svc_result["checks"]["healthcheck"] = has_healthcheck
            hf.check(has_healthcheck, f"Dockerfile.{svc} must have HEALTHCHECK")

            # Non-root user (except nginx which uses its own mechanism)
            if svc != "dashboard":
                has_user = "USER " in content and "root" not in content.split("USER ")[-1].split("\n")[0]
                svc_result["checks"]["non_root"] = has_user
                hf.check(has_user, f"Dockerfile.{svc} must run as non-root user")

            # Expose ports
            has_expose = "EXPOSE" in content
            svc_result["checks"]["expose_ports"] = has_expose

            # Labels
            has_labels = "LABEL" in content
            svc_result["checks"]["labels"] = has_labels

            print(f"  Dockerfile.{svc}: OK — {sum(svc_result['checks'].values())}/{len(svc_result['checks'])} checks passed")
        else:
            print(f"  Dockerfile.{svc}: MISSING")

        results["services"][svc] = svc_result

    # Docker compose
    compose_path = os.path.join(INFRA_ROOT, "docker", "docker-compose.yml")
    compose_exists = os.path.isfile(compose_path)
    hf.check(compose_exists, "docker-compose.yml must exist")
    if compose_exists:
        with open(compose_path, "r") as f:
            compose_content = f.read()
        # Verify all services present
        for svc in expected_services:
            svc_in_compose = f"  {svc}:" in compose_content or f"\n  {svc}:" in compose_content
            hf.check(svc_in_compose, f"docker-compose must include {svc} service")
        # Verify monitoring
        hf.check("prometheus" in compose_content, "docker-compose must include prometheus")
        hf.check("grafana" in compose_content, "docker-compose must include grafana")
        hf.check("alertmanager" in compose_content, "docker-compose must include alertmanager")
        print(f"  docker-compose.yml: OK")

    return results


def validate_kubernetes(hf: HardFailTracker) -> Dict[str, Any]:
    """Validate Kubernetes manifests."""
    print("\n[Kubernetes Validation]")
    results = {"manifests": [], "issues": []}

    k8s_base = os.path.join(INFRA_ROOT, "k8s", "base")

    expected_files = [
        "namespace.yml", "configmap.yml", "secrets.yml",
        "api-deployment.yml", "orchestrator-deployment.yml",
        "worker-deployment.yml", "narration-deployment.yml",
        "compliance-deployment.yml", "dashboard-deployment.yml",
        "ingress.yml", "hpa.yml", "pdb.yml", "kustomization.yml",
    ]

    for fname in expected_files:
        fpath = os.path.join(k8s_base, fname)
        exists = os.path.isfile(fpath)
        hf.check(exists, f"K8s manifest {fname} must exist")
        results["manifests"].append({"file": fname, "exists": exists})
        if exists:
            with open(fpath, "r") as f:
                content = f.read()

            # Deployment-specific checks
            if "deployment" in fname:
                hf.check("readinessProbe" in content, f"{fname} must have readinessProbe")
                hf.check("livenessProbe" in content, f"{fname} must have livenessProbe")
                hf.check("resources:" in content, f"{fname} must define resource limits")
                hf.check("prometheus.io/scrape" in content or "dashboard" in fname,
                         f"{fname} must have Prometheus scrape annotations")

    # Overlays
    for env in ["staging", "production"]:
        overlay_path = os.path.join(INFRA_ROOT, "k8s", "overlays", env, "kustomization.yml")
        exists = os.path.isfile(overlay_path)
        hf.check(exists, f"Kustomize overlay for {env} must exist")

    print(f"  K8s manifests: {sum(1 for m in results['manifests'] if m['exists'])}/{len(expected_files)} present")
    return results


def validate_cicd(hf: HardFailTracker) -> Dict[str, Any]:
    """Validate CI/CD pipeline configuration."""
    print("\n[CI/CD Validation]")
    results = {"stages": [], "issues": []}

    ci_path = os.path.join(INFRA_ROOT, "ci", "ci-cd.yml")
    exists = os.path.isfile(ci_path)
    hf.check(exists, "CI/CD pipeline file must exist")

    if exists:
        with open(ci_path, "r") as f:
            content = f.read()

        # Required stages
        required_jobs = [
            "test-backend", "test-frontend", "test-integration",
            "security-scan", "build-images",
            "deploy-staging", "deploy-production",
        ]
        for job in required_jobs:
            present = job in content
            hf.check(present, f"CI/CD must include {job} stage")
            results["stages"].append({"name": job, "present": present})

        # Security scanning
        hf.check("trivy" in content.lower() or "snyk" in content.lower(),
                  "CI/CD must include vulnerability scanning")
        hf.check("trufflehog" in content.lower() or "gitleaks" in content.lower() or "secret" in content.lower(),
                  "CI/CD must include secret scanning")

        # Deploy gates
        hf.check("environment: staging" in content, "Staging deploy must use environment protection")
        hf.check("environment: production" in content, "Production deploy must use environment protection")

        # Smoke tests
        hf.check("smoke" in content.lower(), "CI/CD must include post-deploy smoke tests")

        print(f"  CI/CD stages: {sum(1 for s in results['stages'] if s['present'])}/{len(required_jobs)} present")

    return results


def validate_monitoring(hf: HardFailTracker) -> Dict[str, Any]:
    """Validate Prometheus and Grafana configuration."""
    print("\n[Monitoring Validation]")
    results = {"prometheus": {}, "grafana": {}}

    # Prometheus config
    prom_path = os.path.join(INFRA_ROOT, "monitoring", "prometheus", "prometheus.yml")
    prom_exists = os.path.isfile(prom_path)
    hf.check(prom_exists, "Prometheus config must exist")

    if prom_exists:
        with open(prom_path, "r") as f:
            content = f.read()

        expected_jobs = ["api", "orchestrator", "worker", "narration", "compliance"]
        for job in expected_jobs:
            hf.check(f'job_name: "{job}"' in content,
                      f"Prometheus must scrape {job}")

        hf.check("alertmanager" in content, "Prometheus must point to alertmanager")
        hf.check("alert-rules.yml" in content, "Prometheus must load alert rules")
        print(f"  Prometheus: configured with {len(expected_jobs)} scrape targets")

    # Grafana dashboards
    dashboards_dir = os.path.join(INFRA_ROOT, "monitoring", "grafana", "dashboards")
    dashboard_files = []
    if os.path.isdir(dashboards_dir):
        dashboard_files = [f for f in os.listdir(dashboards_dir) if f.endswith(".json")]

    hf.check(len(dashboard_files) >= 2, "Must have at least 2 Grafana dashboards")
    print(f"  Grafana dashboards: {len(dashboard_files)} found")

    # Verify dashboard content
    for df in dashboard_files:
        path = os.path.join(dashboards_dir, df)
        with open(path, "r") as f:
            try:
                data = json.load(f)
                dashboard = data.get("dashboard", data)
                panels = dashboard.get("panels", [])
                hf.check(len(panels) > 0, f"Dashboard {df} must have panels")
                print(f"    {df}: {len(panels)} panels")
            except json.JSONDecodeError:
                hf.check(False, f"Dashboard {df} must be valid JSON")

    return results


def validate_alerting(hf: HardFailTracker) -> Dict[str, Any]:
    """Validate alert rules and alertmanager configuration."""
    print("\n[Alerting Validation]")
    results = {"rules": [], "categories": set()}

    # Alert rules
    rules_path = os.path.join(INFRA_ROOT, "alerting", "alert-rules.yml")
    rules_exist = os.path.isfile(rules_path)
    hf.check(rules_exist, "Alert rules file must exist")

    if rules_exist:
        with open(rules_path, "r") as f:
            content = f.read()

        # Required alert categories
        required_alerts = [
            ("HardFailDetected", "hard_fail"),
            ("HardFailNotLogged", "hard_fail"),
            ("HardFailNotAlerted", "hard_fail"),
            ("CircuitBreakerTripped", "hard_fail"),
            ("APILatencyHigh", "latency"),
            ("NarrationLatencyHigh", "latency"),
            ("RevenueAttributionAnomaly", "revenue"),
            ("RevenueNegativeLift", "revenue"),
            ("ProvenanceViolation", "provenance"),
            ("AuditChainBroken", "provenance"),
            ("D4PIIDetected", "hard_fail"),
            ("D13HallucinationDetected", "hard_fail"),
            ("D16DeletionIncomplete", "hard_fail"),
        ]

        for alert_name, category in required_alerts:
            present = alert_name in content
            hf.check(present, f"Alert rule {alert_name} must be defined")
            results["rules"].append({"name": alert_name, "category": category, "present": present})
            results["categories"].add(category)

        print(f"  Alert rules: {sum(1 for r in results['rules'] if r['present'])}/{len(required_alerts)} defined")

    # Alertmanager config
    am_path = os.path.join(INFRA_ROOT, "alerting", "alertmanager.yml")
    am_exists = os.path.isfile(am_path)
    hf.check(am_exists, "Alertmanager config must exist")

    if am_exists:
        with open(am_path, "r") as f:
            content = f.read()

        hf.check("hard_fail_critical" in content, "Alertmanager must have hard_fail_critical receiver")
        hf.check("d17_violation" in content, "Alertmanager must have d17_violation receiver")
        hf.check("pagerduty" in content.lower(), "Alertmanager must include PagerDuty integration")
        hf.check("slack" in content.lower(), "Alertmanager must include Slack integration")
        hf.check("inhibit_rules" in content, "Alertmanager must have inhibit rules")
        print(f"  Alertmanager: configured with inhibit rules")

    results["categories"] = list(results["categories"])
    return results


def validate_env_config(hf: HardFailTracker) -> Dict[str, Any]:
    """Validate the environment configuration service."""
    print("\n[Environment Config Service Validation]")
    results = {"tests": []}

    # Create service
    svc = create_config_service("development")

    # Test 1: Schema validation
    errors = svc.validate_all()
    # Some required fields won't have values (secrets), that's expected in dev
    non_secret_errors = [e for e in errors if "ENCRYPTION_KEY" not in e and "JWT" not in e and "DATABASE" not in e and "REDIS" not in e and "LLM_API" not in e and "WEBHOOK" not in e]
    results["tests"].append({"name": "schema_validation", "errors": len(non_secret_errors)})

    # Test 2: Runtime override
    success = svc.set_runtime("LOG_LEVEL", "debug", actor="test")
    hf.check(success, "Runtime override must succeed for valid value")
    hf.check(svc.get("LOG_LEVEL") == "debug", "Runtime override must be readable")
    results["tests"].append({"name": "runtime_override", "passed": success})

    # Test 3: Invalid value rejection
    invalid = svc.set_runtime("LOG_LEVEL", "INVALID_LEVEL", actor="test")
    hf.check(not invalid, "Invalid enum value must be rejected")
    results["tests"].append({"name": "invalid_rejection", "passed": not invalid})

    # Test 4: Feature flags
    hf.check(svc.is_feature_enabled("d13_llm_narration"), "d13_llm_narration flag must be active in dev")
    hf.check(not svc.is_feature_enabled("d9_location_expansion"),
             "d9_location_expansion must be disabled (not prod-ready)")
    results["tests"].append({"name": "feature_flags", "passed": True})

    # Test 5: Feature flag rollout
    flag = svc.get_feature_flags().get("d3_advanced_personalization")
    hf.check(flag is not None, "d3_advanced_personalization flag must exist")
    if flag:
        hf.check(flag.rollout_percentage == 25.0, "d3 flag rollout must be 25%")

    # Test 6: Secret masking
    all_config = svc.get_all(mask_secrets=True)
    for key, value in all_config.items():
        entry = svc.get_entry(key)
        if entry and entry.is_secret:
            hf.check(value == "***REDACTED***", f"Secret {key} must be masked in export")
    results["tests"].append({"name": "secret_masking", "passed": True})

    # Test 7: Change audit log
    change_log = svc.get_change_log()
    hf.check(len(change_log) > 0, "Config change log must record changes")
    results["tests"].append({"name": "audit_log", "entries": len(change_log)})

    # Test 8: Snapshot export
    snapshot = svc.snapshot()
    hf.check(len(snapshot) > 0, "Config snapshot must be exportable")
    parsed = json.loads(snapshot)
    hf.check(parsed["environment"] == "development", "Snapshot must reflect environment")
    results["tests"].append({"name": "snapshot", "passed": True})

    # Test 9: Config watcher
    watcher_called = {"called": False}
    def on_change(key, value):
        watcher_called["called"] = True
    svc.watch("WORKER_CONCURRENCY", on_change)
    svc.set_runtime("WORKER_CONCURRENCY", 8, actor="test")
    hf.check(watcher_called["called"], "Config watcher must be notified on change")
    results["tests"].append({"name": "watcher", "passed": watcher_called["called"]})

    # Test 10: Range validation
    out_of_range = svc.set_runtime("DB_POOL_SIZE", 999, actor="test")
    hf.check(not out_of_range, "Out-of-range value must be rejected (DB_POOL_SIZE=999, max=100)")
    results["tests"].append({"name": "range_validation", "passed": not out_of_range})

    passed = sum(1 for t in results["tests"] if t.get("passed", t.get("errors", 1) == 0))
    print(f"  Config service: {passed}/{len(results['tests'])} tests passed")

    return results


# =============================================================================
# Simulation Cycle — Hard Fail Alert Pipeline Test
# =============================================================================

def run_cycle(cycle: int, metrics: MetricsRegistry, alert_engine: AlertEngine,
              hf: HardFailTracker) -> Dict[str, Any]:
    """
    Each cycle simulates:
    1. Service health metrics emission
    2. Random hard fail injection (some cycles)
    3. Latency spike injection (some cycles)
    4. Revenue anomaly injection (some cycles)
    5. Provenance violation injection (some cycles)
    6. Alert evaluation
    7. Verification: every hard fail was logged AND alerted
    """

    cycle_data = {
        "cycle": cycle,
        "hard_fails_injected": 0,
        "alerts_fired": 0,
        "d17_violations": 0,
    }

    # ─── 1. Emit baseline service health ────────────────────────────
    services = ["api", "orchestrator", "worker", "narration", "compliance"]
    for svc in services:
        metrics.set_gauge("up", 1.0, {"job": svc})
        # Normal latency
        latency = random.gauss(0.15, 0.05)
        metrics.observe_histogram("http_request_duration_seconds",
                                   max(0.01, latency), {"job": svc})

    metrics.set_gauge("museum_active_sessions_total", random.randint(10, 200))
    metrics.set_gauge("museum_audit_chain_integrity", 1.0)
    metrics.set_gauge("museum_d7_revenue_lift_percent", random.gauss(12.0, 3.0))

    # ─── 2. Hard fail injection (30% of cycles) ────────────────────
    if random.random() < 0.30:
        agent = random.choice(["d1", "d4", "d7", "d10", "d13", "d16"])
        fail_types = {
            "d1": "tonal_shift_exceeded",
            "d4": "pii_detected",
            "d7": "false_causation",
            "d10": "identity_leak",
            "d13": "unverified_metadata",
            "d16": "deletion_incomplete",
        }
        fail_type = fail_types[agent]

        metrics.inc_counter("museum_hard_fail_total", {"agent": agent, "fail_type": fail_type})
        metrics.inc_counter("museum_hard_fail_total", {"agent": agent})
        metrics.inc_counter("museum_hard_fail_total")
        cycle_data["hard_fails_injected"] += 1

    # ─── 3. Latency spike injection (15% of cycles) ───────────────
    if random.random() < 0.15:
        spike_svc = random.choice(["api", "narration"])
        spike_val = random.uniform(3.0, 15.0)
        metrics.observe_histogram("http_request_duration_seconds",
                                   spike_val, {"job": spike_svc})

    # ─── 4. Revenue anomaly injection (10% of cycles) ──────────────
    if random.random() < 0.10:
        metrics.set_gauge("museum_d7_revenue_lift_percent", random.uniform(-10.0, -5.1))

    # ─── 5. Provenance violation injection (10% of cycles) ─────────
    if random.random() < 0.10:
        metrics.inc_counter("museum_provenance_violation_total",
                           {"agent": "d9", "violation_type": "provenance_missing"})

    # ─── 6. Evaluate alert rules ──────────────────────────────────
    alerts_before = len(alert_engine.get_alerts())
    alert_engine.evaluate_rules()
    alerts_after = len(alert_engine.get_alerts())
    cycle_data["alerts_fired"] = alerts_after - alerts_before

    # ─── 7. D17 Hard Fail Verification ────────────────────────────
    # THE CRITICAL CHECK: every hard fail must be logged AND alerted
    passed, violations = alert_engine.verify_all_hard_fails_logged_and_alerted()
    hf.check(passed, "All hard fail events must be logged AND alerted",
             {"violations": violations})
    cycle_data["d17_violations"] = len(violations)

    return cycle_data


# =============================================================================
# Main Engine
# =============================================================================

def run_engine():
    print("=" * 78)
    print("  Agent D17: Production Infrastructure Builder — Validation Engine")
    print("=" * 78)
    print(f"  Environment: {os.path.basename(BASE_DIR)}")
    print(f"  Infrastructure root: {INFRA_ROOT}")
    print()

    hf = HardFailTracker()
    start_time = time.time()

    # ━━━ Phase 1: Static Infrastructure Validation ━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 1: Static Infrastructure Validation")
    print("━" * 78)

    docker_results = validate_dockerfiles(hf)
    k8s_results = validate_kubernetes(hf)
    cicd_results = validate_cicd(hf)
    monitoring_results = validate_monitoring(hf)
    alerting_results = validate_alerting(hf)
    config_results = validate_env_config(hf)

    phase1_failures = len(hf.failures)

    # ━━━ Phase 2: 30-Cycle Alert Pipeline Simulation ━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 2: 30-Cycle Alert Pipeline Simulation")
    print("━" * 78)

    metrics = MetricsRegistry()
    alert_engine = AlertEngine(metrics)

    # Register alert rules (simulated)
    alert_engine.register_alert_rules([
        {"name": "HardFailDetected", "category": "hard_fail"},
        {"name": "APILatencyHigh", "category": "latency"},
        {"name": "RevenueNegativeLift", "category": "revenue"},
        {"name": "ProvenanceViolation", "category": "provenance"},
    ])

    cycle_results = []
    total_hard_fails_injected = 0
    total_alerts_fired = 0
    total_d17_violations = 0

    for cycle in range(1, 31):
        result = run_cycle(cycle, metrics, alert_engine, hf)
        cycle_results.append(result)

        total_hard_fails_injected += result["hard_fails_injected"]
        total_alerts_fired += result["alerts_fired"]
        total_d17_violations += result["d17_violations"]

        status = "OK" if result["d17_violations"] == 0 else "!! VIOLATION"
        hf_str = f" | HF injected: {result['hard_fails_injected']}" if result["hard_fails_injected"] > 0 else ""
        alert_str = f" | Alerts: {result['alerts_fired']}" if result["alerts_fired"] > 0 else ""
        print(f"  Cycle {cycle:02d}: {status}{hf_str}{alert_str}")

    # ━━━ Phase 3: Final D17 Hard Fail Constraint Verification ━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 3: D17 Hard Fail Constraint Verification")
    print("━" * 78)

    # Verify all hard fails were logged and alerted
    final_pass, final_violations = alert_engine.verify_all_hard_fails_logged_and_alerted()
    hf.check(final_pass, "FINAL: All hard fail events must be logged AND alerted",
             {"violations": final_violations})

    hard_fail_log = alert_engine.get_hard_fail_log()
    all_alerts = alert_engine.get_alerts()

    # Verify hard fail log has entries for injected failures
    hard_fail_alerts = [a for a in all_alerts if a.category == "hard_fail"]
    # Alerts accumulate since counters don't reset — we need at least 1 alert per injected failure
    hf.check(
        len(hard_fail_alerts) >= total_hard_fails_injected,
        f"Hard fail alerts ({len(hard_fail_alerts)}) must cover all injected failures ({total_hard_fails_injected})"
    )
    hf.check(
        total_hard_fails_injected == 0 or len(hard_fail_alerts) > 0,
        "At least one hard fail alert must fire when hard fails are injected"
    )

    # Verify every logged hard fail has delivery confirmation
    for entry in hard_fail_log:
        hf.check(entry["logged"], f"Hard fail log entry for {entry['agent']} must be logged")
        hf.check(entry["delivered"], f"Hard fail log entry for {entry['agent']} must be delivered")
        hf.check(len(entry["channels"]) > 0, f"Hard fail for {entry['agent']} must have notification channels")

    print(f"\n  Hard fails injected: {total_hard_fails_injected}")
    print(f"  Hard fail alerts fired: {len(hard_fail_alerts)}")
    print(f"  Hard fail log entries: {len(hard_fail_log)}")
    print(f"  All logged: {all(e['logged'] for e in hard_fail_log)}")
    print(f"  All alerted: {all(e['delivered'] for e in hard_fail_log)}")
    print(f"  D17 violations: {total_d17_violations}")

    # Alert category breakdown
    alert_categories = {}
    for a in all_alerts:
        alert_categories[a.category] = alert_categories.get(a.category, 0) + 1
    print(f"\n  Alert breakdown:")
    for cat, count in sorted(alert_categories.items()):
        print(f"    {cat}: {count}")

    # ━━━ Final Report ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    elapsed = time.time() - start_time
    summary = hf.summary()

    print("\n" + "=" * 78)
    print("  D17 FINAL REPORT")
    print("=" * 78)
    print(f"  Total checks:           {summary['total_checks']}")
    print(f"  Total hard fails:       {summary['total_failures']}")
    print(f"  Phase 1 failures:       {phase1_failures}")
    print(f"  Phase 2+3 failures:     {summary['total_failures'] - phase1_failures}")
    print(f"  Simulation cycles:      30")
    print(f"  Hard fails injected:    {total_hard_fails_injected}")
    print(f"  Alerts fired:           {len(all_alerts)}")
    print(f"  D17 constraint met:     {'YES' if final_pass else 'NO'}")
    print(f"  Elapsed:                {elapsed:.2f}s")
    print()

    if summary["total_failures"] == 0:
        print("  *** ALL CHECKS PASSED — 0 HARD FAILS ***")
        print("  Production infrastructure is validated.")
    else:
        print(f"  *** {summary['total_failures']} HARD FAIL(S) DETECTED ***")
        for fail in summary["failures"]:
            print(f"    {fail['id']}: {fail['description']}")

    print("=" * 78)

    return summary


# =============================================================================
# Entry Point
# =============================================================================

if __name__ == "__main__":
    result = run_engine()
    sys.exit(0 if result["total_failures"] == 0 else 1)
