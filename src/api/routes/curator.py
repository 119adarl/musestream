"""
/api/curator — Curator dashboard endpoints.

GET  /api/curator/dashboard          → full museum overview
GET  /api/curator/museum/:id         → museum config & metrics
GET  /api/curator/revenue/:museum    → revenue attribution
POST /api/curator/museum              → create/update museum config
GET  /api/curator/health              → system health
"""

from typing import Dict, List, Optional
from ...db.repository import RepositoryService


class CuratorRoutes:
    def __init__(self, service: RepositoryService):
        self.svc = service

    def dashboard(self, museum_id: str) -> Dict:
        """Full museum overview: config, top exhibits, revenue, insights."""
        museum = self.svc.museums.get(museum_id)
        if not museum:
            return {"status": 404, "error": "museum not found"}

        top_exhibits = self.svc.exhibits.top_exhibits(museum_id, 10)
        underperformers = self.svc.exhibits.underperformers(0.4)
        museum_underperformers = [
            e for e in underperformers if e.get("museum_id") == museum_id
        ]
        revenue = self.svc.revenue.by_museum(museum_id)
        active_sessions = self.svc.sessions.active_sessions(museum_id)

        return {
            "status": 200,
            "data": {
                "museum": museum,
                "top_exhibits": top_exhibits,
                "underperformers": museum_underperformers,
                "revenue_channels": revenue,
                "active_sessions": len(active_sessions),
                "total_visitors": self.svc.visitors.count(),
                "total_insights": self.svc.insights.count(),
                "total_clusters": self.svc.questions.count(),
            },
        }

    def get_museum(self, museum_id: str) -> Dict:
        museum = self.svc.museums.get(museum_id)
        if not museum:
            return {"status": 404, "error": "museum not found"}
        return {"status": 200, "data": museum}

    def upsert_museum(self, museum_id: str, name: str,
                      voice_profile: str = "",
                      exhibits: Optional[List] = None,
                      location_type: str = "museum") -> Dict:
        if not all([museum_id, name]):
            return {"status": 400, "error": "museum_id, name required"}
        result = self.svc.museums.upsert(
            museum_id, name, voice_profile, exhibits, location_type,
        )
        return {"status": 200, "data": result}

    def revenue_report(self, museum_id: str) -> Dict:
        attributions = self.svc.revenue.by_museum(museum_id)
        validated = [a for a in attributions if a.get("causation_validated")]
        return {
            "status": 200,
            "data": {
                "museum_id": museum_id,
                "channels": attributions,
                "validated_count": len(validated),
                "total_revenue": sum(a.get("total_amount", 0) for a in attributions),
            },
        }

    def health(self) -> Dict:
        counts = self.svc.health()
        return {
            "status": 200,
            "data": {
                "status": "healthy",
                "tables": counts,
                "total_records": sum(counts.values()),
            },
        }

    def list_museums(self) -> Dict:
        museums = self.svc.museums.list_all()
        return {"status": 200, "data": museums, "count": len(museums)}
