/**
 * =============================================================================
 * RUNBOOKS — Operational runbooks for top 10 failure modes
 * =============================================================================
 *
 * Each runbook is linked to a specific alert and SLO. When an alert fires,
 * the on-call engineer follows the runbook to diagnose and resolve.
 *
 * Runbook structure:
 *   1. Summary     — What's happening, what's affected
 *   2. Detection   — How the alert was triggered
 *   3. Diagnosis   — Step-by-step triage commands
 *   4. Mitigation  — Immediate actions to stop the bleeding
 *   5. Resolution  — Fix the root cause
 *   6. Verification — Confirm the fix worked
 *   7. Post-incident — Follow-up actions
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export interface RunbookStep {
  /** Step number */
  step: number;
  /** Action description */
  action: string;
  /** Command to run or check to make */
  command?: string;
  /** Expected output / what to look for */
  expectedResult?: string;
  /** If this step fails, what to do */
  ifFails?: string;
  /** Estimated time in minutes */
  estimatedMinutes?: number;
}

export interface Runbook {
  /** Unique ID (matches SLO.runbookId) */
  id: string;
  /** Title */
  title: string;
  /** Severity */
  severity: "P1" | "P2" | "P3";
  /** What the failure looks like */
  summary: string;
  /** User impact */
  userImpact: string;
  /** Which SLO is affected */
  affectedSLO: string;
  /** Alert that triggers this runbook */
  triggeredByAlert: string;
  /** Dashboard link */
  dashboardLink: string;
  /** Detection signals */
  detectionSignals: string[];
  /** Diagnosis steps */
  diagnosisSteps: RunbookStep[];
  /** Immediate mitigation */
  mitigationSteps: RunbookStep[];
  /** Root cause resolution */
  resolutionSteps: RunbookStep[];
  /** Verification */
  verificationSteps: RunbookStep[];
  /** Post-incident */
  postIncidentSteps: string[];
  /** Escalation path */
  escalation: string[];
  /** Related runbooks */
  relatedRunbooks: string[];
  /** Estimated total resolution time */
  estimatedResolutionMinutes: number;
}

// =============================================================================
// RUNBOOK CATALOG
// =============================================================================

export const RUNBOOK_CATALOG: Runbook[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // RB-001: Tour Generation Failures
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-001",
    title: "Tour Generation Success Rate Drop",
    severity: "P1",
    summary: "Tour generation success rate has dropped below SLO threshold. Users cannot get new tours.",
    userImpact: "New tour requests fail. Existing tours continue to work. Estimated affected users: 30-50% of new visitors.",
    affectedSLO: "slo-tour-gen-success",
    triggeredByAlert: "TourGenBurnRateCritical",
    dashboardLink: "/grafana/d/slo-tour-gen",
    detectionSignals: [
      "musestream_tour_generations_total{success='false'} spiking",
      "LLM circuit breaker state = OPEN",
      "Error logs with 'tour generation' prefix",
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check LLM circuit breaker state",
        command: "curl -s localhost:3000/api/health/circuits | jq '.llm_api'",
        expectedResult: "state: 'closed'. If 'open', LLM provider is down.",
        estimatedMinutes: 1,
      },
      {
        step: 2,
        action: "Check LLM provider status page",
        command: "curl -s https://status.openai.com/api/v2/status.json | jq '.status'",
        expectedResult: "indicator: 'none'. Any other value = provider issue.",
        estimatedMinutes: 1,
      },
      {
        step: 3,
        action: "Check recent error logs for tour generation",
        command: "kubectl logs -l app=musestream --since=10m | grep 'tour.*error' | tail -20",
        expectedResult: "Look for: API key errors, rate limits (429), timeouts, malformed responses",
        ifFails: "Check if pod is healthy: kubectl get pods -l app=musestream",
        estimatedMinutes: 3,
      },
      {
        step: 4,
        action: "Check API key quota and billing",
        command: "Check OpenAI dashboard for usage limits and billing status",
        expectedResult: "Quota should have headroom. If exhausted, need key rotation or limit increase.",
        estimatedMinutes: 2,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "If LLM provider is down: Verify circuit breaker is open and fallbacks active",
        command: "curl -s localhost:3000/api/health/degradation | jq '.llm_api'",
        expectedResult: "Cached tours and template tours should be serving.",
        estimatedMinutes: 1,
      },
      {
        step: 2,
        action: "If rate limited: Reduce concurrent LLM requests",
        command: "kubectl set env deployment/musestream LLM_MAX_CONCURRENT=3",
        expectedResult: "429 errors should decrease within 2 minutes.",
        estimatedMinutes: 3,
      },
      {
        step: 3,
        action: "If API key issue: Rotate to backup key",
        command: "kubectl set env deployment/musestream OPENAI_API_KEY=$BACKUP_OPENAI_KEY",
        expectedResult: "New requests use backup key. Monitor for success.",
        estimatedMinutes: 2,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Once LLM provider recovers, verify circuit breaker closes",
        command: "Watch circuit breaker state transition: OPEN → HALF_OPEN → CLOSED",
        estimatedMinutes: 5,
      },
      {
        step: 2,
        action: "Drain queued tour generation requests",
        command: "curl -s localhost:3000/api/admin/queue/tour-gen | jq '.pending'",
        expectedResult: "Queue should drain within 10 minutes.",
        estimatedMinutes: 10,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Verify SLI is recovering",
        command: 'promql: sum(rate(musestream_tour_generations_total{success="true"}[5m])) / sum(rate(musestream_tour_generations_total[5m]))',
        expectedResult: "> 0.995 (SLO target)",
        estimatedMinutes: 5,
      },
      {
        step: 2,
        action: "Generate a test tour",
        command: "curl -X POST localhost:3000/api/tour/generate -d '{\"museumId\":\"test\",\"language\":\"en\"}'",
        expectedResult: "HTTP 200 with valid tour response",
        estimatedMinutes: 2,
      },
    ],
    postIncidentSteps: [
      "File post-incident report with timeline and root cause",
      "Update SLO review with error budget consumed",
      "If LLM provider caused outage: evaluate secondary provider",
      "If rate limiting was root cause: adjust concurrency limits and quotas",
    ],
    escalation: [
      "0-15 min: On-call SRE",
      "15-30 min: Backend team lead",
      "30-60 min: Engineering manager",
      "60+ min: CTO",
    ],
    relatedRunbooks: ["RB-003", "RB-008"],
    estimatedResolutionMinutes: 30,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RB-002: Tour Generation Latency Spike
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-002",
    title: "Tour Generation P95 Latency Exceeds 15s",
    severity: "P2",
    summary: "Tour generation is slow but succeeding. Users wait excessively for tour generation.",
    userImpact: "Increased wait times. Some users abandon before tour completes. Est. 10-20% higher abandonment.",
    affectedSLO: "slo-tour-gen-latency",
    triggeredByAlert: "TourGenLatencyCritical",
    dashboardLink: "/grafana/d/slo-tour-latency",
    detectionSignals: [
      "P95 tour generation latency > 15s",
      "LLM response times elevated",
      "DB query latency elevated",
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check LLM response times",
        command: "promql: histogram_quantile(0.95, sum(rate(musestream_tour_generation_duration_ms_bucket[5m])) by (le))",
        expectedResult: "If > 10s, LLM provider is slow. If < 5s, bottleneck is elsewhere.",
        estimatedMinutes: 2,
      },
      {
        step: 2,
        action: "Check DB query latency",
        command: "promql: histogram_quantile(0.95, sum(rate(musestream_db_query_duration_ms_bucket[5m])) by (le))",
        expectedResult: "Should be < 100ms. If elevated, DB is the bottleneck.",
        estimatedMinutes: 2,
      },
      {
        step: 3,
        action: "Check concurrent tour generations",
        command: "promql: musestream_active_tours",
        expectedResult: "If > 20 concurrent, may need to increase bulkhead limit or queue.",
        estimatedMinutes: 1,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "If LLM is slow: Switch to faster model or reduce tour complexity",
        command: "kubectl set env deployment/musestream LLM_MODEL=gpt-4o-mini TOUR_MAX_STOPS=3",
        estimatedMinutes: 3,
      },
      {
        step: 2,
        action: "If DB is slow: Enable read replica routing",
        command: "kubectl set env deployment/musestream DB_READ_REPLICA_ENABLED=true",
        estimatedMinutes: 2,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Identify and fix root cause of slowdown",
        command: "Review slow query logs and LLM provider latency trends",
        estimatedMinutes: 30,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Verify P95 latency is under threshold",
        command: "promql: histogram_quantile(0.95, sum(rate(musestream_tour_generation_duration_ms_bucket[5m])) by (le)) < 15000",
        expectedResult: "True",
        estimatedMinutes: 5,
      },
    ],
    postIncidentSteps: [
      "Review if latency budgets need adjustment",
      "Consider pre-generating tours for popular museums",
      "Evaluate LLM provider performance SLA",
    ],
    escalation: [
      "0-30 min: On-call SRE",
      "30-60 min: Backend team lead",
      "60+ min: Engineering manager",
    ],
    relatedRunbooks: ["RB-001"],
    estimatedResolutionMinutes: 45,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RB-003: TTS Synthesis Failures
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-003",
    title: "TTS Synthesis Success Rate Drop",
    severity: "P1",
    summary: "TTS synthesis is failing. Users hear no audio during tours.",
    userImpact: "Tour experience degraded — no audio narration. Text fallback should activate. Premium users most affected.",
    affectedSLO: "slo-tts-success",
    triggeredByAlert: "TTSBurnRateCritical",
    dashboardLink: "/grafana/d/slo-tts-success",
    detectionSignals: [
      'musestream_http_requests_total{route="/api/voice/tts",status=~"5.."} spiking',
      "ElevenLabs or Edge TTS circuit breaker OPEN",
      'musestream_tts_fallback_total{to="text-only"} increasing',
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check which TTS providers are failing",
        command: "curl -s localhost:3000/api/health/circuits | jq '{elevenlabs, edge_tts}'",
        expectedResult: "Identify which provider(s) have open circuit breakers",
        estimatedMinutes: 1,
      },
      {
        step: 2,
        action: "Check TTS cache hit rate",
        command: 'promql: sum(rate(musestream_tts_cache_hits_total{cache_layer!="miss"}[5m])) / sum(rate(musestream_tts_cache_hits_total[5m]))',
        expectedResult: "Should be > 80%. If low, cache may be cold or Redis is down.",
        estimatedMinutes: 2,
      },
      {
        step: 3,
        action: "Test TTS providers directly",
        command: "curl -X POST localhost:3000/api/voice/tts -d '{\"text\":\"test\",\"language\":\"en\"}' -v",
        expectedResult: "Check response status and error body",
        estimatedMinutes: 2,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "Verify fallback chain is active",
        command: "curl -s localhost:3000/api/health/degradation | jq '.elevenlabs, .edge_tts'",
        expectedResult: "Should show active fallback (cached audio or text-only)",
        estimatedMinutes: 1,
      },
      {
        step: 2,
        action: "If all providers down, ensure text-only mode is serving",
        command: "Check client logs for text-only rendering",
        estimatedMinutes: 2,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Wait for provider recovery or switch to backup provider",
        command: "Monitor circuit breaker state for HALF_OPEN transition",
        estimatedMinutes: 15,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Verify TTS success rate recovering",
        command: 'promql: sum(rate(musestream_http_requests_total{route="/api/voice/tts",status=~"2.."}[5m])) / sum(rate(musestream_http_requests_total{route="/api/voice/tts"}[5m]))',
        expectedResult: "> 0.999",
        estimatedMinutes: 5,
      },
    ],
    postIncidentSteps: [
      "Evaluate adding additional TTS provider (e.g., AWS Polly) as third fallback",
      "Review cache warm-up strategy for popular tour audio",
      "Update TTS provider SLA expectations",
    ],
    escalation: [
      "0-15 min: On-call SRE",
      "15-30 min: Backend team lead",
      "30+ min: Engineering manager",
    ],
    relatedRunbooks: ["RB-004", "RB-001"],
    estimatedResolutionMinutes: 30,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RB-004: TTS Latency Spike
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-004",
    title: "TTS P95 Latency Exceeds 3s",
    severity: "P2",
    summary: "TTS synthesis is slow. Users experience delays between tour stops.",
    userImpact: "Noticeable pause before audio plays. Some users may perceive the app as broken.",
    affectedSLO: "slo-tts-latency",
    triggeredByAlert: "TTSLatencyCritical",
    dashboardLink: "/grafana/d/slo-tts-latency",
    detectionSignals: [
      "TTS P95 latency > 3000ms",
      "TTS cache miss rate elevated",
      "Provider latency elevated",
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check TTS cache hit rate — if low, cache may be cold",
        command: 'promql: sum(rate(musestream_tts_cache_hits_total{cache_layer="redis"}[5m]))',
        expectedResult: "Should be > 80% of requests. Low = cache cold or Redis slow.",
        estimatedMinutes: 2,
      },
      {
        step: 2,
        action: "Check Redis latency",
        command: "redis-cli --latency",
        expectedResult: "Should be < 5ms. If > 50ms, Redis is the bottleneck.",
        estimatedMinutes: 1,
      },
      {
        step: 3,
        action: "Check TTS provider latency by provider",
        command: 'promql: histogram_quantile(0.95, sum(rate(musestream_tts_request_duration_ms_bucket[5m])) by (le, provider))',
        expectedResult: "Identify which provider is slow",
        estimatedMinutes: 2,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "If cache cold: trigger pre-generation for popular tours",
        command: "curl -X POST localhost:3000/api/admin/tts/warm-cache -d '{\"museumIds\":[\"popular-1\",\"popular-2\"]}'",
        estimatedMinutes: 5,
      },
      {
        step: 2,
        action: "If Redis slow: bypass cache, serve directly from provider",
        command: "kubectl set env deployment/musestream TTS_CACHE_BYPASS=true",
        estimatedMinutes: 2,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Investigate and resolve underlying latency cause",
        command: "Review Redis memory usage, provider health, network latency",
        estimatedMinutes: 30,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Confirm P95 latency is under 3s",
        command: "promql: histogram_quantile(0.95, sum(rate(musestream_tts_request_duration_ms_bucket[5m])) by (le)) < 3000",
        expectedResult: "True",
        estimatedMinutes: 5,
      },
    ],
    postIncidentSteps: [
      "Review TTS pre-generation strategy",
      "Evaluate CDN edge caching for audio",
      "Consider adding Redis cluster for higher throughput",
    ],
    escalation: ["0-30 min: On-call SRE", "30+ min: Backend team lead"],
    relatedRunbooks: ["RB-003"],
    estimatedResolutionMinutes: 30,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RB-005: Session Restore Failures
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-005",
    title: "Session Restore Success Rate Drop",
    severity: "P2",
    summary: "Returning visitors cannot resume their tours. Session data is missing or corrupted.",
    userImpact: "Returning users must start tours from scratch. Frustrating UX for mid-tour returns.",
    affectedSLO: "slo-session-restore",
    triggeredByAlert: "SessionRestoreCritical",
    dashboardLink: "/grafana/d/slo-session-restore",
    detectionSignals: [
      'musestream_http_requests_total{route="/api/session/restore",status=~"5.."} spiking',
      "Redis connection errors in logs",
      "Session data TTL expired prematurely",
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check Redis connectivity",
        command: "redis-cli ping",
        expectedResult: "PONG",
        ifFails: "Redis is down. See RB-009.",
        estimatedMinutes: 1,
      },
      {
        step: 2,
        action: "Check session key existence",
        command: "redis-cli keys 'session:*' | wc -l",
        expectedResult: "Should have active sessions. If 0, sessions were flushed.",
        estimatedMinutes: 1,
      },
      {
        step: 3,
        action: "Check DB for session backup data",
        command: "SELECT count(*) FROM sessions WHERE updated_at > now() - interval '1 hour';",
        expectedResult: "Should have recent sessions if DB backup is enabled.",
        estimatedMinutes: 2,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "If Redis down: activate in-memory session fallback",
        command: "kubectl set env deployment/musestream SESSION_FALLBACK=memory",
        estimatedMinutes: 2,
      },
      {
        step: 2,
        action: "If sessions expired: extend session TTL",
        command: "kubectl set env deployment/musestream SESSION_TTL_HOURS=48",
        estimatedMinutes: 1,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Restore Redis and verify session data integrity",
        command: "Review Redis memory usage and eviction policy",
        estimatedMinutes: 15,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Test session restore",
        command: "curl -X POST localhost:3000/api/session/restore -d '{\"sessionId\":\"test-session\"}' -v",
        expectedResult: "HTTP 200 with session data",
        estimatedMinutes: 2,
      },
    ],
    postIncidentSteps: [
      "Review Redis maxmemory and eviction policy",
      "Implement session backup to DB for durability",
      "Add session restore monitoring to health check",
    ],
    escalation: ["0-30 min: On-call SRE", "30+ min: Backend team lead"],
    relatedRunbooks: ["RB-009"],
    estimatedResolutionMinutes: 20,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RB-006: Group Tour Sync Issues
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-006",
    title: "Group Tour Sync Reliability Drop",
    severity: "P2",
    summary: "Group tour members are losing sync. Navigation actions not propagating to all members.",
    userImpact: "Group tours desync. Members see different stops. Guide loses control of group.",
    affectedSLO: "slo-group-sync",
    triggeredByAlert: "GroupSyncCritical",
    dashboardLink: "/grafana/d/slo-group-sync",
    detectionSignals: [
      "Group sync API error rate increasing",
      "WebSocket connection drops",
      "Group member count discrepancies",
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check WebSocket connection health",
        command: "promql: musestream_active_websocket_connections",
        expectedResult: "Should correlate with active group tours",
        estimatedMinutes: 2,
      },
      {
        step: 2,
        action: "Check Redis pub/sub for message delivery",
        command: "redis-cli pubsub channels 'group:*' | wc -l",
        expectedResult: "Active channels = active groups",
        estimatedMinutes: 2,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "If WebSocket issues: force clients to reconnect with polling fallback",
        command: "kubectl set env deployment/musestream GROUP_SYNC_MODE=polling",
        estimatedMinutes: 2,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Investigate WebSocket infrastructure and Redis pub/sub health",
        estimatedMinutes: 30,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Create test group and verify sync",
        command: "Run group sync integration test",
        expectedResult: "All members receive sync messages within 2s",
        estimatedMinutes: 5,
      },
    ],
    postIncidentSteps: [
      "Review WebSocket infrastructure scaling",
      "Consider server-sent events as polling fallback",
      "Add group sync latency monitoring",
    ],
    escalation: ["0-30 min: On-call SRE", "30+ min: Backend team lead"],
    relatedRunbooks: ["RB-005"],
    estimatedResolutionMinutes: 30,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RB-007: Billing Webhook Processing Failures
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-007",
    title: "Billing Webhook Processing Failures",
    severity: "P1",
    summary: "Stripe webhooks are failing to process. Subscription changes, payments not being recorded.",
    userImpact: "New subscriptions may not activate. Cancellations may not process. Revenue tracking impacted.",
    affectedSLO: "slo-billing-webhook",
    triggeredByAlert: "BillingWebhookCritical",
    dashboardLink: "/grafana/d/slo-billing-webhook",
    detectionSignals: [
      "Stripe webhook endpoint returning 500s",
      "Dead-letter queue growing",
      "Stripe dashboard showing webhook failures",
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check Stripe webhook delivery in Stripe dashboard",
        command: "Check https://dashboard.stripe.com/webhooks for recent failures",
        expectedResult: "Identify which event types are failing",
        estimatedMinutes: 3,
      },
      {
        step: 2,
        action: "Check webhook signature verification",
        command: "kubectl logs -l app=musestream --since=10m | grep 'webhook.*signature'",
        expectedResult: "If signature failures: check STRIPE_WEBHOOK_SECRET is correct",
        estimatedMinutes: 2,
      },
      {
        step: 3,
        action: "Check dead-letter queue size",
        command: "curl -s localhost:3000/api/admin/billing/dlq | jq '.size'",
        expectedResult: "Should be 0 in steady state. If growing, processing is failing.",
        estimatedMinutes: 1,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "If signature mismatch: rotate webhook secret",
        command: "kubectl set env deployment/musestream STRIPE_WEBHOOK_SECRET=$NEW_SECRET",
        estimatedMinutes: 3,
      },
      {
        step: 2,
        action: "If processing errors: disable non-critical event processing",
        command: "kubectl set env deployment/musestream STRIPE_CRITICAL_ONLY=true",
        estimatedMinutes: 2,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Fix root cause and replay dead-letter queue",
        command: "curl -X POST localhost:3000/api/admin/billing/dlq/replay",
        estimatedMinutes: 15,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Verify webhook processing is healthy",
        command: "Send test webhook from Stripe CLI: stripe trigger payment_intent.succeeded",
        expectedResult: "Webhook processed successfully (HTTP 200)",
        estimatedMinutes: 3,
      },
    ],
    postIncidentSteps: [
      "Verify billing ledger consistency",
      "Reconcile any missed subscription changes",
      "Review dead-letter queue replay results",
      "Update Stripe webhook signing secret rotation schedule",
    ],
    escalation: [
      "0-15 min: On-call SRE + billing engineer",
      "15-30 min: Engineering manager",
      "30+ min: CTO (revenue impact)",
    ],
    relatedRunbooks: [],
    estimatedResolutionMinutes: 25,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RB-008: API Overall Availability Drop
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-008",
    title: "API Overall Availability Drop (5xx Spike)",
    severity: "P1",
    summary: "Overall API error rate has spiked. Multiple endpoints returning 5xx.",
    userImpact: "Widespread service degradation. Multiple features affected. Estimated 20-50% of requests failing.",
    affectedSLO: "slo-api-availability",
    triggeredByAlert: "APIAvailabilityCritical",
    dashboardLink: "/grafana/d/slo-api-avail",
    detectionSignals: [
      "5xx error rate > 1%",
      "Multiple health check failures",
      "Pod restarts or OOM kills",
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check which endpoints are failing",
        command: 'promql: topk(5, sum by (route) (rate(musestream_http_requests_total{status=~"5.."}[5m])))',
        expectedResult: "Identify the top failing endpoints",
        estimatedMinutes: 2,
      },
      {
        step: 2,
        action: "Check pod health",
        command: "kubectl get pods -l app=musestream -o wide",
        expectedResult: "All pods should be Running. CrashLoopBackOff = container issue.",
        estimatedMinutes: 1,
      },
      {
        step: 3,
        action: "Check memory and CPU",
        command: "kubectl top pods -l app=musestream",
        expectedResult: "Memory < 80% limit. CPU < 90%.",
        ifFails: "OOM risk — see step 4",
        estimatedMinutes: 1,
      },
      {
        step: 4,
        action: "Check for recent deployments",
        command: "kubectl rollout history deployment/musestream | tail -5",
        expectedResult: "If recent deploy correlates with errors, consider rollback.",
        estimatedMinutes: 2,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "If bad deploy: rollback",
        command: "kubectl rollout undo deployment/musestream",
        estimatedMinutes: 3,
      },
      {
        step: 2,
        action: "If resource exhaustion: scale up",
        command: "kubectl scale deployment/musestream --replicas=6",
        estimatedMinutes: 2,
      },
      {
        step: 3,
        action: "If single endpoint failing: disable that route temporarily",
        command: "kubectl set env deployment/musestream DISABLED_ROUTES=/api/affected-route",
        estimatedMinutes: 2,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Fix root cause based on diagnosis",
        estimatedMinutes: 30,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Verify error rate is dropping",
        command: 'promql: sum(rate(musestream_http_requests_total{status=~"5.."}[5m])) / sum(rate(musestream_http_requests_total[5m])) < 0.001',
        expectedResult: "True",
        estimatedMinutes: 5,
      },
    ],
    postIncidentSteps: [
      "Full post-incident report",
      "Review deployment validation (canary, smoke tests)",
      "Update resource limits if OOM",
      "Review autoscaling policies",
    ],
    escalation: [
      "Immediately: On-call SRE",
      "15 min: Backend team lead",
      "30 min: Engineering manager + CTO",
    ],
    relatedRunbooks: ["RB-001", "RB-003", "RB-005"],
    estimatedResolutionMinutes: 30,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RB-009: Redis/Cache Outage
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-009",
    title: "Redis / Cache Layer Outage",
    severity: "P2",
    summary: "Redis is unreachable. TTS cache, sessions, and rate limiting are impacted.",
    userImpact: "TTS latency increases (cache miss). Session restore may fail. Rate limiting degrades to in-process.",
    affectedSLO: "slo-session-restore",
    triggeredByAlert: "SessionRestoreCritical",
    dashboardLink: "/grafana/d/slo-session-restore",
    detectionSignals: [
      "Redis circuit breaker OPEN",
      "Redis connection timeout errors",
      "TTS cache hit rate drops to 0",
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check Redis connectivity",
        command: "redis-cli -h $REDIS_HOST ping",
        expectedResult: "PONG. If timeout, Redis is unreachable.",
        estimatedMinutes: 1,
      },
      {
        step: 2,
        action: "Check Redis memory usage",
        command: "redis-cli info memory | grep used_memory_human",
        expectedResult: "Should be under maxmemory limit.",
        estimatedMinutes: 1,
      },
      {
        step: 3,
        action: "Check Redis managed service status",
        command: "Check cloud provider Redis status page",
        estimatedMinutes: 2,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "Verify in-memory LRU fallback is active",
        command: "curl -s localhost:3000/api/health/degradation | jq '.redis'",
        expectedResult: "activeFallback: 'In-memory LRU cache'",
        estimatedMinutes: 1,
      },
      {
        step: 2,
        action: "If Redis OOM: flush non-critical keys",
        command: "redis-cli --scan --pattern 'analytics:*' | xargs redis-cli del",
        estimatedMinutes: 5,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Restore Redis service and warm cache",
        command: "After Redis recovers, trigger cache warm: curl -X POST localhost:3000/api/admin/cache/warm",
        estimatedMinutes: 10,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Verify Redis is responding and cache hit rate recovering",
        command: "redis-cli ping && promql: musestream_tts_cache_hits_total",
        expectedResult: "PONG and cache hits increasing",
        estimatedMinutes: 3,
      },
    ],
    postIncidentSteps: [
      "Review Redis sizing and maxmemory configuration",
      "Implement Redis Sentinel/Cluster for HA",
      "Review eviction policy (allkeys-lru recommended)",
    ],
    escalation: ["0-30 min: On-call SRE", "30+ min: Infrastructure team lead"],
    relatedRunbooks: ["RB-005", "RB-004"],
    estimatedResolutionMinutes: 20,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RB-010: Database Connection Pool Exhaustion
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "RB-010",
    title: "Database Connection Pool Exhaustion",
    severity: "P1",
    summary: "Database connection pool is full. New queries are failing or queuing indefinitely.",
    userImpact: "All database-dependent features degraded. Tour generation, session restore, billing — all affected.",
    affectedSLO: "slo-api-availability",
    triggeredByAlert: "APIAvailabilityCritical",
    dashboardLink: "/grafana/d/slo-api-avail",
    detectionSignals: [
      'musestream_db_pool_size{state="waiting"} > 0 sustained',
      "DB query timeouts in logs",
      "API 503 errors on data-dependent endpoints",
    ],
    diagnosisSteps: [
      {
        step: 1,
        action: "Check connection pool state",
        command: 'promql: musestream_db_pool_size{state="active"} and musestream_db_pool_size{state="idle"} and musestream_db_pool_size{state="waiting"}',
        expectedResult: "Active should be < max pool. Waiting > 0 = pool exhausted.",
        estimatedMinutes: 1,
      },
      {
        step: 2,
        action: "Check for long-running queries",
        command: "SELECT pid, now() - pg_stat_activity.query_start AS duration, query FROM pg_stat_activity WHERE state != 'idle' ORDER BY duration DESC LIMIT 10;",
        expectedResult: "No queries running > 30s in normal operation.",
        estimatedMinutes: 2,
      },
      {
        step: 3,
        action: "Check for connection leaks",
        command: "SELECT count(*) FROM pg_stat_activity WHERE state = 'idle in transaction';",
        expectedResult: "Should be 0. > 0 = possible connection leak.",
        estimatedMinutes: 1,
      },
    ],
    mitigationSteps: [
      {
        step: 1,
        action: "Kill long-running queries",
        command: "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE duration > interval '60 seconds' AND state != 'idle';",
        estimatedMinutes: 2,
      },
      {
        step: 2,
        action: "Increase connection pool size temporarily",
        command: "kubectl set env deployment/musestream DB_POOL_MAX=30",
        estimatedMinutes: 2,
      },
      {
        step: 3,
        action: "Enable read replica to reduce primary load",
        command: "kubectl set env deployment/musestream DB_READ_REPLICA_ENABLED=true",
        estimatedMinutes: 2,
      },
    ],
    resolutionSteps: [
      {
        step: 1,
        action: "Identify and fix connection leak or slow query",
        estimatedMinutes: 30,
      },
    ],
    verificationSteps: [
      {
        step: 1,
        action: "Verify pool is healthy",
        command: 'promql: musestream_db_pool_size{state="waiting"} == 0',
        expectedResult: "True",
        estimatedMinutes: 3,
      },
    ],
    postIncidentSteps: [
      "Review query performance and add missing indexes",
      "Implement connection pooler (PgBouncer) if not present",
      "Add idle-in-transaction timeout",
      "Review ORM query patterns for N+1 issues",
    ],
    escalation: [
      "Immediately: On-call SRE + database engineer",
      "15 min: Backend team lead",
      "30+ min: Engineering manager",
    ],
    relatedRunbooks: ["RB-008"],
    estimatedResolutionMinutes: 30,
  },
];

// =============================================================================
// HELPERS
// =============================================================================

/** Get runbook by ID */
export function getRunbook(id: string): Runbook | undefined {
  return RUNBOOK_CATALOG.find((r) => r.id === id);
}

/** Get runbook by alert name */
export function getRunbookForAlert(alertName: string): Runbook | undefined {
  return RUNBOOK_CATALOG.find((r) => r.triggeredByAlert === alertName);
}

/** Format a runbook for display */
export function formatRunbook(runbook: Runbook): string {
  const lines: string[] = [];
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push(`  RUNBOOK ${runbook.id}: ${runbook.title}`);
  lines.push(`  Severity: ${runbook.severity} | SLO: ${runbook.affectedSLO}`);
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("");
  lines.push(`  SUMMARY: ${runbook.summary}`);
  lines.push(`  USER IMPACT: ${runbook.userImpact}`);
  lines.push(`  EST. RESOLUTION: ${runbook.estimatedResolutionMinutes} min`);
  lines.push("");

  lines.push("  DETECTION SIGNALS:");
  for (const signal of runbook.detectionSignals) {
    lines.push(`    - ${signal}`);
  }
  lines.push("");

  lines.push("  DIAGNOSIS:");
  for (const step of runbook.diagnosisSteps) {
    lines.push(`    ${step.step}. ${step.action}`);
    if (step.command) lines.push(`       $ ${step.command}`);
    if (step.expectedResult) lines.push(`       Expected: ${step.expectedResult}`);
    if (step.ifFails) lines.push(`       If fails: ${step.ifFails}`);
  }
  lines.push("");

  lines.push("  MITIGATION:");
  for (const step of runbook.mitigationSteps) {
    lines.push(`    ${step.step}. ${step.action}`);
    if (step.command) lines.push(`       $ ${step.command}`);
  }
  lines.push("");

  lines.push("  ESCALATION:");
  for (const esc of runbook.escalation) {
    lines.push(`    ${esc}`);
  }

  lines.push("");
  lines.push("═══════════════════════════════════════════════════════════════════");
  return lines.join("\n");
}
