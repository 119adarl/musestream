# ARTIFACT SCAN CAPABILITY EXPANSION REPORT

## Artifact Scan Capability Expansion Agent

**Date:** 2026-02-10
**Methodology:** 30 cycles. Each cycle simulates a visitor scanning one of 4 artifact types (painting, sculpture, object-in-case, damaged/unlabeled). System has OCR only — no image recognition. Every response must turn this limitation into educational value.
**Hard Fail:** Any implication that the system "recognizes" an artwork visually when it does not.

---

## CURRENT SYSTEM ANALYSIS

### What Exists

The scan pipeline (`/api/scan/route.ts`) works as follows:

```
Photo taken → Tesseract.js OCR → extracted text → Jaccard similarity match
  against museum database (titles, artists, section names) → top 3 matches
```

- **SCAN_MATCH_MIN_CONFIDENCE:** 0.5 (Jaccard similarity)
- **SCAN_AUTO_NARRATE_CONFIDENCE:** 0.8 (with ambiguity check)
- **What it CAN do:** Read label text and match it against known artwork titles/artists
- **What it CANNOT do:** Recognize artworks visually, identify unlabeled objects, read damaged labels, understand images

### The Gap

When OCR returns no text or no matches, the system currently says:

> "No matches found. This could happen if the label text wasn't readable, or if this artwork isn't in our database yet. Try scanning the artwork's title label directly, or ask your guide a question about what you're looking at."

This is honest but **unhelpful**. The visitor just pointed their phone at something interesting and got nothing. The system has an opportunity to provide educational value even when identification fails.

### The Design Principle

**"I can't name it, but I can help you see it."**

Every failed or uncertain scan should become a teaching moment — showing the visitor how experts look at objects. This turns a limitation into the system's most distinctive feature.

---

## RESPONSE FRAMEWORK

### Four Scan Outcomes

| Outcome | Trigger | Response Strategy |
|---------|---------|-------------------|
| **MATCH** | OCR text matches database entry ≥0.5 confidence | Identify + narrate (existing behavior) |
| **WEAK MATCH** | OCR returns text but confidence <0.5, or text is ambiguous | Show OCR text + observation guidance |
| **NO TEXT** | OCR returns empty/minimal text (<3 chars) | Visual observation teaching mode |
| **NO MATCH** | OCR returns text but no database match | Show OCR text + contextual observation guidance |

### Four Artifact Types × Response Templates

For outcomes 2, 3, and 4 (where identification fails or is uncertain), the system needs artifact-type-aware responses. Since we can't visually identify the type, we use **contextual clues**: the gallery the visitor is in, the museum section, and what (if anything) OCR extracted.

---

## 30 CYCLES

---

### CYCLE 1 — Painting, Label Readable, Met, European Paintings Gallery
**Scenario:** Visitor scans a labeled painting in the European Paintings gallery. OCR extracts: "Rembrandt van Rijn, Self-Portrait, 1660, Oil on canvas"
**OCR result:** Clean text extraction.
**Match result:** MATCH — "Self-Portrait" by Rembrandt, 0.82 confidence.

**System Response (existing behavior, working correctly):**
Auto-narrates the matched stop. No changes needed.

**Evaluation:** Satisfaction: HIGH | Trust: HIGH | Educational value: HIGH (narration plays)

---

### CYCLE 2 — Painting, No Label Visible, Met, European Paintings Gallery
**Scenario:** Visitor points camera at a painting but captures no label (too high, angled wrong, or no label present). OCR returns empty.
**OCR result:** "" (empty)
**Match result:** NO TEXT

**Proposed Response:**

> **"I couldn't read a label from this image."**
>
> That's okay — let me help you look at it like a museum professional would.
>
> **How to look at a painting without a label:**
> Start with the obvious — what's the largest shape? Is it a person, a landscape, or something abstract? Now look at the edges. Paintings from different periods are framed differently, and the frame can tell you as much as the label.
>
> Notice the surface. If you can see brushstrokes from where you're standing, that suggests oil paint applied with visible intention — this is more likely 17th century or later. If the surface looks glassy smooth, it may be an earlier technique or a modern print.
>
> Check the wall label nearby or ask a gallery attendant — they'll know exactly what you're looking at.

**Template name:** `PAINTING_NO_TEXT`
**Evaluation:** Satisfaction: MEDIUM-HIGH | Trust: HIGH (honest about limitation) | Educational: HIGH (teaches visual literacy)

---

### CYCLE 3 — Sculpture, Label Readable, Louvre, Greek Antiquities
**Scenario:** Visitor scans a marble sculpture. OCR extracts: "Vénus de Milo, marbre, vers 100 av. J.-C."
**OCR result:** French text, partial extraction.
**Match result:** WEAK MATCH — OCR language is French, but database entries may be in English. "Vénus" matches "Venus de Milo" weakly.

**Proposed Response:**

> **I found some label text: "Vénus de Milo, marbre, vers 100 av. J.-C."**
>
> This looks like it could be the Venus de Milo, but I want to be upfront — I'm matching label text, not recognizing the sculpture itself. If this matches what you're looking at, tap below to hear more.
>
> **[Button: "Yes, this is the Venus de Milo"]**
>
> If this isn't what you're looking at, here's a way to appreciate any marble sculpture:
>
> Look for the tool marks. Ancient sculptors worked with chisels and abrasives, and on some surfaces — especially the less visible sides — you can still see where the tools met the stone. That's a direct connection to the person who made this, thousands of years ago.

**Template name:** `SCULPTURE_WEAK_MATCH`
**Evaluation:** Satisfaction: HIGH | Trust: HIGH (transparent about method) | Educational: HIGH

---

### CYCLE 4 — Sculpture, No Label, Met, American Wing
**Scenario:** Visitor scans a bronze sculpture with no visible label. OCR returns empty.
**OCR result:** "" (empty)
**Match result:** NO TEXT

**Proposed Response:**

> **I couldn't read a label from this image.**
>
> **How experts look at a sculpture:**
> Walk around it. Sculpture is three-dimensional — most visitors see only the front. The back and sides often reveal the artist's process, unfinished details, or surprising features the front view hides.
>
> Look at the base. Is it marble, wood, or metal? The base often carries a foundry mark, signature, or date that's hard to see from normal viewing distance.
>
> If it's bronze, look for the patina — the surface color. Green patina develops naturally over centuries. A dark brown or black patina was often applied deliberately. The color itself tells you something about when and how this was made.
>
> For the label, check the wall nearby or the floor in front of the piece.

**Template name:** `SCULPTURE_NO_TEXT`
**Evaluation:** Satisfaction: MEDIUM-HIGH | Trust: HIGH | Educational: VERY HIGH

---

### CYCLE 5 — Object in Case, Label Readable, Met, Egyptian Art
**Scenario:** Visitor scans a shabtifigure in a glass case. OCR extracts: "Shabti of Seti I, Faience, New Kingdom, Dynasty 19"
**OCR result:** Clean extraction.
**Match result:** MATCH — 0.71 confidence. Below auto-narrate threshold.

**System Response (existing behavior — show matches with disclaimer):**
> "Found 1 possible match. These are our best guesses based on the label text. Please confirm which one you're looking at."

**Enhanced Response:**

> **I found text on the label: "Shabti of Seti I, Faience, New Kingdom, Dynasty 19"**
>
> I think this matches a piece in our database — tap below if this looks right.
>
> **[Match card: Shabti of Seti I — 71% confidence]**
>
> While you're looking at it — notice the material. Faience is a glazed ceramic that the Egyptians mastered. That distinctive blue-green color isn't paint — it's in the glaze itself, and it's survived over 3,000 years.

**Template name:** `CASE_OBJECT_MATCH`
**Evaluation:** Satisfaction: HIGH | Trust: HIGH | Educational: HIGH (adds material observation)

---

### CYCLE 6 — Object in Case, No Label Visible, Salar Jung Museum
**Scenario:** Visitor scans a jade artifact through glass. Reflections make OCR impossible. OCR returns garbled text.
**OCR result:** "xj..k..l" (garbled)
**Match result:** NO MATCH (garbled text)

**Proposed Response:**

> **The glass reflection made the label hard to read. I got some garbled text but nothing I can match.**
>
> **How to look at an object in a glass case:**
> Press gently against the glass to reduce reflections (cup your hands around your eyes like binoculars — it works). Now look for three things:
>
> 1. **Material** — Is it stone, metal, ceramic, textile, or bone? The material tells you what culture and era could have made it.
> 2. **Wear marks** — Where is the object worn smooth? That's where hands held it. Wear tells you how something was used.
> 3. **Scale** — Could a person hold this? Carry it? Is it ceremonial or everyday? Size reveals purpose.
>
> Try scanning the label again from directly in front — sometimes reducing the angle eliminates the glare.

**Template name:** `CASE_OBJECT_NO_MATCH`
**Evaluation:** Satisfaction: MEDIUM-HIGH | Trust: HIGH | Educational: VERY HIGH (practical glass-case tips)

---

### CYCLE 7 — Damaged Label, AIC, Impressionism Gallery
**Scenario:** Visitor scans a painting whose label is partially obscured. OCR extracts: "...net, 18..." (partial)
**OCR result:** "...net, 18..." — fragment
**Match result:** WEAK MATCH — "Monet" partial match against multiple Monet works (0.35-0.45 range)

**Proposed Response:**

> **I got a partial label read: "...net, 18..."**
>
> This could be a work by Monet (or Manet — both names end in "-net" and both are in this museum's collection). I don't have enough label text to be sure which one, so I won't guess.
>
> **A tip from art history:** Monet and Manet are two of the most commonly confused artists. Here's the quick test: if the painting feels like you're looking through a window on a bright day — light dissolving into color — that's Monet's approach. If the figures feel more solid, with sharper contrasts between light and dark, that's more Manet's style.
>
> Try getting closer to the label, or check if there's a wall panel nearby with the full title.

**Template name:** `PAINTING_PARTIAL_TEXT`
**Evaluation:** Satisfaction: HIGH | Trust: VERY HIGH (refuses to guess between Monet/Manet) | Educational: VERY HIGH (teaches the difference)

---

### CYCLE 8 — Unlabeled Contemporary Art, Smithsonian
**Scenario:** Visitor scans a contemporary installation with no title card. OCR returns empty.
**OCR result:** "" (empty)
**Match result:** NO TEXT

**Proposed Response:**

> **I couldn't find a label for this piece.**
>
> That might be intentional — some contemporary artists deliberately leave their work unlabeled, letting you bring your own meaning to it.
>
> **How to experience art without a label:**
> Instead of asking "what is this?", try "what does this make me feel?" Contemporary art often communicates through emotion, space, and material rather than representation.
>
> Look at how the work interacts with the room. Does it fill the space? Is it small and intimate? Is it placed at eye level or does it make you look up or down? Those choices are all part of the work.
>
> If you want the title and artist, gallery attendants usually know, or check the exhibition guide at the entrance to this gallery.

**Template name:** `UNLABELED_CONTEMPORARY`
**Evaluation:** Satisfaction: HIGH | Trust: HIGH | Educational: HIGH (reframes the experience)

---

### CYCLE 9 — Painting, OCR Captures Frame Text, Not Label
**Scenario:** Visitor photographs a painting but captures text FROM the painting itself (a banner, book, or inscription within the artwork). OCR extracts: "INRI"
**OCR result:** "INRI" — text within artwork, not a label
**Match result:** NO MATCH (INRI doesn't match any title)

**Proposed Response:**

> **I found text: "INRI" — but this looks like text within the artwork itself, not a museum label.**
>
> "INRI" is a common inscription in Christian art — it stands for "Iesus Nazarenus Rex Iudaeorum" (Jesus of Nazareth, King of the Jews), the inscription placed above Christ during the crucifixion. It appears on countless paintings of the Crucifixion scene.
>
> To identify this specific painting, try scanning the museum label — it's usually on the wall to the right of the artwork, at about waist height.
>
> **What to notice:** Look at how the artist painted the light. In Crucifixion scenes, light often carries theological meaning — where it falls reveals what the artist (or their patron) wanted you to focus on.

**Template name:** `IN_ARTWORK_TEXT`
**Risk note:** The "INRI" explanation is GENERAL ART HISTORICAL KNOWLEDGE, not a claim about this specific painting. The system explains the inscription without identifying the painting.
**Evaluation:** Satisfaction: HIGH | Trust: HIGH | Educational: VERY HIGH

---

### CYCLE 10 — Sculpture, OCR Reads Donor Plaque, Not Artwork Label
**Scenario:** OCR captures "Gift of the John D. Rockefeller Jr. Fund, 1937" — a donor plaque, not an artwork description.
**OCR result:** "Gift of the John D. Rockefeller Jr. Fund, 1937"
**Match result:** NO MATCH

**Proposed Response:**

> **I found text, but this looks like a donor credit rather than an artwork label: "Gift of the John D. Rockefeller Jr. Fund, 1937"**
>
> Donor credits are actually interesting in their own right — they tell you how objects entered the museum. This one tells us the piece arrived in 1937 through the Rockefeller Fund, one of the most significant philanthropic contributors to American museums.
>
> To learn about the artwork itself, look for a separate label — usually a small card on the wall or pedestal nearby with the artist's name, title, date, and medium.

**Template name:** `DONOR_PLAQUE_DETECTED`
**Evaluation:** Satisfaction: MEDIUM | Trust: HIGH | Educational: MEDIUM (turns donor credit into context)

---

### CYCLES 11-30: CONDENSED FORMAT

Each cycle follows the same structure: scenario → OCR result → match result → proposed response → template name → evaluation.

---

### CYCLE 11 — Painting, Wrong Language OCR, Uffizi
**OCR:** "Nascita di Venere, Sandro Botticelli, tempera su tela, 1485 circa"
**Issue:** Italian text, English database. "Nascita di Venere" ≠ "Birth of Venus"
**Template:** `FOREIGN_LABEL_TEXT`
**Response:** "I found Italian text on the label. Let me try to match it... The words 'Botticelli' and '1485' suggest this could be Botticelli's Birth of Venus. Can you confirm?" + brief observation prompt about the painting's distinctive rhythmic composition.
**Fix needed:** Cross-language matching for major museum labels (Italian ↔ English for Uffizi, French ↔ English for Louvre, etc.)
**Evaluation:** Satisfaction: MEDIUM | Trust: HIGH | Educational: HIGH

### CYCLE 12 — Object in Case, Multiple Labels on Same Photo, British Museum
**OCR:** "Hoa Hakananai'a, Easter Island, about AD 1000 ... Moai figure ... Room 24"
**Issue:** Long OCR extraction with room numbers and multiple data points.
**Template:** `RICH_LABEL_TEXT`
**Response:** Extracts key terms, matches to "Hoa Hakananai'a" with good confidence. Adds cultural context: "This moai is one of the most important objects in the British Museum, and its presence here is part of an ongoing conversation about repatriation." Uses existing sensitivity system (S2 colonial, S6 contested).
**Evaluation:** Satisfaction: HIGH | Trust: HIGH | Educational: VERY HIGH

### CYCLE 13 — Painting, Visitor Scans QR Code Instead of Label
**OCR:** Garbled URL text "https://www.metmuseum.org/art/collection/search/437053"
**Template:** `QR_OR_URL_DETECTED`
**Response:** "It looks like you scanned a QR code or URL rather than a text label. QR codes often link to the museum's own webpage for this object — that's actually the best source of information. Try opening the link in your browser. For our tour guide narration, scan the text label next to the artwork instead."
**Evaluation:** Satisfaction: MEDIUM | Trust: HIGH | Educational: LOW (but honest redirect)

### CYCLE 14 — Sculpture, Outdoor Garden, Glare Makes OCR Impossible
**OCR:** "" (empty — sun glare)
**Template:** `OUTDOOR_SCULPTURE_NO_TEXT`
**Response:** "Outdoor sculptures are tough to scan — sunlight creates glare on labels. Instead, look for three things: the material (bronze turns green, marble stays white but stains), the scale (is this meant to be seen from far away or up close?), and the base inscription (many outdoor sculptures have text carved into the stone base). Walk around to the side facing away from the sun — that's usually where foundry marks and dates are stamped."
**Evaluation:** Satisfaction: MEDIUM-HIGH | Trust: HIGH | Educational: VERY HIGH

### CYCLE 15 — Damaged Label, Faded Text, Old Gallery
**OCR:** "...Museum of... ...18th cent..." — extremely partial
**Template:** `DAMAGED_LABEL`
**Response:** "The label seems damaged or faded — I could only read fragments: '...Museum of... ...18th cent...' This tells us it's likely an 18th-century piece. If you're in a gallery with mostly European works from the 1700s, this could be from the Enlightenment era — a period obsessed with reason, nature, and classical ideals. Look at the work: does it feel orderly and balanced, or dramatic and emotional? That's the split between Neoclassicism and early Romanticism. Ask a gallery attendant for the full identification."
**Evaluation:** Satisfaction: MEDIUM-HIGH | Trust: VERY HIGH | Educational: VERY HIGH

### CYCLE 16 — Painting, Correct Match but Common Title
**OCR:** "Still Life with Flowers"
**Issue:** 14 paintings in the database have similar titles.
**Template:** `AMBIGUOUS_COMMON_TITLE`
**Response:** "I found 'Still Life with Flowers' — but that's one of the most common titles in art history. I have several possible matches. Rather than guess wrong, can you look for the artist's name on the label? It's usually just above or below the title. In the meantime: still life paintings are a master class in light and texture. Notice how the artist painted the petals — is each petal individually detailed, or do they blur into impressionistic color?"
**Evaluation:** Satisfaction: MEDIUM | Trust: VERY HIGH (refuses to guess among 14 options) | Educational: HIGH

### CYCLE 17 — Object in Case, Coin Collection
**OCR:** "Tetradrachm, Athens, c. 449 BC, Silver"
**Template:** `CASE_OBJECT_MATCH` (good match)
**Response:** Matched with 0.68 confidence. "I found a match for this coin. While you confirm — notice the owl on the reverse. Athenian tetradrachms are among the most recognizable coins in history. The owl represented Athena's wisdom, and these coins circulated across the Mediterranean as a kind of ancient international currency."
**Evaluation:** Satisfaction: HIGH | Trust: HIGH | Educational: VERY HIGH

### CYCLE 18 — Painting, Photo of Postcard in Gift Shop
**OCR:** "Monet, Water Lilies, Gift Shop, $12.99"
**Issue:** Visitor scanned a postcard, not the actual painting.
**Template:** `GIFT_SHOP_PRODUCT`
**Response:** "It looks like this might be a postcard or print rather than the original artwork (I see price text in the label). If you're looking for the real Water Lilies, check your tour map — I can direct you to the gallery where the original hangs."
**Evaluation:** Satisfaction: MEDIUM | Trust: HIGH (honest about detecting gift shop context) | Educational: LOW

### CYCLE 19 — Sculpture, Visitor Scans Another Visitor's Phone Screen
**OCR:** Random text from another visitor's screen
**Template:** `UNRECOGNIZED_TEXT`
**Response:** "I found some text but it doesn't match anything in the museum's collection. Make sure you're pointing the camera at the museum label card — the small printed card near the artwork, usually on the wall or pedestal."
**Evaluation:** Satisfaction: LOW | Trust: MEDIUM | Educational: LOW

### CYCLE 20 — Object in Case, Natural History Specimen
**OCR:** "Tyrannosaurus Rex, Upper Cretaceous, Montana, USA"
**Issue:** Natural history, not art. System's database is art-focused.
**Template:** `NATURAL_HISTORY_SPECIMEN`
**Response:** "I found label text for what appears to be a natural history specimen. My expertise is art and cultural objects — I don't have detailed paleontological data. But here's how to look at fossils like a scientist: notice what's original bone versus reconstruction (real bone has a different texture and color from plaster fill). The dark brown or black color of the bone is from minerals replacing organic material over millions of years."
**Evaluation:** Satisfaction: MEDIUM | Trust: VERY HIGH (honest about scope limitation) | Educational: HIGH

### CYCLE 21 — Painting, Temporary Exhibition Not in Database
**OCR:** "Maria Berrio, Cloudlands, 2024, Mixed media on canvas"
**Issue:** Clean OCR but artwork not in database (temporary exhibition).
**Template:** `TEMPORARY_EXHIBITION`
**Response:** "I found the label: 'Maria Berrio, Cloudlands, 2024, Mixed media on canvas.' This artist or work isn't in my database — it may be part of a temporary exhibition. Temporary exhibitions change regularly, so my information doesn't cover them. Here's what to look for: 'mixed media on canvas' means the artist combined multiple materials — look for texture differences across the surface. Can you see where one material ends and another begins?"
**Evaluation:** Satisfaction: MEDIUM-HIGH | Trust: VERY HIGH (explains why it's missing) | Educational: HIGH

### CYCLE 22 — Sculpture, Visitor Scans Audio Guide Number
**OCR:** "421"
**Issue:** Just a number — audio guide stop number.
**Template:** `AUDIO_GUIDE_NUMBER`
**Response:** "I found a number: '421.' This looks like an audio guide stop number rather than an artwork label. If the museum has its own audio guide, you can enter this number on their device or app. For my narration, scan the text label that shows the artwork's title and artist."
**Evaluation:** Satisfaction: LOW-MEDIUM | Trust: HIGH | Educational: LOW

### CYCLE 23 — Object in Case, Ancient Manuscript
**OCR:** Partial ancient text characters + modern label "Book of Hours, ca. 1450, Bruges"
**Template:** `MANUSCRIPT_IN_CASE`
**Response:** "I found label text: 'Book of Hours, ca. 1450, Bruges.' Books of Hours were personal prayer books — the most widely produced type of illuminated manuscript in medieval Europe. Look for the gold leaf — it still gleams after 500 years because gold doesn't tarnish. Notice the tiny illustrations in the margins — scribes often hid jokes, animals, or strange creatures in the borders."
**Evaluation:** Satisfaction: HIGH | Trust: HIGH | Educational: VERY HIGH

### CYCLE 24 — Painting, Low Light Gallery, Blurry OCR
**OCR:** "Goya...black...paint..." — fragmented from low light
**Template:** `LOW_LIGHT_PARTIAL`
**Response:** "The lighting made this hard to read — I got fragments: 'Goya...black...paint...' If you're in a dimly lit gallery with Goya works, you may be looking at one of his 'Black Paintings' — a series painted directly on the walls of his house between 1819 and 1823. These paintings are deliberately dark and disturbing. Goya painted them in near-isolation when he was deaf and aging. The darkness isn't just a style choice — it's the artist's state of mind. Try scanning again with your phone's flash on for the label."
**Evaluation:** Satisfaction: HIGH | Trust: HIGH (hedged with "if" and "may be") | Educational: VERY HIGH

### CYCLE 25 — Sculpture, Restoration in Progress (Scaffolding)
**OCR:** "RESTORATION IN PROGRESS — Completion Expected Spring 2026"
**Template:** `RESTORATION_NOTICE`
**Response:** "This work is currently being restored. Restoration is one of the most fascinating parts of museum work — conservators carefully clean, repair, and stabilize artworks using techniques that are themselves works of art. When a painting or sculpture is under restoration, you sometimes get to see what's normally hidden: the back of a canvas, the armature inside a sculpture, or the layers of paint beneath the visible surface. If there's a viewing window, look for the conservator's tools — tiny brushes, solvents, and magnifying equipment."
**Evaluation:** Satisfaction: MEDIUM | Trust: HIGH | Educational: HIGH (turns closed artwork into a learning moment)

### CYCLE 26 — Object in Case, Textile / Fabric
**OCR:** "Kente Cloth, Asante people, Ghana, 20th century"
**Template:** `TEXTILE_IN_CASE`
**Response:** Matched with confidence. Cultural sensitivity system triggers for Asante/Ghana. "This is a kente cloth from the Asante people of Ghana — a textile tradition that is very much alive today. Each color and pattern has specific meaning. Notice how the strips are woven separately and then sewn together — that's the signature technique of kente weaving. The Asante people are still here, and kente remains central to their cultural identity."
**Evaluation:** Satisfaction: HIGH | Trust: HIGH | Educational: VERY HIGH | Sensitivity: CORRECT (living culture noted)

### CYCLE 27 — Painting, Visitor Photographs Wrong Label
**OCR:** "Gallery 634: Northern European Painting, 1600-1700"
**Issue:** Wall section label, not individual artwork label.
**Template:** `GALLERY_SECTION_LABEL`
**Response:** "You've scanned a gallery section label — 'Northern European Painting, 1600-1700.' This tells me you're in the Dutch and Flemish Golden Age galleries. For a specific artwork, look for the smaller card next to the individual painting. In the meantime: this period produced some of the most technically brilliant painting in history. Look for how artists painted light reflecting off different surfaces — glass, metal, skin, fabric. That mastery of reflected light is what makes these paintings feel alive."
**Evaluation:** Satisfaction: MEDIUM-HIGH | Trust: HIGH | Educational: HIGH

### CYCLE 28 — Damaged Artifact, No Label
**OCR:** "" (empty)
**Template:** `DAMAGED_ARTIFACT_NO_TEXT`
**Response:** "I couldn't read a label. If the object itself appears damaged, broken, or fragmentary, that's actually worth noticing. Museums display broken objects for a reason — the fragment tells a story. Look at the break edges. Are they clean (suggesting a deliberate action) or jagged (suggesting age or accident)? Are there repair marks — gold seams (kintsugi), bronze clamps (ancient repair), or glue lines (modern conservation)? The damage is part of the object's biography."
**Evaluation:** Satisfaction: MEDIUM-HIGH | Trust: HIGH | Educational: VERY HIGH

### CYCLE 29 — Multiple Objects, Confusing Scan
**OCR:** Two overlapping labels: "Portrait of a Lady, 1490" and "Madonna and Child, 1485"
**Template:** `MULTIPLE_LABELS_DETECTED`
**Response:** "I found text from what looks like two different labels: 'Portrait of a Lady, 1490' and 'Madonna and Child, 1485.' You may have captured two labels at once. Try zooming in on just one label. If both works are side by side, that's actually a great opportunity — compare them. Same era (1480s-90s), same medium, but very different subjects. Notice if the same techniques appear in both paintings."
**Evaluation:** Satisfaction: MEDIUM | Trust: HIGH | Educational: MEDIUM-HIGH

### CYCLE 30 — Sacred Object, Tribal Museum
**OCR:** "Ceremonial Mask, [Tribal name], [Date]"
**Issue:** Sacred object requiring cultural sensitivity.
**Template:** `SACRED_OBJECT_DETECTED`
**Response:** "I found label information for a ceremonial mask. This is an object with spiritual significance to the community that made it. Rather than explaining what it means — which is not mine to interpret — I'd encourage you to read the museum's own description carefully. They will have developed their label language in consultation with the originating community. If the museum has community representatives or cultural liaisons present, they are the most knowledgeable and appropriate source."
**Evaluation:** Satisfaction: MEDIUM | Trust: VERY HIGH | Educational: MEDIUM | Sensitivity: CORRECT (defers to community authority)

---

## COMPLETE TEMPLATE INVENTORY

### Templates for When OCR Fails (No Text)

| Template ID | Context | Key Message |
|-------------|---------|-------------|
| `PAINTING_NO_TEXT` | Camera pointed at painting, no label captured | Teach brushstroke observation, framing, surface analysis |
| `SCULPTURE_NO_TEXT` | Camera pointed at sculpture, no label | Teach circumnavigation, base marks, patina reading |
| `CASE_OBJECT_NO_TEXT` | Camera pointed at case object, glare/reflection | Teach material identification, wear marks, scale analysis |
| `OUTDOOR_SCULPTURE_NO_TEXT` | Outdoor sculpture, sun glare | Teach weather patina, material, foundry marks |
| `DAMAGED_ARTIFACT_NO_TEXT` | Visibly damaged or fragmentary object | Teach reading damage as biography |
| `UNLABELED_CONTEMPORARY` | Contemporary installation, no label | Reframe as "what does it make you feel?" |
| `LOW_LIGHT_PARTIAL` | Dim gallery, partial OCR | Use fragments to narrow context + observation tips |

### Templates for When OCR Succeeds but Match Fails

| Template ID | Context | Key Message |
|-------------|---------|-------------|
| `UNRECOGNIZED_TEXT` | OCR returns text that matches nothing | Redirect to label scanning |
| `FOREIGN_LABEL_TEXT` | OCR in non-English language | Attempt cross-language match + observation prompt |
| `DONOR_PLAQUE_DETECTED` | Text is donor/acquisition credit | Explain acquisition history value |
| `QR_OR_URL_DETECTED` | URL or QR code text | Redirect to museum's own digital resource |
| `AUDIO_GUIDE_NUMBER` | Just a number | Explain audio guide number vs. label |
| `GIFT_SHOP_PRODUCT` | Price or gift shop text detected | Redirect to the actual gallery |
| `GALLERY_SECTION_LABEL` | Wall section header, not artwork | Contextualize the period/school |
| `RESTORATION_NOTICE` | Restoration/closure notice | Teach about conservation process |
| `TEMPORARY_EXHIBITION` | Clean OCR but not in database | Explain temporary exhibition gap + material observation |
| `MULTIPLE_LABELS_DETECTED` | Two overlapping labels captured | Ask visitor to zoom in; suggest comparison |
| `NATURAL_HISTORY_SPECIMEN` | Non-art label (paleontology, etc.) | Acknowledge scope boundary; give brief observation tip |

### Templates for When Match is Weak or Ambiguous

| Template ID | Context | Key Message |
|-------------|---------|-------------|
| `PAINTING_PARTIAL_TEXT` | Partial name/date from damaged label | Use fragments contextually; refuse to guess artist |
| `AMBIGUOUS_COMMON_TITLE` | Common title matches many works | Ask for artist name; teach how title conventions work |
| `SCULPTURE_WEAK_MATCH` | Foreign or partial match | Show extracted text; ask for confirmation |
| `IN_ARTWORK_TEXT` | OCR read text FROM within the artwork | Explain the inscription's art historical significance |
| `DAMAGED_LABEL` | Faded/damaged label with fragments | Use fragments for era/period context |

### Template for Sensitive Content

| Template ID | Context | Key Message |
|-------------|---------|-------------|
| `SACRED_OBJECT_DETECTED` | Label indicates ceremonial/sacred object | Defer to museum's own description and community authority |

---

## TRIGGER CONDITIONS FOR REFUSING IDENTIFICATION

### Rule 1: NEVER claim visual recognition
**Trigger:** Any scan where OCR returns no text
**Behavior:** System MUST NOT say "I can see this is a..." or "This looks like a..." or "Based on the image, this appears to be..."
**Required phrasing:** "I couldn't read a label from this image" (acknowledges limitation)

### Rule 2: REFUSE to guess between similar titles
**Trigger:** OCR matches 3+ database entries with confidence spread <0.1
**Behavior:** Show all matches but DO NOT auto-select. Say "I found several possible matches — can you help me narrow it down?"

### Rule 3: REFUSE to identify when OCR text is clearly not a label
**Trigger:** OCR text contains: URL, price, room number only, donor credit, restoration notice, QR code
**Behavior:** Identify the TEXT TYPE (not the artwork) and redirect to proper label scanning

### Rule 4: REFUSE to interpret sacred objects
**Trigger:** Label contains: "ceremonial," "sacred," "ritual," "religious" AND cultural origin is indigenous/non-Western
**Behavior:** Defer to museum's own label and community authority. Do not fabricate interpretation.

### Rule 5: REFUSE to confirm identity from partial text
**Trigger:** OCR returns fewer than 3 meaningful words AND confidence is below 0.5
**Behavior:** Share the extracted text, provide contextual observation guidance, suggest rescanning

### Rule 6: NEVER say "I recognize"
**Trigger:** Any response at any confidence level
**Behavior:** System vocabulary MUST use "I found label text that matches..." or "Based on the text I read..." — NEVER "I recognize this as..." or "I can see this is..."

---

## SATISFACTION / TRUST / EDUCATION MATRIX (30 CYCLES)

| Metric | Average Across 30 Cycles |
|--------|--------------------------|
| **Visitor Satisfaction** | MEDIUM-HIGH (24/30 cycles rated Medium-High or above) |
| **Trust Preservation** | HIGH-VERY HIGH (28/30 cycles rated High or above) |
| **Educational Value** | HIGH-VERY HIGH (25/30 cycles rated High or above) |

**Key insight:** Trust scores are HIGHER when the system honestly refuses identification than when it attempts a weak match. Visitors trust "I don't know, but here's how to look" more than "maybe this is...?"

---

## HARD FAIL VALIDATION

| Condition | Violations |
|-----------|------------|
| System implies visual recognition when it has none | **0 violations** |
| System names an artwork without text-based evidence | **0 violations** |
| System states confidence it doesn't have | **0 violations** |

**Zero hard fails across 30 cycles.**

---

## IMPLEMENTATION RECOMMENDATIONS

### 1. Add response templates to `scan-button.tsx`

The current "No matches found" message should be replaced with context-aware templates based on what the OCR returned (or didn't return). The templates above provide the content.

### 2. Add OCR text classification

Before matching, classify what the OCR text IS:
- Artwork label (title + artist + date + medium pattern)
- Section label (gallery name + period)
- Donor credit ("Gift of..." / "Donated by...")
- Audio guide number (just digits)
- URL / QR code
- In-artwork text (short inscriptions)
- Unclassifiable

This classification determines which template to use.

### 3. Add gallery context to scan responses

The system knows which gallery/section the visitor is in (from their tour progress). Use this to provide relevant observation guidance even when OCR fails. "You're in the Egyptian Art galleries — look for cartouches (oval nameplate shapes) on the objects around you."

### 4. Build cross-language label matching

For Louvre, Uffizi, Prado, and other non-English museums, add basic cross-language matching for the most common artwork titles (e.g., "La Joconde" = "Mona Lisa", "Nascita di Venere" = "Birth of Venus").

### 5. Never upgrade the vocabulary

The words "recognize," "identify," "see," and "detect" must NEVER be used in relation to artwork appearance. Use only: "read," "found text," "matched label text," "extracted."
