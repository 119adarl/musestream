// =============================================================================
// D14 API Service — Connects to D12 REST API Layer
// All endpoints map to /api/* routes defined in D12
// =============================================================================

import {
  ApiResponse,
  PaginatedResponse,
  Museum,
  Exhibit,
  TourSession,
  QuestionSubmission,
  QuestionResponse,
  InsightEntry,
  CuriosityCluster,
  Badge,
  PersonalizationProfile,
} from '../types';

// ─── Configuration ──────────────────────────────────────────────────────────

const API_BASE_URL = __DEV__
  ? 'http://localhost:8000'
  : 'https://api.museum-visitor.com';

const REQUEST_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1_000;

// ─── HTTP Client ────────────────────────────────────────────────────────────

class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public responseBody?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  retries: number = MAX_RETRIES
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${path}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-Client': 'museum-visitor-mobile/1.0',
  };

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetchWithTimeout(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        if (attempt < retries && response.status >= 500) {
          await sleep(RETRY_DELAY_MS * (attempt + 1));
          continue;
        }
        throw new ApiError(response.status, `HTTP ${response.status}`, errorBody);
      }

      return await response.json();
    } catch (err) {
      if (err instanceof ApiError) throw err;
      if (attempt < retries) {
        await sleep(RETRY_DELAY_MS * (attempt + 1));
        continue;
      }
      throw new ApiError(0, `Network error: ${(err as Error).message}`);
    }
  }

  throw new ApiError(0, 'Max retries exceeded');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Visitor API (D12: /api/visitor) ────────────────────────────────────────

export const VisitorApi = {
  async register(visitorHash: string): Promise<ApiResponse<{ visitorId: string }>> {
    return request('POST', '/api/visitor/register', { visitorHash });
  },

  async getProfile(visitorHash: string): Promise<ApiResponse<PersonalizationProfile>> {
    return request('GET', `/api/visitor/${visitorHash}/profile`);
  },

  async updateProfile(
    visitorHash: string,
    updates: Partial<PersonalizationProfile>
  ): Promise<ApiResponse<PersonalizationProfile>> {
    return request('PATCH', `/api/visitor/${visitorHash}/profile`, updates);
  },
};

// ─── Tour API (D12: /api/tour) ──────────────────────────────────────────────

export const TourApi = {
  async startTour(
    museumId: string,
    visitorHash: string
  ): Promise<ApiResponse<TourSession>> {
    return request('POST', '/api/tour/start', { museumId, visitorHash });
  },

  async getSession(sessionId: string): Promise<ApiResponse<TourSession>> {
    return request('GET', `/api/tour/session/${sessionId}`);
  },

  async updateProgress(
    sessionId: string,
    exhibitId: string,
    action: 'complete' | 'skip'
  ): Promise<ApiResponse<TourSession>> {
    return request('POST', `/api/tour/session/${sessionId}/progress`, {
      exhibitId,
      action,
    });
  },

  async endTour(sessionId: string): Promise<ApiResponse<{ summary: object }>> {
    return request('POST', `/api/tour/session/${sessionId}/end`);
  },
};

// ─── Museum API ─────────────────────────────────────────────────────────────

export const MuseumApi = {
  async listMuseums(): Promise<ApiResponse<Museum[]>> {
    return request('GET', '/api/visitor/museums');
  },

  async getMuseum(museumId: string): Promise<ApiResponse<Museum>> {
    return request('GET', `/api/visitor/museums/${museumId}`);
  },

  async getExhibits(museumId: string): Promise<ApiResponse<Exhibit[]>> {
    return request('GET', `/api/engagement/museum/${museumId}/exhibits`);
  },
};

// ─── Questions API (D12: /api/questions, D4 integration) ────────────────────

export const QuestionApi = {
  /** Submit hashed question — raw text NEVER leaves device */
  async submit(
    submission: QuestionSubmission
  ): Promise<ApiResponse<{ questionId: string }>> {
    // HARD CONSTRAINT: Only the hash is sent. Verify no raw text fields.
    const safePayload: QuestionSubmission = {
      questionHash: submission.questionHash,
      exhibitId: submission.exhibitId,
      museumId: submission.museumId,
      sessionId: submission.sessionId,
      timestamp: submission.timestamp,
    };
    return request('POST', '/api/questions/submit', safePayload);
  },

  /** Stream response via SSE-like polling (real SSE not supported on RN) */
  async getResponse(
    questionHash: string
  ): Promise<ApiResponse<QuestionResponse>> {
    return request('GET', `/api/questions/response/${questionHash}`);
  },

  async getTopQuestions(
    exhibitId: string
  ): Promise<ApiResponse<string[]>> {
    return request('GET', `/api/questions/exhibit/${exhibitId}/top`);
  },
};

// ─── Engagement API (D12: /api/engagement, D5 integration) ──────────────────

export const EngagementApi = {
  async reportDwell(
    sessionId: string,
    exhibitId: string,
    dwellTimeS: number,
    emotionalPeak: number
  ): Promise<ApiResponse<void>> {
    return request('POST', '/api/engagement/dwell', {
      sessionId,
      exhibitId,
      dwellTimeS,
      emotionalPeak,
    });
  },
};

// ─── Insights API (D12: /api/insights, D10 integration) ────────────────────

export const InsightApi = {
  async getStream(
    museumId: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<PaginatedResponse<InsightEntry>> {
    return request(
      'GET',
      `/api/insights/museum/${museumId}/stream?page=${page}&pageSize=${pageSize}`
    );
  },

  async submitReflection(
    museumId: string,
    exhibitId: string,
    reflectionHash: string,
    contributorHash: string
  ): Promise<ApiResponse<InsightEntry>> {
    return request('POST', '/api/insights/reflect', {
      museumId,
      exhibitId,
      reflectionHash,
      contributorHash,
    });
  },

  async getClusters(
    museumId: string
  ): Promise<ApiResponse<CuriosityCluster[]>> {
    return request('GET', `/api/insights/museum/${museumId}/clusters`);
  },

  async getBadges(visitorHash: string): Promise<ApiResponse<Badge[]>> {
    return request('GET', `/api/insights/visitor/${visitorHash}/badges`);
  },

  async upvoteInsight(insightId: string): Promise<ApiResponse<void>> {
    return request('POST', `/api/insights/${insightId}/upvote`);
  },
};

// ─── Curator API (D12: /api/curator, D8 integration) ───────────────────────

export const CuratorApi = {
  async getMuseumVoice(
    museumId: string
  ): Promise<ApiResponse<{ approvedTone: string; maxEmotionalIntensity: number }>> {
    return request('GET', `/api/curator/museum/${museumId}/voice`);
  },
};
