// =============================================================================
// D14 Mobile Visitor App — Core Type System
// Integrates with D1–D13 backend intelligence engines
// =============================================================================

// ─── Museum & Exhibit ────────────────────────────────────────────────────────

export interface Museum {
  id: string;
  name: string;
  city: string;
  country: string;
  imageUrl: string;
  exhibitCount: number;
  averageTourMinutes: number;
  supportedLanguages: string[];
  isActive: boolean;
}

export interface Exhibit {
  id: string;
  museumId: string;
  title: string;
  artist: string;
  year: number;
  medium: string;
  period: string;
  room: string;
  imageUrl: string;
  audioUrl: string;
  offlineBundleUrl: string;
  provenanceConfidence: number;
  tags: string[];
}

export interface ExhibitMetadata {
  exhibitId: string;
  factCount: number;
  emotionalRegister: ToneRegister;
  complexity: number; // 0.0 – 1.0
  estimatedDurationS: number;
}

// ─── Tour ────────────────────────────────────────────────────────────────────

export type TourStatus = 'idle' | 'selecting' | 'active' | 'paused' | 'completed';

export interface TourSession {
  sessionId: string;
  museumId: string;
  visitorId: string; // anonymous hash
  startedAt: number; // epoch ms
  status: TourStatus;
  currentExhibitIndex: number;
  exhibits: Exhibit[];
  completedExhibitIds: string[];
  skippedExhibitIds: string[];
  totalDurationS: number;
  behavioralState: BehavioralState;
  personalization: PersonalizationProfile;
}

export type BehavioralState =
  | 'Focused'
  | 'Skimming'
  | 'Overloaded'
  | 'Curious'
  | 'Distracted';

export interface PersonalizationProfile {
  masteryLevel: number;       // 0.0 – 1.0 from D2
  curiosityScore: number;     // 0.0 – 1.0 from D3
  preferredComplexity: number; // 0.0 – 1.0
  emotionalSensitivity: number;
  abstractionTolerance: number;
  conceptsMastered: string[];
  preferredThemes: string[];
}

// ─── Audio ───────────────────────────────────────────────────────────────────

export type AudioPlaybackState =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'error'
  | 'completed';

export interface AudioTrack {
  exhibitId: string;
  uri: string;
  isOffline: boolean;
  durationS: number;
  ssml: string;
  pacingRate: number; // from D1
}

export interface AudioPlayerState {
  currentTrack: AudioTrack | null;
  playbackState: AudioPlaybackState;
  positionS: number;
  durationS: number;
  volume: number;
  isLockScreenActive: boolean;
}

// ─── Questions (D4 integration) ──────────────────────────────────────────────

export interface QuestionSubmission {
  questionHash: string;    // SHA-256 of raw text — raw text NEVER sent
  exhibitId: string;
  museumId: string;
  sessionId: string;
  timestamp: number;
  semanticClusterId?: string;
}

export interface QuestionResponse {
  questionHash: string;
  answer: string;
  confidence: number;
  sources: string[];
  streamComplete: boolean;
}

// ─── Insight Stream (D10 integration) ────────────────────────────────────────

export interface InsightEntry {
  id: string;
  exhibitId: string;
  museumId: string;
  text: string;           // anonymized reflection
  clusterId: string;
  badgeType: BadgeType;
  contributorHash: string; // anonymous
  timestamp: number;
  upvotes: number;
}

export type BadgeType =
  | 'first_insight'
  | 'deep_thinker'
  | 'connector'
  | 'frequent_visitor'
  | 'curiosity_spark'
  | 'none';

export interface CuriosityCluster {
  id: string;
  exhibitId: string;
  theme: string;
  questionCount: number;
  topQuestions: string[]; // anonymized summaries
  trendDirection: 'rising' | 'stable' | 'declining';
}

export interface Badge {
  type: BadgeType;
  label: string;
  description: string;
  earnedAt: number;
  icon: string;
}

// ─── Tone & Voice (D8 integration) ──────────────────────────────────────────

export type ToneRegister =
  | 'contemplative'
  | 'enthusiastic'
  | 'scholarly'
  | 'casual'
  | 'reverential'
  | 'playful';

export interface MuseumVoice {
  museumId: string;
  approvedTone: ToneRegister;
  maxEmotionalIntensity: number;
  forbiddenTerms: string[];
}

// ─── Accessibility ──────────────────────────────────────────────────────────

export interface AccessibilityPrefs {
  screenReaderEnabled: boolean;
  highContrastEnabled: boolean;
  captioningEnabled: boolean;
  reducedMotion: boolean;
  fontSize: 'small' | 'medium' | 'large' | 'xlarge';
  hapticFeedback: boolean;
}

// ─── App State ──────────────────────────────────────────────────────────────

export interface AppState {
  // Identity
  visitorHash: string;       // anonymous by default
  isIdentified: boolean;     // opt-in identity
  // Tour
  tourSession: TourSession | null;
  availableMuseums: Museum[];
  // Audio
  audioPlayer: AudioPlayerState;
  // Questions
  pendingQuestions: QuestionSubmission[];
  questionResponses: Map<string, QuestionResponse>;
  // Insights
  insightStream: InsightEntry[];
  badges: Badge[];
  curiosityClusters: CuriosityCluster[];
  // Accessibility
  accessibility: AccessibilityPrefs;
  // Connectivity
  isOnline: boolean;
  offlineExhibitIds: string[];
}

// ─── Navigation ─────────────────────────────────────────────────────────────

export type RootStackParamList = {
  Home: undefined;
  MuseumSelect: undefined;
  Tour: { museumId: string };
  Question: { exhibitId: string; museumId: string };
  InsightStream: { museumId: string };
  Settings: undefined;
};

// ─── API Response Envelopes ─────────────────────────────────────────────────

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
  hasMore: boolean;
}
