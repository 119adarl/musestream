/**
 * Museum metadata and tour content
 * In production, this would come from the MuseumProvider system
 */

export interface MuseumInfo {
  id: string;
  name: string;
  city: string;
  sections: {
    id: string;
    name: string;
    floor: string;
    highlights: {
      title: string;
      description: string;
    }[];
  }[];
}

export const MUSEUMS: Record<string, MuseumInfo> = {
  met: {
    id: "met",
    name: "The Metropolitan Museum of Art",
    city: "New York",
    sections: [
      {
        id: "entrance",
        name: "Great Hall",
        floor: "1st Floor",
        highlights: [
          {
            title: "The Great Hall",
            description: "The magnificent entrance hall with its grand columns and domed ceiling, welcoming millions of visitors each year.",
          },
        ],
      },
      {
        id: "egyptian",
        name: "Egyptian Art",
        floor: "1st Floor",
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
        highlights: [
          {
            title: "Washington Crossing the Delaware",
            description: "Emanuel Leutze's iconic painting depicting George Washington's famous crossing during the Revolutionary War.",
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
        highlights: [
          {
            title: "Astor Court",
            description: "A serene Ming-dynasty style scholar's garden, the first permanent cultural exchange between the US and China.",
          },
        ],
      },
    ],
  },
  aic: {
    id: "aic",
    name: "Art Institute of Chicago",
    city: "Chicago",
    sections: [
      {
        id: "entrance",
        name: "Michigan Avenue Entrance",
        floor: "Main Level",
        highlights: [
          {
            title: "The Lion Statues",
            description: "The iconic bronze lions guarding the entrance since 1894, beloved symbols of Chicago.",
          },
        ],
      },
      {
        id: "impressionism",
        name: "Impressionism Gallery",
        floor: "Level 2",
        highlights: [
          {
            title: "A Sunday on La Grande Jatte",
            description: "Georges Seurat's masterpiece of Pointillism, depicting Parisians enjoying a sunny afternoon.",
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
        highlights: [
          {
            title: "American Gothic",
            description: "Grant Wood's iconic painting of a farmer and his daughter, one of the most recognized images in American art.",
          },
          {
            title: "Nighthawks",
            description: "Edward Hopper's atmospheric painting of a late-night diner, capturing urban isolation.",
          },
        ],
      },
      {
        id: "modern",
        name: "Modern Wing",
        floor: "Level 3",
        highlights: [
          {
            title: "The Old Guitarist",
            description: "Picasso's haunting Blue Period masterpiece depicting a blind musician.",
          },
        ],
      },
      {
        id: "asian",
        name: "Asian Art",
        floor: "Level 1",
        highlights: [
          {
            title: "Japanese Prints Collection",
            description: "One of the finest collections of ukiyo-e woodblock prints outside Japan.",
          },
        ],
      },
      {
        id: "photography",
        name: "Photography",
        floor: "Level 2",
        highlights: [
          {
            title: "Photography Collection",
            description: "Over 20,000 photographs spanning the history of the medium from its invention to today.",
          },
        ],
      },
    ],
  },
  smithsonian: {
    id: "smithsonian",
    name: "Smithsonian American Art Museum",
    city: "Washington D.C.",
    sections: [
      {
        id: "entrance",
        name: "Kogod Courtyard",
        floor: "1st Floor",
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
        highlights: [
          {
            title: "George Catlin's Indian Gallery",
            description: "Portraits and scenes documenting Native American cultures of the 1830s.",
          },
        ],
      },
      {
        id: "civil-war",
        name: "Civil War Era",
        floor: "2nd Floor",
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
        highlights: [
          {
            title: "Visible Storage",
            description: "Over 3,300 artworks displayed in open storage, offering a behind-the-scenes museum experience.",
          },
        ],
      },
    ],
  },
};

export function getMuseum(id: string): MuseumInfo | undefined {
  return MUSEUMS[id];
}
