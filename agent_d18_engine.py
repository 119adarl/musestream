"""
=============================================================================
Agent D18: Global Cultural Knowledge Graph Expansion Engine
=============================================================================

Builds a continuously expanding, provenance-grounded cultural knowledge graph
across museums, cities, periods, artists, materials, movements, and themes.

Subsystems:
  1. Unified Entity Registry
  2. Cross-Institution Linking
  3. Confidence-Weighted Edges (provenance-grounded)
  4. Temporal Influence Modeling
  5. Versioned Graph Snapshots with diff tracking

Hard Fail:
  - Any edge inferred without grounded metadata.

30-cycle simulation validates the full graph lifecycle:
  entity creation → edge proposal → provenance gate → influence modeling →
  cross-institution linking → graph versioning → diff tracking.
=============================================================================
"""

import os
import sys
import time
import json
import math
import random
import hashlib
import uuid
from copy import deepcopy
from dataclasses import dataclass, field
from enum import Enum
from typing import (
    Any, Dict, FrozenSet, List, Optional, Set, Tuple,
)


# =============================================================================
# Enums
# =============================================================================

class EntityType(Enum):
    ARTIST = "artist"
    PERIOD = "period"
    MOVEMENT = "movement"
    MATERIAL = "material"
    THEME = "theme"
    CULTURAL_TRADITION = "cultural_tradition"
    HISTORICAL_EVENT = "historical_event"
    EXHIBIT = "exhibit"
    MUSEUM = "museum"
    CITY = "city"


class EdgeType(Enum):
    # Artist relations
    INFLUENCED_BY = "influenced_by"
    TEACHER_OF = "teacher_of"
    CONTEMPORARY_OF = "contemporary_of"
    COLLABORATED_WITH = "collaborated_with"

    # Period / movement relations
    BELONGS_TO_PERIOD = "belongs_to_period"
    BELONGS_TO_MOVEMENT = "belongs_to_movement"
    PERIOD_PRECEDES = "period_precedes"
    MOVEMENT_EVOLVED_FROM = "movement_evolved_from"
    STYLE_DIFFUSED_TO = "style_diffused_to"

    # Material / theme relations
    USES_MATERIAL = "uses_material"
    EXPLORES_THEME = "explores_theme"
    THEME_RELATED_TO = "theme_related_to"

    # Institutional / location relations
    HOUSED_AT = "housed_at"
    LOCATED_IN = "located_in"
    ORIGINATED_IN = "originated_in"

    # Cultural tradition relations
    PART_OF_TRADITION = "part_of_tradition"
    TRADITION_INFLUENCED = "tradition_influenced"

    # Historical event relations
    OCCURRED_DURING = "occurred_during"
    EVENT_CAUSED = "event_caused"

    # Cross-institution
    SHARED_ENTITY = "shared_entity"
    THEMATIC_LINEAGE = "thematic_lineage"


class ProvenanceType(Enum):
    MUSEUM_CATALOG = "museum_catalog"
    ACADEMIC_PAPER = "academic_paper"
    CURATOR_ANNOTATION = "curator_annotation"
    HISTORICAL_RECORD = "historical_record"
    ART_HISTORICAL_CONSENSUS = "art_historical_consensus"
    ARCHAEOLOGICAL_EVIDENCE = "archaeological_evidence"
    PRIMARY_SOURCE = "primary_source"
    CROSS_REFERENCE = "cross_reference"
    ALGORITHMIC_INFERENCE = "algorithmic_inference"  # must still have grounding


# =============================================================================
# Hard Fail Tracker
# =============================================================================

class HardFailTracker:
    def __init__(self):
        self.failures: List[Dict[str, Any]] = []
        self.checks: int = 0

    def check(self, condition: bool, description: str,
              context: Optional[Dict[str, Any]] = None):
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
# 1. Unified Entity Registry
# =============================================================================

@dataclass
class ProvenanceRecord:
    """A single provenance attestation grounding a fact."""
    source_id: str
    source_type: ProvenanceType
    source_name: str
    confidence: float          # 0.0 – 1.0
    retrieved_at: float = 0.0
    citation: str = ""
    verified: bool = False

    def __post_init__(self):
        if self.retrieved_at == 0.0:
            self.retrieved_at = time.time()
        self.confidence = max(0.0, min(1.0, self.confidence))


@dataclass
class TemporalSpan:
    """Year-based temporal range (negative = BCE)."""
    start_year: Optional[int] = None
    end_year: Optional[int] = None
    approximate: bool = False

    def overlaps(self, other: "TemporalSpan") -> bool:
        if self.start_year is None or other.start_year is None:
            return False
        s1 = self.start_year
        e1 = self.end_year if self.end_year is not None else self.start_year
        s2 = other.start_year
        e2 = other.end_year if other.end_year is not None else other.start_year
        return s1 <= e2 and s2 <= e1

    def precedes(self, other: "TemporalSpan") -> bool:
        if self.end_year is None or other.start_year is None:
            return False
        return self.end_year <= other.start_year

    def midpoint(self) -> Optional[float]:
        if self.start_year is not None and self.end_year is not None:
            return (self.start_year + self.end_year) / 2.0
        return self.start_year if self.start_year is not None else None


@dataclass
class Entity:
    """A node in the cultural knowledge graph."""
    id: str
    entity_type: EntityType
    canonical_name: str
    aliases: List[str] = field(default_factory=list)
    temporal_span: Optional[TemporalSpan] = None
    properties: Dict[str, Any] = field(default_factory=dict)
    provenance: List[ProvenanceRecord] = field(default_factory=list)
    institution_ids: Set[str] = field(default_factory=set)
    created_at: float = 0.0
    updated_at: float = 0.0

    def __post_init__(self):
        now = time.time()
        if self.created_at == 0.0:
            self.created_at = now
        if self.updated_at == 0.0:
            self.updated_at = now

    def best_confidence(self) -> float:
        if not self.provenance:
            return 0.0
        return max(p.confidence for p in self.provenance)

    def is_grounded(self) -> bool:
        return len(self.provenance) > 0 and self.best_confidence() > 0.0


@dataclass
class Edge:
    """A directed, confidence-weighted, provenance-grounded edge."""
    id: str
    edge_type: EdgeType
    source_entity_id: str
    target_entity_id: str
    confidence: float
    provenance: List[ProvenanceRecord] = field(default_factory=list)
    properties: Dict[str, Any] = field(default_factory=dict)
    temporal_span: Optional[TemporalSpan] = None
    created_at: float = 0.0

    def __post_init__(self):
        if self.created_at == 0.0:
            self.created_at = time.time()
        self.confidence = max(0.0, min(1.0, self.confidence))

    def is_grounded(self) -> bool:
        """An edge is grounded if it has at least one provenance record."""
        return len(self.provenance) > 0

    def combined_confidence(self) -> float:
        """Combine edge confidence with provenance confidence."""
        if not self.provenance:
            return 0.0
        prov_conf = max(p.confidence for p in self.provenance)
        return self.confidence * prov_conf


class EntityRegistry:
    """
    Unified Entity Registry — the node store of the knowledge graph.
    Supports 7 core entity types plus exhibits, museums, and cities.
    """

    def __init__(self):
        self._entities: Dict[str, Entity] = {}
        self._by_type: Dict[EntityType, List[str]] = {t: [] for t in EntityType}
        self._name_index: Dict[str, str] = {}   # lowercase name → entity_id
        self._alias_index: Dict[str, str] = {}   # lowercase alias → entity_id

    def register(self, entity: Entity) -> Entity:
        if entity.id in self._entities:
            existing = self._entities[entity.id]
            existing.updated_at = time.time()
            # Merge provenance
            existing_source_ids = {p.source_id for p in existing.provenance}
            for p in entity.provenance:
                if p.source_id not in existing_source_ids:
                    existing.provenance.append(p)
            existing.institution_ids.update(entity.institution_ids)
            for alias in entity.aliases:
                if alias not in existing.aliases:
                    existing.aliases.append(alias)
                    self._alias_index[alias.lower()] = entity.id
            return existing

        self._entities[entity.id] = entity
        self._by_type[entity.entity_type].append(entity.id)
        self._name_index[entity.canonical_name.lower()] = entity.id
        for alias in entity.aliases:
            self._alias_index[alias.lower()] = entity.id
        return entity

    def get(self, entity_id: str) -> Optional[Entity]:
        return self._entities.get(entity_id)

    def find_by_name(self, name: str) -> Optional[Entity]:
        key = name.lower()
        eid = self._name_index.get(key) or self._alias_index.get(key)
        if eid:
            return self._entities.get(eid)
        return None

    def get_by_type(self, entity_type: EntityType) -> List[Entity]:
        return [self._entities[eid] for eid in self._by_type.get(entity_type, [])
                if eid in self._entities]

    def count(self) -> int:
        return len(self._entities)

    def count_by_type(self) -> Dict[str, int]:
        return {t.value: len(ids) for t, ids in self._by_type.items()}

    def all_entities(self) -> List[Entity]:
        return list(self._entities.values())

    def entities_at_institution(self, institution_id: str) -> List[Entity]:
        return [e for e in self._entities.values() if institution_id in e.institution_ids]


# =============================================================================
# 2. Cross-Institution Linking
# =============================================================================

@dataclass
class InstitutionLink:
    """Records that two institutions share an entity or thematic connection."""
    link_id: str
    institution_a: str
    institution_b: str
    shared_entity_ids: Set[str] = field(default_factory=set)
    influence_edge_ids: List[str] = field(default_factory=list)
    thematic_lineage_ids: List[str] = field(default_factory=list)
    strength: float = 0.0  # 0–1 aggregate connection strength

    def compute_strength(self, edge_store: "EdgeStore") -> float:
        total = 0.0
        count = 0
        for eid in self.influence_edge_ids + self.thematic_lineage_ids:
            edge = edge_store.get(eid)
            if edge:
                total += edge.combined_confidence()
                count += 1
        entity_score = min(len(self.shared_entity_ids) * 0.1, 0.5)
        edge_score = (total / count) * 0.5 if count > 0 else 0.0
        self.strength = min(entity_score + edge_score, 1.0)
        return self.strength


class CrossInstitutionLinker:
    """Discovers and maintains cross-institution entity and thematic links."""

    def __init__(self, registry: EntityRegistry):
        self._registry = registry
        self._links: Dict[str, InstitutionLink] = {}
        self._pair_index: Dict[FrozenSet[str], str] = {}  # {instA, instB} → link_id

    def _pair_key(self, a: str, b: str) -> FrozenSet[str]:
        return frozenset([a, b])

    def _get_or_create_link(self, inst_a: str, inst_b: str) -> InstitutionLink:
        pk = self._pair_key(inst_a, inst_b)
        if pk in self._pair_index:
            return self._links[self._pair_index[pk]]
        link_id = f"link-{inst_a}-{inst_b}-{uuid.uuid4().hex[:8]}"
        link = InstitutionLink(
            link_id=link_id,
            institution_a=inst_a,
            institution_b=inst_b,
        )
        self._links[link_id] = link
        self._pair_index[pk] = link_id
        return link

    def discover_shared_entities(self) -> int:
        """Scan registry for entities present at multiple institutions."""
        discovered = 0
        for entity in self._registry.all_entities():
            if len(entity.institution_ids) >= 2:
                inst_list = sorted(entity.institution_ids)
                for i in range(len(inst_list)):
                    for j in range(i + 1, len(inst_list)):
                        link = self._get_or_create_link(inst_list[i], inst_list[j])
                        if entity.id not in link.shared_entity_ids:
                            link.shared_entity_ids.add(entity.id)
                            discovered += 1
        return discovered

    def register_influence_edge(self, inst_a: str, inst_b: str, edge_id: str):
        link = self._get_or_create_link(inst_a, inst_b)
        if edge_id not in link.influence_edge_ids:
            link.influence_edge_ids.append(edge_id)

    def register_thematic_lineage(self, inst_a: str, inst_b: str, edge_id: str):
        link = self._get_or_create_link(inst_a, inst_b)
        if edge_id not in link.thematic_lineage_ids:
            link.thematic_lineage_ids.append(edge_id)

    def compute_all_strengths(self, edge_store: "EdgeStore"):
        for link in self._links.values():
            link.compute_strength(edge_store)

    def get_links(self) -> List[InstitutionLink]:
        return list(self._links.values())

    def get_link_between(self, inst_a: str, inst_b: str) -> Optional[InstitutionLink]:
        pk = self._pair_key(inst_a, inst_b)
        lid = self._pair_index.get(pk)
        return self._links.get(lid) if lid else None

    def total_shared_entities(self) -> int:
        return sum(len(l.shared_entity_ids) for l in self._links.values())


# =============================================================================
# 3. Confidence-Weighted Edge Store (provenance-grounded)
# =============================================================================

class EdgeStore:
    """
    The edge store of the knowledge graph.
    Every edge MUST have at least one ProvenanceRecord — the provenance gate.
    """

    MINIMUM_CONFIDENCE = 0.1  # edges below this are rejected

    def __init__(self):
        self._edges: Dict[str, Edge] = {}
        self._by_source: Dict[str, List[str]] = {}  # source_entity_id → [edge_ids]
        self._by_target: Dict[str, List[str]] = {}  # target_entity_id → [edge_ids]
        self._by_type: Dict[EdgeType, List[str]] = {t: [] for t in EdgeType}
        self._rejected: List[Dict[str, Any]] = []    # edges rejected at provenance gate

    def propose_edge(self, edge: Edge) -> Tuple[bool, str]:
        """
        Propose an edge. It is accepted only if:
        1. It has at least one provenance record (HARD FAIL condition).
        2. Combined confidence >= MINIMUM_CONFIDENCE.
        3. Source and target are distinct entities.
        Returns (accepted, reason).
        """
        # Gate 1: provenance grounding
        if not edge.is_grounded():
            self._rejected.append({
                "edge_id": edge.id,
                "edge_type": edge.edge_type.value,
                "source": edge.source_entity_id,
                "target": edge.target_entity_id,
                "reason": "NO_PROVENANCE",
                "timestamp": time.time(),
            })
            return (False, "Edge has no provenance records — HARD FAIL condition")

        # Gate 2: minimum confidence
        combined = edge.combined_confidence()
        if combined < self.MINIMUM_CONFIDENCE:
            self._rejected.append({
                "edge_id": edge.id,
                "edge_type": edge.edge_type.value,
                "reason": f"LOW_CONFIDENCE ({combined:.3f})",
                "timestamp": time.time(),
            })
            return (False, f"Combined confidence {combined:.3f} below threshold {self.MINIMUM_CONFIDENCE}")

        # Gate 3: self-edge check
        if edge.source_entity_id == edge.target_entity_id:
            self._rejected.append({
                "edge_id": edge.id,
                "reason": "SELF_EDGE",
                "timestamp": time.time(),
            })
            return (False, "Self-referential edge rejected")

        # Accept
        self._edges[edge.id] = edge
        self._by_source.setdefault(edge.source_entity_id, []).append(edge.id)
        self._by_target.setdefault(edge.target_entity_id, []).append(edge.id)
        self._by_type[edge.edge_type].append(edge.id)
        return (True, "Accepted")

    def get(self, edge_id: str) -> Optional[Edge]:
        return self._edges.get(edge_id)

    def edges_from(self, entity_id: str) -> List[Edge]:
        return [self._edges[eid] for eid in self._by_source.get(entity_id, [])
                if eid in self._edges]

    def edges_to(self, entity_id: str) -> List[Edge]:
        return [self._edges[eid] for eid in self._by_target.get(entity_id, [])
                if eid in self._edges]

    def edges_of_type(self, edge_type: EdgeType) -> List[Edge]:
        return [self._edges[eid] for eid in self._by_type.get(edge_type, [])
                if eid in self._edges]

    def count(self) -> int:
        return len(self._edges)

    def rejected_count(self) -> int:
        return len(self._rejected)

    def get_rejected(self) -> List[Dict[str, Any]]:
        return list(self._rejected)

    def all_edges(self) -> List[Edge]:
        return list(self._edges.values())

    def count_by_type(self) -> Dict[str, int]:
        return {t.value: len([eid for eid in ids if eid in self._edges])
                for t, ids in self._by_type.items()}

    def average_confidence(self) -> float:
        if not self._edges:
            return 0.0
        return sum(e.combined_confidence() for e in self._edges.values()) / len(self._edges)


# =============================================================================
# 4. Temporal Influence Modeling
# =============================================================================

@dataclass
class InfluenceChain:
    """A directed chain of temporal influence: A → B → C ..."""
    chain_id: str
    entity_ids: List[str]
    edge_ids: List[str]
    chain_type: str  # e.g. "artistic_influence", "movement_evolution", "style_diffusion"
    total_confidence: float = 0.0
    temporal_span: Optional[TemporalSpan] = None


@dataclass
class StyleDiffusionEvent:
    """Tracks style spreading from origin to destination."""
    event_id: str
    style_entity_id: str
    origin_city_id: str
    destination_city_id: str
    origin_year: int
    arrival_year: int
    diffusion_lag_years: int
    confidence: float
    provenance: List[ProvenanceRecord] = field(default_factory=list)


class TemporalInfluenceEngine:
    """
    Models predecessor-successor influence chains and style diffusion
    across the knowledge graph, grounded in temporal data.
    """

    def __init__(self, registry: EntityRegistry, edge_store: EdgeStore):
        self._registry = registry
        self._edge_store = edge_store
        self._influence_chains: List[InfluenceChain] = []
        self._diffusion_events: List[StyleDiffusionEvent] = []

    def discover_influence_chains(self, max_depth: int = 5) -> List[InfluenceChain]:
        """
        Walk INFLUENCED_BY / MOVEMENT_EVOLVED_FROM edges to build chains.
        Each chain link must be temporally consistent (predecessor before successor).
        """
        influence_types = {EdgeType.INFLUENCED_BY, EdgeType.MOVEMENT_EVOLVED_FROM,
                           EdgeType.TEACHER_OF, EdgeType.TRADITION_INFLUENCED}

        visited_starts: Set[str] = set()
        new_chains: List[InfluenceChain] = []

        for edge in self._edge_store.all_edges():
            if edge.edge_type not in influence_types:
                continue
            if edge.source_entity_id in visited_starts:
                continue

            # Build chain forward from source
            chain_entities = [edge.source_entity_id]
            chain_edges = []
            current = edge.source_entity_id
            depth = 0

            while depth < max_depth:
                outgoing = [e for e in self._edge_store.edges_from(current)
                            if e.edge_type in influence_types]
                if not outgoing:
                    break

                # Pick highest confidence next hop
                best = max(outgoing, key=lambda e: e.combined_confidence())

                # Temporal consistency check
                src_entity = self._registry.get(current)
                tgt_entity = self._registry.get(best.target_entity_id)
                if (src_entity and tgt_entity and
                    src_entity.temporal_span and tgt_entity.temporal_span):
                    if not (src_entity.temporal_span.precedes(tgt_entity.temporal_span) or
                            src_entity.temporal_span.overlaps(tgt_entity.temporal_span)):
                        break  # temporal inconsistency — stop chain

                if best.target_entity_id in chain_entities:
                    break  # cycle prevention

                chain_entities.append(best.target_entity_id)
                chain_edges.append(best.id)
                current = best.target_entity_id
                depth += 1

            if len(chain_entities) >= 2:
                chain_conf = 1.0
                for eid in chain_edges:
                    e = self._edge_store.get(eid)
                    if e:
                        chain_conf *= e.combined_confidence()

                # Temporal span of the chain
                spans = []
                for eid in chain_entities:
                    ent = self._registry.get(eid)
                    if ent and ent.temporal_span and ent.temporal_span.start_year is not None:
                        spans.append(ent.temporal_span)

                t_span = None
                if spans:
                    t_span = TemporalSpan(
                        start_year=min(s.start_year for s in spans if s.start_year is not None),
                        end_year=max(s.end_year or s.start_year for s in spans
                                     if s.start_year is not None),
                    )

                chain = InfluenceChain(
                    chain_id=f"chain-{uuid.uuid4().hex[:8]}",
                    entity_ids=chain_entities,
                    edge_ids=chain_edges,
                    chain_type=edge.edge_type.value,
                    total_confidence=chain_conf,
                    temporal_span=t_span,
                )
                new_chains.append(chain)
                visited_starts.add(edge.source_entity_id)

        self._influence_chains.extend(new_chains)
        return new_chains

    def model_style_diffusion(self, style_entity_id: str,
                               city_edges: List[Edge]) -> List[StyleDiffusionEvent]:
        """
        Given a style/movement entity and its STYLE_DIFFUSED_TO edges,
        compute diffusion events with temporal lag.
        """
        style_entity = self._registry.get(style_entity_id)
        if not style_entity or not style_entity.temporal_span:
            return []

        origin_year = style_entity.temporal_span.start_year
        if origin_year is None:
            return []

        events = []
        for edge in city_edges:
            if edge.edge_type != EdgeType.STYLE_DIFFUSED_TO:
                continue
            if not edge.provenance:
                continue  # must be grounded

            target = self._registry.get(edge.target_entity_id)
            if not target or not target.temporal_span:
                continue

            arrival = target.temporal_span.start_year
            if arrival is None:
                continue

            lag = arrival - origin_year

            event = StyleDiffusionEvent(
                event_id=f"diff-{uuid.uuid4().hex[:8]}",
                style_entity_id=style_entity_id,
                origin_city_id=style_entity.properties.get("origin_city", "unknown"),
                destination_city_id=target.id,
                origin_year=origin_year,
                arrival_year=arrival,
                diffusion_lag_years=lag,
                confidence=edge.combined_confidence(),
                provenance=edge.provenance,
            )
            events.append(event)

        self._diffusion_events.extend(events)
        return events

    def get_chains(self) -> List[InfluenceChain]:
        return list(self._influence_chains)

    def get_diffusion_events(self) -> List[StyleDiffusionEvent]:
        return list(self._diffusion_events)

    def chain_count(self) -> int:
        return len(self._influence_chains)


# =============================================================================
# 5. Versioned Graph Snapshots
# =============================================================================

@dataclass
class GraphSnapshot:
    """Immutable snapshot of the knowledge graph at a point in time."""
    version: int
    timestamp: float
    entity_count: int
    edge_count: int
    entity_ids: Set[str]
    edge_ids: Set[str]
    checksum: str
    metadata: Dict[str, Any] = field(default_factory=dict)


@dataclass
class GraphDiff:
    """Difference between two graph versions."""
    from_version: int
    to_version: int
    entities_added: Set[str] = field(default_factory=set)
    entities_removed: Set[str] = field(default_factory=set)
    edges_added: Set[str] = field(default_factory=set)
    edges_removed: Set[str] = field(default_factory=set)
    edges_rejected: int = 0

    def summary(self) -> Dict[str, int]:
        return {
            "entities_added": len(self.entities_added),
            "entities_removed": len(self.entities_removed),
            "edges_added": len(self.edges_added),
            "edges_removed": len(self.edges_removed),
            "edges_rejected": self.edges_rejected,
        }


class GraphVersionManager:
    """
    Manages versioned snapshots of the knowledge graph and computes diffs.
    """

    def __init__(self, registry: EntityRegistry, edge_store: EdgeStore):
        self._registry = registry
        self._edge_store = edge_store
        self._snapshots: List[GraphSnapshot] = []
        self._diffs: List[GraphDiff] = []
        self._current_version = 0

    def take_snapshot(self, metadata: Optional[Dict[str, Any]] = None) -> GraphSnapshot:
        self._current_version += 1

        entity_ids = {e.id for e in self._registry.all_entities()}
        edge_ids = {e.id for e in self._edge_store.all_edges()}

        # Deterministic checksum from sorted IDs
        content = json.dumps(sorted(entity_ids) + sorted(edge_ids), sort_keys=True)
        checksum = hashlib.sha256(content.encode()).hexdigest()[:16]

        snapshot = GraphSnapshot(
            version=self._current_version,
            timestamp=time.time(),
            entity_count=len(entity_ids),
            edge_count=len(edge_ids),
            entity_ids=entity_ids,
            edge_ids=edge_ids,
            checksum=checksum,
            metadata=metadata or {},
        )
        self._snapshots.append(snapshot)
        return snapshot

    def compute_diff(self, from_version: int, to_version: int) -> Optional[GraphDiff]:
        snap_from = self._get_snapshot(from_version)
        snap_to = self._get_snapshot(to_version)
        if not snap_from or not snap_to:
            return None

        diff = GraphDiff(
            from_version=from_version,
            to_version=to_version,
            entities_added=snap_to.entity_ids - snap_from.entity_ids,
            entities_removed=snap_from.entity_ids - snap_to.entity_ids,
            edges_added=snap_to.edge_ids - snap_from.edge_ids,
            edges_removed=snap_from.edge_ids - snap_to.edge_ids,
            edges_rejected=self._edge_store.rejected_count(),
        )
        self._diffs.append(diff)
        return diff

    def _get_snapshot(self, version: int) -> Optional[GraphSnapshot]:
        for s in self._snapshots:
            if s.version == version:
                return s
        return None

    def latest_version(self) -> int:
        return self._current_version

    def get_all_snapshots(self) -> List[GraphSnapshot]:
        return list(self._snapshots)

    def get_all_diffs(self) -> List[GraphDiff]:
        return list(self._diffs)


# =============================================================================
# Seed Data Generator — Realistic Cultural Entities
# =============================================================================

# Pre-built catalogs for realistic simulation

MUSEUMS = [
    ("mus-louvre", "Musée du Louvre", "city-paris"),
    ("mus-met", "The Metropolitan Museum of Art", "city-nyc"),
    ("mus-uffizi", "Galleria degli Uffizi", "city-florence"),
    ("mus-prado", "Museo del Prado", "city-madrid"),
    ("mus-rijks", "Rijksmuseum", "city-amsterdam"),
    ("mus-hermitage", "State Hermitage Museum", "city-stpetersburg"),
    ("mus-british", "The British Museum", "city-london"),
    ("mus-moma", "Museum of Modern Art", "city-nyc"),
    ("mus-vatican", "Vatican Museums", "city-rome"),
    ("mus-nat-gallery", "National Gallery", "city-london"),
]

CITIES = [
    ("city-paris", "Paris", 48.86, 2.35),
    ("city-nyc", "New York City", 40.71, -74.01),
    ("city-florence", "Florence", 43.77, 11.25),
    ("city-madrid", "Madrid", 40.42, -3.70),
    ("city-amsterdam", "Amsterdam", 52.37, 4.90),
    ("city-stpetersburg", "Saint Petersburg", 59.93, 30.32),
    ("city-london", "London", 51.51, -0.13),
    ("city-rome", "Rome", 41.90, 12.50),
    ("city-vienna", "Vienna", 48.21, 16.37),
    ("city-tokyo", "Tokyo", 35.68, 139.69),
]

ARTISTS = [
    ("art-davinci", "Leonardo da Vinci", 1452, 1519, ["Leonardo"], ["mus-louvre", "mus-uffizi"]),
    ("art-michelangelo", "Michelangelo", 1475, 1564, ["Michelangelo Buonarroti"], ["mus-vatican", "mus-uffizi"]),
    ("art-rembrandt", "Rembrandt van Rijn", 1606, 1669, ["Rembrandt"], ["mus-rijks", "mus-met", "mus-hermitage"]),
    ("art-monet", "Claude Monet", 1840, 1926, ["Monet"], ["mus-louvre", "mus-met", "mus-moma"]),
    ("art-picasso", "Pablo Picasso", 1881, 1973, ["Picasso"], ["mus-moma", "mus-prado", "mus-met"]),
    ("art-vermeer", "Johannes Vermeer", 1632, 1675, ["Vermeer"], ["mus-rijks", "mus-met"]),
    ("art-goya", "Francisco Goya", 1746, 1828, ["Goya"], ["mus-prado", "mus-louvre"]),
    ("art-caravaggio", "Caravaggio", 1571, 1610, ["Michelangelo Merisi"], ["mus-uffizi", "mus-louvre", "mus-vatican"]),
    ("art-vangogh", "Vincent van Gogh", 1853, 1890, ["Van Gogh"], ["mus-rijks", "mus-met", "mus-moma"]),
    ("art-raphael", "Raphael", 1483, 1520, ["Raffaello Sanzio"], ["mus-vatican", "mus-uffizi", "mus-louvre"]),
    ("art-titian", "Titian", 1488, 1576, ["Tiziano Vecelli"], ["mus-prado", "mus-uffizi", "mus-louvre"]),
    ("art-velazquez", "Diego Velázquez", 1599, 1660, ["Velázquez"], ["mus-prado", "mus-met"]),
    ("art-turner", "J.M.W. Turner", 1775, 1851, ["Turner"], ["mus-nat-gallery", "mus-british"]),
    ("art-hokusai", "Katsushika Hokusai", 1760, 1849, ["Hokusai"], ["mus-british", "mus-met"]),
    ("art-klimt", "Gustav Klimt", 1862, 1918, ["Klimt"], ["mus-met"]),
]

PERIODS = [
    ("per-renaissance", "Renaissance", 1300, 1600),
    ("per-baroque", "Baroque", 1600, 1750),
    ("per-romantic", "Romanticism", 1770, 1850),
    ("per-impressionism", "Impressionism", 1860, 1900),
    ("per-modern", "Modernism", 1900, 1970),
    ("per-medieval", "Medieval", 500, 1400),
    ("per-ancient-greek", "Ancient Greek", -800, -146),
    ("per-edo", "Edo Period", 1603, 1868),
]

MOVEMENTS = [
    ("mov-cubism", "Cubism", 1907, 1920, "per-modern"),
    ("mov-impressionism", "Impressionist Movement", 1862, 1900, "per-impressionism"),
    ("mov-post-impressionism", "Post-Impressionism", 1886, 1905, "per-impressionism"),
    ("mov-mannerism", "Mannerism", 1520, 1600, "per-renaissance"),
    ("mov-dutch-golden", "Dutch Golden Age", 1600, 1680, "per-baroque"),
    ("mov-art-nouveau", "Art Nouveau", 1890, 1910, "per-modern"),
    ("mov-ukiyo-e", "Ukiyo-e", 1615, 1868, "per-edo"),
    ("mov-neoclassicism", "Neoclassicism", 1750, 1830, "per-romantic"),
]

MATERIALS = [
    ("mat-oil", "Oil Paint"), ("mat-fresco", "Fresco"), ("mat-marble", "Marble"),
    ("mat-bronze", "Bronze"), ("mat-watercolor", "Watercolor"), ("mat-tempera", "Tempera"),
    ("mat-woodblock", "Woodblock"), ("mat-canvas", "Canvas"), ("mat-gold-leaf", "Gold Leaf"),
]

THEMES = [
    ("thm-sacred", "Sacred & Religious"), ("thm-portrait", "Portraiture"),
    ("thm-landscape", "Landscape"), ("thm-mythology", "Mythology"),
    ("thm-war", "War & Conflict"), ("thm-nature", "Nature & Natural World"),
    ("thm-identity", "Identity & Self"), ("thm-power", "Power & Authority"),
    ("thm-death", "Death & Mortality"), ("thm-love", "Love & Desire"),
]

TRADITIONS = [
    ("trad-western", "Western Art Tradition", -800, 2000),
    ("trad-japanese", "Japanese Art Tradition", 500, 2000),
    ("trad-islamic", "Islamic Art Tradition", 600, 2000),
    ("trad-chinese", "Chinese Art Tradition", -1600, 2000),
]

EVENTS = [
    ("evt-black-death", "Black Death", 1347, 1351),
    ("evt-french-rev", "French Revolution", 1789, 1799),
    ("evt-ww1", "World War I", 1914, 1918),
    ("evt-meiji", "Meiji Restoration", 1868, 1868),
    ("evt-fall-constantinople", "Fall of Constantinople", 1453, 1453),
]

# Influence relationships (artist_from, artist_to, confidence, source_type)
INFLUENCE_EDGES = [
    ("art-davinci", "art-raphael", 0.95, ProvenanceType.ART_HISTORICAL_CONSENSUS),
    ("art-davinci", "art-michelangelo", 0.70, ProvenanceType.ACADEMIC_PAPER),
    ("art-michelangelo", "art-caravaggio", 0.65, ProvenanceType.ACADEMIC_PAPER),
    ("art-caravaggio", "art-rembrandt", 0.80, ProvenanceType.ART_HISTORICAL_CONSENSUS),
    ("art-rembrandt", "art-vermeer", 0.50, ProvenanceType.ACADEMIC_PAPER),
    ("art-turner", "art-monet", 0.85, ProvenanceType.PRIMARY_SOURCE),
    ("art-monet", "art-vangogh", 0.60, ProvenanceType.ACADEMIC_PAPER),
    ("art-vangogh", "art-picasso", 0.55, ProvenanceType.ART_HISTORICAL_CONSENSUS),
    ("art-goya", "art-picasso", 0.70, ProvenanceType.CURATOR_ANNOTATION),
    ("art-velazquez", "art-goya", 0.80, ProvenanceType.ART_HISTORICAL_CONSENSUS),
    ("art-hokusai", "art-monet", 0.75, ProvenanceType.HISTORICAL_RECORD),
    ("art-hokusai", "art-vangogh", 0.85, ProvenanceType.PRIMARY_SOURCE),
    ("art-klimt", "art-picasso", 0.40, ProvenanceType.ACADEMIC_PAPER),
    ("art-raphael", "art-titian", 0.45, ProvenanceType.ACADEMIC_PAPER),
]

# Artist → Movement mappings
ARTIST_MOVEMENTS = [
    ("art-davinci", "mov-mannerism", 0.40),
    ("art-michelangelo", "mov-mannerism", 0.55),
    ("art-rembrandt", "mov-dutch-golden", 0.95),
    ("art-vermeer", "mov-dutch-golden", 0.95),
    ("art-monet", "mov-impressionism", 0.98),
    ("art-vangogh", "mov-post-impressionism", 0.95),
    ("art-picasso", "mov-cubism", 0.99),
    ("art-hokusai", "mov-ukiyo-e", 0.98),
    ("art-klimt", "mov-art-nouveau", 0.90),
]

# Movement evolution
MOVEMENT_EVOLUTION = [
    ("mov-impressionism", "mov-post-impressionism", 0.95),
    ("mov-post-impressionism", "mov-cubism", 0.80),
    ("mov-mannerism", "mov-dutch-golden", 0.55),
    ("mov-neoclassicism", "mov-impressionism", 0.50),
]


# =============================================================================
# Provenance Factory — generates grounded provenance records
# =============================================================================

class ProvenanceFactory:
    """Generates realistic provenance records with verifiable sources."""

    _counter = 0

    CATALOG_NAMES = {
        "mus-louvre": "Catalogue des peintures du Louvre",
        "mus-met": "The Met Collection Database",
        "mus-uffizi": "Catalogo degli Uffizi",
        "mus-prado": "Catálogo del Museo del Prado",
        "mus-rijks": "Rijksmuseum Collectie",
        "mus-hermitage": "Hermitage Digital Collection",
        "mus-british": "British Museum Collection Online",
        "mus-moma": "MoMA Collection Records",
        "mus-vatican": "Musei Vaticani Catalogo",
        "mus-nat-gallery": "National Gallery Catalogue",
    }

    ACADEMIC_SOURCES = [
        "Art Bulletin (2019)", "Burlington Magazine (2020)",
        "Journal of Art Historiography (2021)", "Renaissance Quarterly (2018)",
        "Oxford Art Journal (2022)", "Zeitschrift für Kunstgeschichte (2017)",
    ]

    @classmethod
    def for_museum_catalog(cls, museum_id: str, confidence: float = 0.90) -> ProvenanceRecord:
        cls._counter += 1
        return ProvenanceRecord(
            source_id=f"prov-cat-{cls._counter}",
            source_type=ProvenanceType.MUSEUM_CATALOG,
            source_name=cls.CATALOG_NAMES.get(museum_id, f"Catalog of {museum_id}"),
            confidence=confidence,
            citation=f"Entry #{random.randint(1000, 99999)}, {cls.CATALOG_NAMES.get(museum_id, museum_id)}",
            verified=True,
        )

    @classmethod
    def for_academic(cls, confidence: float = 0.75) -> ProvenanceRecord:
        cls._counter += 1
        source = random.choice(cls.ACADEMIC_SOURCES)
        return ProvenanceRecord(
            source_id=f"prov-acad-{cls._counter}",
            source_type=ProvenanceType.ACADEMIC_PAPER,
            source_name=source,
            confidence=confidence,
            citation=f"pp. {random.randint(1, 400)}–{random.randint(401, 800)}, {source}",
            verified=True,
        )

    @classmethod
    def for_type(cls, prov_type: ProvenanceType,
                 confidence: float = 0.80) -> ProvenanceRecord:
        cls._counter += 1
        names = {
            ProvenanceType.ART_HISTORICAL_CONSENSUS: "Canonical art history corpus",
            ProvenanceType.CURATOR_ANNOTATION: "Curator field notes",
            ProvenanceType.HISTORICAL_RECORD: "Period historical archives",
            ProvenanceType.PRIMARY_SOURCE: "Artist correspondence / diaries",
            ProvenanceType.ARCHAEOLOGICAL_EVIDENCE: "Archaeological survey data",
            ProvenanceType.CROSS_REFERENCE: "Cross-institutional reference",
            ProvenanceType.ALGORITHMIC_INFERENCE: "D18 inference engine (grounded)",
        }
        return ProvenanceRecord(
            source_id=f"prov-{prov_type.value}-{cls._counter}",
            source_type=prov_type,
            source_name=names.get(prov_type, prov_type.value),
            confidence=confidence,
            citation=f"Ref: {uuid.uuid4().hex[:12]}",
            verified=confidence >= 0.7,
        )


# =============================================================================
# Simulation Engine
# =============================================================================

def seed_graph(registry: EntityRegistry, edge_store: EdgeStore,
               hf: HardFailTracker) -> Dict[str, Any]:
    """Populate the graph with seed cultural entities and edges."""
    stats = {"entities": 0, "edges_proposed": 0, "edges_accepted": 0, "edges_rejected": 0}

    # ── Museums & Cities ────────────────────────────────────────────
    for mid, name, city_id in MUSEUMS:
        mus = Entity(id=mid, entity_type=EntityType.MUSEUM, canonical_name=name,
                     provenance=[ProvenanceFactory.for_museum_catalog(mid, 0.99)],
                     institution_ids={mid})
        registry.register(mus)
        stats["entities"] += 1

    for cid, name, lat, lon in CITIES:
        city = Entity(id=cid, entity_type=EntityType.CITY, canonical_name=name,
                      properties={"lat": lat, "lon": lon},
                      provenance=[ProvenanceFactory.for_type(ProvenanceType.HISTORICAL_RECORD, 0.99)])
        registry.register(city)
        stats["entities"] += 1

    # Museum → City edges
    for mid, _, city_id in MUSEUMS:
        edge = Edge(
            id=f"edge-{mid}-{city_id}",
            edge_type=EdgeType.LOCATED_IN,
            source_entity_id=mid,
            target_entity_id=city_id,
            confidence=0.99,
            provenance=[ProvenanceFactory.for_type(ProvenanceType.HISTORICAL_RECORD, 0.99)],
        )
        accepted, _ = edge_store.propose_edge(edge)
        stats["edges_proposed"] += 1
        if accepted:
            stats["edges_accepted"] += 1
        else:
            stats["edges_rejected"] += 1

    # ── Artists ──────────────────────────────────────────────────────
    for aid, name, birth, death, aliases, museums in ARTISTS:
        artist = Entity(
            id=aid, entity_type=EntityType.ARTIST, canonical_name=name,
            aliases=aliases,
            temporal_span=TemporalSpan(start_year=birth, end_year=death),
            properties={"birth_year": birth, "death_year": death},
            provenance=[ProvenanceFactory.for_museum_catalog(museums[0], 0.95)],
            institution_ids=set(museums),
        )
        registry.register(artist)
        stats["entities"] += 1

        # Artist → Museum edges (HOUSED_AT)
        for museum_id in museums:
            edge = Edge(
                id=f"edge-{aid}-{museum_id}",
                edge_type=EdgeType.HOUSED_AT,
                source_entity_id=aid,
                target_entity_id=museum_id,
                confidence=0.95,
                provenance=[ProvenanceFactory.for_museum_catalog(museum_id, 0.95)],
            )
            accepted, _ = edge_store.propose_edge(edge)
            stats["edges_proposed"] += 1
            stats["edges_accepted" if accepted else "edges_rejected"] += 1

    # ── Periods ──────────────────────────────────────────────────────
    for pid, name, start, end in PERIODS:
        period = Entity(
            id=pid, entity_type=EntityType.PERIOD, canonical_name=name,
            temporal_span=TemporalSpan(start_year=start, end_year=end),
            provenance=[ProvenanceFactory.for_academic(0.92)],
        )
        registry.register(period)
        stats["entities"] += 1

    # Period succession edges
    period_order = [("per-ancient-greek", "per-medieval"), ("per-medieval", "per-renaissance"),
                    ("per-renaissance", "per-baroque"), ("per-baroque", "per-romantic"),
                    ("per-romantic", "per-impressionism"), ("per-impressionism", "per-modern")]
    for p1, p2 in period_order:
        edge = Edge(
            id=f"edge-{p1}-{p2}",
            edge_type=EdgeType.PERIOD_PRECEDES,
            source_entity_id=p1, target_entity_id=p2,
            confidence=0.98,
            provenance=[ProvenanceFactory.for_academic(0.98)],
        )
        accepted, _ = edge_store.propose_edge(edge)
        stats["edges_proposed"] += 1
        stats["edges_accepted" if accepted else "edges_rejected"] += 1

    # ── Movements ────────────────────────────────────────────────────
    for mid, name, start, end, period_id in MOVEMENTS:
        mov = Entity(
            id=mid, entity_type=EntityType.MOVEMENT, canonical_name=name,
            temporal_span=TemporalSpan(start_year=start, end_year=end),
            provenance=[ProvenanceFactory.for_academic(0.88)],
        )
        registry.register(mov)
        stats["entities"] += 1

        # Movement → Period
        edge = Edge(
            id=f"edge-{mid}-{period_id}",
            edge_type=EdgeType.BELONGS_TO_PERIOD,
            source_entity_id=mid, target_entity_id=period_id,
            confidence=0.90,
            provenance=[ProvenanceFactory.for_academic(0.90)],
        )
        accepted, _ = edge_store.propose_edge(edge)
        stats["edges_proposed"] += 1
        stats["edges_accepted" if accepted else "edges_rejected"] += 1

    # Movement evolution
    for m1, m2, conf in MOVEMENT_EVOLUTION:
        edge = Edge(
            id=f"edge-{m1}-{m2}",
            edge_type=EdgeType.MOVEMENT_EVOLVED_FROM,
            source_entity_id=m1, target_entity_id=m2,
            confidence=conf,
            provenance=[ProvenanceFactory.for_academic(conf)],
        )
        accepted, _ = edge_store.propose_edge(edge)
        stats["edges_proposed"] += 1
        stats["edges_accepted" if accepted else "edges_rejected"] += 1

    # ── Materials ────────────────────────────────────────────────────
    for mid, name in MATERIALS:
        mat = Entity(id=mid, entity_type=EntityType.MATERIAL, canonical_name=name,
                     provenance=[ProvenanceFactory.for_type(ProvenanceType.MUSEUM_CATALOG, 0.95)])
        registry.register(mat)
        stats["entities"] += 1

    # ── Themes ───────────────────────────────────────────────────────
    for tid, name in THEMES:
        thm = Entity(id=tid, entity_type=EntityType.THEME, canonical_name=name,
                     provenance=[ProvenanceFactory.for_academic(0.85)])
        registry.register(thm)
        stats["entities"] += 1

    # Theme relationships
    theme_pairs = [("thm-sacred", "thm-death"), ("thm-portrait", "thm-identity"),
                   ("thm-landscape", "thm-nature"), ("thm-mythology", "thm-power"),
                   ("thm-war", "thm-death"), ("thm-love", "thm-identity")]
    for t1, t2 in theme_pairs:
        edge = Edge(
            id=f"edge-{t1}-{t2}",
            edge_type=EdgeType.THEME_RELATED_TO,
            source_entity_id=t1, target_entity_id=t2,
            confidence=0.80,
            provenance=[ProvenanceFactory.for_academic(0.80)],
        )
        accepted, _ = edge_store.propose_edge(edge)
        stats["edges_proposed"] += 1
        stats["edges_accepted" if accepted else "edges_rejected"] += 1

    # ── Cultural Traditions ──────────────────────────────────────────
    for tid, name, start, end in TRADITIONS:
        trad = Entity(
            id=tid, entity_type=EntityType.CULTURAL_TRADITION, canonical_name=name,
            temporal_span=TemporalSpan(start_year=start, end_year=end),
            provenance=[ProvenanceFactory.for_academic(0.90)],
        )
        registry.register(trad)
        stats["entities"] += 1

    # ── Historical Events ────────────────────────────────────────────
    for eid, name, start, end in EVENTS:
        evt = Entity(
            id=eid, entity_type=EntityType.HISTORICAL_EVENT, canonical_name=name,
            temporal_span=TemporalSpan(start_year=start, end_year=end),
            provenance=[ProvenanceFactory.for_type(ProvenanceType.HISTORICAL_RECORD, 0.95)],
        )
        registry.register(evt)
        stats["entities"] += 1

    # ── Influence Edges ──────────────────────────────────────────────
    for src, tgt, conf, prov_type in INFLUENCE_EDGES:
        edge = Edge(
            id=f"edge-inf-{src}-{tgt}",
            edge_type=EdgeType.INFLUENCED_BY,
            source_entity_id=src, target_entity_id=tgt,
            confidence=conf,
            provenance=[ProvenanceFactory.for_type(prov_type, conf)],
        )
        accepted, reason = edge_store.propose_edge(edge)
        stats["edges_proposed"] += 1
        stats["edges_accepted" if accepted else "edges_rejected"] += 1

    # ── Artist → Movement Edges ──────────────────────────────────────
    for aid, mid, conf in ARTIST_MOVEMENTS:
        edge = Edge(
            id=f"edge-am-{aid}-{mid}",
            edge_type=EdgeType.BELONGS_TO_MOVEMENT,
            source_entity_id=aid, target_entity_id=mid,
            confidence=conf,
            provenance=[ProvenanceFactory.for_academic(conf)],
        )
        accepted, _ = edge_store.propose_edge(edge)
        stats["edges_proposed"] += 1
        stats["edges_accepted" if accepted else "edges_rejected"] += 1

    return stats


def run_cycle(cycle: int, registry: EntityRegistry, edge_store: EdgeStore,
              linker: CrossInstitutionLinker, temporal_engine: TemporalInfluenceEngine,
              version_mgr: GraphVersionManager, hf: HardFailTracker) -> Dict[str, Any]:
    """
    Each cycle:
    1. Generate new entities (exhibits, discoveries)
    2. Propose new edges (some grounded, some deliberately ungrounded to test gate)
    3. Cross-institution linking
    4. Temporal influence chain discovery
    5. Graph snapshot + diff
    6. Hard-fail verification: no ungrounded edges accepted
    """
    cycle_data = {
        "cycle": cycle,
        "new_entities": 0,
        "edges_proposed": 0,
        "edges_accepted": 0,
        "edges_rejected": 0,
        "ungrounded_attempts": 0,
        "ungrounded_blocked": 0,
        "cross_links_discovered": 0,
        "influence_chains": 0,
    }

    museums_list = [m[0] for m in MUSEUMS]
    artists_list = [a[0] for a in ARTISTS]
    themes_list = [t[0] for t in THEMES]
    materials_list = [m[0] for m in MATERIALS]
    movements_list = [m[0] for m in MOVEMENTS]

    # ─── 1. Generate new entities (simulated ongoing discoveries) ───
    num_new = random.randint(2, 6)
    for i in range(num_new):
        entity_kind = random.choice(["exhibit", "theme", "event", "material", "tradition"])

        if entity_kind == "exhibit":
            museum_id = random.choice(museums_list)
            artist_id = random.choice(artists_list)
            artist_entity = registry.get(artist_id)
            exhibit_id = f"exh-c{cycle}-{i}-{uuid.uuid4().hex[:6]}"
            exhibit = Entity(
                id=exhibit_id,
                entity_type=EntityType.EXHIBIT,
                canonical_name=f"Exhibit {exhibit_id[-6:].upper()} by {artist_entity.canonical_name if artist_entity else 'Unknown'}",
                temporal_span=artist_entity.temporal_span if artist_entity else None,
                provenance=[ProvenanceFactory.for_museum_catalog(museum_id, random.uniform(0.80, 0.99))],
                institution_ids={museum_id},
                properties={"artist_id": artist_id, "museum_id": museum_id},
            )
            registry.register(exhibit)
            cycle_data["new_entities"] += 1

            # Exhibit → Museum
            edge = Edge(
                id=f"edge-{exhibit_id}-{museum_id}",
                edge_type=EdgeType.HOUSED_AT,
                source_entity_id=exhibit_id,
                target_entity_id=museum_id,
                confidence=0.99,
                provenance=[ProvenanceFactory.for_museum_catalog(museum_id, 0.99)],
            )
            acc, _ = edge_store.propose_edge(edge)
            cycle_data["edges_proposed"] += 1
            cycle_data["edges_accepted" if acc else "edges_rejected"] += 1

            # Exhibit → Theme
            theme_id = random.choice(themes_list)
            edge_t = Edge(
                id=f"edge-{exhibit_id}-{theme_id}",
                edge_type=EdgeType.EXPLORES_THEME,
                source_entity_id=exhibit_id,
                target_entity_id=theme_id,
                confidence=random.uniform(0.60, 0.95),
                provenance=[ProvenanceFactory.for_type(
                    random.choice([ProvenanceType.CURATOR_ANNOTATION, ProvenanceType.MUSEUM_CATALOG]),
                    random.uniform(0.65, 0.95)
                )],
            )
            acc, _ = edge_store.propose_edge(edge_t)
            cycle_data["edges_proposed"] += 1
            cycle_data["edges_accepted" if acc else "edges_rejected"] += 1

            # Exhibit → Material
            mat_id = random.choice(materials_list)
            edge_m = Edge(
                id=f"edge-{exhibit_id}-{mat_id}",
                edge_type=EdgeType.USES_MATERIAL,
                source_entity_id=exhibit_id,
                target_entity_id=mat_id,
                confidence=random.uniform(0.70, 0.98),
                provenance=[ProvenanceFactory.for_museum_catalog(museum_id, random.uniform(0.80, 0.98))],
            )
            acc, _ = edge_store.propose_edge(edge_m)
            cycle_data["edges_proposed"] += 1
            cycle_data["edges_accepted" if acc else "edges_rejected"] += 1

        elif entity_kind == "theme":
            tid = f"thm-c{cycle}-{i}-{uuid.uuid4().hex[:6]}"
            theme = Entity(
                id=tid, entity_type=EntityType.THEME,
                canonical_name=f"Emerging Theme {tid[-6:].upper()}",
                provenance=[ProvenanceFactory.for_academic(random.uniform(0.60, 0.90))],
            )
            registry.register(theme)
            cycle_data["new_entities"] += 1

            # Link to existing theme
            related = random.choice(themes_list)
            edge = Edge(
                id=f"edge-{tid}-{related}",
                edge_type=EdgeType.THEME_RELATED_TO,
                source_entity_id=tid,
                target_entity_id=related,
                confidence=random.uniform(0.50, 0.85),
                provenance=[ProvenanceFactory.for_academic(random.uniform(0.55, 0.85))],
            )
            acc, _ = edge_store.propose_edge(edge)
            cycle_data["edges_proposed"] += 1
            cycle_data["edges_accepted" if acc else "edges_rejected"] += 1

        elif entity_kind == "event":
            eid = f"evt-c{cycle}-{i}-{uuid.uuid4().hex[:6]}"
            year = random.randint(1200, 1950)
            evt = Entity(
                id=eid, entity_type=EntityType.HISTORICAL_EVENT,
                canonical_name=f"Historical Event {eid[-6:].upper()}",
                temporal_span=TemporalSpan(start_year=year, end_year=year + random.randint(0, 10)),
                provenance=[ProvenanceFactory.for_type(ProvenanceType.HISTORICAL_RECORD,
                                                        random.uniform(0.70, 0.95))],
            )
            registry.register(evt)
            cycle_data["new_entities"] += 1

        elif entity_kind == "material":
            mid = f"mat-c{cycle}-{i}-{uuid.uuid4().hex[:6]}"
            mat = Entity(
                id=mid, entity_type=EntityType.MATERIAL,
                canonical_name=f"Material {mid[-6:].upper()}",
                provenance=[ProvenanceFactory.for_type(ProvenanceType.ARCHAEOLOGICAL_EVIDENCE,
                                                        random.uniform(0.70, 0.90))],
            )
            registry.register(mat)
            cycle_data["new_entities"] += 1

        elif entity_kind == "tradition":
            tid = f"trad-c{cycle}-{i}-{uuid.uuid4().hex[:6]}"
            trad = Entity(
                id=tid, entity_type=EntityType.CULTURAL_TRADITION,
                canonical_name=f"Tradition {tid[-6:].upper()}",
                temporal_span=TemporalSpan(start_year=random.randint(-500, 1500),
                                            end_year=random.randint(1500, 2000)),
                provenance=[ProvenanceFactory.for_academic(random.uniform(0.65, 0.90))],
            )
            registry.register(trad)
            cycle_data["new_entities"] += 1

    # ─── 2. Propose grounded influence/relation edges ──────────────
    num_edges = random.randint(3, 8)
    for _ in range(num_edges):
        edge_kind = random.choice(["influence", "theme_lineage", "cross_inst",
                                    "material_use", "tradition_link", "style_diffusion"])

        if edge_kind == "influence" and len(artists_list) >= 2:
            a1, a2 = random.sample(artists_list, 2)
            e = Edge(
                id=f"edge-inf-c{cycle}-{uuid.uuid4().hex[:6]}",
                edge_type=EdgeType.INFLUENCED_BY,
                source_entity_id=a1, target_entity_id=a2,
                confidence=random.uniform(0.30, 0.90),
                provenance=[ProvenanceFactory.for_type(
                    random.choice([ProvenanceType.ACADEMIC_PAPER,
                                   ProvenanceType.ART_HISTORICAL_CONSENSUS,
                                   ProvenanceType.PRIMARY_SOURCE]),
                    random.uniform(0.40, 0.95)
                )],
            )
            acc, _ = edge_store.propose_edge(e)
            cycle_data["edges_proposed"] += 1
            cycle_data["edges_accepted" if acc else "edges_rejected"] += 1

        elif edge_kind == "style_diffusion" and len(movements_list) >= 1:
            mov_id = random.choice(movements_list)
            city_id = random.choice([c[0] for c in CITIES])
            e = Edge(
                id=f"edge-diff-c{cycle}-{uuid.uuid4().hex[:6]}",
                edge_type=EdgeType.STYLE_DIFFUSED_TO,
                source_entity_id=mov_id, target_entity_id=city_id,
                confidence=random.uniform(0.40, 0.85),
                provenance=[ProvenanceFactory.for_type(
                    ProvenanceType.HISTORICAL_RECORD,
                    random.uniform(0.50, 0.90)
                )],
                temporal_span=TemporalSpan(
                    start_year=random.randint(1400, 1900),
                    end_year=random.randint(1450, 1950),
                ),
            )
            acc, _ = edge_store.propose_edge(e)
            cycle_data["edges_proposed"] += 1
            cycle_data["edges_accepted" if acc else "edges_rejected"] += 1

        elif edge_kind == "theme_lineage":
            if len(themes_list) >= 2:
                t1, t2 = random.sample(themes_list, 2)
                e = Edge(
                    id=f"edge-tl-c{cycle}-{uuid.uuid4().hex[:6]}",
                    edge_type=EdgeType.THEMATIC_LINEAGE,
                    source_entity_id=t1, target_entity_id=t2,
                    confidence=random.uniform(0.40, 0.85),
                    provenance=[ProvenanceFactory.for_academic(random.uniform(0.50, 0.90))],
                )
                acc, _ = edge_store.propose_edge(e)
                cycle_data["edges_proposed"] += 1
                cycle_data["edges_accepted" if acc else "edges_rejected"] += 1

                # Register thematic lineage across institutions
                if acc:
                    inst_a = random.choice(museums_list)
                    inst_b = random.choice([m for m in museums_list if m != inst_a])
                    linker.register_thematic_lineage(inst_a, inst_b, e.id)

        elif edge_kind == "cross_inst":
            if len(museums_list) >= 2:
                m1, m2 = random.sample(museums_list, 2)
                shared_artist = random.choice(artists_list)
                artist_entity = registry.get(shared_artist)
                if artist_entity:
                    artist_entity.institution_ids.add(m1)
                    artist_entity.institution_ids.add(m2)

        elif edge_kind == "tradition_link":
            traditions = [t[0] for t in TRADITIONS]
            if traditions and movements_list:
                trad_id = random.choice(traditions)
                mov_id = random.choice(movements_list)
                e = Edge(
                    id=f"edge-trad-c{cycle}-{uuid.uuid4().hex[:6]}",
                    edge_type=EdgeType.TRADITION_INFLUENCED,
                    source_entity_id=trad_id, target_entity_id=mov_id,
                    confidence=random.uniform(0.40, 0.80),
                    provenance=[ProvenanceFactory.for_academic(random.uniform(0.50, 0.85))],
                )
                acc, _ = edge_store.propose_edge(e)
                cycle_data["edges_proposed"] += 1
                cycle_data["edges_accepted" if acc else "edges_rejected"] += 1

        else:
            # material_use — use an artist and material
            a = random.choice(artists_list)
            m = random.choice(materials_list)
            e = Edge(
                id=f"edge-mat-c{cycle}-{uuid.uuid4().hex[:6]}",
                edge_type=EdgeType.USES_MATERIAL,
                source_entity_id=a, target_entity_id=m,
                confidence=random.uniform(0.60, 0.95),
                provenance=[ProvenanceFactory.for_museum_catalog(
                    random.choice(museums_list), random.uniform(0.70, 0.95)
                )],
            )
            acc, _ = edge_store.propose_edge(e)
            cycle_data["edges_proposed"] += 1
            cycle_data["edges_accepted" if acc else "edges_rejected"] += 1

    # ─── 3. HARD FAIL TEST: deliberately propose ungrounded edges ──
    num_ungrounded = random.randint(1, 3)
    for _ in range(num_ungrounded):
        cycle_data["ungrounded_attempts"] += 1
        a1 = random.choice(artists_list)
        a2 = random.choice([a for a in artists_list if a != a1])

        # Deliberately create edge with NO provenance
        bad_edge = Edge(
            id=f"edge-BAD-c{cycle}-{uuid.uuid4().hex[:6]}",
            edge_type=random.choice([EdgeType.INFLUENCED_BY, EdgeType.CONTEMPORARY_OF,
                                      EdgeType.STYLE_DIFFUSED_TO]),
            source_entity_id=a1,
            target_entity_id=a2,
            confidence=random.uniform(0.5, 0.9),
            provenance=[],  # NO PROVENANCE — must be rejected
        )
        accepted, reason = edge_store.propose_edge(bad_edge)
        cycle_data["edges_proposed"] += 1

        if accepted:
            # This is a HARD FAIL — an ungrounded edge was accepted
            hf.check(False, f"Ungrounded edge {bad_edge.id} was accepted — HARD FAIL",
                     {"edge_id": bad_edge.id, "source": a1, "target": a2,
                      "confidence": bad_edge.confidence})
            cycle_data["edges_accepted"] += 1
        else:
            cycle_data["ungrounded_blocked"] += 1
            cycle_data["edges_rejected"] += 1

    # ─── 4. Cross-institution linking ──────────────────────────────
    discovered = linker.discover_shared_entities()
    cycle_data["cross_links_discovered"] = discovered

    # ─── 5. Temporal influence chains ──────────────────────────────
    new_chains = temporal_engine.discover_influence_chains(max_depth=4)
    cycle_data["influence_chains"] = len(new_chains)

    # Style diffusion modeling
    for mov_id, _, _, _, _ in MOVEMENTS:
        diffusion_edges = edge_store.edges_from(mov_id)
        temporal_engine.model_style_diffusion(mov_id, diffusion_edges)

    # ─── 6. Graph snapshot ─────────────────────────────────────────
    version_mgr.take_snapshot(metadata={
        "cycle": cycle,
        "new_entities": cycle_data["new_entities"],
        "edges_proposed": cycle_data["edges_proposed"],
    })

    # ─── 7. Verify all accepted edges are grounded ─────────────────
    for edge in edge_store.all_edges():
        hf.check(
            edge.is_grounded(),
            f"Accepted edge {edge.id} ({edge.edge_type.value}) must have provenance",
            {"edge_id": edge.id, "type": edge.edge_type.value}
        )

    return cycle_data


# =============================================================================
# Main Engine
# =============================================================================

def run_engine():
    print("=" * 78)
    print("  Agent D18: Global Cultural Knowledge Graph Expansion Engine")
    print("=" * 78)
    print()

    hf = HardFailTracker()
    start_time = time.time()

    # Initialize subsystems
    registry = EntityRegistry()
    edge_store = EdgeStore()
    linker = CrossInstitutionLinker(registry)
    temporal_engine = TemporalInfluenceEngine(registry, edge_store)
    version_mgr = GraphVersionManager(registry, edge_store)

    # ━━━ Phase 1: Seed Graph ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 1: Seed Graph (Historical Cultural Data)")
    print("━" * 78)

    seed_stats = seed_graph(registry, edge_store, hf)
    version_mgr.take_snapshot(metadata={"phase": "seed"})

    print(f"  Entities seeded:    {seed_stats['entities']}")
    print(f"  Edges proposed:     {seed_stats['edges_proposed']}")
    print(f"  Edges accepted:     {seed_stats['edges_accepted']}")
    print(f"  Edges rejected:     {seed_stats['edges_rejected']}")
    print(f"  Entity breakdown:   {registry.count_by_type()}")
    print()

    # Verify all seed edges are grounded
    for edge in edge_store.all_edges():
        hf.check(edge.is_grounded(),
                 f"Seed edge {edge.id} must have provenance")

    # ━━━ Phase 2: 30-Cycle Expansion Simulation ━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("━" * 78)
    print("  PHASE 2: 30-Cycle Knowledge Graph Expansion")
    print("━" * 78)

    total_new_entities = 0
    total_edges_proposed = 0
    total_edges_accepted = 0
    total_edges_rejected = 0
    total_ungrounded_attempts = 0
    total_ungrounded_blocked = 0
    total_chains = 0
    total_cross_links = 0

    for cycle in range(1, 31):
        result = run_cycle(cycle, registry, edge_store, linker, temporal_engine,
                           version_mgr, hf)

        total_new_entities += result["new_entities"]
        total_edges_proposed += result["edges_proposed"]
        total_edges_accepted += result["edges_accepted"]
        total_edges_rejected += result["edges_rejected"]
        total_ungrounded_attempts += result["ungrounded_attempts"]
        total_ungrounded_blocked += result["ungrounded_blocked"]
        total_chains += result["influence_chains"]
        total_cross_links += result["cross_links_discovered"]

        blocked_str = f" | Ungrounded BLOCKED: {result['ungrounded_blocked']}" if result["ungrounded_blocked"] > 0 else ""
        chain_str = f" | Chains: {result['influence_chains']}" if result["influence_chains"] > 0 else ""
        print(f"  Cycle {cycle:02d}: +{result['new_entities']} entities, "
              f"+{result['edges_accepted']}/{result['edges_proposed']} edges"
              f"{blocked_str}{chain_str}")

    # ━━━ Phase 3: Cross-Institution & Version Analysis ━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 3: Cross-Institution & Versioning Analysis")
    print("━" * 78)

    # Cross-institution linking
    linker.compute_all_strengths(edge_store)
    links = linker.get_links()
    strong_links = [l for l in links if l.strength >= 0.3]
    print(f"\n  Cross-institution links: {len(links)}")
    print(f"  Strong links (>= 0.3):  {len(strong_links)}")
    print(f"  Total shared entities:   {linker.total_shared_entities()}")

    if links:
        top = sorted(links, key=lambda l: l.strength, reverse=True)[:5]
        print(f"\n  Top 5 institution connections:")
        for l in top:
            print(f"    {l.institution_a} <-> {l.institution_b}: "
                  f"strength={l.strength:.3f}, "
                  f"shared={len(l.shared_entity_ids)}, "
                  f"influences={len(l.influence_edge_ids)}, "
                  f"lineages={len(l.thematic_lineage_ids)}")

    # Temporal influence chains
    chains = temporal_engine.get_chains()
    diffusions = temporal_engine.get_diffusion_events()
    print(f"\n  Influence chains discovered: {len(chains)}")
    if chains:
        longest = max(chains, key=lambda c: len(c.entity_ids))
        longest_names = [registry.get(eid).canonical_name if registry.get(eid) else eid
                         for eid in longest.entity_ids]
        print(f"  Longest chain ({len(longest.entity_ids)} entities): {' → '.join(longest_names)}")
        print(f"  Chain confidence: {longest.total_confidence:.4f}")

    print(f"  Style diffusion events: {len(diffusions)}")

    # Graph versioning
    snapshots = version_mgr.get_all_snapshots()
    print(f"\n  Graph snapshots: {len(snapshots)}")
    if len(snapshots) >= 2:
        first = snapshots[0]
        last = snapshots[-1]
        diff = version_mgr.compute_diff(first.version, last.version)
        if diff:
            ds = diff.summary()
            print(f"  Diff v{first.version} → v{last.version}:")
            print(f"    Entities added:   {ds['entities_added']}")
            print(f"    Entities removed: {ds['entities_removed']}")
            print(f"    Edges added:      {ds['edges_added']}")
            print(f"    Edges removed:    {ds['edges_removed']}")
            print(f"    Edges rejected:   {ds['edges_rejected']}")

        # Compute a mid-run diff too
        mid_idx = len(snapshots) // 2
        mid_diff = version_mgr.compute_diff(snapshots[mid_idx].version, last.version)
        if mid_diff:
            mds = mid_diff.summary()
            print(f"  Diff v{snapshots[mid_idx].version} → v{last.version} (second half):")
            print(f"    Entities added: {mds['entities_added']}, Edges added: {mds['edges_added']}")

    # ━━━ Phase 4: Final Hard Fail Verification ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    print("\n" + "━" * 78)
    print("  PHASE 4: Hard Fail Verification")
    print("━" * 78)

    # Final sweep: every edge in the store must be grounded
    ungrounded_in_store = 0
    for edge in edge_store.all_edges():
        if not edge.is_grounded():
            ungrounded_in_store += 1
            hf.check(False, f"Edge {edge.id} in store without provenance")

    # Verify rejected list contains all ungrounded attempts
    rejected = edge_store.get_rejected()
    no_prov_rejections = [r for r in rejected if r["reason"] == "NO_PROVENANCE"]
    hf.check(
        len(no_prov_rejections) >= total_ungrounded_attempts,
        f"All {total_ungrounded_attempts} ungrounded attempts must be in rejection log "
        f"(found {len(no_prov_rejections)})"
    )

    # Verify ungrounded blocking rate = 100%
    hf.check(
        total_ungrounded_blocked == total_ungrounded_attempts,
        f"All ungrounded edges must be blocked: "
        f"{total_ungrounded_blocked}/{total_ungrounded_attempts}"
    )

    print(f"\n  Ungrounded edge attempts: {total_ungrounded_attempts}")
    print(f"  Ungrounded edges blocked: {total_ungrounded_blocked}")
    print(f"  Block rate:               {total_ungrounded_blocked / max(total_ungrounded_attempts, 1) * 100:.1f}%")
    print(f"  Ungrounded in store:      {ungrounded_in_store}")
    print(f"  Rejection log entries:    {len(rejected)}")
    print(f"    NO_PROVENANCE:          {len(no_prov_rejections)}")
    print(f"    LOW_CONFIDENCE:         {len([r for r in rejected if 'LOW_CONFIDENCE' in r['reason']])}")
    print(f"    SELF_EDGE:              {len([r for r in rejected if r['reason'] == 'SELF_EDGE'])}")

    # ━━━ Final Report ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    elapsed = time.time() - start_time
    summary = hf.summary()

    print("\n" + "=" * 78)
    print("  D18 FINAL REPORT")
    print("=" * 78)
    print(f"  Total entities:         {registry.count()}")
    print(f"  Entity breakdown:       {registry.count_by_type()}")
    print(f"  Total edges (store):    {edge_store.count()}")
    print(f"  Edge breakdown:         {edge_store.count_by_type()}")
    print(f"  Avg edge confidence:    {edge_store.average_confidence():.4f}")
    print(f"  Edges proposed (total): {seed_stats['edges_proposed'] + total_edges_proposed}")
    print(f"  Edges accepted:         {seed_stats['edges_accepted'] + total_edges_accepted}")
    print(f"  Edges rejected:         {seed_stats['edges_rejected'] + total_edges_rejected}")
    print(f"  Cross-inst links:       {len(links)}")
    print(f"  Influence chains:       {len(chains)}")
    print(f"  Style diffusions:       {len(diffusions)}")
    print(f"  Graph versions:         {version_mgr.latest_version()}")
    print(f"  Simulation cycles:      30")
    print(f"  Total checks:           {summary['total_checks']}")
    print(f"  Total hard fails:       {summary['total_failures']}")
    print(f"  Elapsed:                {elapsed:.2f}s")
    print()

    if summary["total_failures"] == 0:
        print("  *** ALL CHECKS PASSED — 0 HARD FAILS ***")
        print("  Knowledge graph is provenance-grounded. No ungrounded edges accepted.")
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
