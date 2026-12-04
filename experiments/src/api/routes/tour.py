"""
/api/tour — Tour session endpoints.

GET  /api/tour/:id          → get session state
POST /api/tour               → start a new tour session
PUT  /api/tour/:id/stop      → record a stop visit
PUT  /api/tour/:id/end       → end a session
GET  /api/tour/active         → list active sessions
"""

from typing import Dict, Optional
from ...db.repository import RepositoryService


class TourRoutes:
    def __init__(self, service: RepositoryService):
        self.svc = service

    def get_session(self, session_id: str) -> Dict:
        session = self.svc.sessions.get(session_id)
        if not session:
            return {"status": 404, "error": "session not found"}
        return {"status": 200, "data": session}

    def start_tour(self, session_id: str, visitor_id: str,
                   museum_id: str) -> Dict:
        if not all([session_id, visitor_id, museum_id]):
            return {"status": 400, "error": "session_id, visitor_id, museum_id required"}
        result = self.svc.sessions.create(session_id, visitor_id, museum_id)
        return {"status": 201, "data": result}

    def record_stop(self, session_id: str, stop_id: str,
                    skipped: bool = False) -> Dict:
        ok = self.svc.sessions.add_stop(session_id, stop_id, skipped)
        if not ok:
            return {"status": 404, "error": "session not found"}
        return {"status": 200, "data": {"stop_id": stop_id, "skipped": skipped}}

    def update_behavioral(self, session_id: str, state: str,
                          confidence: float) -> Dict:
        ok = self.svc.sessions.update_behavioral(session_id, state, confidence)
        if not ok:
            return {"status": 404, "error": "session not found"}
        return {"status": 200, "data": {"state": state, "confidence": confidence}}

    def end_tour(self, session_id: str) -> Dict:
        ok = self.svc.sessions.end_session(session_id)
        if not ok:
            return {"status": 404, "error": "session not found"}
        return {"status": 200, "data": {"ended": True}}

    def active_sessions(self, museum_id: str = "") -> Dict:
        sessions = self.svc.sessions.active_sessions(museum_id)
        return {"status": 200, "data": sessions, "count": len(sessions)}
