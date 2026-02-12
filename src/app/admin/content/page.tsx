"use client";

/**
 * Content Approval Workflow — Submit, review, and publish content changes
 */

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAdminContext } from "../layout";

interface ContentApproval {
  id: string;
  contentType: string;
  contentTitle: string;
  contentPreview: string | null;
  status: string;
  submittedBy: string | null;
  reviewedBy: string | null;
  changesSummary: string | null;
  reviewNotes: string | null;
  rejectionReason: string | null;
  version: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
}

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Draft", variant: "outline" },
  submitted: { label: "Submitted", variant: "secondary" },
  in_review: { label: "In Review", variant: "default" },
  approved: { label: "Approved", variant: "default" },
  rejected: { label: "Rejected", variant: "destructive" },
  published: { label: "Published", variant: "default" },
};

export default function ContentApprovalsPage() {
  const { selectedMuseumId } = useAdminContext();
  const [approvals, setApprovals] = useState<ContentApproval[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [selectedApproval, setSelectedApproval] = useState<ContentApproval | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");

  const fetchApprovals = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ view: "approvals" });
      if (selectedMuseumId) params.set("museumId", selectedMuseumId);
      if (filterStatus) params.set("status", filterStatus);
      const res = await fetch(`/api/admin/dashboard?${params}`);
      const json = await res.json();
      if (json.success) {
        setApprovals(json.approvals);
        setStatusCounts(json.statusCounts);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [selectedMuseumId, filterStatus]);

  useEffect(() => { fetchApprovals(); }, [fetchApprovals]);

  const handleReview = async (approvalId: string, decision: "approve" | "reject") => {
    await fetch("/api/admin/dashboard/mutations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "approvals:review",
        museumId: selectedMuseumId,
        approvalId,
        decision,
        reviewNotes,
        rejectionReason: decision === "reject" ? reviewNotes : undefined,
      }),
    });
    setSelectedApproval(null);
    setReviewNotes("");
    fetchApprovals();
  };

  const handlePublish = async (approvalId: string) => {
    await fetch("/api/admin/dashboard/mutations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approvals:publish", museumId: selectedMuseumId, approvalId }),
    });
    fetchApprovals();
  };

  const totalPending = (statusCounts.submitted || 0) + (statusCounts.in_review || 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Content Approvals</h1>
          <p className="text-sm text-muted-foreground">
            {totalPending > 0 ? `${totalPending} items awaiting review` : "All content is up to date"}
          </p>
        </div>
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "", label: "All" },
          { key: "submitted", label: "Submitted" },
          { key: "in_review", label: "In Review" },
          { key: "approved", label: "Approved" },
          { key: "published", label: "Published" },
          { key: "rejected", label: "Rejected" },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilterStatus(f.key)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              filterStatus === f.key
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {f.label}
            {f.key && statusCounts[f.key] ? ` (${statusCounts[f.key]})` : ""}
          </button>
        ))}
      </div>

      {/* Workflow visualization */}
      <Card className="py-3">
        <CardContent>
          <div className="flex items-center justify-between text-xs">
            {["Draft", "Submitted", "In Review", "Approved", "Published"].map((step, i) => (
              <div key={step} className="flex items-center gap-2">
                <div className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${
                  i < 4 ? "bg-primary/10 text-primary" : "bg-green-100 text-green-700"
                }`}>
                  {i + 1}
                </div>
                <span className="hidden sm:inline text-muted-foreground">{step}</span>
                {i < 4 && (
                  <svg className="h-4 w-4 text-muted-foreground/40 hidden sm:block" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Approval list */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {approvals.map((approval) => {
            const config = STATUS_CONFIG[approval.status] || STATUS_CONFIG.draft;
            return (
              <Card
                key={approval.id}
                className={`py-4 transition-shadow hover:shadow-md cursor-pointer ${
                  selectedApproval?.id === approval.id ? "ring-2 ring-primary" : ""
                }`}
                onClick={() => setSelectedApproval(selectedApproval?.id === approval.id ? null : approval)}
              >
                <CardContent>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={config.variant}>{config.label}</Badge>
                        <Badge variant="outline">{approval.contentType}</Badge>
                        <span className="text-xs text-muted-foreground">v{approval.version}</span>
                      </div>
                      <h3 className="mt-2 font-medium text-foreground">{approval.contentTitle}</h3>
                      {approval.changesSummary && (
                        <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{approval.changesSummary}</p>
                      )}
                      {approval.rejectionReason && (
                        <p className="mt-1 text-sm text-destructive">Rejection: {approval.rejectionReason}</p>
                      )}
                      <p className="mt-2 text-[10px] text-muted-foreground">
                        {approval.submittedAt && `Submitted ${new Date(approval.submittedAt).toLocaleDateString()}`}
                        {approval.reviewedAt && ` · Reviewed ${new Date(approval.reviewedAt).toLocaleDateString()}`}
                        {approval.publishedAt && ` · Published ${new Date(approval.publishedAt).toLocaleDateString()}`}
                      </p>
                    </div>

                    {/* Action buttons */}
                    <div className="flex shrink-0 gap-2">
                      {approval.status === "submitted" || approval.status === "in_review" ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => { e.stopPropagation(); handleReview(approval.id, "reject"); }}
                          >
                            Reject
                          </Button>
                          <Button
                            size="sm"
                            onClick={(e) => { e.stopPropagation(); handleReview(approval.id, "approve"); }}
                          >
                            Approve
                          </Button>
                        </>
                      ) : approval.status === "approved" ? (
                        <Button
                          size="sm"
                          onClick={(e) => { e.stopPropagation(); handlePublish(approval.id); }}
                        >
                          Publish
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {/* Expanded review form */}
                  {selectedApproval?.id === approval.id && (approval.status === "submitted" || approval.status === "in_review") && (
                    <div className="mt-4 border-t pt-4" onClick={(e) => e.stopPropagation()}>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">Review Notes</label>
                      <textarea
                        value={reviewNotes}
                        onChange={(e) => setReviewNotes(e.target.value)}
                        placeholder="Add notes for the submitter..."
                        className="w-full rounded-lg border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        rows={3}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
          {approvals.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-lg font-medium text-foreground">No content changes</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {filterStatus ? "No items match this filter." : "No content has been submitted for review yet."}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
