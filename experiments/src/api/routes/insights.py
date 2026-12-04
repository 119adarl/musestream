"""
/api/insights — Collective intelligence endpoints.

GET  /api/insights/:exhibit_id   → insights for an exhibit
GET  /api/insights/highlights     → top resonance insights
POST /api/insights                 → create anonymous insight
"""

from typing import Dict, Optional
from ...db.repository import RepositoryService


class InsightRoutes:
    def __init__(self, service: RepositoryService):
        self.svc = service

    def by_exhibit(self, exhibit_id: str, limit: int = 20) -> Dict:
        insights = self.svc.insights.by_exhibit(exhibit_id, limit)
        return {"status": 200, "data": insights, "count": len(insights)}

    def highlights(self, min_resonance: float = 0.6, limit: int = 10) -> Dict:
        highlights = self.svc.insights.highlights(min_resonance, limit)
        return {"status": 200, "data": highlights, "count": len(highlights)}

    def create_insight(self, anon_id: str, exhibit_id: str,
                       museum_id: str, contribution_type: str,
                       theme_label: str = "", sentiment: float = 0,
                       depth: float = 0, novelty: float = 0,
                       resonance: float = 0, summary: str = "") -> Dict:
        if not all([anon_id, exhibit_id, museum_id, contribution_type]):
            return {"status": 400, "error": "anon_id, exhibit_id, museum_id, contribution_type required"}
        result = self.svc.insights.create(
            anon_id, exhibit_id, museum_id, contribution_type,
            theme_label, sentiment, depth, novelty, resonance, summary,
        )
        return {"status": 201, "data": result}
