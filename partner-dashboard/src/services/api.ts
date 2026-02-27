// =============================================================================
// D15 API Service — Connects to D12 REST API Layer
// All dashboard data flows through these endpoints
// =============================================================================

import type {
  ApiResponse,
  PaginatedResponse,
  Museum,
  Exhibit,
  EngagementCell,
  RevenueReport,
  RevenueByExhibit,
  QuestionCluster,
  QuestionHeatmapCell,
  ABTest,
  NarrationSuggestion,
  VoiceProfile,
  ContentItem,
  ContentApprovalAction,
  MuseumConfig,
  User,
} from '../types';

// ─── Configuration ──────────────────────────────────────────────────────────

const API_BASE = '/api';
const TIMEOUT_MS = 15_000;

// ─── HTTP Client ────────────────────────────────────────────────────────────

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new ApiError(res.status, `HTTP ${res.status}: ${res.statusText}`);
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof ApiError) throw err;
    throw new ApiError(0, `Network error: ${(err as Error).message}`);
  }
}

// ─── Auth API ───────────────────────────────────────────────────────────────

export const AuthApi = {
  async login(email: string, password: string): Promise<ApiResponse<User>> {
    return request('POST', '/auth/login', { email, password });
  },
  async me(): Promise<ApiResponse<User>> {
    return request('GET', '/auth/me');
  },
};

// ─── Museum API ─────────────────────────────────────────────────────────────

export const MuseumApi = {
  async list(): Promise<ApiResponse<Museum[]>> {
    return request('GET', '/curator/museums');
  },
  async get(museumId: string): Promise<ApiResponse<Museum>> {
    return request('GET', `/curator/museums/${museumId}`);
  },
  async getExhibits(museumId: string): Promise<ApiResponse<Exhibit[]>> {
    return request('GET', `/engagement/museum/${museumId}/exhibits`);
  },
};

// ─── Engagement API (D5) ────────────────────────────────────────────────────

export const EngagementApi = {
  async getHeatmap(museumId: string, start: number, end: number): Promise<ApiResponse<EngagementCell[]>> {
    return request('GET', `/engagement/museum/${museumId}/heatmap?start=${start}&end=${end}`);
  },
  async getExhibitDetail(exhibitId: string): Promise<ApiResponse<EngagementCell>> {
    return request('GET', `/engagement/exhibit/${exhibitId}/detail`);
  },
};

// ─── Revenue API (D7) ──────────────────────────────────────────────────────

export const RevenueApi = {
  async getReport(museumId: string, start: number, end: number): Promise<ApiResponse<RevenueReport>> {
    return request('GET', `/insights/museum/${museumId}/revenue?start=${start}&end=${end}`);
  },
  async getByExhibit(museumId: string): Promise<ApiResponse<RevenueByExhibit[]>> {
    return request('GET', `/insights/museum/${museumId}/revenue/exhibits`);
  },
};

// ─── Questions API (D4) ────────────────────────────────────────────────────

export const QuestionApi = {
  async getClusters(museumId: string): Promise<ApiResponse<QuestionCluster[]>> {
    return request('GET', `/questions/museum/${museumId}/clusters`);
  },
  async getHeatmap(museumId: string): Promise<ApiResponse<QuestionHeatmapCell[]>> {
    return request('GET', `/questions/museum/${museumId}/heatmap`);
  },
};

// ─── A/B Tests API (D8) ────────────────────────────────────────────────────

export const ABTestApi = {
  async list(museumId: string): Promise<ApiResponse<ABTest[]>> {
    return request('GET', `/curator/museum/${museumId}/ab-tests`);
  },
  async get(testId: string): Promise<ApiResponse<ABTest>> {
    return request('GET', `/curator/ab-tests/${testId}`);
  },
  async create(test: Partial<ABTest>): Promise<ApiResponse<ABTest>> {
    return request('POST', '/curator/ab-tests', test);
  },
  async updateStatus(testId: string, status: string): Promise<ApiResponse<ABTest>> {
    return request('PATCH', `/curator/ab-tests/${testId}/status`, { status });
  },
};

// ─── Narration API (D8 + D13) ──────────────────────────────────────────────

export const NarrationApi = {
  async getSuggestions(museumId: string): Promise<ApiResponse<NarrationSuggestion[]>> {
    return request('GET', `/curator/museum/${museumId}/suggestions`);
  },
  async reviewSuggestion(
    suggestionId: string,
    action: 'approved' | 'rejected',
    reviewerId: string
  ): Promise<ApiResponse<NarrationSuggestion>> {
    return request('PATCH', `/curator/suggestions/${suggestionId}`, { status: action, reviewedBy: reviewerId });
  },
};

// ─── Voice Profile API (D8) ────────────────────────────────────────────────

export const VoiceProfileApi = {
  async get(museumId: string): Promise<ApiResponse<VoiceProfile>> {
    return request('GET', `/curator/museum/${museumId}/voice`);
  },
  async update(museumId: string, profile: Partial<VoiceProfile>): Promise<ApiResponse<VoiceProfile>> {
    return request('PUT', `/curator/museum/${museumId}/voice`, profile);
  },
};

// ─── Content Approval API ──────────────────────────────────────────────────

export const ContentApi = {
  async list(museumId: string, status?: string): Promise<ApiResponse<ContentItem[]>> {
    const query = status ? `?status=${status}` : '';
    return request('GET', `/curator/museum/${museumId}/content${query}`);
  },
  async get(contentId: string): Promise<ApiResponse<ContentItem>> {
    return request('GET', `/curator/content/${contentId}`);
  },
  async review(action: ContentApprovalAction): Promise<ApiResponse<ContentItem>> {
    return request('POST', `/curator/content/${action.contentId}/review`, action);
  },
  async createVersion(contentId: string, newContent: string, createdBy: string): Promise<ApiResponse<ContentItem>> {
    return request('POST', `/curator/content/${contentId}/version`, { content: newContent, createdBy });
  },
};

// ─── Museum Config API ─────────────────────────────────────────────────────

export const ConfigApi = {
  async get(museumId: string): Promise<ApiResponse<MuseumConfig>> {
    return request('GET', `/curator/museum/${museumId}/config`);
  },
  async update(museumId: string, config: Partial<MuseumConfig>): Promise<ApiResponse<MuseumConfig>> {
    return request('PUT', `/curator/museum/${museumId}/config`, config);
  },
};
