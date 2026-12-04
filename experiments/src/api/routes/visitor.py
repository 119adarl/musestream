"""
/api/visitor — Visitor profile endpoints.

GET  /api/visitor/:id       → get visitor profile
POST /api/visitor            → create visitor profile
PUT  /api/visitor/:id/visit  → increment visit count
PUT  /api/visitor/:id/prefs  → update preferences
"""

from typing import Dict, Optional
from ...db.repository import RepositoryService


class VisitorRoutes:
    def __init__(self, service: RepositoryService):
        self.svc = service

    def get_visitor(self, anon_id: str) -> Dict:
        profile = self.svc.visitors.get(anon_id)
        if not profile:
            return {"status": 404, "error": "visitor not found"}
        # Strip encrypted field from response
        profile.pop("encrypted_visitor_id", None)
        profile.pop("decrypted_visitor_id", None)
        return {"status": 200, "data": profile}

    def create_visitor(self, visitor_id: str, museum_id: str = "") -> Dict:
        if not visitor_id:
            return {"status": 400, "error": "visitor_id required"}
        result = self.svc.visitors.create(visitor_id, museum_id)
        return {"status": 201, "data": result}

    def increment_visit(self, anon_id: str, museum_id: str) -> Dict:
        ok = self.svc.visitors.increment_visits(anon_id, museum_id)
        if not ok:
            return {"status": 404, "error": "visitor not found"}
        return {"status": 200, "data": {"updated": True}}

    def update_preferences(self, anon_id: str, preferences: Dict) -> Dict:
        ok = self.svc.visitors.update_preferences(anon_id, preferences)
        if not ok:
            return {"status": 404, "error": "visitor not found"}
        return {"status": 200, "data": {"updated": True}}

    def list_visitors(self, limit: int = 50) -> Dict:
        visitors = self.svc.visitors.list_all(limit)
        return {"status": 200, "data": visitors, "count": len(visitors)}
