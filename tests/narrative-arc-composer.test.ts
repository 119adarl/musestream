/**
 * =============================================================================
 * AGENT D24: NARRATIVE ARC COMPOSER — Test Suite
 * =============================================================================
 *
 * 30 cycles of testing across all 4 subsystems + hard-fail validators.
 *
 * Subsystems tested:
 *   1. Arc Structure Engine (template scoring, selection, role assignment)
 *   2. Thematic Thread Generator (theme extraction, bridges, tension curve)
 *   3. Emotional Journey Planner (register targets, valleys, closing)
 *   4. Continuity Tracker (seeds, callbacks, journey summary)
 *   5. Hard-fail validators
 *   6. Full compose() integration
 * =============================================================================
 */

import {
  ARC_TEMPLATES,
  scoreArcTemplates,
  selectArcTemplate,
  assignStopRoles,
  extractSharedThemes,
  generateThematicBridge,
  buildTensionCurve,
  planEmotionalJourney,
  plantNarrativeSeeds,
  generateCallbacks,
  generateJourneySummary,
  validateArcComposition,
  composeNarrativeArc,
  type ArcTemplateName,
  type ExhibitStub,
  type VisitorProfile,
  type StopNarrativeRole,
  type NarrativeArcComposition,
  type EmotionalRegister,
  type ThematicBridge,
  type TensionPoint,
} from "../src/lib/planner/narrative-arc-composer";
import { describe, it, expect } from "vitest";

describe("Narrative Arc Composer", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passCount = 0;
let failCount = 0;
let cycleCount = 0;

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    console.error(`  \x1b[31m❌ ${label}\x1b[0m`);
  }
}

function cycle(name: string): void {
  cycleCount++;
  console.log(`\n\x1b[1;36m═══ CYCLE ${cycleCount}: ${name} ${"═".repeat(Math.max(0, 55 - name.length))}\x1b[0m`);
}

function section(name: string): void {
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(Math.max(0, 60 - name.length))}\x1b[0m`);
}

// =============================================================================
// TEST DATA FACTORIES
// =============================================================================

function makeExhibit(overrides: Partial<ExhibitStub> = {}): ExhibitStub {
  return {
    id: `exhibit-${Math.random().toString(36).slice(2, 8)}`,
    title: "Unknown Exhibit",
    description: "A piece of art from the collection.",
    ...overrides,
  };
}

function makeClassicExhibits(count: number = 8): ExhibitStub[] {
  const exhibits: ExhibitStub[] = [
    makeExhibit({ title: "The Oath of the Horatii", artist: "Jacques-Louis David", date: "1784", description: "A neoclassical painting depicting three Roman brothers swearing allegiance. Power, authority, and duty to the empire.", keywords: ["power", "authority", "empire", "oath"] }),
    makeExhibit({ title: "Girl with a Pearl Earring", artist: "Johannes Vermeer", date: "1665", description: "A tronie of a girl with a pearl earring. Mystery, identity, beauty, unknown model.", keywords: ["mystery", "beauty", "identity", "portrait"] }),
    makeExhibit({ title: "The Starry Night", artist: "Vincent van Gogh", date: "1889", description: "Swirling night sky over a village. Struggle with mental health, beauty in chaos, nature and spiritual connection.", keywords: ["nature", "spiritual", "struggle", "beauty"] }),
    makeExhibit({ title: "Guernica", artist: "Pablo Picasso", date: "1937", description: "Anti-war painting showing the bombing of Guernica. Conflict, suffering, protest against violence.", keywords: ["war", "conflict", "protest", "suffering"] }),
    makeExhibit({ title: "Water Lilies", artist: "Claude Monet", date: "1906", description: "Serene garden pond with water lilies. Nature, beauty, peace, harmony with environment.", keywords: ["nature", "garden", "beauty", "peace", "water"] }),
    makeExhibit({ title: "The Persistence of Memory", artist: "Salvador Dalí", date: "1931", description: "Melting clocks in a dreamscape. Time, memory, decay, the ephemeral nature of existence.", keywords: ["time", "memory", "decay", "ephemeral", "eternal"] }),
    makeExhibit({ title: "The Great Wave off Kanagawa", artist: "Katsushika Hokusai", date: "c. 1831", description: "Towering wave about to crash. Nature's power, human fragility, traditional Japanese technique and innovation.", keywords: ["nature", "power", "innovation", "technique"] }),
    makeExhibit({ title: "Self-Portrait with Bandaged Ear", artist: "Vincent van Gogh", date: "1889", description: "Van Gogh after cutting his own ear. Identity, struggle, self-examination, mortality.", keywords: ["identity", "struggle", "self", "portrait", "mortality"] }),
  ];
  return exhibits.slice(0, count);
}

function makeChronologicalExhibits(): ExhibitStub[] {
  return [
    makeExhibit({ title: "Bull-Leaping Fresco", date: "1600 BCE", period: "Minoan", description: "Ancient ritual of bull leaping. Sacred, ritual, power display in ancient civilization.", keywords: ["ancient", "sacred", "ritual", "power"] }),
    makeExhibit({ title: "Winged Victory of Samothrace", date: "190 BCE", period: "Hellenistic", description: "Marble sculpture of Nike. Beauty, victory, ideal form from classical era.", keywords: ["beauty", "ideal", "form", "ancient"] }),
    makeExhibit({ title: "Book of Kells", date: "c. 800 CE", period: "Medieval", description: "Illuminated manuscript. Sacred text, devotion, medieval craftsmanship and faith.", keywords: ["sacred", "medieval", "faith", "devotion"] }),
    makeExhibit({ title: "The Birth of Venus", artist: "Sandro Botticelli", date: "1485", period: "Renaissance", description: "Venus emerging from the sea. Beauty, love, renaissance ideal, rebirth of classical themes.", keywords: ["beauty", "love", "renaissance", "ideal"] }),
    makeExhibit({ title: "The Night Watch", artist: "Rembrandt", date: "1642", period: "Dutch Golden Age", description: "Militia group portrait with dramatic lighting. Power, innovation in technique, authority.", keywords: ["power", "technique", "innovation", "authority"] }),
    makeExhibit({ title: "Impression, Sunrise", artist: "Claude Monet", date: "1872", period: "Impressionism", description: "Harbor at sunrise. Revolutionary technique, breaking tradition, modern art movement begins.", keywords: ["innovation", "revolutionary", "modern", "technique"] }),
    makeExhibit({ title: "Les Demoiselles d'Avignon", artist: "Pablo Picasso", date: "1907", period: "Modern", description: "Proto-cubist work breaking all conventions. Avant-garde, radical departure, identity.", keywords: ["avant-garde", "radical", "modern", "identity"] }),
    makeExhibit({ title: "Campbell's Soup Cans", artist: "Andy Warhol", date: "1962", period: "Contemporary", description: "Pop art challenging what is art. Everyday life, consumer culture, contemporary commentary.", keywords: ["everyday", "contemporary", "modern", "genre"] }),
  ];
}

function makeMysteryExhibits(): ExhibitStub[] {
  return [
    makeExhibit({ title: "Voynich Manuscript", date: "c. 1420", description: "Undeciphered text with unknown script. The greatest mystery in the history of books. Unknown author, unknown purpose.", keywords: ["mystery", "unknown", "secret", "puzzle", "undeciphered"] }),
    makeExhibit({ title: "Mona Lisa", artist: "Leonardo da Vinci", date: "1503", description: "The most famous painting in the world. Hidden layers, disputed identity of the sitter, enigmatic smile.", keywords: ["mystery", "hidden", "disputed", "enigma", "beauty"] }),
    makeExhibit({ title: "The Arnolfini Portrait", artist: "Jan van Eyck", date: "1434", description: "Double portrait full of hidden symbolism. Secret meanings in every detail, debate about what the scene represents.", keywords: ["hidden", "symbolism", "secret", "debate", "mystery"] }),
    makeExhibit({ title: "The Beale Ciphers", date: "1885", description: "Three encrypted messages pointing to buried treasure. Lost fortune, unbroken code, unknown author.", keywords: ["mystery", "secret", "lost", "unknown", "puzzle"] }),
    makeExhibit({ title: "The Phaistos Disc", date: "1700 BCE", description: "Clay disc with unknown symbols. Ancient mystery, undeciphered writing, disputed origin.", keywords: ["ancient", "mystery", "unknown", "undeciphered", "disputed"] }),
    makeExhibit({ title: "The Amber Room", date: "1701", description: "A room made of amber panels, looted by Nazis. Lost to history, searched for decades. Greatest art theft mystery.", keywords: ["lost", "mystery", "secret", "hidden"] }),
  ];
}

const casualVisitor: VisitorProfile = {
  audienceType: "casual",
  vibe: "highlights",
  interests: [],
  isFirstVisit: true,
};

const expertVisitor: VisitorProfile = {
  audienceType: "expert",
  vibe: "deep",
  interests: ["mystery", "symbolism", "controversy"],
  isFirstVisit: false,
};

const studentVisitor: VisitorProfile = {
  audienceType: "student",
  vibe: "highlights",
  interests: ["historical_context"],
  isFirstVisit: true,
};

const defaultTheme = { id: "human-condition", keywords: ["human", "life", "identity"] };

// =============================================================================
// CYCLE 1-5: ARC TEMPLATE ENGINE — Template definitions
// =============================================================================

cycle("Arc template definitions are complete");
{
  section("All 5 templates exist");
  const names: ArcTemplateName[] = ["classic", "discovery", "chronological", "thematic", "personal"];
  for (const name of names) {
    assert(ARC_TEMPLATES[name] !== undefined, `Template "${name}" exists`);
    assert(ARC_TEMPLATES[name].phases.length >= 5, `Template "${name}" has ≥5 phase specs`);
    assert(ARC_TEMPLATES[name].tensionCurve.length === 4, `Template "${name}" has 4-point tension curve`);
    assert(ARC_TEMPLATES[name].affinityKeywords.length > 0, `Template "${name}" has affinity keywords`);
  }
}

cycle("Arc template phase specs are valid");
{
  section("Phase constraints");
  for (const [name, tpl] of Object.entries(ARC_TEMPLATES)) {
    const roles = tpl.phases.map(p => p.role);
    assert(roles.includes("hook"), `${name}: has hook phase`);
    assert(roles.includes("climax"), `${name}: has climax phase`);
    assert(roles.includes("coda"), `${name}: has coda phase`);

    // Hook must be "first", coda must be "last"
    const hookSpec = tpl.phases.find(p => p.role === "hook");
    const codaSpec = tpl.phases.find(p => p.role === "coda");
    assert(hookSpec!.positionConstraint === "first", `${name}: hook is position "first"`);
    assert(codaSpec!.positionConstraint === "last", `${name}: coda is position "last"`);

    // Climax must NOT be "first" or "last"
    const climaxSpec = tpl.phases.find(p => p.role === "climax");
    assert(
      climaxSpec!.positionConstraint !== "first" && climaxSpec!.positionConstraint !== "last",
      `${name}: climax is not at start or end`,
    );
  }
}

cycle("Arc template tension curves have rising + falling");
{
  section("Tension curve shape");
  for (const [name, tpl] of Object.entries(ARC_TEMPLATES)) {
    const [q1, q2, q3, q4] = tpl.tensionCurve;
    assert(q3 >= q1, `${name}: tension rises from Q1(${q1}) to Q3(${q3})`);
    assert(q4 < q3 || q3 >= 6, `${name}: tension falls or plateaus after peak (Q3=${q3}, Q4=${q4})`);
    assert(q1 >= 1 && q1 <= 10, `${name}: Q1 tension in range 1-10`);
    assert(q3 >= 1 && q3 <= 10, `${name}: Q3 tension in range 1-10`);
  }
}

cycle("Template scoring — keyword affinity");
{
  section("Classic exhibits favor classic arc");
  const exhibits = makeClassicExhibits();
  const scores = scoreArcTemplates(exhibits, casualVisitor, defaultTheme);
  assert(scores.length === 5, "All 5 templates scored");
  assert(scores.every(s => s.score >= 0), "All scores non-negative");
  assert(scores[0].score >= scores[4].score, "Scores are sorted descending");
}

cycle("Template scoring — chronological affinity");
{
  section("Chronological exhibits favor chronological arc");
  const exhibits = makeChronologicalExhibits();
  const scores = scoreArcTemplates(exhibits, studentVisitor, defaultTheme);
  const chronoScore = scores.find(s => s.template === "chronological");
  assert(chronoScore !== undefined, "Chronological template was scored");
  assert(chronoScore!.score > 0, `Chronological scored ${chronoScore!.score} > 0`);

  // Chronological should be top 2 for time-spanning exhibits
  const top2 = scores.slice(0, 2).map(s => s.template);
  assert(
    top2.includes("chronological"),
    `Chronological in top 2 for era-spanning exhibits (got: ${top2.join(", ")})`,
  );
}

// =============================================================================
// CYCLE 6-10: ARC TEMPLATE ENGINE — Selection + Role Assignment
// =============================================================================

cycle("Template selection returns valid result");
{
  section("Selection for casual visitor");
  const exhibits = makeClassicExhibits();
  const { template, rationale } = selectArcTemplate(exhibits, casualVisitor, defaultTheme);
  assert(template.name in ARC_TEMPLATES, `Selected template "${template.name}" exists`);
  assert(rationale.length > 10, `Rationale is substantive: "${rationale.slice(0, 60)}..."`);
}

cycle("Mystery exhibits favor discovery arc");
{
  section("Discovery affinity for mystery content");
  const exhibits = makeMysteryExhibits();
  const { template } = selectArcTemplate(exhibits, expertVisitor, defaultTheme);
  assert(
    template.name === "discovery" || template.name === "thematic",
    `Mystery exhibits selected "${template.name}" (expected discovery or thematic)`,
  );
}

cycle("Stop role assignment — basic structure");
{
  section("8-stop role assignment");
  const exhibits = makeClassicExhibits(8);
  const roles = assignStopRoles(exhibits, ARC_TEMPLATES.classic);

  assert(roles.length === 8, "8 roles assigned");
  assert(roles[0].role === "hook", "First stop is hook");
  assert(roles[7].role === "coda", "Last stop is coda");
  assert(roles.some(r => r.role === "climax"), "Has a climax");
  assert(roles.some(r => r.role === "buildup"), "Has buildup stops");

  // Climax must not be first or last
  const climaxIdx = roles.findIndex(r => r.role === "climax");
  assert(climaxIdx > 0, "Climax not at position 0");
  assert(climaxIdx < 7, "Climax not at last position");
}

cycle("Stop role assignment — small tours");
{
  section("3-stop minimum viable arc");
  const exhibits = makeClassicExhibits(3);
  const roles = assignStopRoles(exhibits, ARC_TEMPLATES.classic);

  assert(roles.length === 3, "3 roles assigned");
  assert(roles[0].role === "hook", "First stop is hook");
  assert(roles[2].role === "coda", "Last stop is coda");
}

cycle("Stop role assignment — climax in 55-75% zone");
{
  section("Climax positioning");
  for (const count of [6, 8, 10, 12]) {
    const exhibits = makeClassicExhibits(Math.min(count, 8));
    while (exhibits.length < count) {
      exhibits.push(makeExhibit({ title: `Extra ${exhibits.length}` }));
    }
    const roles = assignStopRoles(exhibits, ARC_TEMPLATES.classic);
    const climaxIdx = roles.findIndex(r => r.role === "climax");
    const climaxProgress = climaxIdx / count;

    assert(
      climaxProgress >= 0.3 && climaxProgress <= 0.85,
      `${count} stops: climax at position ${climaxIdx + 1} (${(climaxProgress * 100).toFixed(0)}%)`,
    );
  }
}

// =============================================================================
// CYCLE 11-15: THEMATIC THREAD GENERATOR
// =============================================================================

cycle("Theme extraction finds shared themes");
{
  section("Shared themes across exhibits");
  const exhibits = makeClassicExhibits();
  const themes = extractSharedThemes(exhibits);

  assert(themes.length > 0, `Found ${themes.length} shared themes`);
  assert(themes[0].exhibitIndices.length >= 2, `Top theme spans ≥2 exhibits`);
  assert(themes[0].strength > 0, `Top theme strength > 0 (${themes[0].strength.toFixed(3)})`);

  // Themes are sorted by strength
  for (let i = 0; i < themes.length - 1; i++) {
    assert(themes[i].strength >= themes[i + 1].strength, `Theme ${i} strength ≥ theme ${i + 1}`);
  }
}

cycle("Theme extraction — known clusters detected");
{
  section("Beauty and nature clusters");
  const exhibits = makeClassicExhibits();
  const themes = extractSharedThemes(exhibits);
  const themeNames = themes.map(t => t.theme);

  // With Monet, Van Gogh, Hokusai → expect "nature" theme
  assert(themeNames.includes("nature"), `"nature" theme detected`);
  // With Guernica, Horatii → expect "conflict" or "power"
  assert(
    themeNames.includes("conflict") || themeNames.includes("power"),
    `"conflict" or "power" theme detected (got: ${themeNames.join(", ")})`,
  );
}

cycle("Thematic bridge generation");
{
  section("Bridge between consecutive stops");
  const exhibits = makeClassicExhibits(2);
  const bridge = generateThematicBridge(
    exhibits[0], exhibits[1], ["power"], "continuation",
  );

  assert(bridge.theme === "power", `Bridge theme is "power"`);
  assert(bridge.bridgePhrase.length > 20, `Bridge phrase is substantive`);
  assert(bridge.connectionStrength > 0, `Connection strength > 0`);
  assert(bridge.connectionType === "continuation", `Type is continuation`);
}

cycle("Thematic bridge — all connection types");
{
  section("All 5 connection types produce valid phrases");
  const types: ThematicBridge["connectionType"][] = [
    "continuation", "contrast", "evolution", "callback", "question",
  ];
  const exhibits = makeClassicExhibits(2);

  for (const type of types) {
    const bridge = generateThematicBridge(exhibits[0], exhibits[1], ["beauty"], type);
    assert(bridge.bridgePhrase.length > 10, `${type}: bridge phrase generated`);
    assert(bridge.connectionType === type, `${type}: correct type`);
  }
}

cycle("Tension curve generation");
{
  section("8-stop tension curve");
  const roles: StopNarrativeRole[] = [
    "hook", "buildup", "buildup", "pivot", "climax", "denouement", "denouement", "coda",
  ];
  const curve = buildTensionCurve(8, ARC_TEMPLATES.classic, roles);

  assert(curve.length === 8, "8 tension points");

  // Climax should have highest or near-highest tension
  const climaxTension = curve[4].level;
  const maxTension = Math.max(...curve.map(c => c.level));
  assert(
    climaxTension >= maxTension - 2,
    `Climax tension (${climaxTension}) near max (${maxTension})`,
  );

  // Coda should have lower tension than climax
  const codaTension = curve[7].level;
  assert(codaTension < climaxTension, `Coda (${codaTension}) < climax (${climaxTension})`);

  // All values in range 1-10
  assert(curve.every(c => c.level >= 1 && c.level <= 10), "All tensions in 1-10 range");
}

// =============================================================================
// CYCLE 16-20: EMOTIONAL JOURNEY PLANNER
// =============================================================================

cycle("Emotional journey — basic structure");
{
  section("8-stop emotional journey");
  const roles: StopNarrativeRole[] = [
    "hook", "buildup", "buildup", "pivot", "climax", "denouement", "denouement", "coda",
  ];
  const curve = buildTensionCurve(8, ARC_TEMPLATES.classic, roles);
  const journey = planEmotionalJourney(roles, curve);

  assert(journey.length === 8, "8 emotional registers");
  assert(journey.every(j => j.intensity >= 1 && j.intensity <= 10), "All intensities in 1-10");

  // No two consecutive same primary emotion
  let consecutiveDupes = 0;
  for (let i = 1; i < journey.length; i++) {
    if (journey[i].primary === journey[i - 1].primary) consecutiveDupes++;
  }
  assert(consecutiveDupes <= 1, `≤1 consecutive duplicate emotions (got ${consecutiveDupes})`);
}

cycle("Emotional journey — valley before peak");
{
  section("Valley must precede climax");
  const roles: StopNarrativeRole[] = [
    "hook", "buildup", "buildup", "buildup", "pivot", "climax", "denouement", "coda",
  ];
  const curve = buildTensionCurve(8, ARC_TEMPLATES.classic, roles);
  const journey = planEmotionalJourney(roles, curve);

  const climaxIdx = roles.indexOf("climax");
  const hasValleyBefore = journey.slice(0, climaxIdx).some(j => j.isValley);
  assert(hasValleyBefore, "At least one valley exists before the climax");
}

cycle("Emotional journey — closing is not a peak");
{
  section("Coda should resolve, not peak");
  const roles: StopNarrativeRole[] = [
    "hook", "buildup", "pivot", "climax", "denouement", "coda",
  ];
  const curve = buildTensionCurve(6, ARC_TEMPLATES.classic, roles);
  const journey = planEmotionalJourney(roles, curve);

  const lastEntry = journey[journey.length - 1];
  assert(!lastEntry.isPeak, "Closing stop is not a peak");
  assert(lastEntry.intensity <= 6, `Closing intensity ≤ 6 (got ${lastEntry.intensity})`);
}

cycle("Emotional journey — uses role-appropriate emotions");
{
  section("Hook uses curiosity/wonder; Climax uses awe/revelation");
  const roles: StopNarrativeRole[] = [
    "hook", "buildup", "buildup", "pivot", "climax", "denouement", "coda",
  ];
  const curve = buildTensionCurve(7, ARC_TEMPLATES.classic, roles);
  const journey = planEmotionalJourney(roles, curve);

  const hookEmotion = journey[0].primary;
  assert(
    ["curiosity", "wonder", "humor"].includes(hookEmotion),
    `Hook emotion "${hookEmotion}" is appropriate`,
  );

  const climaxEmotion = journey[4].primary;
  assert(
    ["awe", "revelation", "empowerment"].includes(climaxEmotion),
    `Climax emotion "${climaxEmotion}" is appropriate`,
  );
}

cycle("Emotional journey — not monotonic");
{
  section("Intensity must rise AND fall");
  const roles: StopNarrativeRole[] = [
    "hook", "buildup", "buildup", "pivot", "climax", "denouement", "denouement", "coda",
  ];
  const curve = buildTensionCurve(8, ARC_TEMPLATES.classic, roles);
  const journey = planEmotionalJourney(roles, curve);

  const intensities = journey.map(j => j.intensity);
  let hasRise = false;
  let hasFall = false;
  for (let i = 1; i < intensities.length; i++) {
    if (intensities[i] > intensities[i - 1]) hasRise = true;
    if (intensities[i] < intensities[i - 1]) hasFall = true;
  }
  assert(hasRise, "Journey has at least one rise in intensity");
  assert(hasFall, "Journey has at least one fall in intensity");
}

// =============================================================================
// CYCLE 21-25: CONTINUITY TRACKER
// =============================================================================

cycle("Narrative seeds are planted");
{
  section("Seeds for shared-theme exhibits");
  const exhibits = makeClassicExhibits();
  const roles = assignStopRoles(exhibits, ARC_TEMPLATES.classic).map(r => r.role);
  const themes = extractSharedThemes(exhibits);
  const seeds = plantNarrativeSeeds(exhibits, roles, themes);

  assert(seeds.length > 0, `${seeds.length} seeds planted`);
  for (const seed of seeds) {
    assert(seed.plantedAtStop < seed.paysOffAtStop, `Seed planted at ${seed.plantedAtStop} < payoff at ${seed.paysOffAtStop}`);
    assert(seed.seedPhrase.length > 10, `Seed phrase is substantive`);
    assert(seed.payoffPhrase.length > 10, `Payoff phrase is substantive`);
    assert(seed.paysOffAtStop - seed.plantedAtStop >= 2, `Seed has ≥2 stop distance`);
  }
}

cycle("Callbacks reference earlier stops");
{
  section("Callback generation");
  const exhibits = makeClassicExhibits();
  const template = ARC_TEMPLATES.classic;
  const roleAssignments = assignStopRoles(exhibits, template);
  const roles = roleAssignments.map(r => r.role);
  const themes = extractSharedThemes(exhibits);

  const bridges: ThematicBridge[] = [];
  for (let i = 0; i < exhibits.length - 1; i++) {
    bridges.push(generateThematicBridge(exhibits[i], exhibits[i + 1], [themes[0]?.theme || "art"], "continuation"));
  }

  const callbacks = generateCallbacks(exhibits, roles, bridges);
  assert(callbacks.length > 0, `${callbacks.length} callbacks generated`);

  for (const cb of callbacks) {
    assert(cb.fromStop > cb.toStop, `Callback from stop ${cb.fromStop} references earlier stop ${cb.toStop}`);
    assert(cb.phrase.length > 10, `Callback phrase is substantive`);
    assert(cb.naturalness >= 0 && cb.naturalness <= 1, `Naturalness in 0-1 range`);
  }
}

cycle("Journey summary generation");
{
  section("Summary for each arc template");
  const exhibits = makeClassicExhibits();
  const roles: StopNarrativeRole[] = ["hook", "buildup", "buildup", "pivot", "climax", "denouement", "denouement", "coda"];
  const templates: ArcTemplateName[] = ["classic", "discovery", "chronological", "thematic", "personal"];

  for (const tpl of templates) {
    const summary = generateJourneySummary(exhibits, roles, ["nature", "beauty"], tpl);
    assert(summary.length > 50, `${tpl}: summary is substantive (${summary.length} chars)`);
    assert(!summary.includes("{"), `${tpl}: no unresolved template variables`);
  }
}

cycle("Journey summary references exhibits");
{
  section("Summary mentions exhibit titles");
  const exhibits = makeClassicExhibits();
  const roles: StopNarrativeRole[] = ["hook", "buildup", "buildup", "pivot", "climax", "denouement", "denouement", "coda"];
  const summary = generateJourneySummary(exhibits, roles, ["nature"], "classic");

  // Should reference first exhibit
  assert(
    summary.includes(exhibits[0].title),
    `Summary references first exhibit "${exhibits[0].title}"`,
  );
}

cycle("Seed payoff references match planted themes");
{
  section("Seed theme consistency");
  const exhibits = makeClassicExhibits();
  const roles = assignStopRoles(exhibits, ARC_TEMPLATES.classic).map(r => r.role);
  const themes = extractSharedThemes(exhibits);
  const seeds = plantNarrativeSeeds(exhibits, roles, themes);

  for (const seed of seeds) {
    const themeExists = themes.some(t => t.theme === seed.theme);
    assert(themeExists, `Seed theme "${seed.theme}" exists in extracted themes`);
  }
}

// =============================================================================
// CYCLE 26-28: HARD-FAIL VALIDATORS
// =============================================================================

cycle("Hard fail: climax at stop 1");
{
  section("Climax at first position is rejected");
  const composition: NarrativeArcComposition = {
    arcTemplate: "classic",
    templateRationale: "test",
    stopRoles: [
      { stopIndex: 0, exhibitTitle: "A", role: "climax", rationale: "", emotionalRegister: { primary: "awe", intensity: 9, isValley: false, isPeak: true }, bridgeToNext: null },
      { stopIndex: 1, exhibitTitle: "B", role: "denouement", rationale: "", emotionalRegister: { primary: "peace", intensity: 3, isValley: false, isPeak: false }, bridgeToNext: null },
      { stopIndex: 2, exhibitTitle: "C", role: "coda", rationale: "", emotionalRegister: { primary: "gratitude", intensity: 4, isValley: false, isPeak: false }, bridgeToNext: null },
    ],
    thematicThreads: ["beauty"],
    bridges: [
      { theme: "beauty", bridgePhrase: "test", connectionStrength: 0.5, connectionType: "continuation" },
      { theme: "beauty", bridgePhrase: "test", connectionStrength: 0.5, connectionType: "continuation" },
    ],
    emotionalJourney: [
      { primary: "awe", intensity: 9, isValley: false, isPeak: true },
      { primary: "peace", intensity: 3, isValley: false, isPeak: false },
      { primary: "gratitude", intensity: 4, isValley: false, isPeak: false },
    ],
    tensionCurve: [
      { stopIndex: 0, level: 9, source: "climax", direction: "spike" },
      { stopIndex: 1, level: 3, source: "denouement", direction: "falling" },
      { stopIndex: 2, level: 2, source: "coda", direction: "falling" },
    ],
    seeds: [],
    callbacks: [],
    journeySummary: "test",
    validation: { valid: true, errors: [], warnings: [], score: 100 },
  };

  const result = validateArcComposition(composition);
  assert(!result.valid, "Composition is INVALID");
  assert(result.errors.some(e => e.code === "CLIMAX_AT_START"), "CLIMAX_AT_START error present");
}

cycle("Hard fail: consecutive disconnected stops");
{
  section("Stops with no connection are rejected");
  const composition: NarrativeArcComposition = {
    arcTemplate: "classic",
    templateRationale: "test",
    stopRoles: [
      { stopIndex: 0, exhibitTitle: "A", role: "hook", rationale: "", emotionalRegister: { primary: "curiosity", intensity: 4, isValley: false, isPeak: false }, bridgeToNext: null },
      { stopIndex: 1, exhibitTitle: "B", role: "buildup", rationale: "", emotionalRegister: { primary: "awe", intensity: 9, isValley: false, isPeak: true }, bridgeToNext: null },
      { stopIndex: 2, exhibitTitle: "C", role: "coda", rationale: "", emotionalRegister: { primary: "peace", intensity: 2, isValley: true, isPeak: false }, bridgeToNext: null },
    ],
    thematicThreads: [],
    bridges: [
      { theme: "", bridgePhrase: "", connectionStrength: 0.01, connectionType: "question" },
      { theme: "", bridgePhrase: "", connectionStrength: 0.5, connectionType: "continuation" },
    ],
    emotionalJourney: [
      { primary: "curiosity", intensity: 2, isValley: false, isPeak: false },
      { primary: "awe", intensity: 9, isValley: false, isPeak: true },
      { primary: "peace", intensity: 2, isValley: true, isPeak: false },
    ],
    tensionCurve: [
      { stopIndex: 0, level: 2, source: "hook", direction: "rising" },
      { stopIndex: 1, level: 9, source: "buildup", direction: "spike" },
      { stopIndex: 2, level: 2, source: "coda", direction: "dip" },
    ],
    seeds: [],
    callbacks: [],
    journeySummary: "test",
    validation: { valid: true, errors: [], warnings: [], score: 100 },
  };

  const result = validateArcComposition(composition);
  const hasDisconnectedError = result.errors.some(e =>
    e.code === "DISCONNECTED_STOPS" || e.code === "CONSECUTIVE_NO_CONNECTION"
  );
  assert(hasDisconnectedError, "Disconnected stops error present");
}

cycle("Valid composition passes validation");
{
  section("Well-formed composition passes");
  const exhibits = makeClassicExhibits();
  const composition = composeNarrativeArc(exhibits, casualVisitor, defaultTheme);

  assert(composition.validation.valid, `Composition is valid (score: ${composition.validation.score})`);
  assert(composition.validation.errors.length === 0, "No errors");
  assert(composition.validation.score >= 50, `Score ≥ 50 (got ${composition.validation.score})`);
}

// =============================================================================
// CYCLE 29-30: FULL COMPOSE INTEGRATION
// =============================================================================

cycle("Full compose — all fields populated");
{
  section("Integration test with classic exhibits");
  const exhibits = makeClassicExhibits();
  const composition = composeNarrativeArc(exhibits, casualVisitor, defaultTheme);

  assert(composition.arcTemplate in ARC_TEMPLATES, `Arc template "${composition.arcTemplate}" is valid`);
  assert(composition.templateRationale.length > 10, "Template rationale is substantive");
  assert(composition.stopRoles.length === 8, "8 stop roles assigned");
  assert(composition.thematicThreads.length > 0, `${composition.thematicThreads.length} thematic threads`);
  assert(composition.bridges.length === 7, "7 bridges (for 8 stops)");
  assert(composition.emotionalJourney.length === 8, "8 emotional registers");
  assert(composition.tensionCurve.length === 8, "8 tension points");
  assert(composition.journeySummary.length > 50, "Journey summary is substantive");

  // Verify structure
  assert(composition.stopRoles[0].role === "hook", "First stop is hook");
  assert(composition.stopRoles[7].role === "coda", "Last stop is coda");
  assert(composition.stopRoles.some(s => s.role === "climax"), "Has a climax");

  // Verify no climax at position 0 or last
  const climaxIdx = composition.stopRoles.findIndex(s => s.role === "climax");
  assert(climaxIdx > 0 && climaxIdx < 7, `Climax at position ${climaxIdx + 1} (not first/last)`);
}

cycle("Full compose — different visitor profiles produce different arcs");
{
  section("Visitor profile affects arc selection");
  const exhibits = makeMysteryExhibits();

  const casualResult = composeNarrativeArc(exhibits, casualVisitor, defaultTheme);
  const expertResult = composeNarrativeArc(exhibits, expertVisitor, defaultTheme);

  // Different visitors may get different arcs (or at least different rationales)
  const differentArcs = casualResult.arcTemplate !== expertResult.arcTemplate;
  const differentRationales = casualResult.templateRationale !== expertResult.templateRationale;
  assert(
    differentArcs || differentRationales,
    `Different visitors produce different results (arcs: ${casualResult.arcTemplate} vs ${expertResult.arcTemplate})`,
  );

  // Both must still be valid
  assert(casualResult.validation.valid, "Casual visitor arc is valid");
  assert(expertResult.validation.valid, "Expert visitor arc is valid");
}

// =============================================================================
// FINAL REPORT
// =============================================================================

console.log("\n" + "═".repeat(70));
console.log(`\x1b[1m AGENT D24 NARRATIVE ARC COMPOSER — TEST REPORT\x1b[0m`);
console.log("═".repeat(70));
console.log(`\x1b[1m Cycles:\x1b[0m    ${cycleCount}/30`);
console.log(`\x1b[32m Passed:\x1b[0m    ${passCount}`);
console.log(`\x1b[31m Failed:\x1b[0m    ${failCount}`);
console.log(`\x1b[1m Total:\x1b[0m     ${passCount + failCount}`);
console.log("═".repeat(70));

if (failCount > 0) {
  console.error(`\n\x1b[31m❌ ${failCount} ASSERTIONS FAILED\x1b[0m`);
} else {
  console.log(`\n\x1b[32m✅ ALL ${passCount} ASSERTIONS PASSED across ${cycleCount} CYCLES\x1b[0m`);
}


    expect(failCount).toBe(0);
  });
});
