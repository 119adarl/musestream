/**
 * =============================================================================
 * PROFILE ADAPTER - Uses learning to personalize tours
 * =============================================================================
 */

import type {
  UserLearningProfile,
  ProfileAdaptation,
  TopicCategory,
  DepthLevel,
  ToneStyle,
  TopicInterest,
} from "./types";

// =============================================================================
// PROFILE ADAPTER
// =============================================================================

export class ProfileAdapter {
  private profile: UserLearningProfile;
  
  constructor(profile: UserLearningProfile) {
    this.profile = profile;
  }
  
  /**
   * Generate adaptations for a new tour
   */
  generateAdaptations(): ProfileAdaptation {
    return {
      guidePersonality: this.recommendGuidePersonality(),
      speakingRateMultiplier: this.calculateSpeakingRate(),
      depthLevel: this.recommendDepthLevel(),
      emphasizeTopics: this.getTopTopics(5),
      deEmphasizeTopics: this.getBottomTopics(3),
      narrationLengthModifier: this.calculateNarrationLength(),
      toneStyle: this.recommendTone(),
      personalizedHooks: this.generatePersonalizedHooks(),
    };
  }
  
  /**
   * Recommend guide personality based on tone preferences
   */
  private recommendGuidePersonality(): string {
    const toneToPersonality: Record<ToneStyle, string> = {
      warm: "warm-companion",
      professional: "professional-docent",
      playful: "energetic-friend",
      poetic: "storyteller",
      direct: "professional-docent",
      storytelling: "storyteller",
      contemplative: "warm-companion",
    };
    
    const topTone = this.profile.tonePreferences
      .sort((a, b) => b.score - a.score)[0];
    
    return topTone ? toneToPersonality[topTone.style] : "storyteller";
  }
  
  /**
   * Calculate speaking rate based on pace profile
   */
  private calculateSpeakingRate(): number {
    const pace = this.profile.paceProfile;
    
    // Base rate on exploration style
    let rate = 1.0;
    
    switch (pace.explorationStyle) {
      case "quick":
        rate = 1.1; // Slightly faster
        break;
      case "lingering":
        rate = 0.9; // Slightly slower
        break;
    }
    
    // Adjust for narration length preference
    if (pace.narrationLengthPreference === "shorter") {
      rate *= 1.05;
    } else if (pace.narrationLengthPreference === "longer") {
      rate *= 0.95;
    }
    
    // Check time of day pattern
    const hour = new Date().getHours();
    const pattern = pace.timeOfDayPatterns.find(
      p => hour >= p.hourRange.start && hour < p.hourRange.end && p.sampleSize >= 3
    );
    
    if (pattern) {
      // If they're usually faster at this time, match it
      rate *= pattern.paceModifier;
    }
    
    // Clamp to reasonable range
    return Math.max(0.8, Math.min(1.2, rate));
  }
  
  /**
   * Recommend depth level based on depth profile
   */
  private recommendDepthLevel(): DepthLevel {
    const depth = this.profile.depthProfile;
    
    // Low confidence = stick with default
    if (depth.confidence < 30) {
      return "moderate";
    }
    
    // Use learned preference
    return depth.preferredDepth;
  }
  
  /**
   * Get top N topics user is interested in
   */
  private getTopTopics(n: number): TopicCategory[] {
    return this.profile.topicInterests
      .filter(t => t.score >= 60) // Only positive interests
      .sort((a, b) => b.score - a.score)
      .slice(0, n)
      .map(t => t.topic);
  }
  
  /**
   * Get bottom N topics user is less interested in
   */
  private getBottomTopics(n: number): TopicCategory[] {
    return this.profile.topicInterests
      .filter(t => t.score < 40) // Only negative interests
      .sort((a, b) => a.score - b.score)
      .slice(0, n)
      .map(t => t.topic);
  }
  
  /**
   * Calculate narration length modifier
   */
  private calculateNarrationLength(): number {
    const pace = this.profile.paceProfile;
    const depth = this.profile.depthProfile;
    
    let modifier = 1.0;
    
    // Pace preference
    if (pace.narrationLengthPreference === "shorter") {
      modifier *= 0.8;
    } else if (pace.narrationLengthPreference === "longer") {
      modifier *= 1.2;
    }
    
    // Depth preference
    if (depth.preferredDepth === "surface") {
      modifier *= 0.85;
    } else if (depth.preferredDepth === "deep" || depth.preferredDepth === "scholar") {
      modifier *= 1.15;
    }
    
    // Skip behavior
    if (depth.skipsDetails) {
      modifier *= 0.9;
    }
    
    return Math.max(0.7, Math.min(1.3, modifier));
  }
  
  /**
   * Recommend tone style
   */
  private recommendTone(): ToneStyle {
    const topTone = this.profile.tonePreferences
      .filter(t => t.sampleSize >= 3) // Need enough data
      .sort((a, b) => b.score - a.score)[0];
    
    return topTone?.style || "storytelling";
  }
  
  /**
   * Generate personalized hooks based on interests
   */
  private generatePersonalizedHooks(): string[] {
    const hooks: string[] = [];
    const topTopics = this.getTopTopics(3);
    
    const topicHooks: Record<TopicCategory, string[]> = {
      technique: [
        "You seem to appreciate the craft—let me show you how this was made.",
        "Since you're interested in technique, watch the brushwork here.",
      ],
      biography: [
        "Given your interest in artists' lives, here's something about who made this.",
        "You appreciate the human story—here's what the artist was going through.",
      ],
      historical_context: [
        "You like understanding the times—here's what was happening when this was made.",
        "Given your interest in history, let me set the scene.",
      ],
      symbolism: [
        "You enjoy finding hidden meanings—look for the symbols here.",
        "Since you like decoding art, there's a message in this piece.",
      ],
      provenance: [
        "You're curious about journeys—this piece has quite a history.",
        "Given your interest in ownership, here's where this has been.",
      ],
      restoration: [
        "You appreciate conservation—there's an interesting restoration story here.",
        "Since you're interested in preservation, look at what's been restored.",
      ],
      materials: [
        "You're curious about materials—here's what this is actually made of.",
        "Given your interest in the physical, note the medium here.",
      ],
      comparison: [
        "You like connections—this relates to something else you've seen.",
        "Since you appreciate comparisons, think about how this differs.",
      ],
      contemporary_relevance: [
        "You connect art to today—here's why this still matters.",
        "Given your interest in relevance, consider what this says now.",
      ],
      personal_stories: [
        "You're drawn to human drama—there's a personal story here.",
        "Since you like the human element, here's the emotion behind this.",
      ],
      process: [
        "You're curious about process—imagine how this was created.",
        "Given your interest in how things are made, picture the artist at work.",
      ],
      controversy: [
        "You don't shy from controversy—there's debate about this piece.",
        "Since you appreciate complexity, here's where experts disagree.",
      ],
      mystery: [
        "You like unsolved questions—there's a mystery here.",
        "Given your curiosity about the unknown, consider what we don't know.",
      ],
      cultural_impact: [
        "You appreciate influence—this changed how people see art.",
        "Since you're interested in impact, here's what this started.",
      ],
      aesthetic: [
        "You appreciate beauty—take a moment to just look.",
        "Given your eye for aesthetics, notice the form and color.",
      ],
      philosophical: [
        "You like deeper meaning—there's a philosophical question here.",
        "Since you appreciate the profound, consider what this is really asking.",
      ],
    };
    
    for (const topic of topTopics) {
      const topicHookList = topicHooks[topic];
      if (topicHookList && topicHookList.length > 0) {
        hooks.push(topicHookList[Math.floor(Math.random() * topicHookList.length)]);
      }
    }
    
    return hooks;
  }
  
  /**
   * Check if user prefers a specific topic
   */
  prefersTopic(topic: TopicCategory): boolean {
    const interest = this.profile.topicInterests.find(t => t.topic === topic);
    return interest ? interest.score >= 60 : false;
  }
  
  /**
   * Check if user avoids a specific topic
   */
  avoidsTopic(topic: TopicCategory): boolean {
    const interest = this.profile.topicInterests.find(t => t.topic === topic);
    return interest ? interest.score < 40 : false;
  }
  
  /**
   * Get a topic-specific hook if user is interested
   */
  getTopicHook(topic: TopicCategory): string | null {
    if (!this.prefersTopic(topic)) return null;
    
    const hooks = this.generatePersonalizedHooks();
    return hooks.length > 0 ? hooks[0] : null;
  }
  
  /**
   * Should we offer deeper content?
   */
  shouldOfferDeeper(): boolean {
    return this.profile.depthProfile.asksForMore && 
           this.profile.depthProfile.confidence > 50;
  }
  
  /**
   * Should we shorten content?
   */
  shouldShorten(): boolean {
    return this.profile.depthProfile.skipsDetails &&
           this.profile.paceProfile.narrationLengthPreference === "shorter";
  }
}

// =============================================================================
// ADAPTATION HELPERS
// =============================================================================

/**
 * Get adaptation recommendation text
 */
export function describeAdaptations(adaptation: ProfileAdaptation): string[] {
  const descriptions: string[] = [];
  
  if (adaptation.emphasizeTopics.length > 0) {
    descriptions.push(`Emphasizing: ${adaptation.emphasizeTopics.join(", ")}`);
  }
  
  if (adaptation.speakingRateMultiplier < 0.95) {
    descriptions.push("Speaking at a more relaxed pace");
  } else if (adaptation.speakingRateMultiplier > 1.05) {
    descriptions.push("Speaking at a brisker pace");
  }
  
  if (adaptation.depthLevel === "deep" || adaptation.depthLevel === "scholar") {
    descriptions.push("Including more detail");
  } else if (adaptation.depthLevel === "surface") {
    descriptions.push("Keeping it concise");
  }
  
  if (adaptation.narrationLengthModifier < 0.9) {
    descriptions.push("Shorter narrations");
  } else if (adaptation.narrationLengthModifier > 1.1) {
    descriptions.push("More detailed narrations");
  }
  
  return descriptions;
}
