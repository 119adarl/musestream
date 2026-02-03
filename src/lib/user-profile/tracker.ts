/**
 * =============================================================================
 * ENGAGEMENT TRACKER - Learns from user behavior
 * =============================================================================
 */

import type {
  UserLearningProfile,
  EngagementSignal,
  EngagementEvent,
  TopicCategory,
  TopicInterest,
  DepthProfile,
  DepthLevel,
  TonePreference,
  ToneStyle,
  PaceProfile,
} from "./types";

// =============================================================================
// ENGAGEMENT TRACKER
// =============================================================================

export class EngagementTracker {
  private profile: UserLearningProfile;
  private pendingEvents: EngagementEvent[] = [];
  private stopStartTimes: Map<string, number> = new Map();
  
  constructor(profile: UserLearningProfile) {
    this.profile = profile;
  }
  
  /**
   * Record when user starts viewing a stop
   */
  startStop(stopId: string): void {
    this.stopStartTimes.set(stopId, Date.now());
  }
  
  /**
   * Record when user leaves a stop
   */
  endStop(stopId: string, topics: TopicCategory[]): void {
    const startTime = this.stopStartTimes.get(stopId);
    if (!startTime) return;
    
    const duration = (Date.now() - startTime) / 1000;
    this.stopStartTimes.delete(stopId);
    
    // Determine engagement signal based on duration
    let signal: EngagementSignal;
    if (duration < 15) {
      signal = "rushed";
    } else if (duration > 120) {
      signal = "lingered";
    } else {
      signal = "listened_fully";
    }
    
    this.recordEvent(signal, stopId, topics, { duration });
  }
  
  /**
   * Record an engagement event
   */
  recordEvent(
    signal: EngagementSignal,
    stopId: string,
    topics: TopicCategory[],
    metadata?: Record<string, unknown>
  ): void {
    const event: EngagementEvent = {
      signal,
      stopId,
      topics,
      timestamp: new Date(),
      metadata,
    };
    
    this.pendingEvents.push(event);
    this.updateProfileFromEvent(event);
  }
  
  /**
   * Record a question asked
   */
  recordQuestion(stopId: string, topics: TopicCategory[]): void {
    this.recordEvent("asked_question", stopId, topics);
  }
  
  /**
   * Record audio skipped
   */
  recordSkip(stopId: string, topics: TopicCategory[], percentPlayed: number): void {
    const signal = percentPlayed < 50 ? "skipped_early" : "listened_fully";
    this.recordEvent(signal, stopId, topics, { percentPlayed });
  }
  
  /**
   * Record replay request
   */
  recordReplay(stopId: string, topics: TopicCategory[]): void {
    this.recordEvent("replayed", stopId, topics);
  }
  
  /**
   * Record "tell me more" request
   */
  recordMoreRequested(stopId: string, topics: TopicCategory[]): void {
    this.recordEvent("requested_more", stopId, topics);
  }
  
  /**
   * Update profile based on event
   */
  private updateProfileFromEvent(event: EngagementEvent): void {
    // Update topic interests
    for (const topic of event.topics) {
      this.updateTopicInterest(topic, event);
    }
    
    // Update depth profile
    this.updateDepthProfile(event);
    
    // Update pace profile
    this.updatePaceProfile(event);
    
    // Update engagement history
    this.profile.engagementHistory.push(event);
    
    // Keep history bounded
    if (this.profile.engagementHistory.length > 1000) {
      this.profile.engagementHistory = this.profile.engagementHistory.slice(-500);
    }
    
    this.profile.updatedAt = new Date();
  }
  
  private updateTopicInterest(topic: TopicCategory, event: EngagementEvent): void {
    let interest = this.profile.topicInterests.find(t => t.topic === topic);
    
    if (!interest) {
      interest = {
        topic,
        score: 50, // Neutral start
        engagementCount: 0,
        avgTimeSpent: 0,
        questionsAsked: 0,
        lastEngagedAt: new Date(),
      };
      this.profile.topicInterests.push(interest);
    }
    
    // Update based on signal
    const scoreChange = this.getScoreChange(event.signal);
    interest.score = Math.max(0, Math.min(100, interest.score + scoreChange));
    interest.engagementCount++;
    interest.lastEngagedAt = new Date();
    
    if (event.signal === "asked_question") {
      interest.questionsAsked++;
    }
    
    if (event.metadata?.duration) {
      const newDuration = event.metadata.duration as number;
      interest.avgTimeSpent = (interest.avgTimeSpent * (interest.engagementCount - 1) + newDuration) 
        / interest.engagementCount;
    }
  }
  
  private getScoreChange(signal: EngagementSignal): number {
    const changes: Record<EngagementSignal, number> = {
      listened_fully: 3,
      skipped_early: -5,
      asked_question: 8,
      requested_more: 10,
      replayed: 5,
      lingered: 7,
      rushed: -3,
      took_photo: 4,
      paused_narration: 2,
      came_back: 6,
      shared: 8,
    };
    return changes[signal] || 0;
  }
  
  private updateDepthProfile(event: EngagementEvent): void {
    const depth = this.profile.depthProfile;
    
    if (event.signal === "requested_more") {
      depth.asksForMore = true;
      depth.confidence = Math.min(100, depth.confidence + 5);
      
      // Consider upgrading preferred depth
      if (depth.preferredDepth === "surface") {
        depth.preferredDepth = "moderate";
      } else if (depth.preferredDepth === "moderate" && depth.confidence > 70) {
        depth.preferredDepth = "deep";
      }
    }
    
    if (event.signal === "skipped_early") {
      depth.skipsDetails = true;
      depth.confidence = Math.min(100, depth.confidence + 3);
      
      // Consider lowering max tolerance
      if (depth.maxTolerance === "scholar") {
        depth.maxTolerance = "deep";
      } else if (depth.maxTolerance === "deep") {
        depth.maxTolerance = "moderate";
      }
    }
    
    if (event.signal === "lingered" || event.signal === "asked_question") {
      depth.confidence = Math.min(100, depth.confidence + 2);
    }
  }
  
  private updatePaceProfile(event: EngagementEvent): void {
    const pace = this.profile.paceProfile;
    const duration = event.metadata?.duration as number | undefined;
    
    if (duration) {
      // Update average seconds per stop
      const totalStops = this.profile.totalStopsVisited + 1;
      pace.avgSecondsPerStop = (pace.avgSecondsPerStop * this.profile.totalStopsVisited + duration) / totalStops;
      this.profile.totalStopsVisited = totalStops;
      
      // Determine exploration style
      if (pace.avgSecondsPerStop < 45) {
        pace.explorationStyle = "quick";
      } else if (pace.avgSecondsPerStop > 90) {
        pace.explorationStyle = "lingering";
      } else {
        pace.explorationStyle = "moderate";
      }
      
      // Update time of day patterns
      const hour = new Date().getHours();
      this.updateTimeOfDayPattern(hour, duration);
    }
    
    // Narration length preference
    if (event.signal === "skipped_early") {
      pace.narrationLengthPreference = "shorter";
    } else if (event.signal === "requested_more" || event.signal === "replayed") {
      pace.narrationLengthPreference = "longer";
    }
  }
  
  private updateTimeOfDayPattern(hour: number, duration: number): void {
    const pace = this.profile.paceProfile;
    
    // Find or create pattern for this time range
    const rangeStart = Math.floor(hour / 4) * 4; // 4-hour blocks
    const rangeEnd = rangeStart + 4;
    
    let pattern = pace.timeOfDayPatterns.find(
      p => p.hourRange.start === rangeStart && p.hourRange.end === rangeEnd
    );
    
    if (!pattern) {
      pattern = {
        hourRange: { start: rangeStart, end: rangeEnd },
        paceModifier: 1.0,
        sampleSize: 0,
      };
      pace.timeOfDayPatterns.push(pattern);
    }
    
    // Calculate pace modifier based on duration vs average
    const avgDuration = pace.avgSecondsPerStop || 60;
    const thisPace = duration / avgDuration;
    
    // Moving average
    pattern.paceModifier = (pattern.paceModifier * pattern.sampleSize + thisPace) / (pattern.sampleSize + 1);
    pattern.sampleSize++;
  }
  
  /**
   * Get the current profile
   */
  getProfile(): UserLearningProfile {
    return this.profile;
  }
  
  /**
   * Get pending events (for sync)
   */
  getPendingEvents(): EngagementEvent[] {
    return [...this.pendingEvents];
  }
  
  /**
   * Clear pending events (after sync)
   */
  clearPendingEvents(): void {
    this.pendingEvents = [];
  }
}

// =============================================================================
// CREATE DEFAULT PROFILE
// =============================================================================

export function createDefaultProfile(userId: string): UserLearningProfile {
  return {
    userId,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    
    topicInterests: [],
    
    depthProfile: {
      preferredDepth: "moderate",
      maxTolerance: "deep",
      asksForMore: false,
      skipsDetails: false,
      confidence: 0,
    },
    
    tonePreferences: [
      { style: "storytelling", score: 50, sampleSize: 0 },
      { style: "warm", score: 50, sampleSize: 0 },
    ],
    
    paceProfile: {
      avgSecondsPerStop: 60,
      walkingSpeedFactor: 1.0,
      narrationLengthPreference: "normal",
      explorationStyle: "moderate",
      timeOfDayPatterns: [],
    },
    
    engagementHistory: [],
    totalTours: 0,
    totalStopsVisited: 0,
    totalTimeSpentMinutes: 0,
    
    museumPreferences: [],
    
    recommendedGuidePersonality: "storyteller",
    recommendedStartingDepth: "moderate",
    recommendedPaceMultiplier: 1.0,
    
    learningEnabled: true,
    dataRetentionDays: 365,
  };
}
