/**
 * Museum metadata and tour content
 * In production, this would come from the MuseumProvider system
 */

export interface MuseumSection {
  id: string;
  name: string;
  floor: string;
  /** If true, this is the museum entrance / first gallery — tours MUST start here */
  isEntrance?: boolean;
  /**
   * Walking order: integer that defines the physical sequence a visitor
   * follows through the museum.  Lower numbers are closer to the entrance.
   * Two sections on the same floor that are adjacent should have consecutive
   * numbers.  Sections on a higher floor have higher numbers.
   */
  walkingOrder: number;
  /**
   * IDs of sections that are physically adjacent (reachable without crossing
   * another gallery).  Used to verify that the tour path has no impossible
   * jumps.
   */
  adjacentTo: string[];
  /**
   * Spoken walking direction FROM the nearest prior section to this one.
   * e.g. "Head through the archway on your left into the Egyptian wing."
   * Each key is a source section ID, the value is the direction.
   * A special key "*" is the fallback when no specific direction exists.
   */
  walkingDirections: Record<string, string>;
  /**
   * Pass-by narration: things the guide briefly mentions WHILE WALKING
   * toward this section. These are NOT stops — the visitor doesn't pause.
   * They make the museum feel alive and full.
   *
   * Each key is a source section ID (where you're coming from).
   * The value is a spoken line the guide says mid-walk.
   * A special key "*" is the fallback.
   *
   * Example: "We're passing a room full of Roman busts here — notice how
   * each face is unique, these were real people. But we'll save our time
   * for what's ahead."
   */
  passByNarration?: Record<string, string>;
  highlights: {
    title: string;
    description: string;
    /** If true, this is a world-famous "must-see" piece that must be EARNED through narrative buildup */
    isFamous?: boolean;
  }[];
}

export interface MuseumInfo {
  id: string;
  name: string;
  city: string;
  /** A short sentence describing what kind of museum this is — its character / identity */
  character?: string;
  sections: MuseumSection[];
}

export const MUSEUMS: Record<string, MuseumInfo> = {
  met: {
    id: "met",
    name: "The Metropolitan Museum of Art",
    city: "New York",
    character: "is one of the largest art museums in the world — over 5,000 years of art from every corner of civilization, all under one roof.",
    sections: [
      {
        id: "entrance",
        name: "Great Hall",
        floor: "1st Floor",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["egyptian", "american"],
        walkingDirections: { "*": "You're already here — this is where we begin." },
        highlights: [
          {
            title: "The Great Hall",
            description: "The magnificent entrance hall with its grand columns and domed ceiling — one of the most recognized museum entrances in the world.",
          },
        ],
      },
      {
        id: "egyptian",
        name: "Egyptian Art",
        floor: "1st Floor",
        walkingOrder: 1,
        adjacentTo: ["entrance", "american"],
        walkingDirections: {
          entrance: "From the Great Hall, turn right and walk straight ahead. You'll pass through a corridor with stone carvings on either side — that's how you know you're entering the Egyptian wing.",
          "*": "Head toward the 1st Floor Egyptian galleries, through the corridor lined with stone carvings.",
        },
        passByNarration: {
          entrance: "As we walk, glance at the stone reliefs lining this corridor — those are real tomb carvings, three thousand years old. People walked past these on the way to honor their dead. We're not stopping, but let them set the mood.",
        },
        highlights: [
          {
            title: "Temple of Dendur",
            description: "A complete ancient Egyptian temple, built around 15 BCE, now housed in a stunning glass-enclosed gallery.",
          },
          {
            title: "Sphinx of Hatshepsut",
            description: "A remarkable granite sphinx depicting the female pharaoh Hatshepsut, one of Egypt's most successful rulers.",
          },
        ],
      },
      {
        id: "american",
        name: "American Wing",
        floor: "1st Floor",
        walkingOrder: 2,
        adjacentTo: ["egyptian", "entrance", "european-paintings"],
        walkingDirections: {
          egyptian: "Continue past the Temple of Dendur and through the connecting hall. The light changes as you enter the American Wing — tall windows and open courtyards replace the dim Egyptian galleries.",
          entrance: "From the Great Hall, head left past the information desks. The American Wing is through the glass-roofed courtyard ahead.",
          "*": "Make your way to the American Wing on the 1st Floor, through the glass-roofed Charles Engelhard Court.",
        },
        passByNarration: {
          egyptian: "On your left as we pass through — see that glass wall? That's the Temple of Dendur in its own sunlit room. An entire Egyptian temple, reassembled here stone by stone. We're not stopping, but drink that in for a second.",
          entrance: "We're passing the gift shop and some period rooms on our right — peek through the doorways if you like. Those are actual furnished rooms from colonial American houses, transplanted here intact.",
        },
        highlights: [
          {
            title: "Washington Crossing the Delaware",
            description: "Emanuel Leutze's iconic painting depicting George Washington's famous crossing during the Revolutionary War.",
            isFamous: true,
          },
          {
            title: "Tiffany Glass Collection",
            description: "Stunning stained glass windows and lamps by Louis Comfort Tiffany, showcasing the Art Nouveau movement.",
          },
        ],
      },
      {
        id: "european-paintings",
        name: "European Paintings",
        floor: "2nd Floor",
        walkingOrder: 3,
        adjacentTo: ["american", "impressionist"],
        walkingDirections: {
          american: "Take the grand staircase up to the 2nd Floor. At the top, turn right — the European Paintings galleries open up with Dutch and Flemish masters on either side.",
          "*": "Head up to the 2nd Floor via the main staircase. The European Paintings galleries are to the right at the top.",
        },
        passByNarration: {
          american: "As we climb the staircase, look up — the ceiling murals are easy to miss but gorgeous. And those suits of armor in the hallway? Real, fifteenth century, and heavier than you'd think. Keep moving, we've got paintings to see.",
        },
        highlights: [
          {
            title: "Vermeer's Young Woman with a Water Pitcher",
            description: "A masterpiece of light and domestic tranquility by the Dutch master Johannes Vermeer.",
          },
          {
            title: "Van Gogh's Self-Portrait with a Straw Hat",
            description: "One of Van Gogh's most recognizable self-portraits, painted during his time in Paris.",
          },
        ],
      },
      {
        id: "impressionist",
        name: "Impressionism",
        floor: "2nd Floor",
        walkingOrder: 4,
        adjacentTo: ["european-paintings", "modern"],
        walkingDirections: {
          "european-paintings": "Walk straight through the European galleries. You'll notice the canvases getting looser, the colors brighter — that's the transition from Old Masters to Impressionism. The light in these rooms is warmer, almost like afternoon sun.",
          "*": "Continue through the 2nd Floor European galleries toward the Impressionism wing.",
        },
        passByNarration: {
          "european-paintings": "We're passing through rooms of Dutch still lifes and Flemish portraits — notice how every detail is razor-sharp, every reflection perfect. That precision is about to dissolve. The Impressionists were rebelling against exactly this kind of perfection.",
        },
        highlights: [
          {
            title: "Monet's Water Lilies",
            description: "Part of Monet's famous series depicting his flower garden at Giverny, capturing light on water.",
          },
          {
            title: "Renoir's Dance at Bougival",
            description: "A joyful scene of a couple dancing, exemplifying Renoir's celebration of Parisian leisure.",
          },
        ],
      },
      {
        id: "modern",
        name: "Modern and Contemporary Art",
        floor: "2nd Floor",
        walkingOrder: 5,
        adjacentTo: ["impressionist", "asian"],
        walkingDirections: {
          impressionist: "The Impressionist galleries flow naturally into Modern Art. Walk past the Monets and Renoirs — you'll feel the shift as the 19th century gives way to the 20th. The walls get whiter, the spaces more open.",
          "*": "Continue through to the Modern and Contemporary Art wing on the 2nd Floor.",
        },
        passByNarration: {
          impressionist: "Glance to your right as we pass — that room of small Degas bronzes? Those ballerinas were originally wax figures, made privately — only one was ever shown in his lifetime. The bronzes were cast after his death, from sculptures found in his studio. Keep walking, but remember them.",
        },
        highlights: [
          {
            title: "Picasso's Portrait of Gertrude Stein",
            description: "A groundbreaking portrait that took over 80 sittings, marking Picasso's move toward Cubism.",
          },
        ],
      },
      {
        id: "asian",
        name: "Asian Art",
        floor: "2nd Floor",
        walkingOrder: 6,
        adjacentTo: ["modern"],
        walkingDirections: {
          modern: "From the Modern galleries, follow the corridor that wraps around to the south side. The space quiets as you approach the Asian Art wing — a deliberate shift in pace.",
          "*": "Make your way to the Asian Art galleries on the 2nd Floor south wing.",
        },
        passByNarration: {
          modern: "As we turn the corner, there's a long corridor of Japanese screens on your left — gold leaf and ink. They're room dividers, designed to be lived with, not hung in a museum. Notice how they catch the light differently as you walk past.",
        },
        highlights: [
          {
            title: "Astor Court",
            description: "A serene Ming-dynasty style scholar's garden, described by the Met as the first permanent cultural exchange between the United States and the People's Republic of China (installed 1981).",
          },
        ],
      },
    ],
  },
  aic: {
    id: "aic",
    name: "Art Institute of Chicago",
    city: "Chicago",
    character: "holds one of the most important collections of Impressionism outside Paris, alongside American masterpieces that defined a nation's visual identity.",
    sections: [
      {
        id: "entrance",
        name: "Michigan Avenue Entrance",
        floor: "Main Level",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["asian"],
        walkingDirections: { "*": "You're at the Michigan Avenue entrance between the two bronze lions." },
        highlights: [
          {
            title: "The Lion Statues",
            description: "The iconic bronze lions guarding the entrance since 1894, beloved symbols of Chicago.",
          },
        ],
      },
      {
        id: "asian",
        name: "Asian Art",
        floor: "Level 1",
        walkingOrder: 1,
        adjacentTo: ["entrance", "impressionism"],
        walkingDirections: {
          entrance: "Walk through the lobby and bear left toward the Alsdorf Galleries. The space quiets immediately — screens, ceramics, and delicate scrollwork replace the bustle of Michigan Avenue.",
          "*": "Head to the Asian Art galleries on Level 1.",
        },
        passByNarration: {
          entrance: "We're passing the coat check and a corridor of miniature Indian bronzes — look at the detail on those. Each one is smaller than your hand but tells an entire mythology. We'll keep moving, but they set the tone for what's ahead.",
        },
        highlights: [
          {
            title: "Japanese Prints Collection",
            description: "One of the finest collections of ukiyo-e woodblock prints outside Japan.",
          },
        ],
      },
      {
        id: "impressionism",
        name: "Impressionism Gallery",
        floor: "Level 2",
        walkingOrder: 2,
        adjacentTo: ["asian", "american-art", "photography"],
        walkingDirections: {
          asian: "Take the staircase up to Level 2. The Impressionism galleries are straight ahead — you'll know them by the warm light and the crowds around the Seurats and Monets.",
          "*": "Head up to Level 2 and find the Impressionism galleries in the main building.",
        },
        passByNarration: {
          asian: "On the way up, check out the Thorne Miniature Rooms in the lower level alcove — tiny, perfectly furnished dollhouse-sized rooms recreating European interiors. Visitors often miss them entirely. We're not stopping, but peek if you can.",
        },
        highlights: [
          {
            title: "A Sunday on La Grande Jatte",
            description: "Georges Seurat's masterpiece of Pointillism, depicting Parisians enjoying a sunny afternoon.",
            isFamous: true,
          },
          {
            title: "Paris Street; Rainy Day",
            description: "Gustave Caillebotte's stunning urban scene capturing the mood of modern Paris.",
          },
        ],
      },
      {
        id: "american-art",
        name: "American Art",
        floor: "Level 2",
        walkingOrder: 3,
        adjacentTo: ["impressionism", "photography"],
        walkingDirections: {
          impressionism: "Continue through the galleries — as the French painters give way to American scenes, the mood shifts. You'll find the iconic American paintings in the rooms just ahead.",
          "*": "The American Art galleries are on Level 2, past the Impressionism wing.",
        },
        passByNarration: {
          impressionism: "As we walk through, you'll pass Caillebotte's 'Paris Street; Rainy Day' — that huge canvas of people with umbrellas. It's one of the most photographed works in the building. Give it a nod as we go by; the composition is extraordinary even at a glance.",
        },
        highlights: [
          {
            title: "American Gothic",
            description: "Grant Wood's iconic painting of a farmer and his daughter, one of the most recognized images in American art.",
            isFamous: true,
          },
          {
            title: "Nighthawks",
            description: "Edward Hopper's atmospheric painting of a late-night diner, capturing urban isolation.",
            isFamous: true,
          },
        ],
      },
      {
        id: "photography",
        name: "Photography",
        floor: "Level 2",
        walkingOrder: 4,
        adjacentTo: ["american-art", "modern"],
        walkingDirections: {
          "american-art": "From the American paintings, follow the corridor east. The walls transition from oil canvases to silver-gelatin prints — painting gives way to photography, a medium that changed how we see the world.",
          "*": "Continue along Level 2 to the Photography galleries.",
        },
        passByNarration: {
          "american-art": "We're passing some wonderful Mary Cassatt paintings here — mothers and children, soft pastels. She was the only American in the original Impressionist circle in Paris. Don't stop, but notice how tender they are.",
        },
        highlights: [
          {
            title: "Photography Collection",
            description: "One of the finest photography collections in the country, spanning the history of the medium from its earliest days to the present.",
          },
        ],
      },
      {
        id: "modern",
        name: "Modern Wing",
        floor: "Level 3",
        walkingOrder: 5,
        adjacentTo: ["photography"],
        walkingDirections: {
          photography: "Cross the Nichols Bridgeway into the Modern Wing — Renzo Piano's glass-and-steel addition. The daylight flooding from above is part of the architecture.",
          "*": "Head to the Modern Wing on Level 3 via the Nichols Bridgeway.",
        },
        passByNarration: {
          photography: "As we cross the bridgeway, look out the windows — that's Millennium Park below, with Anish Kapoor's Cloud Gate, the big silver bean. The museum and the city are in constant conversation here. Keep walking, but enjoy the view.",
        },
        highlights: [
          {
            title: "The Old Guitarist",
            description: "Picasso's haunting Blue Period masterpiece depicting a blind musician.",
          },
        ],
      },
    ],
  },
  smithsonian: {
    id: "smithsonian",
    name: "Smithsonian American Art Museum",
    city: "Washington D.C.",
    character: "tells the story of America through its artists — from colonial portraits to contemporary installations, it's a mirror of the nation's evolving identity.",
    sections: [
      {
        id: "entrance",
        name: "Kogod Courtyard",
        floor: "1st Floor",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["early-american"],
        walkingDirections: { "*": "You're standing under the undulating glass canopy of the Kogod Courtyard." },
        highlights: [
          {
            title: "Kogod Courtyard",
            description: "A stunning enclosed courtyard with an undulating glass canopy, perfect for gathering your thoughts.",
          },
        ],
      },
      {
        id: "early-american",
        name: "Early American Art",
        floor: "1st Floor",
        walkingOrder: 1,
        adjacentTo: ["entrance", "civil-war"],
        walkingDirections: {
          entrance: "Step from the courtyard into the 1st Floor galleries. The earliest American art is straight ahead — portraits from a young nation trying to define itself.",
          "*": "Head to the Early American Art galleries on the 1st Floor.",
        },
        passByNarration: {
          entrance: "As we leave the courtyard, glance at the building itself — this was the U.S. Patent Office before it became a museum. Those marble columns and vaulted ceilings? They were designed to impress inventors, not art lovers. The building has its own story.",
        },
        highlights: [
          {
            title: "George Catlin's Indian Gallery",
            description: "Paintings of Native American peoples from the 1830s, created by a white American artist. Catlin saw himself as preserving cultures he believed were vanishing — a perspective shaped by his own era's assumptions. These are an outsider's portraits, valuable but incomplete.",
          },
        ],
      },
      {
        id: "civil-war",
        name: "Civil War Era",
        floor: "2nd Floor",
        walkingOrder: 2,
        adjacentTo: ["early-american", "folk-art"],
        walkingDirections: {
          "early-american": "Take the marble staircase to the 2nd Floor. The art here darkens — landscapes give way to battlefields, and the color palette shifts to grays and reds. America at war with itself.",
          "*": "Head up to the 2nd Floor Civil War Era galleries.",
        },
        passByNarration: {
          "early-american": "On the staircase landing, look at the landscape paintings — those are the Hudson River School artists, painting the American wilderness as paradise. They believed nature was sacred. It's a beautiful, and complicated, vision. Keep climbing.",
        },
        highlights: [
          {
            title: "Winslow Homer's The Veteran in a New Field",
            description: "A poignant painting of a Union soldier returning to farm life after the Civil War.",
          },
        ],
      },
      {
        id: "folk-art",
        name: "Folk and Self-Taught Art",
        floor: "3rd Floor",
        walkingOrder: 3,
        adjacentTo: ["civil-war", "contemporary"],
        walkingDirections: {
          "civil-war": "Continue up to the 3rd Floor. Here the rules change — no art schools, no formal training. These are Americans who made art because they had to, not because someone taught them how.",
          "*": "Head to the 3rd Floor Folk and Self-Taught Art galleries.",
        },
        passByNarration: {
          "civil-war": "We're passing some Winslow Homer watercolors in the corridor — those seascapes. He painted them alone on the Maine coast, watching storms roll in. Raw, honest, no pretense. That spirit carries forward into where we're headed.",
        },
        highlights: [
          {
            title: "The Throne of the Third Heaven",
            description: "James Hampton's visionary artwork made from foil and discarded materials over 14 years.",
          },
        ],
      },
      {
        id: "contemporary",
        name: "Contemporary Art",
        floor: "3rd Floor",
        walkingOrder: 4,
        adjacentTo: ["folk-art", "luce-center"],
        walkingDirections: {
          "folk-art": "Walk through the connecting gallery — the folk art gives way to neon, video, and installation. Same floor, completely different world. That contrast is the point.",
          "*": "Continue to the Contemporary Art galleries on the 3rd Floor.",
        },
        passByNarration: {
          "folk-art": "In the hallway between the two galleries, there's a quilt on the wall — handmade, geometric, extraordinary. It was made by someone who never called themselves an artist. That blurring of 'art' and 'craft' is what this whole floor is about.",
        },
        highlights: [
          {
            title: "Nam June Paik's Electronic Superhighway",
            description: "A massive video installation with 336 televisions forming a map of the continental United States.",
          },
        ],
      },
      {
        id: "luce-center",
        name: "Luce Foundation Center",
        floor: "3rd Floor",
        walkingOrder: 5,
        adjacentTo: ["contemporary"],
        walkingDirections: {
          contemporary: "At the end of the Contemporary galleries, you'll find the Luce Foundation Center — a visible storage space where art isn't on pedestals but packed together on open shelves. It's like peeking behind the curtain.",
          "*": "Find the Luce Foundation Center on the 3rd Floor, past the Contemporary galleries.",
        },
        passByNarration: {
          contemporary: "On your way out of the Contemporary galleries, look for Nam June Paik's electronic map — 336 televisions forming the United States, each state playing different footage. It's impossible to miss and impossible to take in all at once. That's the point.",
        },
        highlights: [
          {
            title: "Visible Storage",
            description: "Thousands of artworks displayed in open storage, offering a behind-the-scenes museum experience.",
          },
        ],
      },
    ],
  },
  louvre: {
    id: "louvre",
    name: "Musée du Louvre",
    city: "Paris",
    character: "is the world's largest and most visited art museum — a former royal palace displaying roughly 35,000 works spanning from ancient Mesopotamia to 19th-century France.",
    sections: [
      {
        id: "entrance-pyramid",
        name: "The Glass Pyramid & Napoleon Hall",
        floor: "Main Entrance, Underground Level",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["denon-sculpture", "sully-egyptian", "richelieu-french-sculpture"],
        walkingDirections: { "*": "You're beneath the glass pyramid in Napoleon Hall. Three wings radiate from here — Denon, Sully, and Richelieu." },
        highlights: [
          {
            title: "The Glass Pyramid",
            description: "I. M. Pei's striking glass and steel pyramid, completed in 1989, rises above the Napoleon Courtyard. Once controversial, it's now the symbol of the modern Louvre — a dialogue between old and new.",
          },
          {
            title: "Napoleon Hall",
            description: "Descend beneath the pyramid into this vast underground hall where the three wings of the Louvre converge. Look up — the inverted pyramid hangs from the ceiling like a chandelier of light.",
          },
        ],
      },
      {
        id: "denon-sculpture",
        name: "Greek & Roman Antiquities",
        floor: "Denon Wing, Ground Floor",
        walkingOrder: 1,
        adjacentTo: ["entrance-pyramid", "sully-egyptian", "denon-french"],
        walkingDirections: {
          "entrance-pyramid": "From Napoleon Hall, follow the signs to the Denon Wing. Climb the wide marble staircase — and there she is at the top: the Winged Victory, standing at the prow of a stone ship. You'll see her before you reach her. That's the Louvre's way of building anticipation.",
          "sully-egyptian": "Cross through the lower galleries into the Denon Wing. The shift from Egyptian limestone to Greek marble is immediate — the faces become more idealized, the bodies more dynamic.",
          "*": "Head to the Denon Wing Ground Floor for Greek & Roman Antiquities.",
        },
        passByNarration: {
          "entrance-pyramid": "As we climb toward the Denon Wing, look at the walls — those carved stone panels are medieval fragments from the original fortress that stood here before the palace. The Louvre is literally built on top of itself. Keep going.",
          "sully-egyptian": "In the passage between the wings, there's a row of Roman portrait busts — notice how each face is unique. These aren't idealized gods; they're real senators, merchants, and emperors with crooked noses and double chins. Romans valued honesty over beauty.",
        },
        highlights: [
          {
            title: "Winged Victory of Samothrace",
            description: "A Hellenistic masterpiece of Nike alighting on a ship's prow, positioned dramatically at the top of the Daru staircase. You see her before you reach her — that's by design.",
            isFamous: true,
          },
          {
            title: "Venus de Milo",
            description: "The iconic Greek marble sculpture of Aphrodite, discovered on the island of Milos in 1820. Her missing arms only add to the mystery.",
            isFamous: true,
          },
        ],
      },
      {
        id: "sully-egyptian",
        name: "Egyptian Antiquities",
        floor: "Sully Wing, Ground Floor",
        walkingOrder: 2,
        adjacentTo: ["entrance-pyramid", "denon-sculpture", "richelieu-french-sculpture"],
        walkingDirections: {
          "entrance-pyramid": "From Napoleon Hall, take the passage into the Sully Wing. The air feels different here — cool stone, low ceilings. You're walking into a world four thousand years old.",
          "denon-sculpture": "Leave the Greek sculptures behind and cross through the lower passage into the Sully Wing. The columns get shorter, the stone rougher — you've stepped back two thousand years, from Greece to Egypt.",
          "*": "Make your way to the Sully Wing Ground Floor for the Egyptian Antiquities.",
        },
        passByNarration: {
          "entrance-pyramid": "On the way in, you may pass through the medieval Louvre foundations — remnants of the fortress begun under Philippe Auguste around 1190. You're walking through layers of history just to reach the galleries. Let that sink in.",
          "denon-sculpture": "In the connecting corridors, keep an eye out for ancient mosaic fragments — the Louvre preserves some Roman originals in this area. Most people walk right past them without noticing.",
        },
        highlights: [
          {
            title: "The Great Sphinx of Tanis",
            description: "One of the largest sphinxes outside Egypt, carved from a single block of granite over 4,000 years ago.",
          },
          {
            title: "Seated Scribe",
            description: "A remarkably lifelike painted limestone statue, generally dated to the 4th or 5th Dynasty (c. 2500 BCE), with inlaid crystal eyes that seem to follow you.",
          },
        ],
      },
      {
        id: "richelieu-french-sculpture",
        name: "French Sculpture — Marly Court",
        floor: "Richelieu Wing, Ground Floor",
        walkingOrder: 3,
        adjacentTo: ["entrance-pyramid", "sully-egyptian", "denon-french"],
        walkingDirections: {
          "sully-egyptian": "From the Egyptian galleries, circle back through Napoleon Hall and take the Richelieu Wing entrance. The courtyard ahead is covered by a glass roof — the light is extraordinary.",
          "entrance-pyramid": "From Napoleon Hall, follow the signs to the Richelieu Wing. The glass-roofed courtyards ahead are some of the most beautiful spaces in the museum.",
          "*": "Head to the Richelieu Wing Ground Floor for the Marly Court sculptures.",
        },
        passByNarration: {
          "sully-egyptian": "As we cross through Napoleon Hall, look up at the bookshop level — see those Mesopotamian reliefs on the wall? Winged bulls with human faces, from the palace of an Assyrian king. They guarded a throne room 2,700 years ago. Now they guard a gift shop.",
          "entrance-pyramid": "On the way to Richelieu, we pass through a gallery of Islamic art — geometric tilework and calligraphy spanning centuries and many cultures. The patterns are mathematical, infinitely repeating. Worth a dedicated visit of its own.",
        },
        highlights: [
          {
            title: "Marly Horses",
            description: "Guillaume Coustou's dramatic marble horse tamers, originally made for Louis XV's château. The glass-roofed courtyard is spectacular.",
          },
          {
            title: "Psyche Revived by Cupid's Kiss",
            description: "Antonio Canova's tender marble sculpture capturing the moment Cupid awakens Psyche — one of the most romantic works in art history.",
          },
        ],
      },
      {
        id: "denon-french",
        name: "French Romantic Paintings",
        floor: "Denon Wing, Level 1",
        walkingOrder: 4,
        adjacentTo: ["denon-sculpture", "richelieu-french-sculpture", "denon-italian"],
        walkingDirections: {
          "denon-sculpture": "Climb the Daru staircase past the Winged Victory and continue into the Denon galleries on Level 1. The scale shifts from sculpture to painting — and these canvases are enormous. You can feel the drama from across the room.",
          "richelieu-french-sculpture": "Take the staircase up to Level 1 and cross into the Denon Wing. The galleries here hold France's most dramatic paintings — you'll know you've arrived when the canvases are bigger than you are.",
          "*": "Head up to Level 1 of the Denon Wing for the French Romantic Paintings.",
        },
        passByNarration: {
          "denon-sculpture": "As we climb past the Winged Victory — I know it's tempting to stop, and we might come back. But for now, just feel the scale of her. She's nearly ten feet tall and she looks like she just landed. The wind in her robes isn't carved — it's felt.",
          "richelieu-french-sculpture": "On the staircase, the walls are lined with Italian Renaissance drawings — pen and ink, quick sketches by masters planning their great works. These are the napkin doodles of geniuses. Don't stop, but appreciate the craftsmanship even in the margins.",
        },
        highlights: [
          {
            title: "The Raft of the Medusa",
            description: "Théodore Géricault's harrowing depiction of shipwreck survivors, a breakthrough in Romantic painting that shocked audiences.",
          },
          {
            title: "Liberty Leading the People",
            description: "Eugène Delacroix's iconic painting of the 1830 revolution, with Marianne holding the tricolor — a symbol of France itself.",
            isFamous: true,
          },
          {
            title: "The Coronation of Napoleon",
            description: "Jacques-Louis David's massive canvas depicting Napoleon crowning himself Emperor. Look for the artist's self-portrait in the balcony.",
          },
        ],
      },
      {
        id: "denon-italian",
        name: "Italian Paintings — Grande Galerie",
        floor: "Denon Wing, Level 1",
        walkingOrder: 5,
        adjacentTo: ["denon-french", "sully-crown-jewels"],
        walkingDirections: {
          "denon-french": "Continue through the French galleries into the Grande Galerie — the longest corridor in the Louvre. Italian masterpieces line both walls. At the far end, behind bulletproof glass and a permanent crowd, you'll find what you came for.",
          "*": "Walk through to the Grande Galerie in the Denon Wing, Level 1, for Italian Paintings.",
        },
        passByNarration: {
          "denon-french": "As we enter the Grande Galerie, look up at the ceiling — the elaborate decoration is part of the Louvre's palace history, layer upon layer of restoration and ornamentation. And notice how the paintings on either side seem to be in conversation — the arrangement invites comparisons across the corridor.",
        },
        highlights: [
          {
            title: "The Wedding at Cana",
            description: "Paolo Veronese's enormous painting — the largest in the Louvre — depicting a biblical feast filled with 130 figures, color, and spectacle.",
          },
          {
            title: "Mona Lisa",
            description: "Leonardo da Vinci's enigmatic portrait, the most visited painting in the world. Notice the sfumato technique and the mysterious landscape behind her.",
            isFamous: true,
          },
        ],
      },
      {
        id: "sully-crown-jewels",
        name: "Decorative Arts — Crown Jewels",
        floor: "Denon Wing, Level 1",
        walkingOrder: 6,
        adjacentTo: ["denon-italian"],
        walkingDirections: {
          "denon-italian": "From the Mona Lisa room, continue east into the Decorative Arts galleries. The scale changes — from massive canvases to tiny, impossibly precious objects behind glass. The Regent Diamond awaits.",
          "*": "Continue along Level 1 into the Decorative Arts and Crown Jewels galleries.",
        },
        passByNarration: {
          "denon-italian": "On the way out, you'll pass Veronese's 'Wedding at Cana' — it's directly facing the Mona Lisa but ten times larger. Most people have their backs to it while photographing Lisa. Glance at it: 130 figures, a feast, musicians, dogs, servants. It's a party trapped in paint.",
        },
        highlights: [
          {
            title: "The Regent Diamond",
            description: "A 140-carat diamond discovered in India in 1698, once worn by Louis XV and Napoleon. One of the most famous diamonds in the world.",
          },
        ],
      },
    ],
  },
  rijksmuseum: {
    id: "rijksmuseum",
    name: "Rijksmuseum",
    city: "Amsterdam",
    character: "is the national museum of the Netherlands — eight centuries of Dutch art and history, anchored by the world's greatest collection of Golden Age paintings, with Rembrandt's monumental Night Watch at its heart.",
    sections: [
      {
        id: "entrance-atrium",
        name: "The Great Hall & Entrance Passage",
        floor: "Ground Floor",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["gallery-of-honour-approach"],
        walkingDirections: { "*": "You're in the Great Hall under the soaring arched ceiling. The main galleries are straight ahead and above you." },
        highlights: [
          {
            title: "The Great Hall",
            description: "Pierre Cuypers' cathedral-like entrance hall, restored to its 1885 grandeur during the decade-long renovation completed in 2013. The stained-glass windows and painted vaults set the tone for what's ahead.",
          },
        ],
      },
      {
        id: "special-collections",
        name: "Special Collections — Asiatic Art & Maritime",
        floor: "Ground Floor",
        walkingOrder: 1,
        adjacentTo: ["entrance-atrium", "gallery-of-honour-approach"],
        walkingDirections: {
          "entrance-atrium": "From the Great Hall, take the ground-floor galleries to the left. The space shifts from European grandeur to objects from across the Dutch trading world — porcelain, ship models, and souvenirs of a seafaring empire.",
          "*": "Head to the ground floor galleries for Special Collections.",
        },
        passByNarration: {
          "entrance-atrium": "On the way, you'll pass the Rijksmuseum Library — look through the glass at one of the most beautiful reading rooms in Europe. Keep walking, but it's worth a moment.",
        },
        highlights: [
          {
            title: "Ship Models Collection",
            description: "Intricately detailed scale models of Dutch East India Company vessels, some over three hundred years old — built by the same craftsmen who designed the real ships.",
          },
          {
            title: "Delftware Collection",
            description: "Blue and white pottery that defined Dutch decorative arts. These pieces traveled the world as luxury goods during the Golden Age.",
          },
        ],
      },
      {
        id: "gallery-of-honour-approach",
        name: "Dutch Golden Age — Early Rooms",
        floor: "Floor 2",
        walkingOrder: 2,
        adjacentTo: ["special-collections", "gallery-of-honour"],
        walkingDirections: {
          "special-collections": "Take the staircase up to Floor 2 and enter the Eregalerij approach rooms. The walls fill with seventeenth-century faces — guild portraits, merchants, scholars. The Golden Age begins here.",
          "entrance-atrium": "Head upstairs to Floor 2. The Dutch Golden Age galleries are the heart of the museum — follow the signs to the Gallery of Honour.",
          "*": "Make your way to Floor 2 for the Dutch Golden Age galleries.",
        },
        passByNarration: {
          "special-collections": "On the stairs, look at the decorative tile panels along the walls — they tell stories from Dutch history, designed by Cuypers as part of the original building. The museum itself is an exhibit.",
        },
        highlights: [
          {
            title: "The Merry Drinker",
            description: "Frans Hals captured this figure mid-laugh with loose, almost modern brushstrokes. His technique was centuries ahead of its time — the Impressionists studied him closely.",
          },
          {
            title: "The Threatened Swan",
            description: "Jan Asselijn's large, dramatic painting of a swan defending its nest. Popularly interpreted as an allegory of Dutch resistance, it has hung in the Rijksmuseum since 1800.",
          },
        ],
      },
      {
        id: "gallery-of-honour",
        name: "Gallery of Honour",
        floor: "Floor 2",
        walkingOrder: 3,
        adjacentTo: ["gallery-of-honour-approach", "night-watch-gallery", "vermeer-rooms"],
        walkingDirections: {
          "gallery-of-honour-approach": "Continue straight through the double doors into the Gallery of Honour — the long central axis of the museum. The floor stretches ahead of you, lined on both sides with masterworks. At the far end, through the final archway, the Night Watch waits.",
          "*": "Walk the length of the Gallery of Honour on Floor 2.",
        },
        passByNarration: {
          "gallery-of-honour-approach": "As we enter, notice the symmetry — Cuypers designed this gallery as a processional route leading to a climax. The paintings get larger and more dramatic as you approach the end. The architecture tells a story.",
        },
        highlights: [
          {
            title: "The Jewish Bride",
            description: "Rembrandt's late masterpiece — a tender portrait of a couple whose identity remains debated. Van Gogh stood before it and said he would give ten years of his life to sit in front of it for a fortnight.",
            isFamous: true,
          },
          {
            title: "Self-Portrait as the Apostle Paul",
            description: "One of Rembrandt's final self-portraits, painted in 1661. He gazes directly at you — aging, unflinching, still working. The honesty is extraordinary.",
          },
        ],
      },
      {
        id: "vermeer-rooms",
        name: "Vermeer & Intimate Genre Scenes",
        floor: "Floor 2",
        walkingOrder: 4,
        adjacentTo: ["gallery-of-honour", "night-watch-gallery"],
        walkingDirections: {
          "gallery-of-honour": "Turn into the side galleries off the Gallery of Honour. The scale changes immediately — from Rembrandt's grand canvases to Vermeer's small, luminous worlds. These rooms are quieter. Step closer.",
          "*": "Find the Vermeer rooms off the Gallery of Honour on Floor 2.",
        },
        passByNarration: {
          "gallery-of-honour": "As we step aside from the main axis, the crowd thins. Vermeer's paintings demand closeness — they're small, and the light only reveals itself when you're inches away. Slow down here.",
        },
        highlights: [
          {
            title: "The Milkmaid",
            description: "Vermeer's iconic painting of a kitchen maid pouring milk — a scene of quiet concentration rendered with extraordinary light. The bread, the basket, the blue apron — every detail is a meditation on the beauty of ordinary life.",
            isFamous: true,
          },
          {
            title: "Woman Reading a Letter",
            description: "A woman in blue stands absorbed in a letter by a window. The light falls on her face, the map behind her hints at distance and longing. Vermeer tells an entire story without a single word.",
          },
        ],
      },
      {
        id: "night-watch-gallery",
        name: "The Night Watch Gallery",
        floor: "Floor 2",
        walkingOrder: 5,
        adjacentTo: ["gallery-of-honour", "vermeer-rooms", "nineteenth-century"],
        walkingDirections: {
          "vermeer-rooms": "Return to the Gallery of Honour and continue to the far end. The final archway frames the painting before you enter the room. This is the moment the museum was designed for.",
          "gallery-of-honour": "Walk to the end of the Gallery of Honour. Through the last archway, in its own dedicated space, is the painting this building was designed around.",
          "*": "Head to the Night Watch Gallery at the end of the Gallery of Honour, Floor 2.",
        },
        passByNarration: {
          "vermeer-rooms": "Coming back to the main gallery, notice how the scale ramps up again. The Rijksmuseum is orchestrated like a symphony — the Vermeer rooms were a quiet interlude, and now the volume rises for the finale.",
        },
        highlights: [
          {
            title: "The Night Watch",
            description: "Rembrandt van Rijn's enormous 1642 militia painting — not actually a night scene at all, but darkened by centuries of varnish. Captain Frans Banning Cocq leads his men into light and motion. It is the most important painting in the Netherlands and the reason this museum exists in its current form.",
            isFamous: true,
          },
        ],
      },
      {
        id: "nineteenth-century",
        name: "19th Century — Van Gogh to Breitner",
        floor: "Floor 1",
        walkingOrder: 6,
        adjacentTo: ["night-watch-gallery"],
        walkingDirections: {
          "night-watch-gallery": "From the Night Watch, take the staircase down one level to Floor 1. The world shifts forward two centuries — from Rembrandt's Amsterdam to the age of photography, Impressionism, and early modern life.",
          "*": "Descend to Floor 1 for the 19th Century galleries.",
        },
        passByNarration: {
          "night-watch-gallery": "On the way down, the transition is deliberate — you're leaving the Golden Age behind and entering a Netherlands shaped by revolution, industrialization, and new ways of seeing. The paintings get brighter, looser, more restless.",
        },
        highlights: [
          {
            title: "Self-Portrait (Van Gogh)",
            description: "Vincent van Gogh painted this in Paris in 1887, using the Pointillist technique he was experimenting with. The swirling brushstrokes around his face would become his signature style.",
          },
          {
            title: "Girl in a White Kimono",
            description: "George Hendrik Breitner's striking portrait of a woman in Japanese dress — part of a series reflecting Amsterdam's fascination with Japanese art and culture in the late nineteenth century.",
          },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // BRITISH MUSEUM
  // ═══════════════════════════════════════════════════════════════════════════
  "british-museum": {
    id: "british-museum",
    name: "British Museum",
    city: "London",
    character: "spans over two million years of human history — from stone tools to the Rosetta Stone, the Parthenon marbles to Hokusai prints.",
    sections: [
      {
        id: "entrance-great-court",
        name: "The Great Court",
        floor: "Ground Floor",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["egyptian-sculpture"],
        walkingDirections: { "*": "You're in the Great Court — the largest covered public square in Europe." },
        highlights: [
          {
            title: "The Queen Elizabeth II Great Court",
            description: "Norman Foster's spectacular glass-roofed courtyard surrounds the original Reading Room. Over 3,000 individual panes of glass, no two the same, create a cathedral of light.",
          },
        ],
      },
      {
        id: "egyptian-sculpture",
        name: "Egyptian Sculpture",
        floor: "Ground Floor",
        walkingOrder: 1,
        adjacentTo: ["entrance-great-court", "assyrian"],
        walkingDirections: {
          "entrance-great-court": "Head left from the Great Court entrance into the Egyptian galleries. The Rosetta Stone is the first thing you'll see — there's usually a crowd.",
          "*": "Head to the Egyptian Sculpture galleries on the ground floor.",
        },
        highlights: [
          {
            title: "The Rosetta Stone",
            description: "The key that unlocked ancient Egyptian hieroglyphics — three scripts, same decree, issued in 196 BC. Without this stone, the entire civilization of ancient Egypt would remain silent.",
            isFamous: true,
          },
          {
            title: "Bust of Ramesses II",
            description: "This colossal granite head inspired Shelley's poem Ozymandias. It weighs over seven tons and was dragged across the desert by Giovanni Belzoni in 1816.",
          },
        ],
      },
      {
        id: "assyrian",
        name: "Assyrian Galleries",
        floor: "Ground Floor",
        walkingOrder: 2,
        adjacentTo: ["egyptian-sculpture", "parthenon"],
        walkingDirections: {
          "egyptian-sculpture": "Continue deeper into the ground floor. The space opens up dramatically — massive winged bulls and carved reliefs line the walls. You've stepped from Egypt into ancient Mesopotamia.",
          "*": "Head to the Assyrian Galleries on the ground floor.",
        },
        highlights: [
          {
            title: "The Lamassu (Human-Headed Winged Bulls)",
            description: "These colossal guardians once flanked the gates of Nineveh. Five-legged so they appear to stride forward from any angle — ancient engineering brilliance.",
          },
          {
            title: "Royal Lion Hunt Reliefs",
            description: "Arguably the greatest relief sculptures ever made. King Ashurbanipal hunting lions — the dying lioness, arrows in her spine, dragging herself forward. Raw, violent, heartbreaking, 2,700 years old.",
          },
        ],
      },
      {
        id: "parthenon",
        name: "The Parthenon Galleries",
        floor: "Ground Floor",
        walkingOrder: 3,
        adjacentTo: ["assyrian", "enlightenment"],
        walkingDirections: {
          "assyrian": "Continue through the ground floor toward Room 18. The tone changes completely — from raw Assyrian power to the idealized beauty of Classical Greece.",
          "*": "Head to the Parthenon Galleries (Room 18) on the ground floor.",
        },
        highlights: [
          {
            title: "The Parthenon Sculptures (Elgin Marbles)",
            description: "These sculptures once adorned the Parthenon in Athens — the frieze, metopes, and pediment figures. They raise profound questions about cultural heritage, ownership, and who gets to keep the past.",
            isFamous: true,
          },
        ],
      },
      {
        id: "enlightenment",
        name: "The Enlightenment Gallery",
        floor: "Ground Floor",
        walkingOrder: 4,
        adjacentTo: ["parthenon", "asia"],
        walkingDirections: {
          "parthenon": "From the Parthenon galleries, circle back through the Great Court toward Room 1 — the Enlightenment Gallery, the museum's oldest room, restored to how it looked in 1827.",
          "*": "Head to the Enlightenment Gallery (Room 1) on the ground floor.",
        },
        highlights: [
          {
            title: "The King's Library",
            description: "King George III's personal book collection fills floor-to-ceiling shelves. This room is a time capsule of how 18th-century scholars classified the world — minerals next to manuscripts next to mummies.",
          },
        ],
      },
      {
        id: "asia",
        name: "Asian Art",
        floor: "Upper Floor",
        walkingOrder: 5,
        adjacentTo: ["enlightenment"],
        walkingDirections: {
          "enlightenment": "Take the north staircase up to the upper floor. The Asian galleries span Chinese ceramics, Indian sculpture, and the incomparable Japanese collection.",
          "*": "Head upstairs to the Asian Art galleries.",
        },
        highlights: [
          {
            title: "The Great Wave by Hokusai",
            description: "Katsushika Hokusai's iconic woodblock print — the towering wave, tiny boats, and Mount Fuji in the background. Made around 1831, it became the most recognized image in Japanese art.",
          },
          {
            title: "Seated Buddha from Gandhara",
            description: "A masterpiece of Gandharan art blending Greek and Buddhist traditions. Alexander the Great's influence reached all the way to the Buddha's robes.",
          },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // MUSEO DEL PRADO
  // ═══════════════════════════════════════════════════════════════════════════
  prado: {
    id: "prado",
    name: "Museo del Prado",
    city: "Madrid",
    character: "holds the world's deepest collection of Spanish painting — Velázquez, Goya, El Greco — alongside Bosch, Titian, and Rubens in a neoclassical palace.",
    sections: [
      {
        id: "entrance-jeronimos",
        name: "Jerónimos Entrance",
        floor: "Level 0",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["velazquez-rooms"],
        walkingDirections: { "*": "You're at the Jerónimos entrance — the modern glass addition by Rafael Moneo." },
        highlights: [
          {
            title: "The Prado Facade",
            description: "Juan de Villanueva designed this neoclassical palace in 1785 as a natural science museum. It became an art museum in 1819 — Spain's gift to itself.",
          },
        ],
      },
      {
        id: "velazquez-rooms",
        name: "Velázquez Gallery",
        floor: "Level 1",
        walkingOrder: 1,
        adjacentTo: ["entrance-jeronimos", "goya-rooms"],
        walkingDirections: {
          "entrance-jeronimos": "Head upstairs to Level 1 and follow the main gallery toward Room 12. This is where Velázquez holds court.",
          "*": "Head to the Velázquez rooms on Level 1.",
        },
        highlights: [
          {
            title: "Las Meninas",
            description: "Velázquez painted himself painting the king and queen — but we see only their reflection. It's a painting about looking, about who has the power in a room. Picasso made 58 variations trying to solve it.",
            isFamous: true,
          },
          {
            title: "The Surrender of Breda (Las Lanzas)",
            description: "The Spanish general accepts the Dutch city's keys with grace and dignity. A painting about mercy in war — almost unheard of in 17th-century art.",
          },
        ],
      },
      {
        id: "goya-rooms",
        name: "Goya Galleries",
        floor: "Level 1",
        walkingOrder: 2,
        adjacentTo: ["velazquez-rooms", "italian-renaissance"],
        walkingDirections: {
          "velazquez-rooms": "Continue through Level 1 toward the Goya rooms. The mood shifts — from Velázquez's cool perfection to Goya's raw, unflinching emotion.",
          "*": "Head to the Goya galleries on Level 1.",
        },
        highlights: [
          {
            title: "The Third of May 1808",
            description: "A man in white faces a firing squad. Goya invented modern political art with this painting — it influenced every war painting that came after, from Manet to Picasso.",
            isFamous: true,
          },
          {
            title: "Saturn Devouring His Son",
            description: "Goya painted this on his dining room wall. Let that sink in. A titan eating his own child — wild eyes, blood-streaked hands. The most disturbing painting in Western art, made for an audience of one.",
          },
        ],
      },
      {
        id: "italian-renaissance",
        name: "Italian Renaissance",
        floor: "Level 1",
        walkingOrder: 3,
        adjacentTo: ["goya-rooms", "bosch-room"],
        walkingDirections: {
          "goya-rooms": "Continue along Level 1 past the central gallery. The Spanish intensity gives way to Italian grace — Raphael, Titian, Tintoretto.",
          "*": "Head to the Italian Renaissance galleries on Level 1.",
        },
        highlights: [
          {
            title: "The Annunciation (Fra Angelico)",
            description: "Fra Angelico painted this as a devotional image — pale pinks, soft golds, an angel and the Virgin on a portico. It's so serene it almost vibrates.",
          },
          {
            title: "Emperor Charles V at Mühlberg (Titian)",
            description: "Titian painted the most powerful man in Europe riding into battle. This equestrian portrait defined how rulers wanted to be seen for the next 300 years.",
          },
        ],
      },
      {
        id: "bosch-room",
        name: "Hieronymus Bosch Gallery",
        floor: "Level 1",
        walkingOrder: 4,
        adjacentTo: ["italian-renaissance", "el-greco"],
        walkingDirections: {
          "italian-renaissance": "Continue to Room 56A. The Prado has the world's largest collection of Bosch — and it culminates in a single triptych that changes everyone who stands before it.",
          "*": "Head to the Bosch gallery (Room 56A) on Level 1.",
        },
        highlights: [
          {
            title: "The Garden of Earthly Delights",
            description: "The most mysterious painting in existence. Paradise on the left, Hell on the right, and in the center — hundreds of nude figures in surreal landscapes. Made around 1500, it looks like it was painted yesterday.",
            isFamous: true,
          },
        ],
      },
      {
        id: "el-greco",
        name: "El Greco Gallery",
        floor: "Level 1",
        walkingOrder: 5,
        adjacentTo: ["bosch-room"],
        walkingDirections: {
          "bosch-room": "From Bosch's dreamworld, continue to the El Greco rooms. His elongated figures and electric colors were so radical they weren't fully appreciated until the 20th century.",
          "*": "Head to the El Greco galleries on Level 1.",
        },
        highlights: [
          {
            title: "The Nobleman with his Hand on his Chest",
            description: "A man looks directly at you and swears an oath. El Greco's most famous portrait — the hand gesture, the dark background, the piercing gaze. Spain's Mona Lisa.",
          },
          {
            title: "The Holy Trinity",
            description: "El Greco's first major Spanish commission. God holds the dead Christ — the elongation, the unearthly colors. Critics called him mad. Now we call him a visionary.",
          },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // GALLERIA DEGLI UFFIZI
  // ═══════════════════════════════════════════════════════════════════════════
  uffizi: {
    id: "uffizi",
    name: "Galleria degli Uffizi",
    city: "Florence",
    character: "traces the birth of the Renaissance in the city where it happened — Botticelli, Leonardo, Michelangelo, Raphael, all under one Medici roof.",
    sections: [
      {
        id: "entrance-loggia",
        name: "Entrance & Vasari Corridor View",
        floor: "Floor 1",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["medieval-giotto"],
        walkingDirections: { "*": "You're at the Uffizi entrance. The building itself was designed by Giorgio Vasari in 1560 as Medici offices — 'uffizi' literally means 'offices.'" },
        highlights: [
          {
            title: "The Uffizi Colonnade",
            description: "Vasari's U-shaped building frames a view of the Arno. The niches hold statues of Tuscany's greatest: Dante, Machiavelli, Leonardo, Galileo. A stone hall of fame.",
          },
        ],
      },
      {
        id: "medieval-giotto",
        name: "Medieval Masters — Giotto & Cimabue",
        floor: "Floor 2",
        walkingOrder: 1,
        adjacentTo: ["entrance-loggia", "early-renaissance"],
        walkingDirections: {
          "entrance-loggia": "Head up to Floor 2 and begin in Rooms 2-4. This is where painting as we know it begins — the moment flat gold backgrounds gave way to real human emotion.",
          "*": "Head to the Medieval galleries on Floor 2.",
        },
        highlights: [
          {
            title: "Ognissanti Madonna (Giotto)",
            description: "Giotto made the Virgin Mary sit on a real throne, in real space, with real weight. For the first time in a thousand years, painting described three-dimensional reality. This single painting launched the Renaissance.",
          },
        ],
      },
      {
        id: "early-renaissance",
        name: "Early Renaissance — Filippo Lippi & Fra Angelico",
        floor: "Floor 2",
        walkingOrder: 2,
        adjacentTo: ["medieval-giotto", "botticelli-hall"],
        walkingDirections: {
          "medieval-giotto": "Continue through Floor 2. Each room advances time by a few decades — the figures become more natural, the colors richer, the stories more human.",
          "*": "Continue to the Early Renaissance rooms on Floor 2.",
        },
        highlights: [
          {
            title: "Madonna and Child with Two Angels (Filippo Lippi)",
            description: "Lippi used his lover — a nun he helped escape from a convent — as his model for the Madonna. The most scandalous painting of the 15th century, and one of the most beautiful.",
          },
          {
            title: "The Battle of San Romano (Paolo Uccello)",
            description: "Uccello was so obsessed with perspective that his wife complained he loved geometry more than her. This chaotic battle scene is a mathematical puzzle disguised as a painting.",
          },
        ],
      },
      {
        id: "botticelli-hall",
        name: "Botticelli Hall",
        floor: "Floor 2",
        walkingOrder: 3,
        adjacentTo: ["early-renaissance", "leonardo-room"],
        walkingDirections: {
          "early-renaissance": "Now you enter the cathedral of Botticelli — Rooms 10-14. Two of the most iconic paintings in Western art live here, and they deserve time.",
          "*": "Head to the Botticelli Hall on Floor 2.",
        },
        highlights: [
          {
            title: "The Birth of Venus",
            description: "Venus arrives on a shell, blown by the wind gods, caught by a nymph. Botticelli revived the pagan goddess for a Christian culture and made the most beautiful painting of the human body ever created.",
            isFamous: true,
          },
          {
            title: "Primavera (Allegory of Spring)",
            description: "Over 500 individual plant species, painted with botanical precision. The most analyzed painting in art history — scholars have spent centuries arguing about what it means. Maybe it just means: spring is beautiful.",
            isFamous: true,
          },
        ],
      },
      {
        id: "leonardo-room",
        name: "Leonardo da Vinci Room",
        floor: "Floor 2",
        walkingOrder: 4,
        adjacentTo: ["botticelli-hall", "tribune"],
        walkingDirections: {
          "botticelli-hall": "Continue from the Botticelli Hall into Room 15. Leonardo left Florence young, but what he left behind changed everything.",
          "*": "Head to the Leonardo room on Floor 2.",
        },
        highlights: [
          {
            title: "The Annunciation (Leonardo da Vinci)",
            description: "Leonardo was barely 20 when he painted this. You can already see it — the sfumato, the distant landscape, the scientific observation of wing feathers. A genius announcing himself.",
          },
          {
            title: "Adoration of the Magi (Leonardo, unfinished)",
            description: "Leonardo abandoned this painting when he left Florence for Milan. The underdrawing is visible — chaotic, experimental, revolutionary. You can see his mind working in real time.",
          },
        ],
      },
      {
        id: "tribune",
        name: "The Tribune & High Renaissance",
        floor: "Floor 2",
        walkingOrder: 5,
        adjacentTo: ["leonardo-room"],
        walkingDirections: {
          "leonardo-room": "Enter the Tribune — the Uffizi's octagonal jewel box. This was the Medici's private viewing room, and it still feels like a secret.",
          "*": "Head to the Tribune room on Floor 2.",
        },
        highlights: [
          {
            title: "The Medici Venus",
            description: "A first-century BC Roman copy of a Greek original, this marble Venus was the most famous sculpture in the world for 300 years. Every art student who came to Florence had to draw her.",
          },
          {
            title: "Doni Tondo (Michelangelo)",
            description: "The only finished panel painting by Michelangelo. The twisted poses, the vivid colors, the muscular figures — you can see the Sistine Chapel already forming in his mind.",
          },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // MUSEUM OF MODERN ART (MoMA)
  // ═══════════════════════════════════════════════════════════════════════════
  moma: {
    id: "moma",
    name: "Museum of Modern Art (MoMA)",
    city: "New York",
    character: "defined what modern art IS — from Van Gogh's Starry Night to Warhol's soup cans, this museum didn't just collect the revolution, it was the revolution.",
    sections: [
      {
        id: "entrance-lobby",
        name: "Lobby & Sculpture Garden",
        floor: "Floor 1",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["post-impressionism"],
        walkingDirections: { "*": "You're in the MoMA lobby. The Sculpture Garden is visible through the glass — we'll loop back to it." },
        highlights: [
          {
            title: "The Abby Aldrich Rockefeller Sculpture Garden",
            description: "An oasis of modern sculpture in midtown Manhattan. Picasso, Rodin, and Giacometti stand among birch trees and reflecting pools.",
          },
        ],
      },
      {
        id: "post-impressionism",
        name: "Post-Impressionism to Early Modernism",
        floor: "Floor 5",
        walkingOrder: 1,
        adjacentTo: ["entrance-lobby", "cubism-abstraction"],
        walkingDirections: {
          "entrance-lobby": "Take the elevator to Floor 5 — the collection begins at the top and works its way down through time. You're starting in the late 1800s.",
          "*": "Head to Floor 5 for the Post-Impressionist galleries.",
        },
        highlights: [
          {
            title: "The Starry Night (Vincent van Gogh)",
            description: "Van Gogh painted this from his asylum window in Saint-Rémy. The swirling sky isn't what he saw — it's what he felt. The most emotionally powerful landscape ever painted, made by a man who sold one painting in his lifetime.",
            isFamous: true,
          },
          {
            title: "The Persistence of Memory (Salvador Dalí)",
            description: "Melting watches in a dreamscape. Dalí called this a 'hand-painted dream photograph.' The soft watches may represent Einstein's relativity — or they may just represent a man who liked to mess with your head.",
            isFamous: true,
          },
        ],
      },
      {
        id: "cubism-abstraction",
        name: "Cubism & Abstraction",
        floor: "Floor 5",
        walkingOrder: 2,
        adjacentTo: ["post-impressionism", "surrealism"],
        walkingDirections: {
          "post-impressionism": "Continue through Floor 5. Reality is about to shatter — Picasso and Braque broke the visual world into fragments and dared you to reassemble it.",
          "*": "Continue to the Cubism galleries on Floor 5.",
        },
        highlights: [
          {
            title: "Les Demoiselles d'Avignon (Pablo Picasso)",
            description: "Five women, fractured faces, African masks. Picasso detonated 500 years of perspective painting with this canvas. Even his friends were horrified. It took years for the world to catch up.",
            isFamous: true,
          },
          {
            title: "Broadway Boogie Woogie (Piet Mondrian)",
            description: "Mondrian's last completed painting — a grid of yellow, red, and blue that pulses like a New York street map. He'd just arrived in Manhattan and fell in love with jazz and the city grid.",
          },
        ],
      },
      {
        id: "surrealism",
        name: "Surrealism & Dada",
        floor: "Floor 5",
        walkingOrder: 3,
        adjacentTo: ["cubism-abstraction", "abstract-expressionism"],
        walkingDirections: {
          "cubism-abstraction": "Continue on Floor 5 into the Surrealist galleries. If Cubism broke reality, Surrealism dove into the subconscious.",
          "*": "Head to the Surrealism galleries on Floor 5.",
        },
        highlights: [
          {
            title: "The Sleeping Gypsy (Henri Rousseau)",
            description: "A woman sleeps in the moonlit desert while a lion sniffs her. Rousseau never left France — he imagined everything. The critics laughed. The Surrealists worshipped him.",
          },
        ],
      },
      {
        id: "abstract-expressionism",
        name: "Abstract Expressionism",
        floor: "Floor 4",
        walkingOrder: 4,
        adjacentTo: ["surrealism", "pop-art"],
        walkingDirections: {
          "surrealism": "Head down to Floor 4. After World War II, New York replaced Paris as the art capital of the world. The paintings get bigger. Much bigger.",
          "*": "Head to Floor 4 for the Abstract Expressionist galleries.",
        },
        highlights: [
          {
            title: "One: Number 31, 1950 (Jackson Pollock)",
            description: "Pollock laid this 9-by-17-foot canvas on the floor and danced around it, dripping and flinging paint. There is no center, no focal point — just energy. Stand close enough and you can see cigarette butts embedded in the paint.",
          },
          {
            title: "Vir Heroicus Sublimis (Barnett Newman)",
            description: "A vast field of red with thin vertical lines — 'zips' Newman called them. Stand two feet away as he intended and the red envelops your entire field of vision. You stop seeing a painting and start feeling a color.",
          },
        ],
      },
      {
        id: "pop-art",
        name: "Pop Art & Contemporary",
        floor: "Floor 4",
        walkingOrder: 5,
        adjacentTo: ["abstract-expressionism"],
        walkingDirections: {
          "abstract-expressionism": "Continue through Floor 4. The heroic painters give way to something cooler, more ironic. Pop Art asked: what if art was made from the stuff of everyday life?",
          "*": "Continue to the Pop Art galleries on Floor 4.",
        },
        highlights: [
          {
            title: "Campbell's Soup Cans (Andy Warhol)",
            description: "32 canvases, 32 flavors. Warhol bought them at a store, painted them by hand, and declared that the line between art and commerce was imaginary. He was right.",
          },
          {
            title: "Gold Marilyn Monroe (Andy Warhol)",
            description: "Warhol screenprinted Marilyn's face on a gold background just weeks after her death. Icon, saint, product — she's all of them at once. Pop Art's most devastating image.",
          },
        ],
      },
    ],
  },
};

/** ID aliases — some providers use short IDs (e.g. "rijks") while the
 *  static data uses the full name ("rijksmuseum"). */
const MUSEUM_ALIASES: Record<string, string> = {
  rijks: "rijksmuseum",
  british: "british-museum",
};

export function getMuseum(id: string): MuseumInfo | undefined {
  return MUSEUMS[id] ?? MUSEUMS[MUSEUM_ALIASES[id]];
}

// =============================================================================
// FAMOUS ARTWORK DETECTION
// =============================================================================

/**
 * Globally famous artworks that must NEVER appear as the first stop.
 * These pieces must be EARNED through narrative buildup — arriving at them
 * should feel like reaching a summit, not stepping off the bus.
 *
 * Add titles in lowercase. Matching is case-insensitive and uses includes().
 */
const FAMOUS_ARTWORK_TITLES: string[] = [
  // Louvre
  "mona lisa",
  "venus de milo",
  "winged victory of samothrace",
  "liberty leading the people",
  // Met
  "washington crossing the delaware",
  "temple of dendur",
  // MoMA
  "starry night",
  "the persistence of memory",
  "les demoiselles d'avignon",
  // Uffizi
  "birth of venus",
  "primavera",
  // Prado
  "las meninas",
  "the garden of earthly delights",
  // British Museum
  "rosetta stone",
  "parthenon sculptures", // Known historically as "Elgin Marbles" — use the neutral name
  "elgin marbles", // Keep for backward compat matching
  // Rijksmuseum
  "the night watch",
  "the milkmaid",
  // General world-famous
  "girl with a pearl earring",
  "the scream",
  "guernica",
  "the kiss",
  "david",
  "the thinker",
  "water lilies",
];

/**
 * Check if an artwork title refers to a globally famous piece.
 * Uses the static `isFamous` flag from museum data first, then falls back
 * to the global title list.
 */
export function isFamousArtwork(title: string, museumId?: string): boolean {
  const lower = title.toLowerCase();

  // 1. Check static museum data flags
  if (museumId) {
    const museum = MUSEUMS[museumId];
    if (museum) {
      for (const section of museum.sections) {
        for (const h of section.highlights) {
          if (h.title.toLowerCase() === lower && h.isFamous) {
            return true;
          }
        }
      }
    }
  }

  // 2. Fallback to global title list
  return FAMOUS_ARTWORK_TITLES.some(famous => lower.includes(famous));
}

/**
 * Get the entrance section for a museum (the first section with isEntrance: true,
 * or the very first section if none is explicitly marked).
 */
export function getEntranceSection(museumId: string): MuseumSection | null {
  const museum = MUSEUMS[museumId];
  if (!museum) return null;
  return museum.sections.find(s => s.isEntrance) || museum.sections[0] || null;
}

// =============================================================================
// WALKING PATH HELPERS
// =============================================================================

/**
 * Get the spoken walking direction from one section to another.
 * Returns a specific direction if one exists for the (from → to) pair,
 * otherwise returns the fallback "*" direction.
 */
export function getWalkingDirection(
  museumId: string,
  fromSectionId: string,
  toSectionId: string,
): string | null {
  const museum = MUSEUMS[museumId];
  if (!museum) return null;

  const toSection = museum.sections.find(s => s.id === toSectionId);
  if (!toSection) return null;

  return toSection.walkingDirections[fromSectionId]
    || toSection.walkingDirections["*"]
    || null;
}

/**
 * Get pass-by narration for the walk from one section to another.
 * Returns a spoken line the guide says mid-walk about nearby displays,
 * or null if no pass-by data exists for this transition.
 */
export function getPassByNarration(
  museumId: string,
  fromSectionId: string,
  toSectionId: string,
): string | null {
  const museum = MUSEUMS[museumId];
  if (!museum) return null;

  const toSection = museum.sections.find(s => s.id === toSectionId);
  if (!toSection || !toSection.passByNarration) return null;

  return toSection.passByNarration[fromSectionId]
    || toSection.passByNarration["*"]
    || null;
}

/**
 * Get sections sorted in walking order for a museum.
 * Returns a new array — does not mutate.
 */
export function getSectionsInWalkingOrder(museumId: string): MuseumSection[] {
  const museum = MUSEUMS[museumId];
  if (!museum) return [];
  return [...museum.sections].sort((a, b) => a.walkingOrder - b.walkingOrder);
}

/**
 * Check whether two sections are physically adjacent.
 */
export function areSectionsAdjacent(
  museumId: string,
  sectionIdA: string,
  sectionIdB: string,
): boolean {
  const museum = MUSEUMS[museumId];
  if (!museum) return false;
  const sectionA = museum.sections.find(s => s.id === sectionIdA);
  return !!sectionA && sectionA.adjacentTo.includes(sectionIdB);
}

/**
 * Find the section a highlight belongs to.
 */
export function findSectionForHighlight(
  museumId: string,
  highlightTitle: string,
): MuseumSection | null {
  const museum = MUSEUMS[museumId];
  if (!museum) return null;
  const lower = highlightTitle.toLowerCase();
  for (const section of museum.sections) {
    if (section.highlights.some(h => h.title.toLowerCase() === lower)) {
      return section;
    }
  }
  return null;
}
