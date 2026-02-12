/**
 * =============================================================================
 * SENTIMENT ANALYSIS ENGINE
 * =============================================================================
 *
 * NLP-based sentiment analysis on competitor app reviews.
 * Extracts pain points, praises, and recurring themes.
 *
 * Approach:
 * 1. Keyword-based topic detection (fast, no external API needed)
 * 2. Rule-based sentiment scoring (handles museum domain vocabulary)
 * 3. Optional: OpenAI / Anthropic API for deeper analysis
 *
 * The keyword approach covers ~80% of actionable insights.
 * The LLM path is used for monthly deep-dive reports.
 * =============================================================================
 */

import type {
  AppReview,
  ReviewSentiment,
  SentimentLabel,
  SentimentTopic,
  SentimentSummary,
  CompetitorId,
} from "./types";

// =============================================================================
// TOPIC DEFINITIONS (museum domain)
// =============================================================================

interface TopicPattern {
  topic: string;
  keywords: string[];
  /** Words that flip sentiment for this topic */
  negators: string[];
}

const TOPIC_PATTERNS: TopicPattern[] = [
  {
    topic: "audio_quality",
    keywords: ["audio", "sound", "narration", "voice", "robotic", "tinny", "distorted", "speaker", "volume", "tts"],
    negators: ["poor", "bad", "terrible", "awful", "robotic", "garbled"],
  },
  {
    topic: "offline_support",
    keywords: ["offline", "wifi", "connection", "download", "no signal", "reception", "cellular", "airplane mode"],
    negators: ["no offline", "needs wifi", "requires internet", "can't download"],
  },
  {
    topic: "content_quality",
    keywords: ["content", "information", "narration", "story", "stories", "educational", "informative", "interesting", "boring"],
    negators: ["boring", "shallow", "repetitive", "generic", "lacking"],
  },
  {
    topic: "museum_coverage",
    keywords: ["museum", "gallery", "exhibit", "collection", "available", "selection", "limited", "few museums"],
    negators: ["limited", "few", "missing", "not available", "no museums"],
  },
  {
    topic: "navigation_wayfinding",
    keywords: ["navigation", "map", "directions", "wayfinding", "lost", "find", "gps", "location", "beacon"],
    negators: ["lost", "confusing", "inaccurate", "wrong directions"],
  },
  {
    topic: "battery_performance",
    keywords: ["battery", "drain", "performance", "slow", "lag", "crash", "freeze", "memory", "overheating"],
    negators: ["drain", "slow", "crash", "freeze", "lag", "overheating"],
  },
  {
    topic: "pricing_value",
    keywords: ["price", "cost", "expensive", "subscription", "free", "pay", "worth", "value", "premium"],
    negators: ["expensive", "overpriced", "not worth", "ripoff"],
  },
  {
    topic: "ease_of_use",
    keywords: ["easy", "intuitive", "simple", "confusing", "complicated", "user friendly", "ux", "interface", "design"],
    negators: ["confusing", "complicated", "hard to use", "unintuitive"],
  },
  {
    topic: "accessibility",
    keywords: ["accessibility", "accessible", "blind", "deaf", "wheelchair", "captions", "subtitle", "font size", "contrast"],
    negators: ["not accessible", "no captions", "small text"],
  },
  {
    topic: "family_kids",
    keywords: ["kids", "children", "family", "child", "daughter", "son", "young", "interactive"],
    negators: ["not for kids", "too complicated for children"],
  },
  {
    topic: "personalization",
    keywords: ["personali", "recommend", "prefer", "custom", "tailored", "adaptive", "interest"],
    negators: ["generic", "one-size", "not personalized"],
  },
  {
    topic: "multilingual",
    keywords: ["language", "translation", "translate", "multilingual", "spanish", "french", "german", "chinese", "japanese"],
    negators: ["poor translation", "missing language", "bad translation"],
  },
];

// =============================================================================
// SENTIMENT SCORING
// =============================================================================

const POSITIVE_WORDS = new Set([
  "love", "great", "amazing", "excellent", "wonderful", "fantastic", "perfect",
  "beautiful", "helpful", "easy", "best", "awesome", "brilliant", "superb",
  "recommended", "enjoy", "impressed", "informative", "engaging", "fun",
]);

const NEGATIVE_WORDS = new Set([
  "hate", "terrible", "awful", "horrible", "worst", "useless", "broken",
  "frustrating", "disappointing", "annoying", "crash", "bug", "slow",
  "confusing", "waste", "poor", "bad", "ugly", "boring", "overpriced",
]);

const NEGATION_WORDS = new Set([
  "not", "no", "never", "don't", "doesn't", "didn't", "won't", "can't",
  "couldn't", "shouldn't", "wouldn't", "isn't", "aren't", "wasn't",
]);

/** Score sentiment for a single review */
export function analyzeReviewSentiment(review: AppReview): ReviewSentiment {
  const text = `${review.title} ${review.body}`.toLowerCase();
  const words = text.split(/\W+/).filter(Boolean);

  // Count positive and negative signals
  let positiveScore = 0;
  let negativeScore = 0;
  let prevWord = "";

  for (const word of words) {
    const isNegated = NEGATION_WORDS.has(prevWord);

    if (POSITIVE_WORDS.has(word)) {
      if (isNegated) negativeScore += 1;
      else positiveScore += 1;
    }

    if (NEGATIVE_WORDS.has(word)) {
      if (isNegated) positiveScore += 0.5;
      else negativeScore += 1;
    }

    prevWord = word;
  }

  // Star rating is a strong signal
  if (review.rating >= 4) positiveScore += 2;
  if (review.rating <= 2) negativeScore += 2;

  // Determine label
  let label: SentimentLabel;
  if (positiveScore > negativeScore + 1) label = "positive";
  else if (negativeScore > positiveScore + 1) label = "negative";
  else if (positiveScore > 0 && negativeScore > 0) label = "mixed";
  else label = "neutral";

  // Topic detection
  const topics: SentimentTopic[] = [];
  for (const pattern of TOPIC_PATTERNS) {
    const mentioned = pattern.keywords.some((kw) => text.includes(kw));
    if (mentioned) {
      const isNegative = pattern.negators.some((neg) => text.includes(neg));
      topics.push({
        topic: pattern.topic,
        sentiment: isNegative ? "negative" : label === "negative" ? "negative" : "positive",
        mentionCount: 1,
        quotes: [review.body.slice(0, 100)],
      });
    }
  }

  // Key phrases (simple extraction)
  const keyPhrases: string[] = [];
  const phrases = text.match(/[^.!?]+[.!?]+/g) || [text];
  for (const phrase of phrases.slice(0, 3)) {
    const trimmed = phrase.trim();
    if (trimmed.length > 15 && trimmed.length < 150) {
      keyPhrases.push(trimmed);
    }
  }

  const total = positiveScore + negativeScore || 1;
  const confidence = Math.min(Math.abs(positiveScore - negativeScore) / total, 1);

  return { label, confidence, topics, keyPhrases };
}

// =============================================================================
// AGGREGATION
// =============================================================================

/** Aggregate sentiment across multiple reviews for a competitor */
export function aggregateSentiment(
  competitorId: CompetitorId,
  reviews: AppReview[],
  period: string
): SentimentSummary {
  const sentimentBreakdown: Record<SentimentLabel, number> = {
    positive: 0,
    negative: 0,
    neutral: 0,
    mixed: 0,
  };

  const topicMap = new Map<string, SentimentTopic>();

  for (const review of reviews) {
    const sentiment = analyzeReviewSentiment(review);
    review.sentiment = sentiment;
    sentimentBreakdown[sentiment.label]++;

    for (const topic of sentiment.topics) {
      const existing = topicMap.get(topic.topic);
      if (existing) {
        existing.mentionCount += 1;
        if (topic.sentiment === "negative") existing.sentiment = "negative";
        if (topic.quotes[0]) existing.quotes.push(topic.quotes[0]);
      } else {
        topicMap.set(topic.topic, { ...topic });
      }
    }
  }

  const allTopics = Array.from(topicMap.values());
  const painPoints = allTopics
    .filter((t) => t.sentiment === "negative")
    .sort((a, b) => b.mentionCount - a.mentionCount);

  const praises = allTopics
    .filter((t) => t.sentiment === "positive")
    .sort((a, b) => b.mentionCount - a.mentionCount);

  // Estimate NPS from rating distribution
  const promoters = reviews.filter((r) => r.rating >= 4).length;
  const detractors = reviews.filter((r) => r.rating <= 2).length;
  const total = reviews.length || 1;
  const estimatedNPS = Math.round(((promoters - detractors) / total) * 100);

  return {
    competitorId,
    period,
    totalReviews: reviews.length,
    sentimentBreakdown,
    painPoints: painPoints.slice(0, 10),
    praises: praises.slice(0, 10),
    estimatedNPS,
    trend: "stable", // Would compare with previous period
  };
}
