/**
 * =============================================================================
 * i18n FRAMEWORK TEST SUITE
 * =============================================================================
 *
 * Run: npx vitest run tests/i18n-framework.test.ts
 * =============================================================================
 */

import {
  // Locale Pipeline
  LOCALE_REGISTRY, UI_PIPELINE_STAGES, CONTENT_PIPELINE_STAGES,
  getLocalesByTier, getRTLLocales, getTTSLocales, isLocaleSupported,
  getLocale, resolveLocale, getUIPipelineForTier, getContentPipelineForTier,
  estimateLocalizationEffort,
  // Narrative Policies
  NARRATIVE_POLICIES, getNarrativePolicy, getCulturalPolicies, getLinguisticRules,
  getToneForAudience, estimateLocalizedLength, getLocalesWithSensitivity,
  usesRhetoricalQuestions,
  // BiDi & Typography
  BIDI_RULES, RTL_MIRROR_RULES, FONT_FALLBACK_CHAINS, TEXT_EXPANSION_RULES,
  BIDI_TEST_CASES, getFontChain, getExpansionRule, estimateExpandedLength,
  isRTL, getLogicalProperty, getPreloadFonts, generateFontCSS, validateBiDiMarkers,
  // Translation QA
  AUTOMATED_QA_CHECKS, GLOSSARY, REVIEW_WORKFLOW,
  runCheck, extractPlaceholders, runAllChecks, getChecksBySeverity,
  getAutoFixableChecks, getGlossaryTranslation, getReviewStages, estimateReviewTime,
  // Market Content
  MARKET_PROFILES, ONBOARDING_FLOWS, HELP_ARTICLES,
  getMarketProfile, getOnboardingFlow, getHelpArticles, getHelpByCategory,
  hasLocalizedOnboarding, getMarketLocales,
  // Quality Parity
  QUALITY_METRICS, QUALITY_DASHBOARDS,
  computeParityStatus, computeMetricScore, buildLocaleScorecard,
  getMetric, getMetricsByFrequency, getDashboard,
  // Launch Playbooks
  LAUNCH_PLAYBOOKS, getPlaybook, getPlaybooksByPriority, getCurrentPhase,
  getHighRisks, getTotalExpansionEffort, checkPhaseReadiness,
} from "../src/lib/i18n-framework";
import { describe, it, expect } from "vitest";

describe("I18n Framework", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST RUNNER
// =============================================================================

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string): void {
  if (condition) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// =============================================================================
// 1. LOCALE PIPELINE
// =============================================================================

console.log("\n━━━ 1. LOCALE PIPELINE ━━━\n");

assert(LOCALE_REGISTRY.length >= 12, `At least 12 locales registered (got ${LOCALE_REGISTRY.length})`);

// Tier distribution
const t1 = getLocalesByTier("T1");
const t2 = getLocalesByTier("T2");
const t3 = getLocalesByTier("T3");
assert(t1.length >= 3, `At least 3 T1 locales (got ${t1.length})`);
assert(t2.length >= 4, `At least 4 T2 locales (got ${t2.length})`);
assert(t3.length >= 2, `At least 2 T3 locales (got ${t3.length})`);

// RTL locales
const rtl = getRTLLocales();
assert(rtl.length >= 2, `At least 2 RTL locales (got ${rtl.length})`);
assert(rtl.some((l) => l.code === "he"), "Hebrew is RTL");
assert(rtl.some((l) => l.code === "ar"), "Arabic is RTL");

// TTS availability
const ttsLocales = getTTSLocales();
assert(ttsLocales.length >= 10, `At least 10 locales have TTS (got ${ttsLocales.length})`);

// Locale lookup
assert(isLocaleSupported("en"), "English is supported");
assert(isLocaleSupported("ja"), "Japanese is supported");
assert(!isLocaleSupported("xx"), "xx is not supported");

const en = getLocale("en");
assert(en?.tier === "T1", "English is T1");
assert(en?.uiStatus === "production_ready", "English UI is production ready");

// Locale resolution
const resolved = resolveLocale("fr-FR,fr;q=0.9,en;q=0.8");
assert(resolved.code === "fr", `Resolves fr-FR to fr (got ${resolved.code})`);

const fallback = resolveLocale("xx,yy");
assert(fallback.code === "en", `Unknown locale falls back to English (got ${fallback.code})`);

const ptResolve = resolveLocale("pt,en");
assert(ptResolve.code === "pt-BR", `pt resolves to pt-BR (got ${ptResolve.code})`);

// Pipeline stages
assert(UI_PIPELINE_STAGES.length >= 5, `At least 5 UI pipeline stages (got ${UI_PIPELINE_STAGES.length})`);
assert(CONTENT_PIPELINE_STAGES.length >= 5, `At least 5 content pipeline stages (got ${CONTENT_PIPELINE_STAGES.length})`);

const t1UiPipeline = getUIPipelineForTier("T1");
const t3UiPipeline = getUIPipelineForTier("T3");
assert(t1UiPipeline.length > t3UiPipeline.length, "T1 has more UI pipeline stages than T3");

const t1ContentPipeline = getContentPipelineForTier("T1");
const t3ContentPipeline = getContentPipelineForTier("T3");
assert(t1ContentPipeline.length > 0, "T1 has content pipeline stages");
assert(t3ContentPipeline.length === 0, "T3 has no content pipeline stages");

// Effort estimation
const effort = estimateLocalizationEffort("T1");
assert(effort.uiHours > 0, "T1 UI effort > 0 hours");
assert(effort.contentHoursPerTour > 0, "T1 content effort > 0 hours per tour");
assert(effort.totalUiStages >= 5, "T1 has all UI stages");

// =============================================================================
// 2. NARRATIVE POLICIES
// =============================================================================

console.log("\n━━━ 2. NARRATIVE POLICIES ━━━\n");

assert(NARRATIVE_POLICIES.length >= 5, `At least 5 narrative policies (got ${NARRATIVE_POLICIES.length})`);

// English policy
const enPolicy = getNarrativePolicy("en")!;
assert(enPolicy !== undefined, "English narrative policy exists");
assert(enPolicy.formality === "neutral", `English formality is neutral (got ${enPolicy.formality})`);
assert(enPolicy.rhetoricalQuestions, "English uses rhetorical questions");
assert(enPolicy.humor === "light", `English humor is light (got ${enPolicy.humor})`);

// French policy
const frPolicy = getNarrativePolicy("fr")!;
assert(frPolicy.formality === "formal", `French formality is formal (got ${frPolicy.formality})`);
assert(frPolicy.addressForm === "vous", "French uses 'vous'");
assert(!frPolicy.rhetoricalQuestions, "French doesn't use rhetorical questions");

// Japanese policy
const jaPolicy = getNarrativePolicy("ja")!;
assert(jaPolicy.formality === "very_formal", `Japanese formality is very_formal (got ${jaPolicy.formality})`);
assert(jaPolicy.humor === "none", "Japanese has no humor in museum context");
assert(jaPolicy.pacing === "slow", "Japanese pacing is slow");

// Spanish policy
const esPolicy = getNarrativePolicy("es")!;
assert(esPolicy.addressForm === "usted", "Spanish uses 'usted'");
assert(esPolicy.lengthMultiplier > 1.0, `Spanish expands vs English (${esPolicy.lengthMultiplier})`);

// Tone by audience
assert(getToneForAudience("en", "family") === "playful", "English family tone is playful");
assert(getToneForAudience("ja", "adult") === "reverent", "Japanese adult tone is reverent");
assert(getToneForAudience("en", "expert") === "scholarly", "English expert tone is scholarly");

// Localized length estimation
const enLength = estimateLocalizedLength(100, "en");
assert(enLength.estimatedWords === 100, "English 100 words → 100 words");

const frLength = estimateLocalizedLength(100, "fr");
assert(frLength.estimatedWords === 120, `French 100 English words → 120 (got ${frLength.estimatedWords})`);
assert(frLength.estimatedDurationSec > enLength.estimatedDurationSec, "French narration takes longer than English");

const jaLength = estimateLocalizedLength(100, "ja");
assert(jaLength.estimatedWords < 100, `Japanese contracts (got ${jaLength.estimatedWords})`);

// Cultural policies
const enCultural = getCulturalPolicies("en");
assert(enCultural.length >= 2, `English has cultural policies (got ${enCultural.length})`);

const heCultural = getCulturalPolicies("he");
assert(heCultural.length >= 3, `Hebrew has >= 3 cultural policies (got ${heCultural.length})`);
assert(heCultural.some((p) => p.topic.includes("Holocaust")), "Hebrew has Holocaust/Shoah policy");

// Cross-locale sensitivity search
const religiousSensitivity = getLocalesWithSensitivity("religious");
assert(religiousSensitivity.length >= 2, `At least 2 locales have religious sensitivity (got ${religiousSensitivity.length})`);

// Linguistic rules
const frRules = getLinguisticRules("fr");
assert(frRules.length >= 2, `French has >= 2 linguistic rules (got ${frRules.length})`);
assert(frRules.some((r) => r.rule.includes("vous")), "French has vous consistency rule");

// =============================================================================
// 3. BIDI & TYPOGRAPHY
// =============================================================================

console.log("\n━━━ 3. BIDI & TYPOGRAPHY ━━━\n");

// BiDi rules
assert(BIDI_RULES.length >= 5, `At least 5 BiDi rules (got ${BIDI_RULES.length})`);
assert(BIDI_RULES.some((r) => r.id === "logical_properties"), "Logical properties rule exists");
assert(BIDI_RULES.some((r) => r.id === "icon_mirroring"), "Icon mirroring rule exists");

// RTL mirror rules
assert(RTL_MIRROR_RULES.length >= 10, `At least 10 RTL mirror rules (got ${RTL_MIRROR_RULES.length})`);
const marginLeft = getLogicalProperty("margin-left");
assert(marginLeft !== undefined, "margin-left has a logical mapping");

// Font fallback chains
assert(FONT_FALLBACK_CHAINS.length >= 8, `At least 8 font chains (got ${FONT_FALLBACK_CHAINS.length})`);

const arabicFont = getFontChain("arabic");
assert(arabicFont !== undefined, "Arabic font chain exists");
assert(arabicFont!.lineHeight >= 1.7, `Arabic line height >= 1.7 (got ${arabicFont!.lineHeight})`);

const cjkFont = getFontChain("cjk");
assert(cjkFont !== undefined, "CJK font chain exists");
assert(!cjkFont!.preload, "CJK fonts are NOT preloaded (too large)");

const preloadFonts = getPreloadFonts();
assert(preloadFonts.length >= 2, `At least 2 fonts preloaded (got ${preloadFonts.length})`);

// Text expansion
assert(TEXT_EXPANSION_RULES.length >= 10, `At least 10 expansion rules (got ${TEXT_EXPANSION_RULES.length})`);

const deExpansion = getExpansionRule("de");
assert(deExpansion?.expansionFactor === 1.25, `German expands 25% (got ${deExpansion?.expansionFactor})`);

const jaExpansion = getExpansionRule("ja");
assert(jaExpansion!.expansionFactor < 1.0, `Japanese contracts (${jaExpansion?.expansionFactor})`);

const expanded = estimateExpandedLength(100, "fr");
assert(expanded === 120, `100 English chars → 120 French (got ${expanded})`);

// RTL detection
assert(isRTL("he"), "Hebrew is RTL");
assert(isRTL("ar"), "Arabic is RTL");
assert(!isRTL("en"), "English is not RTL");
assert(!isRTL("ja"), "Japanese is not RTL");

// BiDi marker validation
const validRTL = validateBiDiMarkers("טקסט פשוט", "he");
assert(validRTL.valid, "Pure Hebrew text is valid without markers");

const invalidRTL = validateBiDiMarkers("בקרו באתר https://musestream.app", "he");
assert(!invalidRTL.valid, "Hebrew with URL needs BiDi markers");
assert(invalidRTL.issues.length > 0, "Issues flagged for URL in RTL text");

// CSS generation
const css = generateFontCSS(["arabic", "hebrew"]);
assert(css.includes("Noto Sans Arabic"), "Arabic CSS includes Noto Sans Arabic");
assert(css.includes("Noto Sans Hebrew"), "Hebrew CSS includes Noto Sans Hebrew");

// BiDi test cases
assert(BIDI_TEST_CASES.length >= 4, `At least 4 BiDi test cases (got ${BIDI_TEST_CASES.length})`);

// =============================================================================
// 4. TRANSLATION QA
// =============================================================================

console.log("\n━━━ 4. TRANSLATION QA ━━━\n");

// Automated checks
assert(AUTOMATED_QA_CHECKS.length >= 14, `At least 14 automated checks (got ${AUTOMATED_QA_CHECKS.length})`);

const blockers = getChecksBySeverity("blocker");
assert(blockers.length >= 4, `At least 4 blocker checks (got ${blockers.length})`);

const autoFixable = getAutoFixableChecks();
assert(autoFixable.length >= 4, `At least 4 auto-fixable checks (got ${autoFixable.length})`);

// Placeholder extraction
const placeholders1 = extractPlaceholders("Found {count} match{plural}");
assert(placeholders1.length === 2, `2 placeholders extracted (got ${placeholders1.length})`);
assert(placeholders1.includes("{count}"), "Extracted {count}");

const noPlaceholders = extractPlaceholders("Hello world");
assert(noPlaceholders.length === 0, "No placeholders in plain text");

// Run checks
const phCheck = AUTOMATED_QA_CHECKS.find((c) => c.id === "placeholder_match")!;
const phPass = runCheck(phCheck, "Found {count} items", "Encontrados {count} elementos", "es", "test.key");
assert(phPass.passed, "Placeholder check passes when placeholders match");

const phFail = runCheck(phCheck, "Found {count} items", "Encontrados elementos", "es", "test.key");
assert(!phFail.passed, "Placeholder check fails when placeholder missing");

// Untranslated string detection
const untranslatedCheck = AUTOMATED_QA_CHECKS.find((c) => c.id === "untranslated_strings")!;
const translated = runCheck(untranslatedCheck, "Start Tour", "Iniciar Recorrido", "es", "start.startTour");
assert(translated.passed, "Translated string passes untranslated check");

const untranslated = runCheck(untranslatedCheck, "Start Tour", "Start Tour", "es", "start.startTour");
assert(!untranslated.passed, "Identical-to-English string flagged as untranslated");

// DNT exception
const dntCheck = runCheck(untranslatedCheck, "MuseStream", "MuseStream", "es", "brand.name");
assert(dntCheck.passed, "DNT brand name passes untranslated check even when identical");

// Trailing space check
const trailingCheck = AUTOMATED_QA_CHECKS.find((c) => c.id === "trailing_space")!;
const cleanText = runCheck(trailingCheck, "Hello", "Hola", "es", "test");
assert(cleanText.passed, "Clean text passes trailing space check");

const spaceyText = runCheck(trailingCheck, "Hello", " Hola ", "es", "test");
assert(!spaceyText.passed, "Text with spaces fails trailing space check");

// Run all checks at once
const allResults = runAllChecks("Found {count} items", "Encontrados {count} elementos", "es", "test.key", "ui");
assert(allResults.length >= 5, `Multiple checks run at once (got ${allResults.length})`);

// Glossary
assert(GLOSSARY.length >= 5, `At least 5 glossary terms (got ${GLOSSARY.length})`);

const tourTranslation = getGlossaryTranslation("tour", "es");
assert(tourTranslation === "recorrido", `Spanish 'tour' = 'recorrido' (got ${tourTranslation})`);

const brandTranslation = getGlossaryTranslation("MuseStream", "es");
assert(brandTranslation === "MuseStream", "MuseStream brand is DNT (not translated)");

const unknown = getGlossaryTranslation("nonexistent", "es");
assert(unknown === undefined, "Unknown glossary term returns undefined");

// Review workflow
assert(REVIEW_WORKFLOW.length >= 5, `At least 5 review stages (got ${REVIEW_WORKFLOW.length})`);

const uiReview = getReviewStages("ui");
const contentReview = getReviewStages("content");
assert(contentReview.length > uiReview.length, "Content pipeline has more review stages than UI");

const uiTime = estimateReviewTime("ui");
const contentTime = estimateReviewTime("content");
assert(contentTime > uiTime, `Content review takes longer (${contentTime}h) than UI (${uiTime}h)`);

// =============================================================================
// 5. MARKET CONTENT
// =============================================================================

console.log("\n━━━ 5. MARKET CONTENT ━━━\n");

// Market profiles
assert(MARKET_PROFILES.length >= 5, `At least 5 market profiles (got ${MARKET_PROFILES.length})`);

const frMarket = getMarketProfile("fr");
assert(frMarket !== undefined, "French market profile exists");
assert(frMarket!.keyMuseums.includes("Louvre"), "Louvre is a key French museum");
assert(frMarket!.currency === "EUR", "French currency is EUR");

const jaMarket = getMarketProfile("ja");
assert(jaMarket !== undefined, "Japanese market profile exists");
assert(jaMarket!.avgVisitDurationMin >= 150, `Japanese avg visit >= 150 min (got ${jaMarket!.avgVisitDurationMin})`);

// Market locales
const marketLocales = getMarketLocales();
assert(marketLocales.length >= 5, `At least 5 market locales (got ${marketLocales.length})`);

// Onboarding flows
assert(ONBOARDING_FLOWS.length >= 3, `At least 3 onboarding flows (got ${ONBOARDING_FLOWS.length})`);

const jaOnboarding = getOnboardingFlow("ja");
assert(jaOnboarding.screenCount === 4, `Japanese onboarding has 4 screens (got ${jaOnboarding.screenCount})`);
assert(jaOnboarding.askLanguagePreference, "Japanese onboarding asks for language");

const frOnboarding = getOnboardingFlow("fr");
assert(frOnboarding.screens.length >= 3, "French onboarding has >= 3 screens");

// Fallback to English
const deOnboarding = getOnboardingFlow("de"); // No German onboarding defined
assert(deOnboarding.locale === "en", "German falls back to English onboarding");

assert(hasLocalizedOnboarding("ja"), "Japanese has localized onboarding");
assert(!hasLocalizedOnboarding("de"), "German does not have localized onboarding");

// Help articles
assert(HELP_ARTICLES.length >= 5, `At least 5 help articles (got ${HELP_ARTICLES.length})`);

const frHelp = getHelpArticles("fr");
assert(frHelp.length >= 2, `French has help articles (got ${frHelp.length})`);

const jaHelp = getHelpArticles("ja");
assert(jaHelp.length >= 1, "Japanese has help articles");

// Fallback for missing locale
const deHelp = getHelpArticles("de");
assert(deHelp.length > 0, "German falls back to English help articles");
assert(deHelp[0].locale === "en", "Fallback help articles are English");

const troubleshooting = getHelpByCategory("en", "troubleshooting");
assert(troubleshooting.length >= 1, "English has troubleshooting articles");

// =============================================================================
// 6. LOCALE QUALITY PARITY
// =============================================================================

console.log("\n━━━ 6. LOCALE QUALITY PARITY ━━━\n");

// Metrics
assert(QUALITY_METRICS.length >= 7, `At least 7 quality metrics (got ${QUALITY_METRICS.length})`);

const completionMetric = getMetric("tour_completion_rate")!;
assert(completionMetric.englishBaseline === 72, `English completion baseline is 72% (got ${completionMetric.englishBaseline})`);
assert(completionMetric.parityThreshold < completionMetric.englishBaseline, "Parity threshold is below baseline");

// Metric frequency
const dailyMetrics = getMetricsByFrequency("daily");
assert(dailyMetrics.length >= 2, `At least 2 daily metrics (got ${dailyMetrics.length})`);

const perReleaseMetrics = getMetricsByFrequency("per_release");
assert(perReleaseMetrics.length >= 2, `At least 2 per-release metrics (got ${perReleaseMetrics.length})`);

// Parity status computation
const atParity = computeParityStatus(70, completionMetric);
assert(atParity === "near_parity" || atParity === "at_parity", `70% completion near parity (got ${atParity})`);

const belowParity = computeParityStatus(50, completionMetric);
assert(belowParity === "below_parity", `50% completion below parity (got ${belowParity})`);

const critical = computeParityStatus(30, completionMetric);
assert(critical === "critical", `30% completion is critical (got ${critical})`);

// Inverted metrics (higher = worse)
const qaMetric = getMetric("qa_issue_rate")!;
const goodQA = computeParityStatus(1, qaMetric);
assert(goodQA === "at_parity", `1 issue/1000 tours is at parity (got ${goodQA})`);

const badQA = computeParityStatus(12, qaMetric);
assert(badQA === "critical", `12 issues/1000 tours is critical (got ${badQA})`);

// Metric score computation
const score = computeMetricScore("tour_completion_rate", 65);
assert(score !== undefined, "Score computed successfully");
assert(score!.parityPct > 80, `65% completion → >80% parity (got ${score!.parityPct})`);

// Scorecard
const scorecard = buildLocaleScorecard("fr", "French", "2026-W07", {
  tour_completion_rate: 65,
  user_satisfaction: 4.0,
  qa_issue_rate: 3,
  ui_translation_coverage: 98,
});
assert(scorecard.locale === "fr", "Scorecard for French");
assert(scorecard.metrics.length === 4, `4 metrics in scorecard (got ${scorecard.metrics.length})`);
assert(scorecard.parityScore > 0, `Parity score is positive (got ${scorecard.parityScore})`);

// Dashboards
assert(QUALITY_DASHBOARDS.length >= 3, `At least 3 dashboards (got ${QUALITY_DASHBOARDS.length})`);

const i18nDashboard = getDashboard("i18n_team");
assert(i18nDashboard !== undefined, "i18n team dashboard exists");
assert(i18nDashboard!.metrics.length >= 6, `i18n dashboard has >= 6 metrics (got ${i18nDashboard!.metrics.length})`);
assert(i18nDashboard!.alerts.length >= 2, `i18n dashboard has >= 2 alerts (got ${i18nDashboard!.alerts.length})`);

const execDashboard = getDashboard("executive");
assert(execDashboard !== undefined, "Executive dashboard exists");
assert(execDashboard!.metrics.length < i18nDashboard!.metrics.length, "Exec dashboard is simpler than i18n");

// =============================================================================
// 7. LAUNCH PLAYBOOKS
// =============================================================================

console.log("\n━━━ 7. LAUNCH PLAYBOOKS ━━━\n");

assert(LAUNCH_PLAYBOOKS.length >= 5, `At least 5 launch playbooks (got ${LAUNCH_PLAYBOOKS.length})`);

// Priority order
const byPriority = getPlaybooksByPriority();
assert(byPriority[0].locale === "fr", `Highest priority is French (got ${byPriority[0].locale})`);
assert(byPriority[0].priority < byPriority[byPriority.length - 1].priority, "Sorted by ascending priority");

// French playbook
const frPlaybook = getPlaybook("fr")!;
assert(frPlaybook !== undefined, "French playbook exists");
assert(frPlaybook.phases.length === 4, `4 phases (got ${frPlaybook.phases.length})`);
assert(frPlaybook.gaCriteria.length >= 5, `At least 5 GA criteria (got ${frPlaybook.gaCriteria.length})`);
assert(frPlaybook.rollbackCriteria.length >= 3, `At least 3 rollback criteria (got ${frPlaybook.rollbackCriteria.length})`);

// Phase progression: traffic increases
const trafficProgression = frPlaybook.phases.map((p) => p.trafficPct);
for (let i = 1; i < trafficProgression.length; i++) {
  assert(
    trafficProgression[i] >= trafficProgression[i - 1],
    `Traffic increases phase over phase (${trafficProgression[i - 1]}% → ${trafficProgression[i]}%)`,
  );
}

// Arabic playbook (most complex — RTL + cultural sensitivity)
const arPlaybook = getPlaybook("ar")!;
assert(arPlaybook !== undefined, "Arabic playbook exists");
assert(arPlaybook.totalEffortWeeks >= 10, `Arabic takes >= 10 weeks (got ${arPlaybook.totalEffortWeeks})`);
assert(arPlaybook.risks.length >= 3, `Arabic has >= 3 risks (got ${arPlaybook.risks.length})`);

// Current phase detection
const softLaunchPhase = getCurrentPhase("fr", 5);
assert(softLaunchPhase?.phase === "soft_launch", `5% traffic → soft_launch (got ${softLaunchPhase?.phase})`);

const betaPhase = getCurrentPhase("fr", 25);
assert(betaPhase?.phase === "beta", `25% traffic → beta (got ${betaPhase?.phase})`);

const gaPhase = getCurrentPhase("fr", 100);
assert(gaPhase?.phase === "general_availability", `100% traffic → GA (got ${gaPhase?.phase})`);

// High risks
const highRisks = getHighRisks();
assert(highRisks.length >= 5, `At least 5 high-impact/likelihood risks (got ${highRisks.length})`);

// Total effort
const effort2 = getTotalExpansionEffort();
assert(effort2.totalWeeks >= 30, `Total expansion >= 30 person-weeks (got ${effort2.totalWeeks})`);
assert(Object.keys(effort2.byLocale).length === LAUNCH_PLAYBOOKS.length, "Effort broken down by locale");

// Phase readiness
const allPass = checkPhaseReadiness("fr", "soft_launch", {
  "UI completion > 98%": true,
  "No blocker QA issues": true,
  "User satisfaction >= 3.5/5": true,
});
assert(allPass.ready, "All quality gates passed → ready for next phase");

const someFail = checkPhaseReadiness("fr", "soft_launch", {
  "UI completion > 98%": true,
  "No blocker QA issues": false,
  "User satisfaction >= 3.5/5": true,
});
assert(!someFail.ready, "Failed quality gate → not ready");
assert(someFail.failedGates.length === 1, `1 failed gate (got ${someFail.failedGates.length})`);

// All playbooks have phases, GA criteria, and rollback criteria
for (const pb of LAUNCH_PLAYBOOKS) {
  assert(pb.phases.length >= 3, `${pb.localeName} has >= 3 phases`);
  assert(pb.gaCriteria.length >= 4, `${pb.localeName} has >= 4 GA criteria`);
  assert(pb.rollbackCriteria.length >= 3, `${pb.localeName} has >= 3 rollback criteria`);
  assert(pb.risks.length >= 1, `${pb.localeName} has documented risks`);
}

// =============================================================================
// RESULTS
// =============================================================================

console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log(`  RESULTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

if (failed > 0) {
}


    expect(failed).toBe(0);
  });
});
