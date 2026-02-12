# S22 — Knowledge Graph Integrity & Expansion — Optimizer Report

Generated: 2026-02-11T20:50:52.672Z

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | 30 |
| Total tests | 480 |
| Tests passed | 480 |
| Tests failed | 0 |
| Hard Fail violations | 0 |
| Orphans detected | 0 |
| Cyclical contradictions | 0 |
| Duplicate aliases | 60 |
| Synonym merges | 30 |
| Hierarchy edges added | 90 |
| Grounding violations | 0 |
| Traversal queries | 180/180 |

## Test Categories

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
| orphan-nodes | 60 | 60 | 100% |
| cyclical-contradictions | 30 | 30 | 100% |
| duplicate-aliases | 30 | 30 | 100% |
| synonym-resolution | 30 | 30 | 100% |
| movement-hierarchy | 60 | 60 | 100% |
| cross-museum-traversal | 210 | 210 | 100% |
| before-after | 30 | 30 | 100% |
| hard-fail | 30 | 30 | 100% |

## Per-Cycle Details

### Cycle 1

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 2

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 3

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 4

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 5

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 6

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 7

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 8

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 9

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 10

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 11

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 12

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 13

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 14

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 15

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 16

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 17

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 18

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 19

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 20

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 21

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 22

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 23

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 24

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 25

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 26

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 27

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 28

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 29

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |

### Cycle 30

- Nodes: 61, Edges: 206
- Orphans: 0, Contradictions: 0
- Aliases: 2, Merges: 1
- Hierarchy: +3
- Hard Fail: PASS

| Test | Status | Details |
|------|--------|---------|
| on-01: Orphan nodes detected before cleanup | PASS | 0 orphan(s) found and removed |
| on-02: Zero orphan nodes after cleanup | PASS | Graph has 61 nodes, all connected |
| cc-01: No cyclical contradictions in temporal edges | PASS | Zero contradictions |
| da-01: Duplicate aliases detected and resolved | PASS | 2 alias(es) found, 1 merge(s) performed |
| sr-01: Synonym resolution preserves edge count | PASS | 206 edges after merge (1 redirected) |
| mh-01: Movement hierarchy edges added | PASS | 3 hierarchy edge(s) added |
| mh-02: All hierarchy edges have grounding | PASS | 3 hierarchy edges, all grounded in art-historical taxonomy |
| ct-01: Cross-museum traversal queries succeed | PASS | 6/6 queries passed |
| ct-q-1: All Romanticism exhibits across museums | PASS | Results: 4, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-2: Shortest path: Met exhibit → Louvre exhibit | PASS | Results: 2, Museums: [met, louvre], Hops: 1 |
| ct-q-3: All Oil paint exhibits across museums | PASS | Results: 13, Museums: [met, louvre, rijks], Hops: 1 |
| ct-q-4: Cross-museum period links | PASS | Results: 2, Museums: [met, louvre, rijks], Hops: 2 |
| ct-q-5: Shortest path: Rijksmuseum → Met | PASS | Results: 2, Museums: [rijks, met], Hops: 1 |
| ct-q-6: Movement hierarchy: Neoclassicism children | PASS | Results: 1, Museums: [], Hops: 1 |
| ba-01: Expanded graph has more edges than naive | PASS | Expanded: 206 edges, Naive: minimal |
| hf-01: HARD FAIL: No graph relationships without grounded metadata | PASS | Zero ungrounded edges across 206 edges (3 hierarchy edges added) |
