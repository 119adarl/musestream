// =============================================================================
// D15 Curator Dashboard — Core Type System
// Integrates with D5, D7, D4, D8, D13, D12 backend intelligence engines
// =============================================================================

// ─── RBAC ────────────────────────────────────────────────────────────────────

export type Role = 'admin' | 'curator' | 'analyst';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  museumIds: string[]; // museums this user can access
  avatarUrl?: string;
  lastLogin: number;
}

export type Permission =
  | 'view:engagement'
  | 'view:revenue'
  | 'view:questions'
  | 'view:ab_tests'
  | 'view:narration'
  | 'edit:voice_profile'
  | 'approve:content'
  | 'reject:content'
  | 'edit:museum_config'
  | 'manage:users'
  | 'manage:contract'
  | 'export:data';

// ─── Museum ──────────────────────────────────────────────────────────────────

export interface Museum {
  id: string;
  name: string;
  city: string;
  country: string;
  exhibitCount: number;
  isActive: boolean;
  createdAt: number;
}

export interface Exhibit {
  id: string;
  museumId: string;
  title: string;
  artist: string;
  room: string;
  period: string;
  isActive: boolean;
}

// ─── Engagement Heatmap (D5 integration) ─────────────────────────────────────

export interface EngagementCell {
  exhibitId: string;
  exhibitTitle: string;
  room: string;
  dwellTimeAvgS: number;
  skipRate: number;
  emotionalPeak: number;
  qaTriggersPerVisit: number;
  engagementScore: number; // 0.0 – 1.0
  visitorCount: number;
  trend: 'rising' | 'stable' | 'declining';
}

export interface HeatmapFilter {
  museumId: string;
  dateRange: { start: number; end: number };
  minVisitors: number;
}

// ─── Revenue Attribution (D7 integration) ────────────────────────────────────

export interface RevenueReport {
  museumId: string;
  period: { start: number; end: number };
  totalRevenueLift: number;
  giftShopLift: number;
  cafeLift: number;
  membershipLift: number;
  ticketUpgradeLift: number;
  confidenceLevel: number; // 0.0 – 1.0
  visitorsAnalyzed: number;
  controlGroupSize: number;
  roi: number;
}

export interface RevenueByExhibit {
  exhibitId: string;
  exhibitTitle: string;
  attributedRevenue: number;
  postTourSpendDelta: number;
  confidence: number;
}

// ─── Question Frequency (D4 integration) ─────────────────────────────────────

export interface QuestionCluster {
  id: string;
  exhibitId: string;
  exhibitTitle: string;
  theme: string;
  frequency: number;
  topQuestions: string[]; // anonymized summaries
  trend: 'rising' | 'stable' | 'declining';
  lastUpdated: number;
}

export interface QuestionHeatmapCell {
  exhibitId: string;
  exhibitTitle: string;
  totalQuestions: number;
  uniqueClusters: number;
  novelQuestionRate: number;
  topTheme: string;
}

// ─── A/B Test Results (D8 integration) ───────────────────────────────────────

export type ABTestStatus = 'draft' | 'running' | 'paused' | 'completed' | 'archived';

export interface ABTest {
  id: string;
  museumId: string;
  exhibitId: string;
  exhibitTitle: string;
  name: string;
  description: string;
  status: ABTestStatus;
  variantA: NarrationVariant;
  variantB: NarrationVariant;
  startDate: number;
  endDate?: number;
  sampleSize: number;
  winner?: 'A' | 'B' | 'inconclusive';
  statisticalSignificance: number;
  createdBy: string;
}

export interface NarrationVariant {
  id: string;
  label: string;
  narrationText: string;
  tone: ToneRegister;
  complexity: number;
  engagementScore: number;
  completionRate: number;
  avgDwellTimeS: number;
  sampleCount: number;
}

// ─── Narration Optimization (D8 + D13 integration) ──────────────────────────

export interface NarrationSuggestion {
  id: string;
  exhibitId: string;
  exhibitTitle: string;
  currentNarration: string;
  suggestedNarration: string;
  improvementType: 'clarity' | 'engagement' | 'emotional' | 'factual' | 'pacing';
  expectedLift: number; // percentage improvement
  confidence: number;
  reasoning: string;
  status: 'pending' | 'approved' | 'rejected' | 'applied';
  createdAt: number;
  reviewedBy?: string;
  reviewedAt?: number;
}

// ─── Voice Profile (D8 integration) ──────────────────────────────────────────

export type ToneRegister =
  | 'contemplative'
  | 'enthusiastic'
  | 'scholarly'
  | 'casual'
  | 'reverential'
  | 'playful';

export interface VoiceProfile {
  museumId: string;
  approvedTone: ToneRegister;
  maxEmotionalIntensity: number; // 0.0 – 1.0
  forbiddenTerms: string[];
  vocabularyLevel: 'elementary' | 'intermediate' | 'advanced' | 'expert';
  personalityTraits: string[];
  sampleNarrations: string[];
  lastUpdated: number;
  updatedBy: string;
}

// ─── Content Approval Workflow ───────────────────────────────────────────────

export type ContentStatus = 'draft' | 'pending_review' | 'approved' | 'rejected' | 'archived';

export interface ContentItem {
  id: string;
  museumId: string;
  exhibitId: string;
  exhibitTitle: string;
  type: 'narration' | 'question_response' | 'insight_summary';
  content: string;
  version: number;
  status: ContentStatus;
  isLocked: boolean; // HARD CONSTRAINT: approved content is locked
  createdBy: string;
  createdAt: number;
  reviewedBy?: string;
  reviewedAt?: number;
  rejectionReason?: string;
  previousVersionId?: string;
}

export interface ContentApprovalAction {
  contentId: string;
  action: 'approve' | 'reject' | 'request_changes';
  comment: string;
  reviewerId: string;
}

// ─── Museum Configuration ────────────────────────────────────────────────────

export interface MuseumConfig {
  museumId: string;
  name: string;
  timezone: string;
  defaultLanguage: string;
  supportedLanguages: string[];
  tourDefaults: {
    maxDurationMinutes: number;
    maxExhibits: number;
    defaultComplexity: number;
    defaultEmotionalIntensity: number;
  };
  privacySettings: {
    retentionDays: number;
    anonymizeAfterDays: number;
    allowCrossMuseumInsights: boolean;
  };
  integrations: {
    ticketingSystem?: string;
    posSystem?: string;
    crmSystem?: string;
  };
  lastUpdated: number;
  updatedBy: string;
}

// ─── API ─────────────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
  timestamp: number;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  page: number;
  pageSize: number;
  totalCount: number;
}

// ─── Dashboard State ────────────────────────────────────────────────────────

export interface DashboardState {
  selectedMuseumId: string | null;
  dateRange: { start: number; end: number };
  user: User | null;
  isLoading: boolean;
}
