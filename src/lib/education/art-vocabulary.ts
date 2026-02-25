/**
 * Art Vocabulary System
 *
 * 150+ art terms with simple definitions, contextual explanations,
 * etymologies, and inline examples. Tracks which terms each visitor
 * has "learned" to control narration density:
 *
 *   1st occurrence: Define inline. "This technique — called impasto — means..."
 *   2nd occurrence: Use naturally without definition.
 *   3rd+: The visitor has learned it. Just use the word.
 *
 * Persists to localStorage for return visits.
 */

// =============================================================================
// TYPES
// =============================================================================

export type VocabCategory =
  | "techniques"
  | "periods"
  | "styles"
  | "materials"
  | "roles"
  | "composition"
  | "color"
  | "subjects"
  | "forms";

export interface ArtTerm {
  term: string;
  category: VocabCategory;
  /** Simple first-timer definition */
  simple: string;
  /** Contextual definition — what it means here specifically */
  contextual: string;
  /** Etymology / origin of the word (often fascinating) */
  etymology: string;
  /** Inline example: "See that right here? That's [term]." */
  example: string;
}

export interface VocabularyOccurrence {
  term: string;
  /** Which occurrence this is (1-based) */
  count: number;
  /** How to present it at this occurrence */
  mode: "define" | "use" | "learned";
}

export interface VocabularyTrackerState {
  /** Term → number of times encountered */
  encountered: Record<string, number>;
  /** Terms explicitly learned (encountered 3+) */
  learnedTerms: string[];
  /** Timestamp of last update */
  lastUpdated: string;
}

// =============================================================================
// VOCABULARY CATALOG — 155 art terms
// =============================================================================

export const ART_VOCABULARY: ArtTerm[] = [
  // ── TECHNIQUES (30) ─────────────────────────────────────────────────────
  { term: "impasto", category: "techniques", simple: "paint applied so thickly you can see the brush strokes standing up from the surface", contextual: "thick, textured paint that gives the surface a three-dimensional quality", etymology: "From Italian 'impastare' — to knead, like dough", example: "See how the paint stands up from the surface? That's impasto." },
  { term: "chiaroscuro", category: "techniques", simple: "dramatic contrast between light and dark areas", contextual: "the play of light against shadow that sculpts forms and creates drama", etymology: "Italian: 'chiaro' (light) + 'oscuro' (dark)", example: "Notice how the figure emerges from darkness into light? That's chiaroscuro." },
  { term: "sfumato", category: "techniques", simple: "soft, smoky shading where edges blur together", contextual: "a haziness that softens edges so nothing has a hard outline", etymology: "From Italian 'sfumare' — to evaporate like smoke", example: "See how the edges dissolve rather than being sharp? That's sfumato." },
  { term: "tenebrism", category: "techniques", simple: "very dark backgrounds with dramatically lit subjects", contextual: "extreme darkness surrounding brightly lit figures — more dramatic than chiaroscuro", etymology: "From Latin 'tenebrae' — darkness", example: "The way the figure is spotlit against total blackness? That's tenebrism." },
  { term: "glazing", category: "techniques", simple: "applying thin, transparent layers of paint over dried layers", contextual: "building up luminous color through many thin layers — each one adds depth", etymology: "From Middle English 'glasen' — to furnish with glass", example: "That incredible glow comes from dozens of transparent layers — that's glazing." },
  { term: "pointillism", category: "techniques", simple: "painting with tiny dots of color that blend when you step back", contextual: "thousands of individual color dots that your eye mixes into forms at a distance", etymology: "From French 'point' — dot", example: "Step close and you see dots. Step back and you see a scene. That's pointillism." },
  { term: "en plein air", category: "techniques", simple: "painting outdoors, directly from nature", contextual: "working outside with natural light rather than in a studio from memory", etymology: "French for 'in the open air'", example: "This was painted outdoors — en plein air — which is why the light feels so alive." },
  { term: "foreshortening", category: "techniques", simple: "making something look like it's coming toward you on a flat surface", contextual: "compressing a form to create the illusion it extends outward from the picture plane", etymology: "From 'fore' (before) + 'shorten' — visually compressing depth", example: "See how the arm seems to reach out of the painting? That's foreshortening." },
  { term: "contrapposto", category: "techniques", simple: "a relaxed standing pose where the weight shifts to one leg", contextual: "an asymmetric posture that makes the figure look natural rather than stiff", etymology: "Italian for 'counterpose' — opposing positions of the body", example: "The way the figure stands with weight on one leg, hips tilted? That's contrapposto." },
  { term: "grisaille", category: "techniques", simple: "painting entirely in shades of grey", contextual: "monochrome work that mimics sculpture or creates an underpainting", etymology: "From French 'gris' — grey", example: "This is painted entirely in greys — it's called grisaille, and it mimics sculpture." },
  { term: "trompe-l'oeil", category: "techniques", simple: "painting so realistic it tricks the eye into thinking it's real", contextual: "hyper-realistic illusionism that makes painted surfaces look three-dimensional", etymology: "French for 'deceive the eye'", example: "That painted archway looks real — you almost want to walk through it. That's trompe-l'oeil." },
  { term: "wet-on-wet", category: "techniques", simple: "applying fresh paint onto still-wet paint", contextual: "working into wet paint so colors blend directly on the canvas", etymology: "Descriptive English term; Italian 'alla prima' means 'at first attempt'", example: "The way these colors melt into each other — that's wet-on-wet technique." },
  { term: "cross-hatching", category: "techniques", simple: "creating shading with crossed sets of parallel lines", contextual: "layered lines at angles that build up tone and shadow", etymology: "From 'hatch' (draw parallel lines) + 'cross'", example: "Look closely at the shadows — they're built from tiny crossed lines. That's cross-hatching." },
  { term: "sotto in su", category: "techniques", simple: "painted as if you're looking up at it from below", contextual: "extreme perspective designed for ceiling paintings — figures seem to float above you", etymology: "Italian for 'from below, looking up'", example: "It's painted as if you're lying on the floor looking straight up. That's sotto in su." },
  { term: "sgraffito", category: "techniques", simple: "scratching through one layer to reveal the layer underneath", contextual: "scoring the surface to create texture or reveal contrasting colors beneath", etymology: "From Italian 'sgraffiare' — to scratch", example: "See those scratched lines revealing the color beneath? That's sgraffito." },
  { term: "encaustic", category: "techniques", simple: "painting with hot wax mixed with colored pigments", contextual: "an ancient technique using heated beeswax that creates a rich, luminous surface", etymology: "From Greek 'enkaustikos' — to burn in", example: "This waxy, luminous surface? It's encaustic — pigment mixed with hot beeswax." },
  { term: "intaglio", category: "techniques", simple: "printing from an image cut into a surface", contextual: "engraving or etching lines into a plate, filling them with ink, then pressing", etymology: "From Italian 'intagliare' — to cut into", example: "Those fine, precise lines? They were cut into a metal plate. That's intaglio." },
  { term: "giclée", category: "techniques", simple: "high-quality digital print of an artwork", contextual: "a fine-art inkjet reproduction that can closely match the original", etymology: "From French 'gicler' — to spray or squirt", example: "This is a giclée — a digital print so precise it's nearly indistinguishable from the original." },
  { term: "alla prima", category: "techniques", simple: "completing a painting in one session while the paint is still wet", contextual: "working quickly, finishing before the paint dries — capturing spontaneity", etymology: "Italian for 'at first attempt'", example: "This was painted in one sitting — alla prima — which gives it that fresh, spontaneous feeling." },
  { term: "frottage", category: "techniques", simple: "creating texture by rubbing over a textured surface", contextual: "placing paper over a surface and rubbing to transfer its texture", etymology: "From French 'frotter' — to rub", example: "That texture was made by rubbing over a rough surface — it's called frottage." },
  { term: "lost-wax casting", category: "techniques", simple: "making a metal sculpture from a wax model that is melted away", contextual: "creating a wax form, covering it in a mold, then melting the wax out and pouring in metal", etymology: "Also called 'cire perdue' — French for 'lost wax'", example: "This bronze was made by creating it in wax first, then replacing the wax with molten metal." },
  { term: "underpainting", category: "techniques", simple: "the first layer of paint that establishes basic shapes and values", contextual: "a monochrome foundation layer that provides structure before color is added", etymology: "Descriptive: painting beneath the visible surface layers", example: "Under all this color is a careful underpainting — a tonal map that guides everything on top." },
  { term: "scumbling", category: "techniques", simple: "lightly brushing thin, opaque paint over dried layers so the layer beneath shows through", contextual: "a dry-brush technique that creates a veiled, atmospheric effect", etymology: "Related to 'scramble' — dragging paint unevenly across the surface", example: "That misty quality comes from scumbling — lightly dragging paint so the layers below glow through." },
  { term: "verism", category: "techniques", simple: "hyper-realistic portrayal including flaws and aging", contextual: "showing subjects exactly as they look — wrinkles, scars, and all — with no flattery", etymology: "From Latin 'verus' — true", example: "See the wrinkles, the sagging skin? That brutal honesty is verism." },
  { term: "preparatory sketch", category: "techniques", simple: "a drawing made to plan a final artwork", contextual: "a study or draft that explores composition before the artist commits", etymology: "From 'prepare' — to make ready", example: "This is a preparatory sketch — the artist working out ideas before the final piece." },
  { term: "stippling", category: "techniques", simple: "creating an image using small dots", contextual: "building tone and form entirely through the density and placement of dots", etymology: "From Dutch 'stippelen' — to prick, to dot", example: "Look closely — this entire image is made of tiny dots. That's stippling." },
  { term: "pentimento", category: "techniques", simple: "an earlier version showing through the paint as it becomes transparent over time", contextual: "evidence of the artist changing their mind — the ghost of a previous composition appearing", etymology: "From Italian 'pentirsi' — to repent, to change one's mind", example: "See that faint shape beneath? The artist originally painted something else there. That's pentimento." },
  { term: "gesso", category: "techniques", simple: "the white primer coat applied to a canvas before painting", contextual: "a preparatory coating that gives the canvas a smooth, bright surface", etymology: "From Italian 'gesso' — chalk, plaster (from Latin 'gypsum')", example: "Before any paint went on, this canvas was coated with gesso — that bright white base." },
  { term: "burnishing", category: "techniques", simple: "polishing a surface to make it shine", contextual: "rubbing metal, clay, or gold leaf to create a smooth, reflective finish", etymology: "From Old French 'brunir' — to make brown/shiny", example: "That mirror-like shine on the gold? It comes from burnishing — polishing by hand." },
  { term: "woodcut", category: "techniques", simple: "a print made by carving an image into a block of wood", contextual: "the oldest form of printmaking — carve away what you don't want, ink what remains, press", etymology: "Descriptive English: 'wood' + 'cut'", example: "Those bold, graphic lines? This is a woodcut — carved from a block and printed." },

  // ── PERIODS (20) ────────────────────────────────────────────────────────
  { term: "Renaissance", category: "periods", simple: "the 'rebirth' of classical art and learning in Europe (1400s-1500s)", contextual: "when European artists rediscovered perspective, anatomy, and the ideals of ancient Greece and Rome", etymology: "French for 'rebirth' — from Italian 'rinascita'", example: "The realistic anatomy, the mathematical perspective — this is the Renaissance in full bloom." },
  { term: "Baroque", category: "periods", simple: "dramatic, emotional art of the 1600s-1700s with rich detail", contextual: "art designed to overwhelm the senses — movement, drama, gold, and grandeur", etymology: "Possibly from Portuguese 'barroco' — an irregularly shaped pearl", example: "All this drama, all this movement and gold? Pure Baroque." },
  { term: "Rococo", category: "periods", simple: "light, playful, ornamental art of the early 1700s", contextual: "the Baroque turned delicate — pastel colors, cupids, and aristocratic leisure", etymology: "From French 'rocaille' — shell-shaped decorative work", example: "Pastel colors, playful cupids, aristocratic ease — this is Rococo." },
  { term: "Neoclassicism", category: "periods", simple: "a return to ancient Greek and Roman ideals in the late 1700s", contextual: "artists looking back to the clarity, order, and moral seriousness of the ancient world", etymology: "From 'neo' (new) + 'classical' — a new engagement with antiquity", example: "The toga, the columns, the stoic expression — Neoclassicism looking back to Rome." },
  { term: "Romanticism", category: "periods", simple: "art emphasizing emotion, nature, and individual experience (early 1800s)", contextual: "a rebellion against rationalism — artists putting feeling, imagination, and wildness first", etymology: "From 'romance' — originally meaning tales of adventure and feeling", example: "This wild landscape, these overwhelming emotions — this is Romanticism." },
  { term: "Impressionism", category: "periods", simple: "capturing light and movement with visible brushstrokes (1870s-1880s)", contextual: "painting what the eye actually sees in a fleeting moment rather than a polished ideal", etymology: "Named mockingly after Monet's 'Impression, Sunrise' (1872)", example: "Those loose brushstrokes, that shimmering light — Impressionism capturing a single moment." },
  { term: "Post-Impressionism", category: "periods", simple: "artists who built on Impressionism but pushed further (1880s-1900s)", contextual: "Cézanne, Van Gogh, Gauguin, Seurat — each taking Impressionism in a radically different direction", etymology: "Coined by critic Roger Fry in 1910 — literally 'after Impressionism'", example: "This goes beyond capturing light — the artist is reorganizing reality. That's Post-Impressionism." },
  { term: "Art Nouveau", category: "periods", simple: "decorative style inspired by natural forms (1890s-1910s)", contextual: "flowing organic lines, floral patterns, and the belief that art should be everywhere — not just in museums", etymology: "French for 'new art'", example: "Those flowing, vine-like lines that feel alive? Art Nouveau." },
  { term: "Expressionism", category: "periods", simple: "art that distorts reality to show inner feelings", contextual: "the artist's emotional state matters more than accurate representation", etymology: "From 'expression' — outward manifestation of inner feeling", example: "The distorted faces, the screaming colors — the artist's anguish made visible. Expressionism." },
  { term: "Cubism", category: "periods", simple: "showing multiple viewpoints of the same subject simultaneously", contextual: "shattering a single perspective into fragments — you see every angle at once", etymology: "Named by critic Louis Vauxcelles who saw 'cubes' in Braque's work (1908)", example: "You can see the face from the front and the side at the same time. That's Cubism." },
  { term: "Surrealism", category: "periods", simple: "art inspired by dreams and the unconscious mind", contextual: "liberating imagery from logic — melting clocks, floating objects, impossible landscapes", etymology: "From French 'sur' (above/beyond) + 'réalisme' — beyond reality", example: "These dreamlike, impossible scenes that feel both real and unreal? Surrealism." },
  { term: "Abstract Expressionism", category: "periods", simple: "large-scale abstract art emphasizing the act of painting itself (1940s-1960s)", contextual: "the canvas as arena — dripping, splashing, and gesturing rather than depicting", etymology: "Coined by critic Robert Coates in 1946 for the New York school", example: "This enormous canvas of pure gesture and energy? Abstract Expressionism." },
  { term: "Pop Art", category: "periods", simple: "art inspired by popular culture, advertising, and mass media (1960s)", contextual: "blurring the line between high art and commercial culture — soup cans as fine art", etymology: "Short for 'popular art' — coined by critic Lawrence Alloway", example: "Comic strips, celebrities, consumer products elevated to fine art. Pop Art." },
  { term: "Minimalism", category: "periods", simple: "stripped-down art using simple geometric forms (1960s-1970s)", contextual: "reducing art to its essential elements — nothing extra, nothing decorative", etymology: "From 'minimal' — the least possible", example: "Just a steel cube. Nothing more. Nothing less. That's Minimalism." },
  { term: "Conceptual art", category: "periods", simple: "art where the idea matters more than the physical object", contextual: "the concept IS the artwork — the execution is secondary", etymology: "From 'concept' — an idea or mental construct", example: "The physical object here is almost nothing. The idea behind it is everything. Conceptual art." },
  { term: "Art Deco", category: "periods", simple: "geometric, glamorous decorative style of the 1920s-1930s", contextual: "bold geometry, luxury materials, and machine-age optimism", etymology: "Short for 'Arts Décoratifs' — from the 1925 Paris exposition", example: "Those sharp geometric patterns, that sleek glamour? Art Deco." },
  { term: "Gothic", category: "periods", simple: "medieval European art with pointed arches, gold, and religious themes (1100s-1400s)", contextual: "art serving faith — elongated figures, flat gold backgrounds, spiritual rather than physical reality", etymology: "Originally a pejorative — named after the 'barbaric' Goths by Renaissance critics", example: "The gold background, the elongated saint, the intense spiritual focus — this is Gothic art." },
  { term: "Mannerism", category: "periods", simple: "art after the High Renaissance with exaggerated proportions and complex poses (1520-1600)", contextual: "artists deliberately distorting classical ideals — elongated bodies, unusual colors, emotional tension", etymology: "From Italian 'maniera' — style, stylishness", example: "The impossibly long neck, the twisted pose — this is Mannerism pushing beyond Renaissance balance." },
  { term: "Fauvism", category: "periods", simple: "art using wild, unrealistic colors for emotional impact (1900s)", contextual: "color freed from description — a green face, a red sky, because the feeling demanded it", etymology: "French for 'wild beasts' — what a critic called Matisse and his circle", example: "That face is green? The sky is red? That's Fauvism — color serving emotion, not reality." },
  { term: "Constructivism", category: "periods", simple: "Russian avant-garde movement using geometric abstraction for social purposes (1910s-1930s)", contextual: "art as engineering for a new society — geometry and industrial materials serving revolution", etymology: "From 'construct' — to build, reflecting art as construction rather than expression", example: "Geometric precision, industrial materials, social purpose. Constructivism." },

  // ── STYLES (15) ─────────────────────────────────────────────────────────
  { term: "figuration", category: "styles", simple: "art that depicts recognizable forms — people, objects, scenes", contextual: "representing the visible world, even if stylized or distorted", etymology: "From Latin 'figura' — form, shape", example: "You can recognize what this depicts — a person, a place. That's figuration." },
  { term: "non-objective", category: "styles", simple: "art with no reference to the visible world whatsoever", contextual: "pure form, color, and composition — no subject, no story, no reference", etymology: "From 'non' + 'objective' — without a real-world object", example: "There's nothing to 'recognize' here. Pure form and color. Non-objective art." },
  { term: "photorealism", category: "styles", simple: "painting or drawing that looks exactly like a photograph", contextual: "meticulous recreation of photographic images by hand — hyper-detailed precision", etymology: "From 'photo' (light/photography) + 'realism'", example: "This looks like a photograph. It's not. Every detail was painted by hand. Photorealism." },
  { term: "naive art", category: "styles", simple: "art made by self-taught artists with a deliberately simple style", contextual: "unschooled but not unsophisticated — a freshness that trained artists often envy", etymology: "From French 'naïf' — natural, unaffected", example: "The flat perspective, the bold colors, the childlike directness — naive art, and it's powerful." },
  { term: "genre painting", category: "styles", simple: "a scene from everyday life — not religious, not mythological, just people being people", contextual: "ordinary moments elevated to art — cooking, drinking, working, playing", etymology: "From French 'genre' — type, kind", example: "Just people going about their day. No gods, no heroes. Genre painting." },
  { term: "still life", category: "styles", simple: "a painting of arranged objects — flowers, fruit, food, everyday things", contextual: "inanimate objects composed as a subject, often loaded with hidden symbolism", etymology: "From Dutch 'stilleven' — still, motionless life", example: "Flowers, fruit, a skull? A still life — but every object is a symbol." },
  { term: "landscape", category: "styles", simple: "a painting of natural scenery", contextual: "nature as subject — mountains, rivers, skies, forests given the same dignity as human figures", etymology: "From Dutch 'landschap' — a patch of land", example: "The land itself is the subject here. Pure landscape." },
  { term: "history painting", category: "styles", simple: "depicting important historical, mythological, or religious events", contextual: "once considered the highest form of art — grand narratives on grand canvases", etymology: "From Latin 'historia' — story, narrative", example: "A grand historical moment captured on a grand canvas. This is history painting." },
  { term: "pastorale", category: "styles", simple: "an idealized, peaceful scene of rural life", contextual: "a fantasy of country life — shepherds, nymphs, gentle landscapes, no real hardship", etymology: "From Latin 'pastoralis' — relating to shepherds", example: "This idyllic country scene? It's a pastorale — rural life idealized and romanticized." },
  { term: "vanitas", category: "styles", simple: "a still life reminding the viewer that life is short and death is inevitable", contextual: "skulls, wilting flowers, guttering candles — beautiful reminders of mortality", etymology: "From Latin 'vanitas' — emptiness, futility", example: "The skull, the dying flowers, the snuffed candle — this is a vanitas. A beautiful reminder of death." },
  { term: "memento mori", category: "styles", simple: "an artwork or symbol reminding the viewer of death", contextual: "'remember that you will die' — not morbid, but a call to live fully", etymology: "Latin for 'remember that you must die'", example: "That skull isn't decoration. It's a memento mori — remember, this doesn't last." },
  { term: "plein-air", category: "styles", simple: "painting done outdoors to capture natural light", contextual: "the practice of working outside, directly observing nature's changing light", etymology: "French for 'open air'", example: "This was painted outdoors — plein-air — chasing the light as it changed." },
  { term: "grotesque", category: "styles", simple: "fantastical, bizarre decorative imagery mixing human, animal, and plant forms", contextual: "wild, imaginative ornamentation that blurs the boundaries between species", etymology: "From Italian 'grottesca' — cave-like paintings found in Roman ruins", example: "These bizarre hybrids of human and plant? That's the grotesque tradition." },
  { term: "kitsch", category: "styles", simple: "art considered lowbrow or excessively sentimental", contextual: "deliberately cheap, sentimental, or mass-produced aesthetic — sometimes ironic", etymology: "From German 'kitschen' — to scrape together cheaply", example: "Is it earnest or ironic? With kitsch, that ambiguity is part of the point." },
  { term: "ukiyo-e", category: "styles", simple: "Japanese woodblock prints depicting the 'floating world' of pleasure and entertainment", contextual: "beautiful prints of courtesans, actors, landscapes — mass-produced art that stunned Europe", etymology: "Japanese for 'pictures of the floating world'", example: "This is ukiyo-e — a Japanese woodblock print from the tradition that transformed Impressionism." },

  // ── MATERIALS (25) ──────────────────────────────────────────────────────
  { term: "oil paint", category: "materials", simple: "pigment mixed with oil (usually linseed) that dries slowly and allows rich color", contextual: "the dominant painting medium for 500 years — slow-drying, blendable, luminous", etymology: "Descriptive: pigment suspended in drying oil", example: "The rich, deep colors and smooth blending — that's what oil paint does." },
  { term: "tempera", category: "materials", simple: "paint made with egg yolk — fast-drying and slightly matte", contextual: "the standard before oil paint — demands quick, precise brushwork", etymology: "From Italian 'temperare' — to mix in proportion", example: "This flat, precise surface? It's tempera — paint mixed with egg yolk." },
  { term: "watercolor", category: "materials", simple: "transparent paint dissolved in water", contextual: "the most unforgiving medium — every mark is permanent, and the white paper is the light source", etymology: "Descriptive: color carried by water", example: "That transparency, where the paper glows through? Watercolor." },
  { term: "gouache", category: "materials", simple: "opaque watercolor — thicker and more solid than regular watercolor", contextual: "watercolor's opaque cousin — you can paint light colors over dark, unlike regular watercolor", etymology: "From Italian 'guazzo' — water paint, puddle", example: "Like watercolor, but opaque. The artist can layer light over dark. That's gouache." },
  { term: "acrylic", category: "materials", simple: "fast-drying plastic-based paint invented in the 1940s", contextual: "versatile modern paint — can mimic oil or watercolor and dries in minutes", etymology: "From 'acrylic acid' — the synthetic polymer base", example: "This dries fast and can look like oil or watercolor. It's acrylic — the modern workhorse." },
  { term: "fresco", category: "materials", simple: "pigment painted directly into wet plaster on a wall", contextual: "paint becomes part of the wall itself — permanent but unforgiving", etymology: "From Italian 'affresco' — on the fresh (plaster)", example: "This paint is part of the wall — literally fused into the plaster. That's fresco." },
  { term: "marble", category: "materials", simple: "a smooth, white stone used for sculpture", contextual: "the sculptor's supreme material — luminous, carvable, and nearly eternal", etymology: "From Greek 'marmaros' — shining stone", example: "Carved from a single block of marble. Feel how it seems to glow." },
  { term: "bronze", category: "materials", simple: "a metal alloy of copper and tin used for sculpture", contextual: "cast rather than carved — allows dynamic poses impossible in stone", etymology: "Possibly from Persian 'birinj' — brass", example: "This was cast in bronze — molten metal poured into a mold." },
  { term: "terracotta", category: "materials", simple: "baked clay, often reddish-brown", contextual: "humble clay elevated to art — fired in a kiln, fragile but expressive", etymology: "Italian for 'baked earth' — 'terra' (earth) + 'cotta' (cooked)", example: "Baked clay — terracotta. The warmth of the earth itself." },
  { term: "gilt", category: "materials", simple: "covered in gold leaf or gold paint", contextual: "thin sheets of real gold applied to surfaces — luminous and precious", etymology: "From Old English 'gyldan' — to gild, to make golden", example: "That golden surface isn't paint — it's actual gold leaf. Gilt." },
  { term: "patina", category: "materials", simple: "the aged surface color that develops on metal or stone over time", contextual: "the green, brown, or dark coating that forms naturally — many collectors consider it beautiful", etymology: "From Italian 'patina' — shallow dish (from the film that forms on old dishes)", example: "That green surface isn't paint — it's patina. Centuries of aging made that color." },
  { term: "pigment", category: "materials", simple: "the colored powder that gives paint its color", contextual: "ground minerals, plants, insects, or synthetic chemicals that create color", etymology: "From Latin 'pigmentum' — paint, color", example: "That intense blue? It was ground from lapis lazuli. That's what pigment is — pure color." },
  { term: "lapis lazuli", category: "materials", simple: "a deep blue stone used to make ultramarine pigment — once more expensive than gold", contextual: "the source of ultramarine blue — so expensive it was reserved for the Virgin Mary's robes", etymology: "From Latin 'lapis' (stone) + Arabic 'lazaward' (blue)", example: "That deep blue was made from lapis lazuli — a stone once worth more than gold." },
  { term: "canvas", category: "materials", simple: "fabric stretched over a frame, used as a painting surface", contextual: "the standard painting surface since the Renaissance — portable, lightweight, versatile", etymology: "From Latin 'cannabis' — hemp, the original canvas fabric", example: "Stretched canvas — the standard surface painters have used for 500 years." },
  { term: "vellum", category: "materials", simple: "treated animal skin used as a writing/painting surface", contextual: "prepared calfskin — smooth, durable, and the luxury material of medieval manuscripts", etymology: "From Old French 'vélin' — calfskin", example: "This is painted on vellum — prepared animal skin, smooth as silk." },
  { term: "charcoal", category: "materials", simple: "burned wood sticks used for drawing", contextual: "the oldest drawing material — bold, smudgeable, and endlessly expressive", etymology: "From Old English 'col' — coal", example: "Pure charcoal on paper — the most direct mark-making possible." },
  { term: "pastel", category: "materials", simple: "colored chalk sticks used for drawing", contextual: "pure pigment in stick form — vibrant, velvety, and delicate", etymology: "From Italian 'pastello' — paste (pigment formed into a paste stick)", example: "Those soft, velvety colors? Those are pastels — pure pigment pressed into sticks." },
  { term: "ink", category: "materials", simple: "liquid color used for drawing and writing", contextual: "from carbon-based sumi ink to iron gall to India ink — each has a distinct character", etymology: "From Latin 'encaustum' — originally referring to purple ink used by emperors", example: "Ink on paper — every mark permanent, every line decisive." },
  { term: "porcelain", category: "materials", simple: "fine white ceramic fired at very high temperatures", contextual: "the 'white gold' — once Europe's most coveted import from China", etymology: "From Italian 'porcellana' — cowrie shell (which it resembles)", example: "Porcelain — fired so hot it becomes translucent. China invented this; Europe spent centuries trying to copy it." },
  { term: "mosaic", category: "materials", simple: "images made from small pieces of glass, stone, or tile", contextual: "thousands of tiny colored pieces (tesserae) assembled into images — durable and luminous", etymology: "From Latin 'musaicum' — work of the Muses", example: "Each piece is a tiny cube of colored glass or stone. That's a mosaic." },
  { term: "stained glass", category: "materials", simple: "colored glass pieces joined with lead to create images or patterns", contextual: "glass as painting material — light itself becomes the medium as it passes through", etymology: "From 'stain' (color) + 'glass' — colored glass", example: "Light passes through the glass and becomes color. That's what stained glass does." },
  { term: "alabaster", category: "materials", simple: "a translucent white stone softer than marble", contextual: "softer and more luminous than marble — light passes through it slightly, giving it a glow", etymology: "Possibly from Egyptian 'a-labaste' — a vessel of the goddess Bast", example: "Softer than marble, and see how the light passes slightly through? That's alabaster." },
  { term: "ivory", category: "materials", simple: "carved elephant tusk — now largely banned", contextual: "once prized for its warm color and fine carving detail — now ethically problematic", etymology: "From Egyptian 'ab' (elephant) via Latin 'ebur'", example: "This warm, fine-grained material is ivory. These objects are historical — today it's banned." },
  { term: "lacquer", category: "materials", simple: "a hard, glossy coating made from tree sap", contextual: "East Asian specialty — layers of tree sap built up and polished to a mirror finish", etymology: "From Sanskrit 'laksha' — a resinous substance", example: "That mirror-like black surface? Layers of lacquer — tree sap polished to perfection." },
  { term: "papier-mâché", category: "materials", simple: "paper mixed with glue or paste, molded into shapes", contextual: "humble paper transformed into three-dimensional form — lighter than wood or clay", etymology: "French for 'chewed paper'", example: "This is papier-mâché — paper and paste molded and hardened into form." },

  // ── ROLES (15) ──────────────────────────────────────────────────────────
  { term: "patron", category: "roles", simple: "the person or institution who paid for the artwork to be made", contextual: "the client whose money, taste, and demands shaped what the artist created", etymology: "From Latin 'patronus' — protector, defender", example: "Someone paid for this. The patron — and their agenda shaped what you see." },
  { term: "curator", category: "roles", simple: "the person who selects and organizes artworks for display in a museum", contextual: "the storyteller behind the exhibition — choosing what you see and how you see it", etymology: "From Latin 'curare' — to take care of", example: "A curator decided this piece should be here, next to these neighbors. That's curatorial judgment." },
  { term: "provenance", category: "roles", simple: "the ownership history of an artwork — where it's been and who had it", contextual: "the artwork's biography — tracking its journey from creation to museum wall", etymology: "From French 'provenir' — to come from", example: "Where has this been for the last 400 years? That's its provenance." },
  { term: "attribution", category: "roles", simple: "identifying who made an artwork", contextual: "the sometimes-contentious process of assigning an artwork to a specific artist", etymology: "From Latin 'attribuere' — to assign, to give to", example: "Who actually made this? That question — attribution — can be worth millions." },
  { term: "restoration", category: "roles", simple: "repairing and preserving artworks that have been damaged by time", contextual: "the art of preserving art — cleaning centuries of grime, fixing cracks, stabilizing materials", etymology: "From Latin 'restaurare' — to rebuild", example: "This has been restored — carefully cleaned and repaired to reveal colors hidden under centuries of grime." },
  { term: "conservation", category: "roles", simple: "preventing artworks from deteriorating further", contextual: "the science of keeping art alive — controlling light, humidity, and temperature", etymology: "From Latin 'conservare' — to preserve, to keep safe", example: "The dim lighting, the controlled humidity — that's conservation. Protecting this for future centuries." },
  { term: "atelier", category: "roles", simple: "an artist's workshop or studio", contextual: "where art is made — and in earlier centuries, where apprentices learned the trade", etymology: "French for 'workshop' — from Old French 'astelle', a splinter of wood", example: "This was made in the artist's atelier — their workshop, with apprentices helping." },
  { term: "apprentice", category: "roles", simple: "a young artist learning the craft under a master", contextual: "the training system that produced every Old Master — years of grinding pigments before touching a brush", etymology: "From Old French 'aprentiz' — one who learns", example: "The master painted the face. An apprentice may have painted the background." },
  { term: "art dealer", category: "roles", simple: "a person who buys and sells artworks", contextual: "the middleman between artist and collector — shaping careers, setting prices, making reputations", etymology: "From 'deal' — to trade, to do business", example: "This piece passed through a dealer's hands before reaching the museum." },
  { term: "collector", category: "roles", simple: "a person who acquires and keeps artworks", contextual: "the individual whose taste, wealth, and vision built museum collections", etymology: "From Latin 'colligere' — to gather together", example: "A collector assembled this group of works. Their taste shaped what you see today." },
  { term: "iconoclast", category: "roles", simple: "someone who destroys or rejects traditional art and images", contextual: "literally an image-breaker — movements that destroyed religious art as idolatrous", etymology: "From Greek 'eikon' (image) + 'klastes' (breaker)", example: "Many works like this were destroyed by iconoclasts — people who considered religious images sinful." },
  { term: "connoisseur", category: "roles", simple: "an expert judge of quality in art", contextual: "someone with the trained eye to distinguish genuine from fake, great from good", etymology: "From French 'connaître' — to know", example: "A connoisseur would spot the quality in those brushstrokes immediately." },
  { term: "muse", category: "roles", simple: "a person or force that inspires an artist", contextual: "the subject of obsession — the face that launches a thousand paintings", etymology: "From the Greek Muses — nine goddesses of arts and learning", example: "This model appears in dozens of the artist's works. A true muse." },
  { term: "salon", category: "roles", simple: "an official art exhibition, especially in France", contextual: "the annual juried show that could make or break an artist's career — deeply conservative", etymology: "From French 'salon' — large room (the Salon Carré of the Louvre)", example: "This was shown at the Salon — the official exhibition that decided who mattered in art." },
  { term: "plein-airist", category: "roles", simple: "an artist who works outdoors", contextual: "a painter who leaves the studio to work directly from nature", etymology: "From French 'plein air' — open air", example: "The artist packed up their easel and painted this outdoors. A true plein-airist." },

  // ── COMPOSITION (15) ────────────────────────────────────────────────────
  { term: "focal point", category: "composition", simple: "the spot in the artwork that grabs your eye first", contextual: "the area of highest contrast or detail that anchors the entire composition", etymology: "From Latin 'focus' — hearth, fireplace (the warm center)", example: "Where does your eye land first? That's the focal point." },
  { term: "rule of thirds", category: "composition", simple: "dividing the frame into a 3×3 grid and placing key elements at the intersections", contextual: "a compositional guideline that creates dynamic balance rather than static centering", etymology: "First described by John Thomas Smith in 1797", example: "The subject isn't centered — it's placed on a third-line. That creates dynamic balance." },
  { term: "golden ratio", category: "composition", simple: "a mathematical proportion (~1.618) found in nature and used in art for harmonious composition", contextual: "a ratio that humans find naturally pleasing — spirals, rectangles, and proportions based on phi", etymology: "The ratio 1:1.618... named 'phi' after the Greek sculptor Phidias", example: "The proportions here follow the golden ratio — a mathematical harmony humans instinctively find beautiful." },
  { term: "picture plane", category: "composition", simple: "the flat surface of the painting — imagine a glass window between you and the scene", contextual: "the invisible boundary between our space and the illusory space of the painting", etymology: "From 'picture' + 'plane' (flat surface)", example: "Imagine a sheet of glass right where the canvas is. That's the picture plane." },
  { term: "figure-ground", category: "composition", simple: "the relationship between the main subject (figure) and its background (ground)", contextual: "how the subject separates from its surroundings — or deliberately merges with them", etymology: "From Gestalt psychology — 'figure' (form) vs. 'ground' (background)", example: "See how the figure pops out against the background? That figure-ground relationship is carefully designed." },
  { term: "vignette", category: "composition", simple: "an image that fades into its background at the edges rather than having a hard border", contextual: "edges dissolving rather than being cropped — focusing attention on the center", etymology: "From French 'vigne' — vine (originally vine-leaf border decorations)", example: "See how the edges fade to darkness? That's a vignette, drawing your eye to the center." },
  { term: "tondo", category: "composition", simple: "a circular painting or relief sculpture", contextual: "a round format that changes how composition works — no corners to anchor elements", etymology: "Italian for 'round' — from 'rotondo'", example: "This is a tondo — a circular painting. Notice how the composition has to work without corners." },
  { term: "diptych", category: "composition", simple: "an artwork made of two panels side by side", contextual: "two images designed to be read together — a dialogue between panels", etymology: "From Greek 'diptykhos' — folded in two", example: "Two panels, one conversation. That's a diptych." },
  { term: "triptych", category: "composition", simple: "an artwork made of three panels", contextual: "three connected panels — often with a central narrative flanked by related scenes", etymology: "From Greek 'triptykhos' — three-fold", example: "Three panels, one story. The central panel anchors it. A triptych." },
  { term: "predella", category: "composition", simple: "a small painting or set of paintings below a larger altarpiece", contextual: "the 'footnotes' of an altarpiece — small narrative scenes supporting the main image above", etymology: "Italian for 'footstool' or 'platform'", example: "Those small scenes along the bottom? They're the predella — supporting narratives for the main image." },
  { term: "cartouche", category: "composition", simple: "a decorative frame or panel, often containing an inscription", contextual: "an ornamental border that frames text or a small image within a larger work", etymology: "From Italian 'cartoccio' — roll of paper", example: "That ornamental frame around the inscription? It's a cartouche." },
  { term: "frieze", category: "composition", simple: "a horizontal band of decoration, usually along the top of a wall", contextual: "a continuous strip of sculpted or painted figures — storytelling in a long horizontal format", etymology: "From Latin 'frisium' — embroidered cloth", example: "That long horizontal band of carved figures? It's a frieze." },
  { term: "pendant", category: "composition", simple: "one of a pair of artworks designed to be displayed together", contextual: "companion pieces — portraits of husband and wife, or contrasting themes", etymology: "From French 'pendre' — to hang (they hang as a pair)", example: "This has a companion piece — they're pendants, designed to hang side by side." },
  { term: "quadratura", category: "composition", simple: "painted architecture that extends real architecture illusionistically", contextual: "trompe-l'oeil columns, arches, and skies that make ceilings appear to open to heaven", etymology: "From Italian 'quadrare' — to square (architectural perspective)", example: "The painted columns continue the real ones. That's quadratura — architecture as illusion." },
  { term: "mandorla", category: "composition", simple: "an almond-shaped halo or frame around a sacred figure", contextual: "a pointed oval of light surrounding Christ or the Virgin — signifying divine presence", etymology: "Italian for 'almond' — describing its shape", example: "That almond-shaped glow around the figure? It's a mandorla — a sign of divinity." },

  // ── COLOR (10) ──────────────────────────────────────────────────────────
  { term: "ultramarine", category: "color", simple: "the most expensive blue pigment in history, made from lapis lazuli", contextual: "reserved for the Virgin Mary's robes because it was more costly than gold", etymology: "From Latin 'ultramarinus' — beyond the sea (imported from Afghanistan)", example: "That blue was literally worth more than gold. It's ultramarine — ground lapis lazuli." },
  { term: "sienna", category: "color", simple: "a warm, earthy brown-yellow pigment", contextual: "a natural earth pigment that ranges from yellow-brown (raw) to red-brown (burnt)", etymology: "Named after Siena, Italy, where the clay was first sourced", example: "That warm, earthy tone? It's sienna — clay from the hills of Tuscany." },
  { term: "vermillion", category: "color", simple: "a brilliant red-orange pigment", contextual: "one of the oldest synthetic pigments — toxic mercury sulfide, vivid as fresh blood", etymology: "From Old French 'vermeillon' — the red dye kermes", example: "That intense, glowing red? Vermillion — once made from toxic mercury." },
  { term: "ochre", category: "color", simple: "a natural earthy yellow to brown pigment", contextual: "the oldest pigment in human art — found in caves 100,000 years old", etymology: "From Greek 'okhros' — pale yellow", example: "Ochre — the oldest paint humans ever used. Cave painters mixed it 100,000 years ago." },
  { term: "cadmium", category: "color", simple: "a family of brilliant modern pigments (yellow, orange, red)", contextual: "synthetic pigments that gave Impressionists and Fauvists their explosive color", etymology: "From Latin 'cadmia' — calamine (zinc ore)", example: "That vivid yellow that seems to vibrate? That's cadmium — a color Monet couldn't have used a century earlier." },
  { term: "terre verte", category: "color", simple: "a muted green earth pigment used since antiquity", contextual: "a subtle green used as underpainting for skin tones in Renaissance painting", etymology: "French for 'green earth'", example: "Under the skin tones, the artist laid terre verte — a green base that makes flesh look alive." },
  { term: "complementary colors", category: "color", simple: "colors opposite each other on the color wheel — they intensify each other", contextual: "red and green, blue and orange, yellow and purple — placing them together makes both more vivid", etymology: "From Latin 'complementum' — that which completes", example: "See the orange next to the blue? They're complementary — they make each other more intense." },
  { term: "monochrome", category: "color", simple: "an artwork using only one color in different shades", contextual: "working with a single hue — all the drama comes from light and dark, not color variety", etymology: "From Greek 'monos' (single) + 'khroma' (color)", example: "One color, many shades. That's monochrome — and it's harder than it looks." },
  { term: "polychrome", category: "color", simple: "decorated with multiple colors", contextual: "many colors applied to sculpture, architecture, or relief — ancient art was far more colorful than we imagine", etymology: "From Greek 'polys' (many) + 'khroma' (color)", example: "This was originally polychrome — painted in vivid colors that have worn away over centuries." },
  { term: "value", category: "color", simple: "how light or dark a color is", contextual: "the lightness-darkness scale, independent of hue — the backbone of visual structure", etymology: "From Latin 'valere' — to be worth (the 'weight' of a color)", example: "Squint your eyes. What you still see is value — the light and dark structure underneath the color." },

  // ── SUBJECTS (10) ───────────────────────────────────────────────────────
  { term: "pieta", category: "subjects", simple: "a depiction of the Virgin Mary mourning over the body of Christ", contextual: "one of art's most powerful subjects — a mother holding her dead son", etymology: "Italian for 'pity' — from Latin 'pietas' (devotion, pity)", example: "A mother holding her dead son. That's a pieta — one of the most moving subjects in all of art." },
  { term: "annunciation", category: "subjects", simple: "the angel Gabriel telling Mary she will bear the son of God", contextual: "one of the most-painted scenes in Western art — the moment everything changed", etymology: "From Latin 'annuntiare' — to announce", example: "The angel appears to Mary with news that will change history. An annunciation." },
  { term: "crucifixion", category: "subjects", simple: "a depiction of Christ on the cross", contextual: "the central image of Christianity — artists have reimagined this scene for 2,000 years", etymology: "From Latin 'crucifixio' — to fix to a cross", example: "The crucifixion — perhaps the most depicted moment in Western art." },
  { term: "odalisque", category: "subjects", simple: "a reclining female figure, often in an Eastern setting", contextual: "a genre that reveals as much about Western fantasies of 'the East' as about the subject", etymology: "From Turkish 'odalık' — chambermaid in a harem", example: "A reclining woman in an orientalist setting — an odalisque. The genre raises questions about gaze and power." },
  { term: "Arcadia", category: "subjects", simple: "an idealized paradise of pastoral perfection", contextual: "the dream of a lost golden age — shepherds, meadows, and harmony with nature", etymology: "From the Arcadia region of Greece, idealized in poetry since antiquity", example: "This idyllic landscape is Arcadia — the artist's vision of a lost paradise." },
  { term: "apotheosis", category: "subjects", simple: "the elevation of a person to divine status", contextual: "depicting a mortal becoming a god — the ultimate compliment art can pay", etymology: "From Greek 'apotheoun' — to deify", example: "The figure rises to the heavens, surrounded by gods. This is an apotheosis — mortal becoming divine." },
  { term: "Last Judgment", category: "subjects", simple: "the moment when the dead are judged and sent to heaven or hell", contextual: "the ultimate dramatic scene — humanity's final reckoning", etymology: "From Christian theology — the final divine judgment of all souls", example: "The saved rise, the damned fall. This is the Last Judgment — art's biggest dramatic canvas." },
  { term: "memento vivere", category: "subjects", simple: "a reminder to live fully — the flip side of memento mori", contextual: "where memento mori says 'remember death,' this says 'remember to live'", etymology: "Latin for 'remember to live'", example: "The flowers aren't dying here — they're blooming. This is memento vivere. Remember to live." },
  { term: "Madonna and Child", category: "subjects", simple: "a depiction of the Virgin Mary holding the infant Jesus", contextual: "the most repeated subject in Western art — every culture and century has reimagined it", etymology: "From Italian 'Madonna' (my lady) — a title for the Virgin Mary", example: "Mother and child — a Madonna. Thousands of artists have painted this scene. Each one is different." },
  { term: "Ecce Homo", category: "subjects", simple: "a depiction of Christ presented to the crowd before his crucifixion", contextual: "'Behold the man' — the moment of judgment, suffering, and humanity", etymology: "Latin for 'behold the man' — Pontius Pilate's words", example: "Ecce Homo — 'behold the man.' The most vulnerable moment before the crucifixion." },

  // ── FORMS (15) ──────────────────────────────────────────────────────────
  { term: "bas-relief", category: "forms", simple: "sculpture that projects slightly from a flat background", contextual: "figures carved to emerge just barely from the stone — between painting and sculpture", etymology: "From Italian 'basso rilievo' — low relief", example: "The figures barely rise from the stone. That's bas-relief — halfway between painting and sculpture." },
  { term: "high relief", category: "forms", simple: "sculpture that projects dramatically from a flat background", contextual: "figures that stand almost free of the wall behind them — deeply carved, highly three-dimensional", etymology: "From Italian 'alto rilievo' — high relief", example: "These figures practically leap from the wall. High relief — almost free-standing sculpture." },
  { term: "polyptych", category: "forms", simple: "an artwork made of four or more connected panels", contextual: "a multi-panel altarpiece that unfolds to reveal layers of imagery and meaning", etymology: "From Greek 'polyptykhos' — having many folds", example: "Multiple panels that fold open and closed. This polyptych is like a visual book." },
  { term: "altarpiece", category: "forms", simple: "an artwork placed behind or above the altar in a church", contextual: "the visual focal point of worship — designed to inspire devotion and tell sacred stories", etymology: "From 'altar' + 'piece' — a work for the altar", example: "This was designed for an altar — the visual center of worship in a church." },
  { term: "reliquary", category: "forms", simple: "a container for holy relics, often elaborately decorated", contextual: "a precious vessel holding a saint's bone, hair, or clothing — art as sacred housing", etymology: "From Latin 'reliquiae' — remains", example: "This gold box once held a saint's relic. It's a reliquary — art made to house the sacred." },
  { term: "retable", category: "forms", simple: "a frame or shelf behind an altar, holding religious images", contextual: "a decorative structure that rises behind the altar, framing sacred imagery", etymology: "From Latin 'retro' (behind) + 'tabula' (table/board)", example: "That ornate structure rising behind the altar is a retable — a frame for sacred art." },
  { term: "maquette", category: "forms", simple: "a small preliminary model for a larger sculpture", contextual: "a sculptor's working model — testing ideas before committing to full scale", etymology: "From Italian 'macchietta' — little sketch", example: "This small model is a maquette — the sculptor's draft before going full-size." },
  { term: "mobile", category: "forms", simple: "a hanging sculpture with parts that move in the air", contextual: "art freed from the pedestal — balanced elements that dance with air currents", etymology: "Named by Marcel Duchamp for Calder's kinetic works (1931)", example: "This hanging sculpture moves with the air. It's a mobile — art that's always changing." },
  { term: "installation", category: "forms", simple: "an artwork that transforms an entire room or space", contextual: "art you walk into rather than stand before — the space itself becomes the medium", etymology: "From 'install' — to place or set up", example: "You don't look at this — you walk into it. That's an installation." },
  { term: "assemblage", category: "forms", simple: "a three-dimensional artwork made from found objects and materials", contextual: "everyday objects transformed into art through combination and context", etymology: "From French 'assembler' — to gather together", example: "Found objects combined into something new. That's assemblage — art from the everyday." },
  { term: "miniature", category: "forms", simple: "a very small, finely detailed artwork, often a portrait", contextual: "intimate art meant to be held in the hand — personal, private, precious", etymology: "From Latin 'miniare' — to paint with red lead (used in illuminated manuscripts)", example: "Small enough to hold in your hand. This miniature was meant for private, intimate viewing." },
  { term: "icon", category: "forms", simple: "a sacred image in Eastern Orthodox Christianity, usually painted on wood", contextual: "more than a picture — in Orthodox tradition, an icon is a window into the divine", etymology: "From Greek 'eikon' — image, likeness", example: "This isn't just a painting — it's an icon. In Orthodox tradition, it's a window into heaven." },
  { term: "tapestry", category: "forms", simple: "a large textile artwork woven on a loom", contextual: "monumental woven images — warmer than stone, more portable than fresco, and stunningly complex", etymology: "From Old French 'tapisserie' — carpet, tapestry", example: "This was woven on a loom — every thread placed by hand. A tapestry." },
  { term: "illuminated manuscript", category: "forms", simple: "a handwritten book decorated with gold, silver, and vibrant colors", contextual: "medieval books transformed into art objects — text surrounded by breathtaking imagery", etymology: "From Latin 'illuminare' — to light up (with gold and color)", example: "Hand-written and painted with gold and brilliant pigments. An illuminated manuscript." },
  { term: "earthwork", category: "forms", simple: "large-scale art made from and in the landscape itself", contextual: "art so large it reshapes the earth — spirals, trenches, and mounds as artistic medium", etymology: "Descriptive: works made of earth, in the earth", example: "The landscape itself is the medium. This earthwork transforms the ground into art." },
];

// =============================================================================
// VOCABULARY TRACKER
// =============================================================================

const STORAGE_KEY = "musestream_vocabulary_tracker";

export function createVocabularyTracker(): VocabularyTrackerState {
  return {
    encountered: {},
    learnedTerms: [],
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Load tracker from localStorage (client-side only).
 */
export function loadVocabularyTracker(): VocabularyTrackerState {
  if (typeof window === "undefined") return createVocabularyTracker();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createVocabularyTracker();
    return JSON.parse(raw) as VocabularyTrackerState;
  } catch {
    return createVocabularyTracker();
  }
}

/**
 * Save tracker to localStorage.
 */
export function saveVocabularyTracker(state: VocabularyTrackerState): void {
  if (typeof window === "undefined") return;
  try {
    state.lastUpdated = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage full or unavailable
  }
}

/**
 * Record that a term was encountered in narration.
 * Returns the occurrence info (mode: define / use / learned).
 */
export function encounterTerm(
  state: VocabularyTrackerState,
  term: string,
): { state: VocabularyTrackerState; occurrence: VocabularyOccurrence } {
  const normalized = term.toLowerCase();
  const prevCount = state.encountered[normalized] || 0;
  const newCount = prevCount + 1;

  const newEncountered = { ...state.encountered, [normalized]: newCount };
  const newLearned = newCount >= 3 && !state.learnedTerms.includes(normalized)
    ? [...state.learnedTerms, normalized]
    : [...state.learnedTerms];

  const mode: VocabularyOccurrence["mode"] =
    newCount === 1 ? "define" :
    newCount === 2 ? "use" :
    "learned";

  return {
    state: {
      encountered: newEncountered,
      learnedTerms: newLearned,
      lastUpdated: new Date().toISOString(),
    },
    occurrence: { term: normalized, count: newCount, mode },
  };
}

/**
 * Check how a term should be presented in narration.
 * Does NOT increment the count — use encounterTerm for that.
 */
export function getTermMode(
  state: VocabularyTrackerState,
  term: string,
): VocabularyOccurrence["mode"] {
  const count = state.encountered[term.toLowerCase()] || 0;
  if (count === 0) return "define";
  if (count === 1) return "use";
  return "learned";
}

/**
 * Find art vocabulary terms in a block of narration text.
 * Returns terms that appear in the text, sorted by position.
 */
export function detectTermsInText(
  text: string,
): Array<{ term: ArtTerm; position: number }> {
  const lower = text.toLowerCase();
  const found: Array<{ term: ArtTerm; position: number }> = [];

  for (const artTerm of ART_VOCABULARY) {
    const termLower = artTerm.term.toLowerCase();
    const idx = lower.indexOf(termLower);
    if (idx >= 0) {
      found.push({ term: artTerm, position: idx });
    }
  }

  found.sort((a, b) => a.position - b.position);
  return found;
}

/**
 * Generate inline narration text that defines a term on first occurrence,
 * uses it naturally on second, and just uses the word on third+.
 */
export function buildInlineDefinition(
  artTerm: ArtTerm,
  mode: VocabularyOccurrence["mode"],
): string {
  switch (mode) {
    case "define":
      return `This technique — called ${artTerm.term}, which means ${artTerm.simple} — `;
    case "use":
      return `${artTerm.term} `;
    case "learned":
      return `${artTerm.term} `;
  }
}

/**
 * Get all terms the visitor has learned (count >= 3).
 */
export function getLearnedTerms(
  state: VocabularyTrackerState,
): ArtTerm[] {
  return state.learnedTerms
    .map((t) => ART_VOCABULARY.find((v) => v.term.toLowerCase() === t))
    .filter((v): v is ArtTerm => v !== undefined);
}

/**
 * Get terms encountered in this session (count > 0).
 */
export function getEncounteredTerms(
  state: VocabularyTrackerState,
): Array<{ term: ArtTerm; count: number }> {
  return Object.entries(state.encountered)
    .map(([termStr, count]) => {
      const artTerm = ART_VOCABULARY.find((v) => v.term.toLowerCase() === termStr);
      return artTerm ? { term: artTerm, count } : null;
    })
    .filter((v): v is NonNullable<typeof v> => v !== null)
    .sort((a, b) => b.count - a.count);
}

/**
 * Generate a "return visitor" welcome referencing previously learned terms.
 */
export function generateReturnVisitorWelcome(
  state: VocabularyTrackerState,
): string | null {
  const learned = getLearnedTerms(state);
  if (learned.length === 0) return null;

  const pick = learned[Math.floor(Math.random() * learned.length)];
  const callbacks = [
    `Last time you learned about ${pick.term} — today I'll show you an artist who took it to extremes.`,
    `Remember ${pick.term}? You'll see it again today, but used in a way that might surprise you.`,
    `Welcome back. You already know what ${pick.term} means — today we'll see it used brilliantly.`,
  ];
  return callbacks[Math.floor(Math.random() * callbacks.length)];
}
