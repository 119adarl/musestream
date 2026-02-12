/**
 * =============================================================================
 * ACTION CATALOG — All retention actions available for delivery
 * =============================================================================
 *
 * Categories:
 *   RETURN_VISIT          Nudge to revisit the same museum
 *   RELATED_MUSEUM        Recommend a different museum
 *   SHARE_PROMPT          Encourage social sharing
 *   FAMILY_FOLLOWUP       Family/kids-oriented suggestions
 *   SCHOLARLY_FOLLOWUP    Deep-dive / academic content
 *   UPGRADE_NUDGE         Free→paid conversion prompt
 *   BOOKMARK_REMINDER     Resurface saved artworks
 *   SEASONAL_HIGHLIGHT    New exhibitions or timely content
 *   MILESTONE_CELEBRATION Tour count achievements
 *   WINBACK               Re-engage lapsed users
 *
 * Actions use {{variable}} templates resolved at delivery time.
 *
 * =============================================================================
 */

import type { RetentionAction } from "./retention-types";

// =============================================================================
// ACTION DEFINITIONS
// =============================================================================

export const ACTION_CATALOG: RetentionAction[] = [
  // ─── RETURN VISIT ────────────────────────────────────────────────────
  {
    id: "return-visit-same-museum",
    category: "return_visit",
    title: "There's more to explore at {{museumName}}",
    body: "You visited {{stopsVisited}} stops — but there are {{remainingHighlights}} more highlights waiting. Your next tour will pick up where you left off.",
    ctaText: "Plan your next visit",
    ctaLink: "/museum/{{museumId}}/tours",
    channels: ["push_notification", "email"],
    priority: "high",
    targetPersonas: ["explorer", "casual", "repeat"],
    minEngagement: "medium",
    maxDaysSinceLastTour: 30,
    minToursCompleted: 1,
    tags: ["core-retention", "return"],
  },
  {
    id: "return-visit-new-exhibition",
    category: "return_visit",
    title: "New at {{museumName}}: don't miss it",
    body: "A new exhibition just opened at {{museumName}}. Based on your interest in {{preferredCategory}}, you'll love this.",
    ctaText: "See what's new",
    ctaLink: "/museum/{{museumId}}/whats-new",
    channels: ["push_notification", "email"],
    priority: "medium",
    targetPersonas: ["explorer", "scholar", "repeat"],
    tags: ["seasonal", "return"],
  },

  // ─── RELATED MUSEUM ──────────────────────────────────────────────────
  {
    id: "related-museum-same-category",
    category: "related_museum",
    title: "If you loved {{lastMuseumName}}, try {{recommendedMuseumName}}",
    body: "Both are known for {{sharedCategory}}. {{recommendedMuseumName}} is a {{recommendedSize}} museum with {{recommendedHighlightCount}} must-see works.",
    ctaText: "Explore {{recommendedMuseumName}}",
    ctaLink: "/museum/{{recommendedMuseumId}}",
    channels: ["push_notification", "email", "in_app"],
    priority: "medium",
    targetPersonas: ["explorer", "casual", "scholar", "repeat"],
    minToursCompleted: 1,
    maxDaysSinceLastTour: 45,
    tags: ["cross-sell", "discovery"],
  },
  {
    id: "related-museum-nearby",
    category: "related_museum",
    title: "{{recommendedMuseumName}} is just a short trip away",
    body: "You've explored {{uniqueMuseumCount}} museums so far. {{recommendedMuseumName}} in {{recommendedCity}} would be a perfect next adventure.",
    ctaText: "Start planning",
    ctaLink: "/museum/{{recommendedMuseumId}}",
    channels: ["email", "in_app"],
    priority: "low",
    targetPersonas: ["explorer", "repeat", "social"],
    minToursCompleted: 2,
    tags: ["cross-sell", "geography"],
  },

  // ─── SHARE PROMPTS ───────────────────────────────────────────────────
  {
    id: "share-post-tour",
    category: "share_prompt",
    title: "Share your {{museumName}} experience",
    body: "Your tour through {{museumName}} was something special. Share a highlight with friends and let them discover it too.",
    ctaText: "Share now",
    ctaLink: "/tour/{{tourId}}/share",
    channels: ["in_app"],
    priority: "medium",
    targetPersonas: ["social", "explorer", "casual"],
    minEngagement: "high",
    maxDaysSinceLastTour: 3,
    tags: ["viral", "social"],
  },
  {
    id: "share-milestone",
    category: "share_prompt",
    title: "You've explored {{uniqueMuseumCount}} museums!",
    body: "That's impressive. Share your museum journey and inspire others to explore the world's great collections.",
    ctaText: "Share your journey",
    ctaLink: "/profile/achievements",
    channels: ["in_app", "push_notification"],
    priority: "low",
    targetPersonas: ["social", "explorer", "repeat"],
    minToursCompleted: 3,
    tags: ["viral", "milestone"],
  },

  // ─── FAMILY FOLLOW-UPS ───────────────────────────────────────────────
  {
    id: "family-kids-museum",
    category: "family_followup",
    title: "Your kids would love {{recommendedMuseumName}}",
    body: "Based on your family tours, {{recommendedMuseumName}} has interactive exhibits and kid-friendly guides perfect for ages {{ageRange}}.",
    ctaText: "Plan a family visit",
    ctaLink: "/museum/{{recommendedMuseumId}}?mode=family",
    channels: ["push_notification", "email"],
    priority: "medium",
    targetPersonas: ["family"],
    tags: ["family", "cross-sell"],
  },
  {
    id: "family-activity-pack",
    category: "family_followup",
    title: "Museum activity pack for your next visit",
    body: "We've prepared a scavenger hunt and quiz pack for {{museumName}} based on what your family enjoyed. Download it before your next visit.",
    ctaText: "Get the activity pack",
    ctaLink: "/museum/{{museumId}}/family-pack",
    channels: ["email"],
    priority: "low",
    targetPersonas: ["family"],
    minToursCompleted: 1,
    tags: ["family", "engagement"],
  },

  // ─── SCHOLARLY FOLLOW-UPS ────────────────────────────────────────────
  {
    id: "scholarly-deep-dive",
    category: "scholarly_followup",
    title: "Deep dive: {{topicName}}",
    body: "You asked {{questionCount}} questions about {{topicName}} during your tour. Here's a curated reading list and related works across our museums.",
    ctaText: "Explore further",
    ctaLink: "/topics/{{topicSlug}}",
    channels: ["email", "in_app"],
    priority: "medium",
    targetPersonas: ["scholar"],
    minEngagement: "high",
    maxDaysSinceLastTour: 14,
    tags: ["scholarly", "deepening"],
  },
  {
    id: "scholarly-curator-notes",
    category: "scholarly_followup",
    title: "Curator's notes on {{artworkTitle}}",
    body: "The work you bookmarked — {{artworkTitle}} by {{artistName}} — has curator insights and conservation notes you might find fascinating.",
    ctaText: "Read curator's notes",
    ctaLink: "/artwork/{{artworkId}}/curator-notes",
    channels: ["email"],
    priority: "low",
    targetPersonas: ["scholar"],
    tags: ["scholarly", "provenance"],
  },

  // ─── UPGRADE NUDGE ───────────────────────────────────────────────────
  {
    id: "upgrade-after-limit",
    category: "upgrade_nudge",
    title: "Unlock unlimited tours",
    body: "You've used your free tour this month. Upgrade to Plus for 10 tours/month, or Pro for unlimited tours with premium voices.",
    ctaText: "See plans",
    ctaLink: "/pricing",
    channels: ["in_app", "push_notification"],
    priority: "high",
    targetPersonas: ["explorer", "scholar", "repeat"],
    targetPlans: ["free"],
    minToursCompleted: 1,
    tags: ["monetization", "upgrade"],
  },
  {
    id: "upgrade-premium-voices",
    category: "upgrade_nudge",
    title: "Hear the difference with premium voices",
    body: "Your tours would come alive with ElevenLabs premium narration. Try Pro and hear the difference on your next visit.",
    ctaText: "Try Pro",
    ctaLink: "/pricing?highlight=pro",
    channels: ["in_app"],
    priority: "low",
    targetPersonas: ["explorer", "scholar"],
    targetPlans: ["free", "plus"],
    minToursCompleted: 2,
    tags: ["monetization", "upgrade"],
  },

  // ─── BOOKMARK REMINDERS ──────────────────────────────────────────────
  {
    id: "bookmark-reminder",
    category: "bookmark_reminder",
    title: "Remember {{artworkTitle}}?",
    body: "You bookmarked {{artworkTitle}} at {{museumName}}. Revisit it anytime or explore related works.",
    ctaText: "View your bookmarks",
    ctaLink: "/bookmarks",
    channels: ["push_notification", "in_app"],
    priority: "low",
    targetPersonas: ["scholar", "explorer", "casual"],
    maxDaysSinceLastTour: 30,
    tags: ["re-engagement", "personal"],
  },

  // ─── MILESTONE CELEBRATIONS ──────────────────────────────────────────
  {
    id: "milestone-5-tours",
    category: "milestone_celebration",
    title: "5 tours completed — you're a museum pro!",
    body: "You've completed 5 guided tours across {{uniqueMuseumCount}} museum(s). That's more than 95% of our visitors. Keep exploring!",
    ctaText: "See your stats",
    ctaLink: "/profile/stats",
    channels: ["in_app", "push_notification"],
    priority: "medium",
    targetPersonas: ["explorer", "repeat", "scholar", "casual", "social", "family"],
    minToursCompleted: 5,
    tags: ["milestone", "celebration"],
  },
  {
    id: "milestone-10-tours",
    category: "milestone_celebration",
    title: "10 tours! You're in the top 1%",
    body: "An incredible milestone — 10 tours across {{uniqueMuseumCount}} museums. You've spent {{totalHours}} hours discovering the world's finest art and history.",
    ctaText: "View your journey",
    ctaLink: "/profile/journey",
    channels: ["in_app", "push_notification", "email"],
    priority: "high",
    targetPersonas: ["explorer", "repeat", "scholar", "casual", "social", "family"],
    minToursCompleted: 10,
    tags: ["milestone", "celebration"],
  },

  // ─── WINBACK ─────────────────────────────────────────────────────────
  {
    id: "winback-gentle",
    category: "winback",
    title: "We miss you at MuseStream",
    body: "It's been a while! Since your last visit, we've added {{newMuseumCount}} new museums and improved our narration quality. Come see what's changed.",
    ctaText: "See what's new",
    ctaLink: "/whats-new",
    channels: ["email"],
    priority: "medium",
    targetPersonas: ["lapsed"],
    minDaysSinceSignup: 14,
    tags: ["winback", "re-engagement"],
  },
  {
    id: "winback-incentive",
    category: "winback",
    title: "A free premium tour, just for you",
    body: "We'd love you back. Here's a complimentary premium tour at any museum — no strings attached. Valid for 7 days.",
    ctaText: "Claim your free tour",
    ctaLink: "/winback/claim",
    channels: ["email", "push_notification"],
    priority: "high",
    targetPersonas: ["lapsed"],
    minDaysSinceSignup: 30,
    tags: ["winback", "incentive"],
  },

  // ─── SEASONAL HIGHLIGHTS ─────────────────────────────────────────────
  {
    id: "seasonal-new-exhibition",
    category: "seasonal_highlight",
    title: "New exhibition: {{exhibitionName}} at {{museumName}}",
    body: "A new exhibition just opened that matches your interests in {{preferredCategory}}. It runs for a limited time — don't miss it.",
    ctaText: "See the exhibition",
    ctaLink: "/museum/{{museumId}}/exhibitions",
    channels: ["push_notification", "email"],
    priority: "medium",
    targetPersonas: ["explorer", "scholar", "repeat", "casual"],
    minToursCompleted: 1,
    tags: ["seasonal", "exhibition"],
  },
  {
    id: "seasonal-weekend-pick",
    category: "seasonal_highlight",
    title: "This weekend: discover {{recommendedMuseumName}}",
    body: "Looking for weekend plans? {{recommendedMuseumName}} is perfect for a {{avgVisitHours}}-hour visit. Our audio guides make it effortless.",
    ctaText: "Plan your weekend",
    ctaLink: "/museum/{{recommendedMuseumId}}",
    channels: ["push_notification", "in_app"],
    priority: "low",
    targetPersonas: ["casual", "explorer", "family", "social"],
    tags: ["seasonal", "weekend"],
  },

  // ─── ADDITIONAL RETURN VISIT ─────────────────────────────────────────
  {
    id: "return-visit-unfinished-tour",
    category: "return_visit",
    title: "Your tour at {{museumName}} isn't finished yet",
    body: "You explored {{stopsVisited}} out of {{totalStops}} stops. Pick up where you left off — the best highlights are still ahead.",
    ctaText: "Continue your tour",
    ctaLink: "/tour/{{tourId}}/resume",
    channels: ["push_notification", "in_app"],
    priority: "high",
    targetPersonas: ["explorer", "casual", "scholar"],
    minEngagement: "medium",
    maxDaysSinceLastTour: 14,
    minToursCompleted: 1,
    tags: ["core-retention", "return", "re-engagement"],
  },
];

// =============================================================================
// CATALOG HELPERS
// =============================================================================

/** Get actions by category */
export function getActionsByCategory(category: RetentionAction["category"]): RetentionAction[] {
  return ACTION_CATALOG.filter((a) => a.category === category);
}

/** Get actions by tag */
export function getActionsByTag(tag: string): RetentionAction[] {
  return ACTION_CATALOG.filter((a) => a.tags.includes(tag));
}

/** Get action by ID */
export function getActionById(id: string): RetentionAction | undefined {
  return ACTION_CATALOG.find((a) => a.id === id);
}

/** Template resolver — replaces {{variable}} with values from context */
export function resolveTemplate(
  template: string,
  context: Record<string, string | number>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return key in context ? String(context[key]) : match;
  });
}
