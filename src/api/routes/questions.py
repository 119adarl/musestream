"""
/api/questions — Question cluster endpoints.

GET  /api/questions/:exhibit_id       → clusters for an exhibit
GET  /api/questions/emerging          → emerging curiosity clusters
POST /api/questions/cluster            → upsert a cluster
"""

from typing import Dict, List, Optional
from ...db.repository import RepositoryService


class QuestionRoutes:
    def __init__(self, service: RepositoryService):
        self.svc = service

    def by_exhibit(self, exhibit_id: str) -> Dict:
        clusters = self.svc.questions.by_exhibit(exhibit_id)
        return {"status": 200, "data": clusters, "count": len(clusters)}

    def emerging(self) -> Dict:
        clusters = self.svc.questions.emerging()
        return {"status": 200, "data": clusters, "count": len(clusters)}

    def upsert_cluster(self, cluster_id: str, exhibit_id: str,
                       museum_id: str, theme_label: str = "",
                       member_count: int = 0, growth_rate: float = 0,
                       status: str = "new", summary: str = "") -> Dict:
        if not all([cluster_id, exhibit_id, museum_id]):
            return {"status": 400, "error": "cluster_id, exhibit_id, museum_id required"}
        result = self.svc.questions.upsert(
            cluster_id, exhibit_id, museum_id, theme_label,
            member_count, growth_rate, status, summary,
        )
        return {"status": 200, "data": result}

    def get_cluster(self, cluster_id: str) -> Dict:
        cluster = self.svc.questions.get(cluster_id)
        if not cluster:
            return {"status": 404, "error": "cluster not found"}
        return {"status": 200, "data": cluster}
