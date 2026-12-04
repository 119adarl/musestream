"""
/api/engagement — Exhibit engagement endpoints.

GET  /api/engagement/:museum/:exhibit  → exhibit metrics
GET  /api/engagement/:museum/top       → top exhibits
GET  /api/engagement/underperformers   → under-engaged exhibits
POST /api/engagement                    → upsert exhibit metrics
"""

from typing import Dict, List, Optional
from ...db.repository import RepositoryService


class EngagementRoutes:
    def __init__(self, service: RepositoryService):
        self.svc = service

    def get_metrics(self, exhibit_id: str, museum_id: str) -> Dict:
        metrics = self.svc.exhibits.get(exhibit_id, museum_id)
        if not metrics:
            return {"status": 404, "error": "exhibit metrics not found"}
        return {"status": 200, "data": metrics}

    def top_exhibits(self, museum_id: str, limit: int = 10) -> Dict:
        exhibits = self.svc.exhibits.top_exhibits(museum_id, limit)
        return {"status": 200, "data": exhibits, "count": len(exhibits)}

    def underperformers(self, threshold: float = 0.4) -> Dict:
        exhibits = self.svc.exhibits.underperformers(threshold)
        return {"status": 200, "data": exhibits, "count": len(exhibits)}

    def upsert_metrics(self, exhibit_id: str, museum_id: str,
                       engagement_score: float = 0, impressions: int = 0,
                       dwell_avg: float = 0, skip_rate: float = 0,
                       emotional_peak: float = 0, **kwargs) -> Dict:
        if not all([exhibit_id, museum_id]):
            return {"status": 400, "error": "exhibit_id, museum_id required"}
        result = self.svc.exhibits.upsert(
            exhibit_id, museum_id, engagement_score, impressions,
            dwell_avg, skip_rate, emotional_peak,
        )
        return {"status": 200, "data": result}
