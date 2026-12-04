#!/usr/bin/env python3
"""
Agent D12: Persistence & API Infrastructure Layer — Integration Test
=====================================================================
Exercises every layer:
  1. Migration framework (create tables, apply indexes)
  2. All 7 repositories through the service facade
  3. All 6 API route modules
  4. PII encryption audit
  5. Raw text prohibition audit
  6. Schema version enforcement audit
  7. End-to-end simulation (30 cycles)

Hard Fail:
  - PII stored unencrypted at rest
  - Raw visitor text persisted in any table
  - Schema version mismatch

Run: python3 src/run_d12.py
"""

import os
import sys
import json
import random
import time
from typing import Dict, List, Optional

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from src.db.models import (
    Database, FieldEncryptor, get_encryptor,
    audit_pii_encryption, audit_no_raw_text, audit_schema_versions,
    TABLE_SCHEMAS, SCHEMA_VERSION,
)
from src.db.repository import RepositoryService
from src.api.routes.visitor import VisitorRoutes
from src.api.routes.tour import TourRoutes
from src.api.routes.questions import QuestionRoutes
from src.api.routes.engagement import EngagementRoutes
from src.api.routes.insights import InsightRoutes
from src.api.routes.curator import CuratorRoutes
from src.migrations.migration_engine import MigrationEngine


# ─────────────────────────────────────────────
# CONSTANTS
# ─────────────────────────────────────────────

NUM_CYCLES = 30

RESET = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
RED = "\033[91m"
GREEN = "\033[92m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
MAGENTA = "\033[95m"
WHITE = "\033[97m"
BG_RED = "\033[41m"
BG_GREEN = "\033[42m"

MUSEUMS = {
    "MET":    {"name": "Metropolitan Museum",  "voice": "scholarly_warm",
               "exhibits": ["EX01","EX02","EX03","EX04"]},
    "MOMA":   {"name": "Museum of Modern Art", "voice": "conversational",
               "exhibits": ["EX03","EX05","EX06","EX08"]},
    "TATE":   {"name": "Tate Modern",          "voice": "contemplative",
               "exhibits": ["EX01","EX06","EX07","EX08"]},
    "LOUVRE": {"name": "Louvre Museum",         "voice": "authoritative",
               "exhibits": ["EX02","EX04","EX09","EX10"]},
}

CONTRIBUTION_TYPES = ["reflection", "question", "observation", "reaction"]
THEMES = ["nature", "light", "form", "cosmos", "memory", "power", "beauty",
          "technology", "history", "emotion"]
REVENUE_CHANNELS = ["gift_shop", "cafe", "membership", "ticket_upgrade"]


def bar(value: float, width: int = 16, fill: str = "█", empty: str = "░") -> str:
    n = int(round(max(0.0, min(1.0, value)) * width))
    return fill * n + empty * (width - n)


# ─────────────────────────────────────────────
# INTEGRATION TEST SUITE
# ─────────────────────────────────────────────

class IntegrationTestSuite:
    """12 tests covering all hard constraints and all layers."""

    def __init__(self, db: Database, svc: RepositoryService, enc: FieldEncryptor):
        self.db = db
        self.svc = svc
        self.enc = enc
        self.results: List[tuple] = []

    def _pass(self, name: str, detail: str = ""):
        self.results.append((name, True, detail))

    def _fail(self, name: str, detail: str = ""):
        self.results.append((name, False, detail))

    def run_all(self):
        self.t01_tables_created()
        self.t02_migrations_applied()
        self.t03_pii_encryption()
        self.t04_no_raw_text_columns()
        self.t05_schema_versions()
        self.t06_visitor_crud()
        self.t07_session_lifecycle()
        self.t08_exhibit_metrics()
        self.t09_question_clusters()
        self.t10_revenue_attribution()
        self.t11_collective_insights()
        self.t12_api_routes()

    def t01_tables_created(self):
        expected = set(TABLE_SCHEMAS.keys())
        existing = set()
        for name in expected:
            if self.db.table_exists(name):
                existing.add(name)
        missing = expected - existing
        if not missing:
            self._pass("T01: Tables Created", f"All {len(expected)} tables exist")
        else:
            self._fail("T01: Tables Created", f"Missing: {missing}")

    def t02_migrations_applied(self):
        engine = MigrationEngine(self.db)
        status = engine.status()
        pending = status["pending"]
        if pending == 0:
            self._pass("T02: Migrations Applied",
                       f"v{status['current_version']}, {len(status['applied'])} applied")
        else:
            self._fail("T02: Migrations Applied", f"{pending} pending migrations")

    def t03_pii_encryption(self):
        # Create a visitor with known PII
        self.svc.visitors.create("test_pii_user_12345", "MET")
        violations = audit_pii_encryption(self.db, self.enc)
        if not violations:
            self._pass("T03: PII Encrypted at Rest", "All PII fields encrypted")
        else:
            self._fail("T03: PII Encrypted at Rest", "; ".join(violations[:3]))

    def t04_no_raw_text_columns(self):
        violations = audit_no_raw_text(self.db)
        if not violations:
            self._pass("T04: No Raw Text Columns",
                       "No prohibited columns found in any table")
        else:
            self._fail("T04: No Raw Text Columns", "; ".join(violations[:3]))

    def t05_schema_versions(self):
        violations = audit_schema_versions(self.db)
        if not violations:
            self._pass("T05: Schema Versions Enforced",
                       f"All tables at v{SCHEMA_VERSION}")
        else:
            self._fail("T05: Schema Versions Enforced", "; ".join(violations[:3]))

    def t06_visitor_crud(self):
        # Create
        result = self.svc.visitors.create("visitor_test_001", "MOMA")
        anon_id = result["anon_id"]
        # Read
        profile = self.svc.visitors.get(anon_id)
        if not profile:
            self._fail("T06: Visitor CRUD", "Create/Read failed")
            return
        # Update
        self.svc.visitors.update_mastery(anon_id, "concept_01", "full")
        updated = self.svc.visitors.get(anon_id)
        if updated and updated["concept_mastery"].get("concept_01") == "full":
            # Verify PII is encrypted in DB
            raw = self.db.fetchone(
                "SELECT encrypted_visitor_id FROM visitor_profiles WHERE visitor_id = ?",
                (anon_id,),
            )
            if raw and self.enc.is_encrypted(raw["encrypted_visitor_id"]):
                self._pass("T06: Visitor CRUD",
                           "Create, Read, Update, PII encrypted ✓")
            else:
                self._fail("T06: Visitor CRUD", "PII not encrypted in DB")
        else:
            self._fail("T06: Visitor CRUD", "Mastery update not persisted")

    def t07_session_lifecycle(self):
        self.svc.sessions.create("SES-TEST-001", "V-TEST", "MET")
        session = self.svc.sessions.get("SES-TEST-001")
        if not session:
            self._fail("T07: Session Lifecycle", "Create failed")
            return
        self.svc.sessions.add_stop("SES-TEST-001", "STOP-01")
        self.svc.sessions.add_stop("SES-TEST-001", "STOP-02", skipped=True)
        self.svc.sessions.update_behavioral("SES-TEST-001", "Focused", 0.85)
        self.svc.sessions.end_session("SES-TEST-001")
        final = self.svc.sessions.get("SES-TEST-001")
        if (final and len(final["stops_visited"]) == 1 and
                len(final["stops_skipped"]) == 1 and
                final["behavioral_state"] == "Focused" and
                final["ended_at"] > 0):
            self._pass("T07: Session Lifecycle",
                       "Create → Stops → Behavioral → End ✓")
        else:
            self._fail("T07: Session Lifecycle", f"Unexpected state: {final}")

    def t08_exhibit_metrics(self):
        self.svc.exhibits.upsert("EX01", "MET", 0.75, 100, 45.2, 0.12, 0.8)
        metrics = self.svc.exhibits.get("EX01", "MET")
        if metrics and abs(metrics["engagement_score"] - 0.75) < 0.01:
            top = self.svc.exhibits.top_exhibits("MET")
            self._pass("T08: Exhibit Metrics",
                       f"Upsert, Get, Top query ✓ (score={metrics['engagement_score']})")
        else:
            self._fail("T08: Exhibit Metrics", f"Unexpected: {metrics}")

    def t09_question_clusters(self):
        self.svc.questions.upsert(
            "CL-001", "EX01", "MET", "nature", 15, 1.8, "emerging",
            "Visitors are curious about the connection between water and light",
        )
        cluster = self.svc.questions.get("CL-001")
        if cluster and cluster["member_count"] == 15:
            # Verify no raw_text column exists
            cols = [r["name"] for r in self.db.fetchall("PRAGMA table_info(question_clusters)")]
            if "raw_text" not in cols:
                self._pass("T09: Question Clusters",
                           "Upsert, Get, no raw_text column ✓")
            else:
                self._fail("T09: Question Clusters", "raw_text column exists!")
        else:
            self._fail("T09: Question Clusters", f"Unexpected: {cluster}")

    def t10_revenue_attribution(self):
        self.svc.revenue.upsert("MET", "gift_shop", 45.00, 10, 5, 0.03, 0.42, True)
        self.svc.revenue.upsert("MET", "gift_shop", 30.00)
        channels = self.svc.revenue.by_museum("MET")
        if channels and channels[0]["total_amount"] == 75.0:
            validated = self.svc.revenue.validated_attributions()
            self._pass("T10: Revenue Attribution",
                       f"Accumulation correct, validated={len(validated)} ✓")
        else:
            self._fail("T10: Revenue Attribution",
                       f"Expected 75.0, got: {channels}")

    def t11_collective_insights(self):
        self.svc.insights.create(
            "anon_abc123", "EX03", "TATE", "reflection",
            "cosmos", 0.7, 0.8, 0.5, 0.9,
            "Visitor reflected on themes of cosmos in relation to Starry Night",
        )
        highlights = self.svc.insights.highlights(0.6)
        # Verify no visitor_id column
        cols = [r["name"] for r in self.db.fetchall("PRAGMA table_info(collective_insights)")]
        if "visitor_id" not in cols and highlights:
            self._pass("T11: Collective Insights",
                       f"Create, Highlights, no visitor_id column ✓")
        elif "visitor_id" in cols:
            self._fail("T11: Collective Insights", "visitor_id column exists!")
        else:
            self._fail("T11: Collective Insights", "No highlights returned")

    def t12_api_routes(self):
        visitor_api = VisitorRoutes(self.svc)
        tour_api = TourRoutes(self.svc)
        questions_api = QuestionRoutes(self.svc)
        engagement_api = EngagementRoutes(self.svc)
        insights_api = InsightRoutes(self.svc)
        curator_api = CuratorRoutes(self.svc)

        # Seed a museum
        self.svc.museums.upsert("MET", "Metropolitan Museum", "scholarly_warm",
                                ["EX01", "EX02", "EX03"])

        # Test each route
        errors = []

        r = visitor_api.list_visitors()
        if r["status"] != 200:
            errors.append(f"visitor.list: {r}")

        r = tour_api.start_tour("SES-API-01", "V-API", "MET")
        if r["status"] != 201:
            errors.append(f"tour.start: {r}")

        r = engagement_api.upsert_metrics("EX01", "MET", 0.65, 50)
        if r["status"] != 200:
            errors.append(f"engagement.upsert: {r}")

        r = questions_api.upsert_cluster("CL-API-01", "EX01", "MET", "light", 5)
        if r["status"] != 200:
            errors.append(f"questions.upsert: {r}")

        r = insights_api.create_insight("anon_api", "EX01", "MET", "observation",
                                        "light", 0.5, 0.6, 0.3, 0.7,
                                        "Detail-oriented observation about light")
        if r["status"] != 201:
            errors.append(f"insights.create: {r}")

        r = curator_api.dashboard("MET")
        if r["status"] != 200:
            errors.append(f"curator.dashboard: {r}")

        r = curator_api.health()
        if r["status"] != 200 or r["data"]["status"] != "healthy":
            errors.append(f"curator.health: {r}")

        if not errors:
            self._pass("T12: API Routes",
                       "All 6 route modules responded correctly ✓")
        else:
            self._fail("T12: API Routes", "; ".join(errors[:3]))

    def render(self) -> bool:
        print()
        print(f"  {BOLD}Integration Test Suite (12 tests):{RESET}")
        print(f"  {'─' * 85}")
        passed = 0
        for name, ok, detail in self.results:
            icon = f"{GREEN}PASS{RESET}" if ok else f"{BG_RED}{WHITE}FAIL{RESET}"
            print(f"    {icon}  {name}")
            if detail:
                print(f"           {DIM}{detail[:80]}{RESET}")
            if ok:
                passed += 1
        print(f"  {'─' * 85}")
        all_pass = passed == len(self.results)
        color = GREEN if all_pass else RED
        print(f"    {color}{BOLD}{passed}/{len(self.results)} passed{RESET}")
        print()
        return all_pass


# ─────────────────────────────────────────────
# 30-CYCLE SIMULATION
# ─────────────────────────────────────────────

class CycleResult:
    def __init__(self, cycle):
        self.cycle = cycle
        self.visitors_created = 0
        self.sessions_created = 0
        self.exhibits_updated = 0
        self.clusters_updated = 0
        self.insights_created = 0
        self.revenue_recorded = 0
        self.api_calls = 0
        self.api_errors = 0
        self.notes = []


def run_simulation(db: Database, svc: RepositoryService) -> list:
    """Run 30 cycles through all layers."""
    rng = random.Random(42)
    visitor_api = VisitorRoutes(svc)
    tour_api = TourRoutes(svc)
    questions_api = QuestionRoutes(svc)
    engagement_api = EngagementRoutes(svc)
    insights_api = InsightRoutes(svc)
    curator_api = CuratorRoutes(svc)

    # Seed museums
    for mid, info in MUSEUMS.items():
        svc.museums.upsert(mid, info["name"], info["voice"], info["exhibits"])

    results = []
    visitor_counter = 0
    cluster_counter = 0

    for cycle in range(NUM_CYCLES):
        cr = CycleResult(cycle)

        # 3-6 visitors per cycle
        n_visitors = rng.randint(3, 6)
        for _ in range(n_visitors):
            visitor_counter += 1
            vid = f"visitor_{visitor_counter:05d}"
            mid = rng.choice(list(MUSEUMS.keys()))
            museum = MUSEUMS[mid]

            # Create visitor via API
            r = visitor_api.create_visitor(vid, mid)
            cr.api_calls += 1
            if r["status"] == 201:
                cr.visitors_created += 1
                anon_id = r["data"]["anon_id"]
            else:
                cr.api_errors += 1
                continue

            # Start tour via API
            session_id = f"SES-{visitor_counter:05d}"
            r = tour_api.start_tour(session_id, anon_id, mid)
            cr.api_calls += 1
            if r["status"] == 201:
                cr.sessions_created += 1

            # Visit 2-4 exhibits
            n_exhibits = rng.randint(2, min(4, len(museum["exhibits"])))
            visited = rng.sample(museum["exhibits"], n_exhibits)

            for eid in visited:
                # Record stop
                tour_api.record_stop(session_id, eid, skipped=rng.random() < 0.15)
                cr.api_calls += 1

                # Update exhibit metrics
                score = round(rng.uniform(0.2, 0.95), 3)
                r = engagement_api.upsert_metrics(
                    eid, mid, score,
                    impressions=rng.randint(1, 10),
                    dwell_avg=round(rng.uniform(15, 120), 1),
                    skip_rate=round(rng.uniform(0.05, 0.35), 3),
                )
                cr.api_calls += 1
                if r["status"] == 200:
                    cr.exhibits_updated += 1

                # 30% chance: submit contribution
                if rng.random() < 0.30:
                    ctype = rng.choice(CONTRIBUTION_TYPES)
                    theme = rng.choice(THEMES)
                    r = insights_api.create_insight(
                        anon_id, eid, mid, ctype, theme,
                        sentiment=round(rng.gauss(0.3, 0.3), 3),
                        depth=round(rng.betavariate(2.5, 2), 3),
                        novelty=round(rng.betavariate(1.5, 3), 3),
                        resonance=round(rng.betavariate(2, 2.5), 3),
                        summary=f"Visitor {ctype} about {theme} at {eid}",
                    )
                    cr.api_calls += 1
                    if r["status"] == 201:
                        cr.insights_created += 1

                # 20% chance: add to question cluster
                if rng.random() < 0.20:
                    cluster_counter += 1
                    cid = f"CL-{(cluster_counter % 15) + 1:03d}"
                    r = questions_api.upsert_cluster(
                        cid, eid, mid, rng.choice(THEMES),
                        member_count=rng.randint(1, 30),
                        growth_rate=round(rng.uniform(0.5, 2.5), 2),
                        status=rng.choice(["new", "stable", "emerging"]),
                        summary=f"Cluster about {rng.choice(THEMES)} at {eid}",
                    )
                    cr.api_calls += 1
                    if r["status"] == 200:
                        cr.clusters_updated += 1

            # 60% chance: post-tour revenue
            if rng.random() < 0.60:
                channel = rng.choice(REVENUE_CHANNELS)
                amount = round(rng.uniform(5, 80), 2)
                svc.revenue.upsert(mid, channel, amount)
                cr.revenue_recorded += 1

            # End tour
            tour_api.end_tour(session_id)
            cr.api_calls += 1

        # Update behavioral states for some sessions
        tour_api.update_behavioral(
            f"SES-{visitor_counter:05d}",
            rng.choice(["Focused", "Curious", "Skimming"]),
            round(rng.uniform(0.6, 0.95), 3),
        )
        cr.api_calls += 1

        # Curator dashboard check
        r = curator_api.dashboard(rng.choice(list(MUSEUMS.keys())))
        cr.api_calls += 1
        if r["status"] != 200:
            cr.api_errors += 1

        results.append(cr)
    return results


# ─────────────────────────────────────────────
# RENDERER
# ─────────────────────────────────────────────

def render_header():
    print()
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print(f"{BOLD}{WHITE}  AGENT D12 — Persistence & API Infrastructure Layer{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print(f"{DIM}  Cycles: {NUM_CYCLES}  |  Tables: {len(TABLE_SCHEMAS)}  |  "
          f"Museums: {len(MUSEUMS)}  |  Schema v{SCHEMA_VERSION}  |  "
          f"API endpoints: 6 modules{RESET}")
    print(f"{BOLD}{WHITE}{'─' * 96}{RESET}")
    print()


def render_cycle(cr: CycleResult):
    err_tag = f"  {RED}errors={cr.api_errors}{RESET}" if cr.api_errors else ""
    print(f"  {BOLD}CYCLE {cr.cycle:02d}{RESET}  │  "
          f"visitors={cr.visitors_created}  sessions={cr.sessions_created}  "
          f"exhibits={cr.exhibits_updated}  insights={cr.insights_created}  "
          f"clusters={cr.clusters_updated}  revenue={cr.revenue_recorded}  "
          f"api={cr.api_calls}{err_tag}")
    print(f"  {DIM}{'─' * 92}{RESET}")


def render_dashboard(results, db, svc, enc, migration_engine, test_passed, elapsed):
    print()
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print(f"{BOLD}{WHITE}  PERSISTENCE & API — INFRASTRUCTURE DASHBOARD{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print()

    # ── Migration Status ──
    mig_status = migration_engine.status()
    print(f"  {BOLD}Migration Status:{RESET}")
    print(f"    Current version: {mig_status['current_version']}")
    print(f"    Migrations applied: {len(mig_status['applied'])}")
    print(f"    Pending: {mig_status['pending']}")
    for m in mig_status["applied"]:
        print(f"      {GREEN}✓{RESET} v{m['version']}: {m['name']}")
    print()

    # ── Table Summary ──
    health = svc.health()
    total_records = sum(health.values())
    print(f"  {BOLD}Database Tables ({total_records} total records):{RESET}")
    for table, count in sorted(health.items(), key=lambda x: -x[1]):
        pct = count / max(1, total_records)
        print(f"    {CYAN}{table:20s}{RESET}  {bar(pct, 14)}  {count:5d}")
    print()

    # ── Simulation Totals ──
    total_visitors = sum(r.visitors_created for r in results)
    total_sessions = sum(r.sessions_created for r in results)
    total_exhibits = sum(r.exhibits_updated for r in results)
    total_insights = sum(r.insights_created for r in results)
    total_clusters = sum(r.clusters_updated for r in results)
    total_revenue = sum(r.revenue_recorded for r in results)
    total_api = sum(r.api_calls for r in results)
    total_errors = sum(r.api_errors for r in results)

    print(f"  {BOLD}Simulation Totals:{RESET}")
    print(f"    Visitors created:    {total_visitors}")
    print(f"    Sessions created:    {total_sessions}")
    print(f"    Exhibit updates:     {total_exhibits}")
    print(f"    Insights created:    {total_insights}")
    print(f"    Clusters updated:    {total_clusters}")
    print(f"    Revenue recorded:    {total_revenue}")
    print(f"    API calls made:      {total_api}")
    print(f"    API errors:          {total_errors}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if total_errors == 0 else '→ ' + RED + 'ERRORS' + RESET}")
    print()

    # ── PII Audit ──
    pii_violations = audit_pii_encryption(db, enc)
    raw_violations = audit_no_raw_text(db)
    schema_violations = audit_schema_versions(db)
    total_hard_fails = len(pii_violations) + len(raw_violations) + len(schema_violations)

    print(f"  {BOLD}Hard Constraint Audit:{RESET}")
    print(f"    PII encryption violations:   {len(pii_violations)}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if not pii_violations else '→ ' + RED + 'VIOLATION' + RESET}")
    print(f"    Raw text violations:         {len(raw_violations)}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if not raw_violations else '→ ' + RED + 'VIOLATION' + RESET}")
    print(f"    Schema version violations:   {len(schema_violations)}  "
          f"{'→ ' + GREEN + 'CLEAN' + RESET if not schema_violations else '→ ' + RED + 'VIOLATION' + RESET}")
    print()

    # ── Overall ──
    sim_ok = total_errors == 0 and total_hard_fails == 0
    print(f"  {BOLD}Overall Verdict:{RESET}")
    print(f"    Simulation:  {'→ ' + GREEN + BOLD + 'PASS' + RESET if sim_ok else '→ ' + RED + BOLD + 'FAIL' + RESET}")
    print(f"    Test suite:  {'→ ' + GREEN + BOLD + 'PASS' + RESET if test_passed else '→ ' + RED + BOLD + 'FAIL' + RESET}")
    print(f"    Hard fails:  {total_hard_fails}  "
          f"{'→ ' + GREEN + 'ALL CLEAR' + RESET if total_hard_fails == 0 else '→ ' + BG_RED + WHITE + BOLD + 'FLAGGED' + RESET}")
    print()

    print(f"  {DIM}Engine runtime: {elapsed:.4f}s{RESET}")
    print(f"{BOLD}{WHITE}{'═' * 96}{RESET}")
    print()


# ─────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────

def main():
    render_header()

    # Initialize database (in-memory for simulation)
    db = Database(":memory:")
    db.create_tables()

    # Run migrations
    migration_engine = MigrationEngine(db)
    applied = migration_engine.migrate_up()
    for name in applied:
        print(f"  {GREEN}✓{RESET} Migration applied: {name}")
    if applied:
        print()

    # Initialize service
    enc = get_encryptor()
    svc = RepositoryService(db, enc)

    t0 = time.perf_counter()

    # Run integration tests
    test_suite = IntegrationTestSuite(db, svc, enc)
    test_suite.run_all()
    test_passed = test_suite.render()

    # Run 30-cycle simulation
    print(f"  {BOLD}Running {NUM_CYCLES}-cycle simulation...{RESET}")
    print(f"  {DIM}{'─' * 92}{RESET}")
    results = run_simulation(db, svc)
    for cr in results:
        render_cycle(cr)

    elapsed = time.perf_counter() - t0

    render_dashboard(results, db, svc, enc, migration_engine, test_passed, elapsed)

    db.close()


if __name__ == "__main__":
    main()
