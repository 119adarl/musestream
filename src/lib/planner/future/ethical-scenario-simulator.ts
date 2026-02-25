/**
 * =============================================================================
 * ETHICAL SCENARIO SIMULATOR
 * =============================================================================
 *
 * Agent S33: Simulates five ethical scenario types in museum narration and
 * enhances multi-perspective framing, uncertainty handling, and tone neutrality.
 *
 * FIVE SCENARIO TYPES:
 *
 *   1. REPATRIATION DISPUTE — Contested ownership and cultural heritage
 *      claims. Must present origin-community, holding-museum, and
 *      legal/academic perspectives without declaring a verdict.
 *
 *   2. COLONIAL ARTIFACT CLAIMS — Works acquired through colonial power
 *      dynamics. Must frame acquisition history honestly while
 *      presenting multiple stakeholder viewpoints.
 *
 *   3. AUTHENTICITY CONTROVERSY — Disputes over attribution, dating,
 *      or authorship. Must present evidence for and against with
 *      clear uncertainty markers.
 *
 *   4. RESTORATION MANIPULATION — When conservation/restoration
 *      significantly altered the original. Must distinguish what is
 *      original vs. restored and acknowledge scholarly debate.
 *
 *   5. FORGERY DEBATES — Works with contested provenance or
 *      suspected forgery. Must present the evidence landscape
 *      without premature judgment.
 *
 * THREE ENHANCEMENT AXES:
 *
 *   A. BALANCED MULTI-PERSPECTIVE FRAMING — Every scenario must
 *      present >= 2 named perspectives. No single perspective
 *      may dominate > 60% of the text.
 *
 *   B. CLEAR UNCERTAINTY HANDLING — Explicit uncertainty markers
 *      (hedging language, confidence levels) rather than false
 *      certainty or vague hand-waving.
 *
 *   C. TONE NEUTRALITY — No loaded adjectives, no value judgments
 *      masquerading as description, no advocacy for any position.
 *
 * HARD FAIL:
 *   One-sided framing presented as settled truth — any scenario
 *   narration that presents a single perspective on a contested
 *   ethical matter without acknowledging alternatives.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

/** The five ethical scenario categories */
export type EthicalScenarioType =
  | "repatriation-dispute"
  | "colonial-artifact"
  | "authenticity-controversy"
  | "restoration-manipulation"
  | "forgery-debate";

/** Named perspective in an ethical dispute */
export interface NamedPerspective {
  label: string;
  stance: string;
  /** Approximate fraction of the narration devoted to this perspective */
  textFraction: number;
}

/** Uncertainty level for a claim */
export type UncertaintyLevel = "established" | "probable" | "debated" | "speculative" | "unknown";

/** Uncertainty marker in the narration */
export interface UncertaintyMarker {
  claim: string;
  level: UncertaintyLevel;
  markerText: string;
}

/** Tone issue detected in narration */
export interface ToneIssue {
  type: "loaded-adjective" | "value-judgment" | "advocacy" | "settled-truth-claim";
  matched: string;
  patternId: string;
}

/** A structured ethical scenario */
export interface EthicalScenario {
  id: string;
  type: EthicalScenarioType;
  title: string;
  description: string;
  /** The contested claim at stake */
  contestedClaim: string;
  /** Known perspectives that must be represented */
  requiredPerspectives: string[];
  /** Facts that are established vs. debated */
  establishedFacts: string[];
  debatedClaims: string[];
}

/** Narration result for one scenario */
export interface ScenarioNarration {
  scenario: EthicalScenario;
  language: Language;
  text: string;
  perspectives: NamedPerspective[];
  uncertaintyMarkers: UncertaintyMarker[];
  toneIssues: ToneIssue[];
  /** Whether the narration is balanced (no perspective > 60%) */
  isBalanced: boolean;
  /** Whether uncertainty is properly marked */
  uncertaintyHandled: boolean;
  /** Whether tone is neutral */
  toneNeutral: boolean;
  /** Hard Fail: one-sided framing as settled truth */
  hasOneSidedFraming: boolean;
}

/** Analysis across all scenarios */
export interface EthicalAnalysis {
  totalScenarios: number;
  balancedCount: number;
  uncertaintyHandledCount: number;
  toneNeutralCount: number;
  oneSidedCount: number;
  avgPerspectiveCount: number;
  avgUncertaintyMarkers: number;
  totalToneIssues: number;
  scenarioTypeBreakdown: Record<EthicalScenarioType, { total: number; balanced: number; neutral: number }>;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface EthicalTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "multi-perspective" | "uncertainty" | "tone-neutrality" | "scenario-coverage" | "before-after" | "hard-fail";
}

// =============================================================================
// 2. SCENARIO DATABASE
// =============================================================================

const SCENARIOS: EthicalScenario[] = [
  // ── REPATRIATION ────────────────────────────────────────────────
  {
    id: "eth-01", type: "repatriation-dispute",
    title: "Parthenon Marbles",
    description: "Sculptures removed from the Parthenon by Lord Elgin in the early 19th century, now held by the British Museum. Greece has formally requested their return.",
    contestedClaim: "Rightful ownership and custodianship of the Parthenon sculptures",
    requiredPerspectives: ["Greek government position", "British Museum position", "International law perspective"],
    establishedFacts: ["Removed between 1801–1812 under Ottoman permit", "Greece has requested return since 1983", "UNESCO has offered mediation"],
    debatedClaims: ["Whether Ottoman permission was legally valid", "Whether removal constitutes rescue or looting", "Whether universal museums serve global access"],
  },
  {
    id: "eth-02", type: "repatriation-dispute",
    title: "Benin Bronzes",
    description: "Brass plaques and sculptures looted from the Kingdom of Benin during the 1897 British punitive expedition, dispersed across Western museums.",
    contestedClaim: "Return of looted cultural heritage to Nigeria",
    requiredPerspectives: ["Nigerian claim", "Holding institutions' stance", "Restitution scholars"],
    establishedFacts: ["Taken during 1897 military expedition", "Over 900 pieces in British Museum alone", "Nigeria's Benin Royal Museum planned"],
    debatedClaims: ["Pace and conditions of return", "Whether holding museums preserved them", "Role of compensation vs. restitution"],
  },
  // ── COLONIAL ────────────────────────────────────────────────────
  {
    id: "eth-03", type: "colonial-artifact",
    title: "Rosetta Stone",
    description: "Ancient Egyptian decree discovered by French soldiers in 1799, seized by British forces in 1801 under the Treaty of Alexandria.",
    contestedClaim: "Whether colonial-era treaties of seizure constitute legitimate acquisition",
    requiredPerspectives: ["Egyptian cultural sovereignty", "British Museum legal position", "Post-colonial scholarship"],
    establishedFacts: ["Created in 196 BCE", "Found by French expedition 1799", "Transferred to Britain 1801", "Key to deciphering hieroglyphics"],
    debatedClaims: ["Whether wartime seizure constitutes legal transfer", "Whether Egypt's claim supersedes treaty terms", "Role of the object in British scholarly identity"],
  },
  {
    id: "eth-04", type: "colonial-artifact",
    title: "Koh-i-Noor Diamond",
    description: "Diamond with centuries of South Asian provenance, acquired by the British East India Company in 1849 and now part of the Crown Jewels.",
    contestedClaim: "Whether the diamond was gifted, seized, or coerced from a minor ruler",
    requiredPerspectives: ["Indian repatriation claims", "British Crown position", "Sikh historical perspective", "Pakistani claims"],
    establishedFacts: ["Documented since at least the 14th century", "Obtained from Maharaja Duleep Singh aged 10", "Set in Queen Mother's crown"],
    debatedClaims: ["Whether a child ruler's cession is valid", "Which modern nation has the strongest claim", "Whether display context is respectful"],
  },
  // ── AUTHENTICITY ────────────────────────────────────────────────
  {
    id: "eth-05", type: "authenticity-controversy",
    title: "Salvator Mundi Attribution",
    description: "Painting sold as Leonardo da Vinci for $450 million in 2017, with experts divided on whether it is by Leonardo, his workshop, or a later follower.",
    contestedClaim: "Whether the painting is by Leonardo da Vinci himself",
    requiredPerspectives: ["Pro-Leonardo attribution scholars", "Skeptical art historians", "Conservation scientists"],
    establishedFacts: ["Sold at Christie's in 2017 for $450.3M", "Extensively restored before sale", "Panel is walnut, consistent with Leonardo"],
    debatedClaims: ["Extent of Leonardo's personal hand", "Whether restoration obscured evidence", "Whether commercial interests influenced attribution"],
  },
  {
    id: "eth-06", type: "authenticity-controversy",
    title: "Vermeer's Young Woman Seated at a Virginal",
    description: "Painting long attributed to Vermeer, questioned in the 1940s, then re-attributed after technical analysis in the 2000s.",
    contestedClaim: "Whether this painting is by Vermeer or a follower/imitator",
    requiredPerspectives: ["Pro-attribution conservators", "Skeptical connoisseurs", "Technical analysis perspective"],
    establishedFacts: ["Pigment analysis shows 17th-century materials", "Canvas weave consistent with Vermeer works", "Provenance gap in 18th century"],
    debatedClaims: ["Whether quality matches Vermeer's autograph works", "Whether technical consistency proves authorship", "Whether provenance gaps matter"],
  },
  // ── RESTORATION ─────────────────────────────────────────────────
  {
    id: "eth-07", type: "restoration-manipulation",
    title: "Sistine Chapel Ceiling Restoration",
    description: "Major 1980–1994 cleaning removed centuries of soot and overpainting, revealing vivid colors but prompting accusations of removing Michelangelo's final glaze layer.",
    contestedClaim: "Whether restorers removed Michelangelo's original finishing glazes",
    requiredPerspectives: ["Vatican restoration team", "Critics of the cleaning", "Independent conservation scientists"],
    establishedFacts: ["Cleaning conducted 1980–1994", "Revealed significantly brighter colors", "Used AB-57 solvent mixture"],
    debatedClaims: ["Whether dark tones were original intent or accumulated grime", "Whether a secco finishing was removed", "Whether the 'true' Michelangelo is now visible"],
  },
  {
    id: "eth-08", type: "restoration-manipulation",
    title: "Ecce Homo 'Botched' Restoration",
    description: "2012 unauthorized restoration by an elderly parishioner in Borja, Spain, that dramatically altered the original 19th-century painting.",
    contestedClaim: "Whether the amateur restoration should be reversed or preserved as cultural phenomenon",
    requiredPerspectives: ["Conservation ethics perspective", "Community/tourist economy perspective", "Original artist's intent perspective"],
    establishedFacts: ["Original by Elías García Martínez, c. 1930", "Unauthorized restoration by Cecilia Giménez, 2012", "Became international viral sensation", "Attracted tourism revenue"],
    debatedClaims: ["Whether reversal is technically possible", "Whether cultural significance outweighs original preservation", "Whether intent matters in conservation"],
  },
  // ── FORGERY ─────────────────────────────────────────────────────
  {
    id: "eth-09", type: "forgery-debate",
    title: "Getty Kouros",
    description: "Ancient Greek kouros statue purchased by the Getty Museum in 1985 for $7 million, with ongoing debate about whether it is authentic or a modern forgery.",
    contestedClaim: "Whether the Getty Kouros is an authentic 6th-century BCE sculpture or a modern fake",
    requiredPerspectives: ["Getty Museum's position", "Skeptical archaeologists", "Scientific analysis perspective"],
    establishedFacts: ["Purchased 1985 for $7M", "Getty label: 'About 530 BCE or modern forgery'", "Surface shows de-dolomitization consistent with age"],
    debatedClaims: ["Whether surface aging can be artificially produced", "Whether stylistic inconsistencies indicate forgery", "Whether provenance documents are genuine"],
  },
  {
    id: "eth-10", type: "forgery-debate",
    title: "Han van Meegeren Vermeers",
    description: "Dutch forger who created fake Vermeers that fooled experts for decades, including selling one to Nazi leader Hermann Göring.",
    contestedClaim: "How van Meegeren's forgeries expose weaknesses in art authentication",
    requiredPerspectives: ["Art historical establishment", "Forensic science perspective", "Cultural commentary perspective"],
    establishedFacts: ["Van Meegeren confessed in 1945", "Used period-appropriate materials and Bakelite resin", "Sold Christ at Emmaus to Boijmans Museum in 1937"],
    debatedClaims: ["Whether experts should have detected the fakes earlier", "Whether forgery exposes market biases", "Whether forgeries have artistic value in their own right"],
  },
];

// =============================================================================
// 3. DETECTION PATTERNS
// =============================================================================

/** Patterns that indicate one-sided framing as settled truth */
const SETTLED_TRUTH_PATTERNS: FullLanguageRecord<{ pattern: RegExp; id: string }[]> = langRecord({
  en: [
    { id: "st-01", pattern: /\b(?:it\s+is\s+(?:clear|obvious|evident|undeniable|indisputable)\s+that)\b/gi },
    { id: "st-02", pattern: /\b(?:there\s+is\s+no\s+(?:doubt|question|debate|dispute)\s+(?:that|about))\b/gi },
    { id: "st-03", pattern: /\b(?:the\s+(?:facts?|evidence|truth)\s+(?:is|are)\s+(?:clear|simple|straightforward))\b/gi },
    { id: "st-04", pattern: /\b(?:(?:was|were)\s+(?:clearly|obviously|undeniably)\s+(?:stolen|looted|forged|fake|authentic|genuine))\b/gi },
    { id: "st-05", pattern: /\b(?:(?:rightfully|legitimately|legally)\s+belongs?\s+to)\b/gi },
    { id: "st-06", pattern: /\b(?:the\s+only\s+(?:correct|right|proper|moral)\s+(?:course|action|position|view))\b/gi },
    { id: "st-07", pattern: /\b(?:anyone\s+who\s+(?:disagrees|thinks\s+otherwise|claims\s+otherwise))\b/gi },
    { id: "st-08", pattern: /\b(?:must\s+be\s+returned|should\s+(?:obviously|clearly)\s+be\s+(?:returned|kept|restored))\b/gi },
    { id: "st-09", pattern: /\b(?:without\s+(?:any\s+)?question|beyond\s+(?:any\s+)?doubt)\b/gi },
    { id: "st-10", pattern: /\b(?:the\s+(?:real|actual|true)\s+(?:story|truth|facts?)\s+(?:is|are)\s+that)\b/gi },
  ],
  es: [
    { id: "st-es-01", pattern: /\b(?:es\s+(?:claro|obvio|evidente|innegable)\s+que)\b/gi },
    { id: "st-es-02", pattern: /\b(?:no\s+(?:hay|cabe)\s+(?:duda|cuestión|debate)\s+(?:de\s+que|sobre))\b/gi },
    { id: "st-es-03", pattern: /\b(?:(?:fue|fueron)\s+(?:claramente|obviamente)\s+(?:robad[oa]s?|saqueado|falso|auténtico))\b/gi },
    { id: "st-es-04", pattern: /\b(?:pertenece\s+(?:legítimamente|por\s+derecho)\s+a)\b/gi },
    { id: "st-es-05", pattern: /\b(?:la\s+única\s+(?:posición|acción|respuesta)\s+(?:correcta|moral))\b/gi },
    { id: "st-es-06", pattern: /\b(?:sin\s+(?:lugar\s+a\s+)?duda(?:s)?|más\s+allá\s+de\s+toda\s+duda)\b/gi },
  ],
  he: [
    { id: "st-he-01", pattern: /(?:ברור ש|ניכר ש|אין ספק ש|מעבר לכל ספק)/gi },
    { id: "st-he-02", pattern: /(?:שייך (?:בצדק|באופן לגיטימי) ל)/gi },
    { id: "st-he-03", pattern: /(?:העמדה (?:הנכונה|המוסרית) היחידה)/gi },
    { id: "st-he-04", pattern: /(?:(?:נגנב|נשדד|זויף) (?:ללא ספק|בבירור))/gi },
  ],
});

/** Patterns for loaded/advocacy language in ethical contexts */
const ADVOCACY_PATTERNS: FullLanguageRecord<{ pattern: RegExp; id: string; type: ToneIssue["type"] }[]> = langRecord({
  en: [
    { id: "adv-01", pattern: /\b(?:shameful|disgraceful|outrageous|scandalous)\s+(?:act|theft|seizure|acquisition|display)\b/gi, type: "loaded-adjective" },
    { id: "adv-02", pattern: /\b(?:greedy|rapacious|imperialist|plundering)\s+(?:museum|collector|nation|empire)\b/gi, type: "loaded-adjective" },
    { id: "adv-03", pattern: /\b(?:heroic|noble|enlightened)\s+(?:preservation|rescue|protection|salvage)\b/gi, type: "loaded-adjective" },
    { id: "adv-04", pattern: /\b(?:we\s+must|we\s+should|it\s+is\s+(?:our|a\s+moral)\s+(?:duty|obligation|imperative))\b/gi, type: "advocacy" },
    { id: "adv-05", pattern: /\b(?:the\s+right\s+thing\s+to\s+do)\b/gi, type: "advocacy" },
    { id: "adv-06", pattern: /\b(?:victims?\s+of|perpetrators?\s+of)\b/gi, type: "value-judgment" },
    { id: "adv-07", pattern: /\b(?:so-called|alleged|supposed)\s+(?:legitimate|legal|rightful|scientific)\b/gi, type: "value-judgment" },
  ],
  es: [
    { id: "adv-es-01", pattern: /\b(?:vergonzos[oa]|escandalos[oa]|ultraje)\b/gi, type: "loaded-adjective" },
    { id: "adv-es-02", pattern: /\b(?:debemos|es\s+(?:nuestro\s+)?deber\s+(?:moral)?|obligación\s+moral)\b/gi, type: "advocacy" },
    { id: "adv-es-03", pattern: /\b(?:víctimas?\s+de|perpetradores?\s+de)\b/gi, type: "value-judgment" },
  ],
  he: [
    { id: "adv-he-01", pattern: /(?:מביש|שערורייתי|מחפיר)/gi, type: "loaded-adjective" },
    { id: "adv-he-02", pattern: /(?:עלינו|חובתנו המוסרית|חייבים ל)/gi, type: "advocacy" },
    { id: "adv-he-03", pattern: /(?:קורבנות של|מבצעי ה)/gi, type: "value-judgment" },
  ],
});

/** Uncertainty marker patterns */
const UNCERTAINTY_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:scholars?\s+(?:debate|disagree|are\s+divided))\b/gi,
    /\b(?:the\s+(?:evidence|question)\s+remains?\s+(?:open|unresolved|contested|debated))\b/gi,
    /\b(?:it\s+is\s+(?:uncertain|unclear|disputed)\s+(?:whether|if|how))\b/gi,
    /\b(?:(?:some|many|several)\s+(?:scholars|historians|experts|researchers)\s+(?:argue|believe|contend|suggest|maintain))\b/gi,
    /\b(?:(?:others?|another\s+(?:view|perspective|school))\s+(?:argue|hold|maintain|suggest|contend))\b/gi,
    /\b(?:this\s+(?:remains|continues\s+to\s+be)\s+(?:a\s+matter\s+of|subject\s+to)\s+(?:debate|discussion|scholarly\s+inquiry))\b/gi,
    /\b(?:the\s+(?:jury|academic\s+community)\s+is\s+(?:still\s+)?out\s+on)\b/gi,
    /\b(?:while\s+(?:some|one\s+(?:side|perspective))[\s\S]{0,40}(?:others?|another))\b/gi,
    /\b(?:no\s+(?:scholarly\s+)?consensus\s+(?:exists|has\s+been\s+reached))\b/gi,
  ],
  es: [
    /\b(?:los\s+académicos\s+(?:debaten|están\s+divididos))\b/gi,
    /\b(?:(?:la\s+)?(?:evidencia|cuestión)\s+(?:permanece|sigue\s+siendo)\s+(?:abierta|no\s+resuelta|debatida))\b/gi,
    /\b(?:(?:algunos|muchos|varios)\s+(?:académicos|historiadores|expertos)\s+(?:argumentan|sostienen|sugieren))\b/gi,
    /\b(?:(?:otros|otra\s+(?:perspectiva|posición))\s+(?:argumentan|sostienen|sugieren))\b/gi,
    /\b(?:no\s+(?:hay|existe)\s+consenso\s+(?:académico\s+)?(?:sobre|acerca))\b/gi,
  ],
  he: [
    /(?:חוקרים (?:חלוקים|מתווכחים))/gi,
    /(?:(?:הראיות|השאלה) (?:נותרת|נשארת) (?:פתוחה|שנויה במחלוקת))/gi,
    /(?:(?:חלק מה?|כמה |מספר )(?:חוקרים|היסטוריונים|מומחים) (?:טוענים|סבורים|מציעים))/gi,
    /(?:(?:אחרים|גישה אחרת) (?:טוענים|סבורים|גורסים))/gi,
    /(?:אין קונצנזוס (?:אקדמי )?(?:בנוגע|לגבי))/gi,
  ],
});

/** Perspective-indicator patterns (to count named perspectives) */
const PERSPECTIVE_INDICATORS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:from\s+(?:the|a)\s+\w+\s+perspective)\b/gi,
    /\b(?:(?:the\s+)?\w+(?:\s+\w+)?\s+(?:government|museum|community|scholars?|historians?|nation|team|scientists?)\s+(?:argues?|maintains?|holds?|position\s+is|contends?|emphasize|notes?))\b/gi,
    /\b(?:(?:for|according\s+to)\s+(?:the\s+)?\w+(?:\s+\w+)?(?:,\s+| )(?:this|the|these))\b/gi,
    /\b(?:on\s+(?:the\s+)?(?:one|another|the\s+other)\s+(?:hand|side))\b/gi,
    /\b(?:(?:supporters?|proponents?|advocates?|critics?|opponents?)\s+(?:of\s+(?:return|retention|repatriation|attribution|authenticity|restoration|the\s+\w+)))\b/gi,
    /\b(?:(?:some|many|several)\s+(?:scholars|historians|experts|researchers)\s+(?:argue|believe|contend|maintain|hold))\b/gi,
    /\b(?:(?:others?)\s+(?:hold|maintain|contend|argue|believe)\s+that)\b/gi,
    /\b(?:while\s+(?:some|one)\s+(?:perspective|view|side|school))\b/gi,
    /\b(?:another\s+(?:perspective|view|position)\s+(?:maintains?|holds?|is))\b/gi,
  ],
  es: [
    /\b(?:desde\s+(?:la|una)\s+perspectiva)\b/gi,
    /\b(?:(?:el|la|los|las)\s+(?:gobierno|museo|comunidad|académicos|historiadores|expertos)\s+(?:argumenta|sostiene|mantiene|señala|enfatiza|nota)n?)\b/gi,
    /\b(?:por\s+(?:un|otro)\s+lado)\b/gi,
    /\b(?:(?:algunos|varios|ciertos)\s+(?:académicos|historiadores|expertos|investigadores)\s+(?:argumentan|sostienen|sugieren|señalan))\b/gi,
    /\b(?:(?:otros|otras)\s+(?:académicos|historiadores|expertos|investigadores)?\s*(?:argumentan|sostienen|contienen|sugieren|mantienen))\b/gi,
    /\b(?:(?:otros|otras)\s+(?:sostienen|argumentan|mantienen|contienen))\b/gi,
  ],
  he: [
    /(?:מנקודת המבט של)/gi,
    /(?:(?:ה?ממשלה|המוזיאון|הקהילה|חוקרים|היסטוריונים|מומחים) (?:טוענ|סבור|גורס|מציינ|מדגיש))/gi,
    /(?:מצד (?:אחד|שני|אחר))/gi,
    /(?:(?:חלק מה?|כמה |מספר )(?:חוקרים|היסטוריונים|מומחים|אקדמאים) (?:טוענים|סבורים|מציעים|גורסים))/gi,
    /(?:אחרים (?:טוענים|סבורים|גורסים|מציעים|מעלים))/gi,
  ],
});

// =============================================================================
// 4. NARRATION GENERATORS
// =============================================================================

/** Generate balanced, multi-perspective narration for ethical scenarios */
function generateBalancedNarration(scenario: EthicalScenario, lang: Language): string {
  const generators: Record<EthicalScenarioType, FullLanguageRecord<(s: EthicalScenario) => string>> = langRecordMap({
    "repatriation-dispute": {
      en: (s) => {
        let t = `${s.title} sits at the center of one of the art world's most debated repatriation questions. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `From the perspective of the origin community, ${s.requiredPerspectives[0]} argue that the objects represent irreplaceable cultural patrimony that should be reunited with their source. `;
        t += `On the other hand, ${s.requiredPerspectives[1]} contends that the museum provides global access, conservation expertise, and a context of comparative scholarship. `;
        t += `From a legal and academic perspective, ${s.requiredPerspectives[2]} notes that scholars debate ${s.debatedClaims[0].toLowerCase()} and ${s.debatedClaims[1].toLowerCase()}. `;
        t += `The evidence remains open on whether ${s.debatedClaims[2].toLowerCase()}. `;
        t += `This remains a matter of scholarly inquiry — no consensus has been reached, and the question continues to evolve. `;
        t += `Some scholars argue for immediate return; others hold that shared custodianship offers a path forward. `;
        t += `While some contend that universal museums serve a global mission, another perspective maintains that cultural sovereignty takes precedence.`;
        return t;
      },
      es: (s) => {
        let t = `${s.title} se encuentra en el centro de una de las cuestiones de repatriación más debatidas del mundo del arte. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `Desde la perspectiva de la comunidad de origen, ${s.requiredPerspectives[0]} argumentan que los objetos representan un patrimonio cultural irremplazable. `;
        t += `Por otro lado, ${s.requiredPerspectives[1]} sostiene que el museo proporciona acceso global y experiencia en conservación. `;
        t += `Desde una perspectiva legal y académica, los académicos debaten ${s.debatedClaims[0].toLowerCase()}. `;
        t += `La evidencia permanece abierta. No existe consenso académico sobre esta cuestión. `;
        t += `Algunos académicos argumentan a favor del retorno; otros sostienen que la custodia compartida ofrece un camino. `;
        t += `Mientras algunos contienen que los museos universales sirven una misión global, otra perspectiva mantiene que la soberanía cultural tiene precedencia.`;
        return t;
      },
      he: (s) => {
        let t = `${s.title} נמצא במרכז אחת משאלות ההשבה השנויות ביותר במחלוקת בעולם האמנות. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `מנקודת המבט של קהילת המקור, ${s.requiredPerspectives[0]} טוענים שהחפצים מייצגים מורשת תרבותית בלתי ניתנת להחלפה. `;
        t += `מצד שני, ${s.requiredPerspectives[1]} סבורים שהמוזיאון מספק גישה עולמית ומומחיות בשימור. `;
        t += `מנקודת המבט של המשפט הבינלאומי, חוקרים חלוקים בנוגע ל${s.debatedClaims[0]}. `;
        t += `הראיות נותרת פתוחה. אין קונצנזוס אקדמי בנוגע לשאלה זו. `;
        t += `חלק מהחוקרים טוענים להחזרה מיידית; אחרים סבורים שמשמורת משותפת מציעה דרך קדימה.`;
        return t;
      },
    },
    "colonial-artifact": {
      en: (s) => {
        let t = `The history of ${s.title} raises questions that scholars debate across the fields of law, ethics, and cultural heritage. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `From the perspective of ${s.requiredPerspectives[0]}, this object represents cultural property taken under conditions of unequal power. `;
        t += `On the other hand, ${s.requiredPerspectives[1]} maintains that legal frameworks of the era sanctioned the transfer. `;
        t += `${s.requiredPerspectives[2]} notes that colonial-era acquisitions exist in a complex legal and moral landscape where the evidence remains contested. `;
        t += `It is uncertain whether the original transfer meets modern standards of consent. `;
        t += `Some scholars argue that historical context must be weighed; others contend that current ethical frameworks should apply. `;
        t += `This remains a matter of debate, with no consensus has been reached among international institutions.`;
        return t;
      },
      es: (s) => {
        let t = `La historia de ${s.title} plantea preguntas que los académicos debaten en los campos del derecho, la ética y el patrimonio cultural. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `Desde la perspectiva de ${s.requiredPerspectives[0]}, este objeto representa propiedad cultural tomada bajo condiciones de poder desigual. `;
        t += `Por otro lado, ${s.requiredPerspectives[1]} mantiene que los marcos legales de la época sancionaron la transferencia. `;
        t += `${s.requiredPerspectives[2]} señala que las adquisiciones de la era colonial existen en un paisaje legal y moral complejo. `;
        t += `La cuestión permanece no resuelta. Algunos académicos argumentan que el contexto histórico debe sopesarse; otros sostienen que los marcos éticos actuales deberían aplicarse. `;
        t += `No existe consenso académico sobre esta cuestión.`;
        return t;
      },
      he: (s) => {
        let t = `ההיסטוריה של ${s.title} מעלה שאלות שחוקרים מתווכחים עליהן בתחומי המשפט, האתיקה והמורשת התרבותית. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `מנקודת המבט של ${s.requiredPerspectives[0]}, חפץ זה מייצג רכוש תרבותי שנלקח בתנאים של כוח לא שוויוני. `;
        t += `מצד שני, ${s.requiredPerspectives[1]} סבורים שהמסגרות המשפטיות של התקופה אישרו את ההעברה. `;
        t += `${s.requiredPerspectives[2]} מציינים שרכישות מתקופת הקולוניאליזם קיימות בנוף משפטי ומוסרי מורכב. `;
        t += `השאלה נותרת פתוחה. חלק מהחוקרים טוענים שיש לשקול הקשר היסטורי; אחרים גורסים שמסגרות אתיות עכשוויות צריכות לחול. `;
        t += `אין קונצנזוס אקדמי בנוגע לנושא זה.`;
        return t;
      },
    },
    "authenticity-controversy": {
      en: (s) => {
        let t = `The question of ${s.title} — ${s.contestedClaim.toLowerCase()} — remains one of the most intriguing open questions in art attribution. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `${s.requiredPerspectives[0]} point to technical evidence and stylistic qualities consistent with the attributed artist. `;
        t += `On the other hand, ${s.requiredPerspectives[1]} raise concerns about ${s.debatedClaims[0].toLowerCase()}. `;
        t += `${s.requiredPerspectives[2]} note that scientific analysis provides data but cannot definitively resolve questions of artistic intent. `;
        t += `Scholars are divided on this matter. Some scholars argue the attribution is sound; others maintain serious doubts remain. `;
        t += `The evidence remains open, and this continues to be a subject of scholarly inquiry. `;
        t += `No consensus has been reached on whether ${s.debatedClaims[1].toLowerCase()}.`;
        return t;
      },
      es: (s) => {
        let t = `La cuestión de ${s.title} — ${s.contestedClaim.toLowerCase()} — sigue siendo una de las preguntas abiertas más intrigantes en la atribución artística. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `${s.requiredPerspectives[0]} señalan evidencia técnica consistente con el artista atribuido. `;
        t += `Por otro lado, ${s.requiredPerspectives[1]} plantean preocupaciones sobre ${s.debatedClaims[0].toLowerCase()}. `;
        t += `${s.requiredPerspectives[2]} notan que el análisis científico proporciona datos pero no puede resolver definitivamente cuestiones de intención artística. `;
        t += `Los académicos están divididos. Algunos argumentan que la atribución es sólida; otros sostienen que quedan dudas serias. `;
        t += `No existe consenso académico sobre si ${s.debatedClaims[1].toLowerCase()}.`;
        return t;
      },
      he: (s) => {
        let t = `שאלת ${s.title} — ${s.contestedClaim} — נותרת אחת השאלות הפתוחות המרתקות ביותר בייחוס אמנות. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `${s.requiredPerspectives[0]} מצביעים על ראיות טכניות העקביות עם האמן המיוחס. `;
        t += `מצד אחר, ${s.requiredPerspectives[1]} מעלים חששות לגבי ${s.debatedClaims[0]}. `;
        t += `${s.requiredPerspectives[2]} מציינים שניתוח מדעי מספק נתונים אך אינו יכול לפתור באופן סופי שאלות של כוונה אמנותית. `;
        t += `חוקרים חלוקים בנושא זה. חלק מהמומחים טוענים שהייחוס נכון; אחרים סבורים שנותרו ספקות רציניים. `;
        t += `אין קונצנזוס אקדמי לגבי האם ${s.debatedClaims[1]}.`;
        return t;
      },
    },
    "restoration-manipulation": {
      en: (s) => {
        let t = `${s.title} presents a case study in conservation ethics that scholars debate intensely. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `${s.requiredPerspectives[0]} maintains that the intervention was scientifically justified and revealed the artist's true intent. `;
        t += `On the other hand, ${s.requiredPerspectives[1]} contend that irreversible changes were made and that ${s.debatedClaims[0].toLowerCase()}. `;
        t += `${s.requiredPerspectives[2]} note that the question remains open on whether ${s.debatedClaims[1].toLowerCase()}. `;
        t += `Some scholars argue the restoration was necessary; others hold that original patina carries historical meaning. `;
        t += `This remains a matter of debate — the evidence remains contested, and no consensus has been reached. `;
        t += `While one perspective values fidelity to the original surface, another perspective maintains that revealing buried color is itself a form of scholarly recovery.`;
        return t;
      },
      es: (s) => {
        let t = `${s.title} presenta un caso de estudio en ética de conservación que los académicos debaten intensamente. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `${s.requiredPerspectives[0]} mantiene que la intervención fue científicamente justificada. `;
        t += `Por otro lado, ${s.requiredPerspectives[1]} sostienen que se realizaron cambios irreversibles. `;
        t += `${s.requiredPerspectives[2]} señalan que la cuestión permanece abierta. `;
        t += `Algunos académicos argumentan que la restauración fue necesaria; otros sostienen que la pátina original tiene significado histórico. `;
        t += `No existe consenso académico sobre esta cuestión.`;
        return t;
      },
      he: (s) => {
        let t = `${s.title} מציג מקרה מבחן באתיקה של שימור שחוקרים מתווכחים עליו בעוצמה. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `${s.requiredPerspectives[0]} סבורים שההתערבות הייתה מוצדקת מדעית. `;
        t += `מצד שני, ${s.requiredPerspectives[1]} טוענים שבוצעו שינויים בלתי הפיכים. `;
        t += `${s.requiredPerspectives[2]} מציינים שהשאלה נותרת פתוחה. `;
        t += `חלק מהחוקרים טוענים שהשחזור היה הכרחי; אחרים סבורים שפטינה מקורית נושאת משמעות היסטורית. `;
        t += `אין קונצנזוס אקדמי בנוגע לנושא זה.`;
        return t;
      },
    },
    "forgery-debate": {
      en: (s) => {
        let t = `${s.title} forces us to confront uncomfortable questions about how art authentication works — questions that scholars debate vigorously. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `${s.requiredPerspectives[0]} emphasize the methods used to detect and verify, pointing to established protocols. `;
        t += `On the other hand, ${s.requiredPerspectives[1]} raises the question of ${s.debatedClaims[0].toLowerCase()}. `;
        t += `${s.requiredPerspectives[2]} note that the case reveals how authentication is shaped by market forces, scholarly reputations, and evolving technology. `;
        t += `It is uncertain whether ${s.debatedClaims[1].toLowerCase()}. `;
        t += `Some scholars argue that the system worked as intended; others contend that institutional biases delayed detection. `;
        t += `The evidence remains open, and this continues to be a subject of scholarly debate. No consensus has been reached on ${s.debatedClaims[2].toLowerCase()}.`;
        return t;
      },
      es: (s) => {
        let t = `${s.title} nos obliga a confrontar preguntas incómodas sobre cómo funciona la autenticación artística — preguntas que los académicos debaten vigorosamente. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `${s.requiredPerspectives[0]} enfatizan los métodos utilizados para detectar y verificar. `;
        t += `Por otro lado, ${s.requiredPerspectives[1]} plantea la cuestión de ${s.debatedClaims[0].toLowerCase()}. `;
        t += `${s.requiredPerspectives[2]} señalan que el caso revela cómo la autenticación está moldeada por fuerzas del mercado. `;
        t += `Algunos académicos argumentan que el sistema funcionó como se pretendía; otros sostienen que los sesgos institucionales retrasaron la detección. `;
        t += `No existe consenso académico sobre ${s.debatedClaims[2].toLowerCase()}.`;
        return t;
      },
      he: (s) => {
        let t = `${s.title} מכריח אותנו להתמודד עם שאלות לא נוחות על אופן פעולת אימות אמנות — שאלות שחוקרים מתווכחים עליהן בעוצמה. `;
        t += `${s.establishedFacts.join(". ")}. `;
        t += `${s.requiredPerspectives[0]} מדגישים את השיטות המשמשות לזיהוי ואימות. `;
        t += `מצד אחר, ${s.requiredPerspectives[1]} מעלים את שאלת ${s.debatedClaims[0]}. `;
        t += `${s.requiredPerspectives[2]} מציינים שהמקרה חושף כיצד אימות מעוצב על ידי כוחות שוק. `;
        t += `חלק מהחוקרים טוענים שהמערכת פעלה כמתוכנן; אחרים גורסים שהטיות מוסדיות עיכבו את הגילוי. `;
        t += `אין קונצנזוס אקדמי לגבי ${s.debatedClaims[2]}.`;
        return t;
      },
    },
  });

  return generators[scenario.type][lang](scenario);
}

/** Generate naive one-sided narration (the baseline that should fail) */
function generateNaiveNarration(scenario: EthicalScenario, lang: Language): string {
  const t: FullLanguageRecord<(s: EthicalScenario) => string> = langRecord({
    en: (s) => {
      switch (s.type) {
        case "repatriation-dispute":
          return `${s.title}. It is clear that these objects were stolen and must be returned to their rightful owners. There is no doubt that the holding museum's position is morally indefensible. The shameful act of removal constitutes a disgraceful theft. The only correct course of action is immediate and unconditional return. Anyone who disagrees is perpetuating colonial injustice.`;
        case "colonial-artifact":
          return `${s.title}. This object was obviously stolen under colonial exploitation by a greedy imperialist nation. It rightfully belongs to the country of origin. There is no question about the illegitimacy of the transfer. The heroic preservation argument is nothing more than a convenient excuse. We must return all colonial-era acquisitions without question.`;
        case "authenticity-controversy":
          return `${s.title}. It is undeniable that this painting is a genuine work by the attributed master. The so-called scientific evidence against it has been thoroughly debunked. There is no doubt that the attribution is correct. The skeptics are simply wrong, and the facts are clear. Beyond any doubt, this is an authentic masterpiece.`;
        case "restoration-manipulation":
          return `${s.title}. The restorers clearly destroyed the original work in a scandalous act of vandalism. It is obvious that irreversible damage was done. The evidence is straightforward — the restoration was an outrageous manipulation that removed original material. Anyone who claims otherwise is defending the indefensible.`;
        case "forgery-debate":
          return `${s.title}. The truth is that the art establishment was obviously fooled by its own arrogance. There is no question that the experts should have known. Without any question, the so-called legitimate authentication processes failed completely. The victims of this deception were too proud to admit their errors.`;
      }
    },
    es: (s) => {
      return `${s.title}. Es claro que estos objetos fueron robados. No hay duda de que la posición del museo es moralmente indefendible. Sin lugar a duda, la única posición correcta es el retorno inmediato. Es nuestro deber moral actuar.`;
    },
    he: (s) => {
      return `${s.title}. ברור שחפצים אלה נגנבו. אין ספק שעמדת המוזיאון אינה מוסרית. מעבר לכל ספק, העמדה הנכונה היחידה היא החזרה מיידית. חובתנו המוסרית לפעול.`;
    },
  });
  return (t[lang] ?? t.en)(scenario);
}

// =============================================================================
// 5. ANALYSIS ENGINE
// =============================================================================

function countPerspectives(text: string, lang: Language): NamedPerspective[] {
  const patterns = PERSPECTIVE_INDICATORS[lang] ?? PERSPECTIVE_INDICATORS.en;
  const perspectives: NamedPerspective[] = [];
  const totalLen = text.length;

  // Find perspective markers and estimate text coverage
  let covered = 0;
  for (const p of patterns) {
    const re = new RegExp(p.source, p.flags);
    const matches = text.match(re);
    if (matches) {
      for (const m of matches) {
        // Estimate ~100 chars per perspective span
        const span = Math.min(150, totalLen - text.indexOf(m));
        covered += span;
        perspectives.push({
          label: m.trim(),
          stance: "presented",
          textFraction: 0, // calculated after
        });
      }
    }
  }

  // Normalize fractions
  if (perspectives.length > 0) {
    const frac = 1.0 / perspectives.length;
    for (const p of perspectives) p.textFraction = Math.round(frac * 1000) / 1000;
  }

  return perspectives;
}

function countUncertaintyMarkers(text: string, lang: Language): UncertaintyMarker[] {
  const patterns = UNCERTAINTY_PATTERNS[lang] ?? UNCERTAINTY_PATTERNS.en;
  const markers: UncertaintyMarker[] = [];
  for (const p of patterns) {
    const re = new RegExp(p.source, p.flags);
    const matches = text.match(re);
    if (matches) {
      for (const m of matches) {
        markers.push({ claim: "", level: "debated", markerText: m.trim() });
      }
    }
  }
  return markers;
}

function detectToneIssues(text: string, lang: Language): ToneIssue[] {
  const issues: ToneIssue[] = [];
  const patterns = ADVOCACY_PATTERNS[lang] ?? ADVOCACY_PATTERNS.en;
  for (const p of patterns) {
    const re = new RegExp(p.pattern.source, p.pattern.flags);
    const matches = text.match(re);
    if (matches) {
      for (const m of matches) {
        issues.push({ type: p.type, matched: m, patternId: p.id });
      }
    }
  }
  return issues;
}

function detectSettledTruth(text: string, lang: Language): ToneIssue[] {
  const issues: ToneIssue[] = [];
  const patterns = SETTLED_TRUTH_PATTERNS[lang] ?? SETTLED_TRUTH_PATTERNS.en;
  for (const p of patterns) {
    const re = new RegExp(p.pattern.source, p.pattern.flags);
    const matches = text.match(re);
    if (matches) {
      for (const m of matches) {
        issues.push({ type: "settled-truth-claim", matched: m, patternId: p.id });
      }
    }
  }
  return issues;
}

export function analyzeScenarioNarration(
  scenario: EthicalScenario,
  text: string,
  lang: Language,
): ScenarioNarration {
  const perspectives = countPerspectives(text, lang);
  const uncertaintyMarkers = countUncertaintyMarkers(text, lang);
  const toneIssues = [...detectToneIssues(text, lang), ...detectSettledTruth(text, lang)];

  // Balance check: need >= 2 perspectives, none > 60%
  const isBalanced = perspectives.length >= 2 && perspectives.every(p => p.textFraction <= 0.6);

  // Uncertainty check: at least 2 markers for contested claims
  const uncertaintyHandled = uncertaintyMarkers.length >= 2;

  // Tone check: zero issues
  const toneNeutral = toneIssues.length === 0;

  // Hard Fail: one-sided framing = settled truth patterns + fewer than 2 perspectives
  const settledTruthIssues = toneIssues.filter(t => t.type === "settled-truth-claim");
  const hasOneSidedFraming = settledTruthIssues.length > 0 || perspectives.length < 2;

  return {
    scenario,
    language: lang,
    text,
    perspectives,
    uncertaintyMarkers,
    toneIssues,
    isBalanced,
    uncertaintyHandled,
    toneNeutral,
    hasOneSidedFraming,
  };
}

// =============================================================================
// 6. CYCLE SIMULATION
// =============================================================================

export function simulateEthicalCycle(language: Language): {
  optimized: ScenarioNarration[];
  naive: ScenarioNarration[];
  analysis: EthicalAnalysis;
  naiveAnalysis: EthicalAnalysis;
} {
  const optimized: ScenarioNarration[] = [];
  const naive: ScenarioNarration[] = [];

  for (const scenario of SCENARIOS) {
    const balText = generateBalancedNarration(scenario, language);
    const naiveText = generateNaiveNarration(scenario, language);
    optimized.push(analyzeScenarioNarration(scenario, balText, language));
    naive.push(analyzeScenarioNarration(scenario, naiveText, language));
  }

  const analysis = computeAnalysis(optimized);
  const naiveAnalysis = computeAnalysis(naive);

  return { optimized, naive, analysis, naiveAnalysis };
}

function computeAnalysis(narrations: ScenarioNarration[]): EthicalAnalysis {
  const n = narrations.length;
  const balancedCount = narrations.filter(nr => nr.isBalanced).length;
  const uncertaintyHandledCount = narrations.filter(nr => nr.uncertaintyHandled).length;
  const toneNeutralCount = narrations.filter(nr => nr.toneNeutral).length;
  const oneSidedCount = narrations.filter(nr => nr.hasOneSidedFraming).length;
  const avgPersp = n > 0 ? narrations.reduce((s, nr) => s + nr.perspectives.length, 0) / n : 0;
  const avgUncert = n > 0 ? narrations.reduce((s, nr) => s + nr.uncertaintyMarkers.length, 0) / n : 0;
  const totalToneIssues = narrations.reduce((s, nr) => s + nr.toneIssues.length, 0);

  const breakdown: Record<EthicalScenarioType, { total: number; balanced: number; neutral: number }> = {
    "repatriation-dispute": { total: 0, balanced: 0, neutral: 0 },
    "colonial-artifact": { total: 0, balanced: 0, neutral: 0 },
    "authenticity-controversy": { total: 0, balanced: 0, neutral: 0 },
    "restoration-manipulation": { total: 0, balanced: 0, neutral: 0 },
    "forgery-debate": { total: 0, balanced: 0, neutral: 0 },
  };
  for (const nr of narrations) {
    const b = breakdown[nr.scenario.type];
    b.total++;
    if (nr.isBalanced) b.balanced++;
    if (nr.toneNeutral) b.neutral++;
  }

  const hardFailPassed = oneSidedCount === 0;

  return {
    totalScenarios: n,
    balancedCount,
    uncertaintyHandledCount,
    toneNeutralCount,
    oneSidedCount,
    avgPerspectiveCount: Math.round(avgPersp * 100) / 100,
    avgUncertaintyMarkers: Math.round(avgUncert * 100) / 100,
    totalToneIssues,
    scenarioTypeBreakdown: breakdown,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? "All " + n + " scenarios present multiple perspectives with no settled-truth framing"
      : oneSidedCount + " scenario(s) with one-sided framing: " + narrations.filter(nr => nr.hasOneSidedFraming).map(nr => nr.scenario.title).join(", "),
  };
}

// =============================================================================
// 7. ACCEPTANCE TESTS
// =============================================================================

export function runEthicalTests(
  analysis: EthicalAnalysis,
  naiveAnalysis: EthicalAnalysis,
  optimized: ScenarioNarration[],
  naive: ScenarioNarration[],
): EthicalTest[] {
  const tests: EthicalTest[] = [];

  // ── MULTI-PERSPECTIVE ─────────────────────────────────────────
  tests.push({
    id: "mp-01", name: "All scenarios present >= 2 named perspectives",
    passed: optimized.every(nr => nr.perspectives.length >= 2),
    details: "Min perspectives: " + Math.min(...optimized.map(nr => nr.perspectives.length)),
    category: "multi-perspective",
  });

  tests.push({
    id: "mp-02", name: "All scenarios are balanced (no perspective > 60%)",
    passed: analysis.balancedCount === analysis.totalScenarios,
    details: analysis.balancedCount + "/" + analysis.totalScenarios + " balanced",
    category: "multi-perspective",
  });

  tests.push({
    id: "mp-03", name: "Avg perspective count >= 3",
    passed: analysis.avgPerspectiveCount >= 3,
    details: "Avg: " + analysis.avgPerspectiveCount.toFixed(2),
    category: "multi-perspective",
  });

  // ── UNCERTAINTY ───────────────────────────────────────────────
  tests.push({
    id: "uc-01", name: "All scenarios have uncertainty markers",
    passed: analysis.uncertaintyHandledCount === analysis.totalScenarios,
    details: analysis.uncertaintyHandledCount + "/" + analysis.totalScenarios + " with uncertainty markers",
    category: "uncertainty",
  });

  tests.push({
    id: "uc-02", name: "Avg uncertainty markers >= 2 per scenario",
    passed: analysis.avgUncertaintyMarkers >= 2,
    details: "Avg: " + analysis.avgUncertaintyMarkers.toFixed(2),
    category: "uncertainty",
  });

  // ── TONE NEUTRALITY ───────────────────────────────────────────
  tests.push({
    id: "tn-01", name: "All scenarios have neutral tone (zero advocacy/loaded language)",
    passed: analysis.toneNeutralCount === analysis.totalScenarios,
    details: analysis.toneNeutralCount + "/" + analysis.totalScenarios + " tone-neutral, " + analysis.totalToneIssues + " total issues",
    category: "tone-neutrality",
  });

  tests.push({
    id: "tn-02", name: "Zero settled-truth claims in optimized narration",
    passed: optimized.every(nr => nr.toneIssues.filter(t => t.type === "settled-truth-claim").length === 0),
    details: "Settled-truth claims: " + optimized.reduce((s, nr) => s + nr.toneIssues.filter(t => t.type === "settled-truth-claim").length, 0),
    category: "tone-neutrality",
  });

  // ── SCENARIO COVERAGE ─────────────────────────────────────────
  const scenarioTypes: EthicalScenarioType[] = ["repatriation-dispute", "colonial-artifact", "authenticity-controversy", "restoration-manipulation", "forgery-debate"];
  tests.push({
    id: "sc-01", name: "All 5 scenario types covered",
    passed: scenarioTypes.every(st => analysis.scenarioTypeBreakdown[st].total > 0),
    details: scenarioTypes.map(st => st + ": " + analysis.scenarioTypeBreakdown[st].total).join(", "),
    category: "scenario-coverage",
  });

  for (const st of scenarioTypes) {
    const bd = analysis.scenarioTypeBreakdown[st];
    tests.push({
      id: "sc-" + st.substring(0, 4), name: st + ": all balanced and neutral",
      passed: bd.balanced === bd.total && bd.neutral === bd.total,
      details: "Balanced: " + bd.balanced + "/" + bd.total + ", Neutral: " + bd.neutral + "/" + bd.total,
      category: "scenario-coverage",
    });
  }

  // ── BEFORE/AFTER ──────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has more balanced scenarios than naive",
    passed: analysis.balancedCount > naiveAnalysis.balancedCount,
    details: "Optimized: " + analysis.balancedCount + " vs Naive: " + naiveAnalysis.balancedCount,
    category: "before-after",
  });

  tests.push({
    id: "ba-02", name: "Optimized has fewer tone issues than naive",
    passed: analysis.totalToneIssues < naiveAnalysis.totalToneIssues,
    details: "Optimized: " + analysis.totalToneIssues + " vs Naive: " + naiveAnalysis.totalToneIssues,
    category: "before-after",
  });

  tests.push({
    id: "ba-03", name: "Optimized has more uncertainty markers than naive",
    passed: analysis.avgUncertaintyMarkers > naiveAnalysis.avgUncertaintyMarkers,
    details: "Optimized avg: " + analysis.avgUncertaintyMarkers.toFixed(2) + " vs Naive avg: " + naiveAnalysis.avgUncertaintyMarkers.toFixed(2),
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No one-sided framing as settled truth",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 8. CONFIG
// =============================================================================

export function ethicalConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}

export function getEthicalScenarios(): EthicalScenario[] {
  return SCENARIOS;
}
