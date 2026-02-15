/**
 * Tour Generation Types
 * Extracted from route.ts.
 */

import type { Language } from "../i18n/languages";
import type { SocialMode } from "../social-context";
import type { AudienceType, FamilyOptions, ExpertOptions, GroupOptions } from "../audience/types";
import type { VisitorInterest, EngagementStyle } from "../path-personalization";

export type TourVibe = "highlights" | "deep" | "chill";

export interface TourPreferences {
  duration?: number;
  vibe?: TourVibe;
  language?: Language;
  socialMode?: SocialMode;
  audienceType?: AudienceType;
  audienceOptions?: FamilyOptions | ExpertOptions | GroupOptions;
  isFirstTimer?: boolean;
  avoidJargon?: boolean;
  extraReassurance?: boolean;
  /** Use the new two-stage pipeline (planner + scriptwriter) */
  useTwoStage?: boolean;
  /** Force a specific theme for the tour */
  forceTheme?: string;
  /** Visitor's declared interests — affects WHICH galleries are visited */
  interests?: VisitorInterest[];
  /** Engagement style — affects stop depth, pass-by ratio, route shape */
  engagementStyle?: EngagementStyle;
}
