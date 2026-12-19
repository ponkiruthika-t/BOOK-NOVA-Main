/**
 * Curated BOOKNOVA Digital Editions Catalog (100% English copy).
 * Includes 16 books, Indian Rupee (INR) pricing, ratings, mood profiles
 * for emotion-based recommendations, and rich multi-paragraph chapters.
 */

export function formatINR(amount) {
  return `₹${Number(amount).toLocaleString('en-IN')}`;
}

export const BOOKS = [
  {
    id: 'velvet-reverie',
    title: 'The Velvet Meridian',
    author: 'Camille Laurent',
    spineAuthor: 'LAURENT',
    category: 'Literary Fiction',
    edition: 'Collector Edition',
    year: 2026,
    pages: 328,
    readTime: '6h 15m',
    rating: 4.8,
    price: 499,
    featured: true,
    isNew: true,
    spineColor: '#2E5159',
    spineHeight: 312,
    coverImage:
      'https://covers.openlibrary.org/b/id/8739376-L.jpg',
    artwork: 'dunes',
    palette: {
      bgTop: '#2D1A22',
      bgBottom: '#5A2C3B',
      accent: '#E3B974',
      glow: 'rgba(186, 92, 108, 0.34)',
      ink: '#FBF7F0',
      detail: '#D98A6C',
    },
    moods: ['nostalgic', 'reflective', 'romantic', 'melancholic'],
    emotionalReason:
      'Its unhurried coastal evenings and tender reflection soothe bittersweet longing and quiet nostalgia.',
    description:
      'A lush, luminous novel tracing ambition, artistry, and quiet architecture across twilight coastal drawing rooms.',
    chapters: [
      {
        title: 'Chapter 1 · Lanterns on Stone',
        paragraphs: [
          'Lanterns along the courtyard balustrade burned with the soft warmth of spun amber, casting tall shadows over the pale limestone colonnade. From the upper terrace, the sea sounded less like restless water than silk drawn slowly across cedar boards.',
          'Clara turned the heavy linen-bound ledger open to its final page, where pressed cedar leaves still held the faint crisp scent of late October rain. Every pencil margin note belonged to a winter nobody inside the house dared mention aloud.',
          'Down in the garden, wind moved through the olive trees in slow silver waves. A single brass wind chime answered from the conservatory roof, marking the evening without haste.',
          'She had returned to the coast expecting an empty summer estate of shuttered windows and dust sheets. Instead, every desk still held sharpened pencils, neatly stacked writing paper, and open inkwells waiting for a hand to return.',
          'Outside, the harbor bell struck nine, echoing gently across the limestone steps while sea air stirred the curtains and turned an unmarked page on its own.',
        ],
      },
      {
        title: 'Chapter 2 · The Glass Conservatory',
        paragraphs: [
          'By morning the sea mist had climbed the cypress hills, wrapping the glasshouse dome in pale frost. Warm moisture clung to the curved iron arches as Clara traced the small brass numerals set neatly along the east bookshelf.',
          'Inside lay three unbound manuscripts, tied in dark green cotton ribbon and stamped with the compass seal of a seaside bindery long thought closed.',
          'She carried the lightest parcel to the wrought-iron table near the ferns, unwrapped the brown paper carefully, and read the opening dedication written in steady blue fountain ink.',
          'The handwriting was unmistakably her grandmother’s, dated forty winters earlier on the very morning a storm had forced every ferry along the peninsula to anchor until spring.',
          'For the next two hours, the garden outside vanished into mist while rooms, harbors, and unspoken letters unfolded line by line across the page.',
        ],
      },
      {
        title: 'Chapter 3 · Departure at Dusk',
        paragraphs: [
          'Evening arrived early along the southern bay, washing the cliffs in muted rose and slate. Packing the final volume into soft cloth wrapping, Clara lingered beside the tall arched window overlooking the jetty.',
          'A fishing boat slipped out past the breakwater with one steady lantern glowing at its stern, leaving a pale ribbon of foam that smoothed away almost as quickly as it formed.',
          'She realized then that a beloved house is never truly emptied by leaving it—it is only distilled down to the quiet courage and pages one chooses to carry onward.',
          'When she locked the oak door behind her, the key felt warm in her palm, no longer a weight from the past, but a promise for wherever morning would meet her next.',
        ],
      },
    ],
  },
  {
    id: 'gilded-odyssey',
    title: 'Celestial Archives',
    author: 'Julian Westrock',
    spineAuthor: 'WESTROCK',
    category: 'Art & Design',
    edition: 'Signed Collector Edition',
    year: 2026,
    pages: 344,
    readTime: '6h 45m',
    rating: 4.9,
    price: 599,
    featured: true,
    isNew: true,
    spineColor: '#662624',
    spineHeight: 334,
    coverImage:
      'https://covers.openlibrary.org/b/id/8283901-L.jpg',
    artwork: 'apogee',
    palette: {
      bgTop: '#132C22',
      bgBottom: '#234C3B',
      accent: '#E2BC72',
      glow: 'rgba(197, 162, 103, 0.36)',
      ink: '#FAF6EE',
      detail: '#8BB39A',
    },
    moods: ['curious', 'wonder', 'inspired', 'calm'],
    emotionalReason:
      'High-altitude stillness and luminous starry skies awaken awe, calm curiosity, and fresh perspective.',
    description:
      'An evocative visual edition weaving nocturnal wonder, star-chart geometry, and fine architectural illustration.',
    chapters: [
      {
        title: 'Chapter 1 · Above Three Thousand Meters',
        paragraphs: [
          'Above three thousand meters, architecture stops competing with the horizon and begins to listen to it. Every heavy timber beam and dressed stone arch carries the patient cadence of starlight and winter wind.',
          'To read slowly at night is to notice the pause between constellations—where silence stops feeling empty and instead becomes a form of quiet hospitality.',
          'Twenty-four mountain observatories line the granite spine between northern glaciers and desert valleys. Few appear on highway maps; most are reached only by narrow stone paths carved before telegraph lines existed.',
          'Yet inside their timber-paneled domes, brass telescopes still turn silently toward midnight skies, tended by keepers who measure seasons by rising clusters rather than calendars.',
          'Shadows lengthen across lime-washed plaster like dark ink soaking into thick cotton paper, turning every threshold into a quiet frame for distant light.',
        ],
      },
      {
        title: 'Chapter 2 · Brass Star Instruments',
        paragraphs: [
          'In the north dome, concentric copper rings pivoted effortlessly on hand-oiled bearings. Engraved along the outer rim were coordinates not of busy capitals, but of small stone sanctuaries perched across forgotten ridges.',
          'Each ring caught the pale glow of a single shaded desk lamp, throwing delicate moving arcs across the vaulted ceiling overhead.',
          'Records kept in the oak drawer beneath the eyepiece documented clear nights stretching back more than a hundred years—handwritten observations beside tiny ink sketches of comets and lunar halos.',
          'Reading those entries reminds you how deeply patience shapes discovery: great truths rarely announce themselves in noise; they wait for steady eyes.',
        ],
      },
      {
        title: 'Chapter 3 · First Light on Slate',
        paragraphs: [
          'Dawn touched the highest roof slates in pale gold before reaching a single pine tree in the valley below, turning morning frost into a brief, luminous mirror.',
          'Keepers closed the dome shutters gently, brewed dark tea on a cast-iron stove, and wrote the final night entry while snowfields blushed rose beneath a clearing sky.',
        ],
      },
    ],
  },
  {
    id: 'emerald-sanctuary',
    title: 'Botanical Silence',
    author: 'Soren Lindqvist',
    spineAuthor: 'LINDQVIST',
    category: 'Architecture & Travel',
    edition: 'Emerald Edition',
    year: 2026,
    pages: 364,
    readTime: '7h 10m',
    rating: 4.8,
    price: 449,
    featured: true,
    isNew: true,
    spineColor: '#192F4D',
    spineHeight: 318,
    coverImage:
      'https://covers.openlibrary.org/b/id/12622062-L.jpg',
    artwork: 'botanica',
    palette: {
      bgTop: '#122B22',
      bgBottom: '#1F4938',
      accent: '#DFB96E',
      glow: 'rgba(43, 114, 83, 0.34)',
      ink: '#F8F4EA',
      detail: '#7CA389',
    },
    moods: ['calm', 'anxious', 'overwhelmed', 'peaceful', 'comforting'],
    emotionalReason:
      'Gentle glasshouse imagery and unhurried botanical studies slow a racing mind and restore calm.',
    description:
      'Rare botanical ink plates and serene essays exploring glasshouse conservatories, moss gardens, and northern stillness.',
    chapters: [
      {
        title: 'Chapter 1 · Winter Glasshouse',
        paragraphs: [
          'Inside a nineteenth-century conservatory, tall glass panes bend harsh winter glare into a softer season. Ferns uncurl in measured green spirals while warm mist settles along painted iron arches.',
          'Nothing in the garden hurries, yet nothing stays unfinished. Every leaf records patient sunlight in quiet shades of sage, moss, and pine.',
          'Along the gravel walk, water trickles from a carved stone basin at a steady unhurried pace—the only clock anyone inside these walls ever needs.',
          'When snow presses softly against the outer roof, air inside remains fragrant with wet cedar bark, crushed rosemary, and warm soil.',
          'Spending even twenty quiet minutes among silent leaves lowers the shoulders, steadies breathing, and reminds the mind that growth is rarely loud.',
        ],
      },
      {
        title: 'Chapter 2 · Cedar and Rain',
        paragraphs: [
          'Behind the south pavilion, rain fell so lightly it sounded like turning tissue paper between engraved botanical plates. Moss thickened across ancient slate steps like velvet.',
          'In wooden trays near the potting bench, glass jars held dried seeds labeled neatly with year, hillside, and morning weather.',
          'Every gardener becomes a quiet archivist of patience, planting bulbs in November cold purely on trust that April light will remember its promise.',
        ],
      },
      {
        title: 'Chapter 3 · Quiet Canopy',
        paragraphs: [
          'At dusk the glasshouse turns deep emerald from within, glowing softly against snow-blue twilight like a lantern built for resting thoughts.',
          'To carry that stillness home is simple: leave room in your day for small green pauses where nothing demands an immediate answer.',
        ],
      },
    ],
  },
  {
    id: 'amber-solstice',
    title: 'Letters from Amber Dunes',
    author: 'Brooke Ham',
    spineAuthor: 'HAM',
    category: 'Essays & Memoir',
    edition: 'Terracotta Edition',
    year: 2026,
    pages: 248,
    readTime: '4h 45m',
    rating: 4.6,
    price: 379,
    featured: true,
    isNew: true,
    spineColor: '#252627',
    spineHeight: 354,
    coverImage:
      'https://covers.openlibrary.org/b/id/11481354-L.jpg',
    artwork: 'dunes',
    palette: {
      bgTop: '#6A2E1D',
      bgBottom: '#B85D3B',
      accent: '#F1CA86',
      glow: 'rgba(214, 110, 68, 0.35)',
      ink: '#FFF8EE',
      detail: '#E89B6C',
    },
    moods: ['warm', 'hopeful', 'comforting', 'lonely', 'reflective'],
    emotionalReason:
      'Intimate, sun-warmed letters feel like sitting beside a close friend during quiet evenings.',
    description:
      'Intimate dispatches written across golden coastlines and sunlit workshops, celebrating craft, memory, and unhurried time.',
    chapters: [
      {
        title: 'Chapter 1 · Golden Horizon',
        paragraphs: [
          'Morning arrived before the wind woke the dunes, leaving every sand ridge crisp as folded parchment. From the shaded terrace, the distant sea looked like brushed bronze.',
          'We keep letters for the same reason we bind fine books: not to freeze the past, but to give fleeting clarity a warm, permanent room to live in.',
          'Every week a mail boat crossed the narrow bay bringing thick cream envelopes tied in twine, smelling faintly of salt spray and cedar crates.',
          'Writing slowly by hand changes how memories settle; every pause between sentences leaves space for kindness rather than haste.',
          'On pages filled at dawn, small ordinary details—warm bread, clean ink, shifting tide lines—feel quietly sacred.',
        ],
      },
      {
        title: 'Chapter 2 · The Ink Maker’s Courtyard',
        paragraphs: [
          'In a quiet courtyard behind the stone archway, earthen jars of walnut ink steeped gently under linen awnings to keep out midday glare.',
          'Paper makers hung sheets of cotton rag across wooden frames while swallows curved effortlessly overhead in the warm coastal breeze.',
          'Nothing made in that courtyard rushed toward completion; texture came directly from letting sunlight and time finish the craft.',
        ],
      },
      {
        title: 'Chapter 3 · Homeward Tide',
        paragraphs: [
          'By late autumn, every envelope sat stacked chronologically inside a brass-hinged cedar chest beside the writing desk.',
          'Reading them aloud years later brings back not merely events, but the exact warmth of afternoon light across stone.',
        ],
      },
    ],
  },
  {
    id: 'sapphire-monolith',
    title: 'The Sapphire Monolith',
    author: 'Elena Rostova',
    spineAuthor: 'ROSTOVA',
    category: 'Philosophy',
    edition: 'Midnight Edition',
    year: 2026,
    pages: 416,
    readTime: '8h 30m',
    rating: 4.7,
    price: 519,
    featured: true,
    isNew: false,
    spineColor: '#765D3B',
    spineHeight: 326,
    coverImage: 'https://covers.openlibrary.org/b/id/211529-L.jpg',
    artwork: 'monolith',
    palette: {
      bgTop: '#162238',
      bgBottom: '#294066',
      accent: '#E3BF76',
      glow: 'rgba(72, 110, 173, 0.36)',
      ink: '#F9F6EE',
      detail: '#87A7D6',
    },
    moods: ['curious', 'mystery', 'deep', 'lonely'],
    emotionalReason:
      'Draws restless or solitary minds into an absorbing coastal mystery full of quiet discovery.',
    description:
      'An atmospheric tale of a coastal archivist who discovers an underwater library arranged by lunar tide.',
    chapters: [
      {
        title: 'Chapter 1 · The East Reading Room',
        paragraphs: [
          'The east reading room smelled faintly of cedar oil and cool salt fog. Each volume along the lower gallery carried a tiny brass clasp stamped with an astronomical number.',
          'When Clara opened the seventh ledger, a thin slip of cream paper fluttered gently to the oak desk—bearing tomorrow’s date in neat silver ink.',
          'Outside the arched casement, low tide exposed weathered basalt steps leading down toward a half-submerged stone vault built centuries before the lighthouse.',
          'Local fishermen spoke softly about bells heard beneath calm August water, though none had ever descended into the lower chamber at slack tide.',
          'Carrying a brass storm lantern and leather notebook, Clara pulled her wool coat tighter and stepped out onto the wet stones.',
        ],
      },
      {
        title: 'Chapter 2 · Tidal Markings',
        paragraphs: [
          'Inside the sea-carved chamber, salt had crystallized along tall slate shelves like pale winter frost, yet the sealed glass cases within remained completely dry.',
          'Every shelf followed not alphabetical order, but phases of the lunar calendar—new moon essays on patience, full moon chronicles of voyages and return.',
          'She realized the library had been built as an ark for ideas too quiet to survive loud empires.',
        ],
      },
      {
        title: 'Chapter 3 · Silver Ink',
        paragraphs: [
          'Before the tide turned back up the granite steps, Clara copied three chapters onto dry linen pages and locked the cedar vault behind her.',
          'Upstairs by the fire, the silver ink glowed softly whenever sea wind rattled the latch.',
        ],
      },
    ],
  },
  {
    id: 'plum-atelier',
    title: 'Vesper Bindery',
    author: 'Naomi Takahashi',
    spineAuthor: 'TAKAHASHI',
    category: 'Art & Design',
    edition: 'Plum & Gold Edition',
    year: 2025,
    pages: 296,
    readTime: '5h 40m',
    rating: 4.8,
    price: 429,
    featured: true,
    isNew: false,
    spineColor: '#2A4329',
    spineHeight: 368,
    coverImage: 'https://covers.openlibrary.org/b/id/12978780-L.jpg',
    artwork: 'arch',
    palette: {
      bgTop: '#331A2D',
      bgBottom: '#5C2C4B',
      accent: '#ECC37F',
      glow: 'rgba(150, 74, 120, 0.34)',
      ink: '#FBF6EF',
      detail: '#C98CAE',
    },
    moods: ['creative', 'inspired', 'focused', 'calm'],
    emotionalReason:
      'Meditative focus on patient handcraft helps rekindle creative energy and steady attention.',
    description:
      'Inside Kyoto and Milan bookbinding workshops where linen thread, beeswax, and gold leaf turn ideas into heirlooms.',
    chapters: [
      {
        title: 'Chapter 1 · Linen and Beeswax',
        paragraphs: [
          'A spine must be supple enough to open flat at dawn and disciplined enough to hold its poise for a century. Every millimeter of linen hinge carries quiet intention.',
          'When gold leaf settles into dyed cloth covers, morning light catches only what the artisan deliberately chose to honor.',
          'Across the beechwood workbench, awls, bone folders, and spools of waxed Irish thread rest in exact order—each tool polished smooth by decades of careful hands.',
          'Stitching signatures together requires an even rhythm: pull too tightly and the paper buckles; too loosely and pages lose their grace.',
          'That balance between tension and ease echoes every creative discipline worth practicing.',
        ],
      },
      {
        title: 'Chapter 2 · Heated Brass Tools',
        paragraphs: [
          'Beside the window stood a small cast-iron stove warming engraved brass wheels used to press hairline borders into calfskin and cloth.',
          'Too much heat scorches the pigment; too little leaves the gold unbonded. Mastery lives inside quiet attentiveness.',
        ],
      },
      {
        title: 'Chapter 3 · Finished Spine',
        paragraphs: [
          'Holding a newly pressed volume straight from the wooden clamps feels like holding solidified quiet—weight, balance, grain, and silence united.',
        ],
      },
    ],
  },
  {
    id: 'quiet-orchard',
    title: 'The Quiet Orchard',
    author: 'Mira Halden',
    spineAuthor: 'HALDEN',
    category: 'Literary Fiction',
    edition: 'Clothbound Digital',
    year: 2026,
    pages: 280,
    readTime: '5h 15m',
    rating: 4.7,
    price: 349,
    featured: false,
    isNew: true,
    spineColor: '#375358',
    spineHeight: 322,
    coverImage: 'https://covers.openlibrary.org/b/id/10226290-L.jpg',
    artwork: 'botanica',
    palette: {
      bgTop: '#263F44',
      bgBottom: '#395C62',
      accent: '#E3BF76',
      glow: 'rgba(57, 92, 98, 0.34)',
      ink: '#FAF7EF',
      detail: '#8BB3B8',
    },
    moods: ['heartache', 'lonely', 'comforting', 'hopeful', 'calm'],
    emotionalReason:
      'A gentle story of reconciliation and autumn renewal that brings quiet comfort during lonely days.',
    description:
      'A lyrical story set in an autumn apple orchard where rediscovered letters mend a fractured family legacy.',
    chapters: [
      {
        title: 'Chapter 1 · September Pruning',
        paragraphs: [
          'Apples hung low over the dry stone wall, heavy enough to brush the tall meadow grass whenever rain softened the afternoon.',
          'Behind the cedar barn door lay wooden crates filled with bound orchard journals dating faithfully back to 1908.',
          'Hannah brushed cobwebs from the brass latch and carried three notebooks indoors to the kitchen table beside a steaming pot of spiced tea.',
          'Page after page recorded frost dates, grafting notes, and quiet pencil messages left between estranged brothers across thirty harvests.',
          'Slowly, anger that had sounded permanent over distance softened into something remarkably human when seen through decades of shared seasons.',
        ],
      },
      {
        title: 'Chapter 2 · Cider Press Evening',
        paragraphs: [
          'Neighbors arrived with canvas baskets as lanterns flickered along the barn rafters, turning crisp autumn air sweet with crushed Russet apples.',
          'Laughter carried softly across the dark yard—proof that old ground still knows how to welcome new roots.',
        ],
      },
      {
        title: 'Chapter 3 · First Frost, First Peace',
        paragraphs: [
          'By November, fresh ink sat beside the 1908 handwriting on the newest ledger page, bridging two generations in calm forgiveness.',
        ],
      },
    ],
  },
  {
    id: 'cosmos-within',
    title: 'Cosmos Within',
    author: 'Dr. A. Rahman',
    spineAuthor: 'RAHMAN',
    category: 'Science',
    edition: 'Illustrated Study',
    year: 2026,
    pages: 388,
    readTime: '7h 30m',
    rating: 4.8,
    price: 499,
    featured: false,
    isNew: true,
    spineColor: '#1E375D',
    spineHeight: 342,
    coverImage: 'https://covers.openlibrary.org/b/id/7984709-L.jpg',
    artwork: 'compass',
    palette: {
      bgTop: '#162744',
      bgBottom: '#254270',
      accent: '#ECC37F',
      glow: 'rgba(37, 66, 112, 0.34)',
      ink: '#FAF8F2',
      detail: '#8EAEE0',
    },
    moods: ['curious', 'wonder', 'overwhelmed', 'inspired'],
    emotionalReason:
      'Expands perspective with lucid cosmic essays that make everyday stress feel light and manageable.',
    description:
      'An illuminating exploration connecting classical astronomy, human perception, and the geometry of deep time.',
    chapters: [
      {
        title: 'Chapter 1 · Light Years and Quiet Rooms',
        paragraphs: [
          'Every photon arriving from Andromeda traveled across empty dark long before human cities existed, yet lands patiently upon a small curved lens inside a silent backyard.',
          'To study cosmic scale is to discover humility without shrinking—we are brief observers made from the very elements forged inside ancient stars.',
          'When deadlines and daily worries crowd the mind, stepping outside to trace Orion reminds us how generous the universe is with time.',
          'Classical astronomers worked without glowing screens; they drew nebulae slowly by hand, training memory alongside sight.',
          'Science begins in wonder long before it finishes in equations.',
        ],
      },
      {
        title: 'Chapter 2 · Clockwork of Gravity',
        paragraphs: [
          'Moons keep elliptical promises across millions of kilometers using nothing louder than silent curvature in space.',
          'Understanding those orbits reveals elegance hidden behind seeming chaos.',
        ],
      },
      {
        title: 'Chapter 3 · Looking Back Home',
        paragraphs: [
          'Seen from deep space, every border disappears into one pale blue speck wrapped in fragile cloud.',
        ],
      },
    ],
  },
  {
    id: 'ember-crown',
    title: 'The Ember Crown',
    author: 'R. Valdis',
    spineAuthor: 'VALDIS',
    category: 'History',
    edition: 'Imperial Edition',
    year: 2026,
    pages: 412,
    readTime: '8h 05m',
    rating: 4.9,
    price: 379,
    featured: false,
    isNew: false,
    spineColor: '#672822',
    spineHeight: 336,
    coverImage: 'https://covers.openlibrary.org/b/id/8963642-L.jpg',
    artwork: 'lantern',
    palette: {
      bgTop: '#4F1E1A',
      bgBottom: '#78322C',
      accent: '#E9C474',
      glow: 'rgba(120, 50, 44, 0.35)',
      ink: '#FBF6EE',
      detail: '#D98E7E',
    },
    moods: ['inspired', 'brave', 'motivated', 'curious'],
    emotionalReason:
      'A gripping saga of quiet resilience and courage when everything feels uncertain.',
    description:
      'A sweeping historical saga of rival chroniclers safeguarding royal archives across collapsing dynasties.',
    chapters: [
      {
        title: 'Chapter 1 · Wax Seal and Ember',
        paragraphs: [
          'Before midnight fell over the northern citadel, three archivists copied the entire copper-plate library index by warm candlelight while snow battered the tower shutters.',
          'Armies win gates for a season, yet those who guard memory decide how centuries understand what endured.',
          'Hidden behind hollow oak stairs lay cedar chests packed with maps, treaties, and poetry written in forgotten dialects.',
          'Each courier departed alone before dawn carrying one waterproof satchel wrapped in oiled canvas.',
        ],
      },
      {
        title: 'Chapter 2 · Crossing the Salt Pass',
        paragraphs: [
          'Across frozen mountain passes, lanterns stayed extinguished so scouts would not spot the caravan against white ridges.',
          'Every mile demanded quiet resolve over sudden heroics.',
        ],
      },
      {
        title: 'Chapter 3 · Dawn over the Harbor',
        paragraphs: [
          'When spring ships finally reached the free port, not a single volume had been lost to water or flame.',
        ],
      },
    ],
  },
  {
    id: 'code-and-craft',
    title: 'Code & Craft',
    author: 'Priya Nair',
    spineAuthor: 'NAIR',
    category: 'Design & Craft',
    edition: 'Studio Handbook',
    year: 2026,
    pages: 310,
    readTime: '6h 00m',
    rating: 4.6,
    price: 599,
    featured: false,
    isNew: true,
    spineColor: '#262829',
    spineHeight: 350,
    coverImage: 'https://covers.openlibrary.org/b/id/10143650-L.jpg',
    artwork: 'monolith',
    palette: {
      bgTop: '#1F2122',
      bgBottom: '#35383A',
      accent: '#E3BF76',
      glow: 'rgba(65, 70, 74, 0.34)',
      ink: '#FAF8F3',
      detail: '#A5AAAE',
    },
    moods: ['focused', 'creative', 'motivated', 'restless'],
    emotionalReason:
      'Brings calm clarity and grounded craft to restless builders seeking deeper focus.',
    description:
      'Thoughtful software engineering principles paired with clean typography and patient craftsmanship.',
    chapters: [
      {
        title: 'Chapter 1 · Architecture of Simplicity',
        paragraphs: [
          'Clean software reads like well-set prose: every abstraction earns its quiet place on the page, and clarity always outlives cleverness.',
          'When builders rush, complexity piles up silently; when they pause to refine structure, systems become effortless to extend.',
          'Great interfaces vanish into intuition, letting human thought move unobstructed from intention to creation.',
          'Naming a function honestly takes thirty seconds of stillness and saves thirty hours of confusion next year.',
        ],
      },
      {
        title: 'Chapter 2 · Designing for Calm Attention',
        paragraphs: [
          'Whitespace is not empty waste—it is visual silence that allows meaningful signals to breathe.',
          'Respecting your reader’s attention is the highest standard of digital craft.',
        ],
      },
      {
        title: 'Chapter 3 · Built to Endure',
        paragraphs: [
          'Trends change every autumn; reliable structure, graceful error handling, and humane typography remain timeless.',
        ],
      },
    ],
  },
  {
    id: 'midnight-vale',
    title: 'Midnight at Vale House',
    author: 'E. Lindqvist',
    spineAuthor: 'LINDQVIST',
    category: 'Mystery',
    edition: 'Collector Mystery',
    year: 2026,
    pages: 336,
    readTime: '6h 30m',
    rating: 4.7,
    price: 329,
    featured: false,
    isNew: true,
    spineColor: '#312E4D',
    spineHeight: 328,
    coverImage: 'https://covers.openlibrary.org/b/id/15559096-L.jpg',
    artwork: 'lantern',
    palette: {
      bgTop: '#24213A',
      bgBottom: '#3D3861',
      accent: '#E8C57B',
      glow: 'rgba(84, 78, 138, 0.34)',
      ink: '#FAF7F0',
      detail: '#9C96C7',
    },
    moods: ['curious', 'restless', 'cozy', 'mystery'],
    emotionalReason:
      'Cozy rain-soaked mystery ideal for curling up on restless nights when you want pure escape.',
    description:
      'A snowbound manor mystery where an uncatalogued diary unlocks a thirty-year disappearance.',
    chapters: [
      {
        title: 'Chapter 1 · Snowbound Gate',
        paragraphs: [
          'Heavy December snow muffled every sound beyond the iron gates of Vale House, leaving only the crackle of hearth logs in the library.',
          'At eleven-thirty, the grandfather clock in the hall chimed once out of turn, drawing every guest toward the locked study door.',
          'Pinned beneath a silver paperweight sat an ivory card reading simply: Check shelf four behind the winter atlases.',
          'No footprints crossed the fresh snow outside any ground-floor window.',
        ],
      },
      {
        title: 'Chapter 2 · Behind the Atlases',
        paragraphs: [
          'Sliding aside two heavy leather atlases revealed a small brass key wrapped in faded blue velvet.',
          'Every clue pointed quietly inward toward promises made long before the storm arrived.',
        ],
      },
      {
        title: 'Chapter 3 · Morning Thaw',
        paragraphs: [
          'By dawn the puzzle settled softly into place as sunlight broke cleanly across untouched snow.',
        ],
      },
    ],
  },
  {
    id: 'harbor-letters',
    title: 'Tides of Morning',
    author: 'Nora Caldwell',
    spineAuthor: 'CALDWELL',
    category: 'Romance',
    edition: 'Linen Edition',
    year: 2026,
    pages: 292,
    readTime: '5h 30m',
    rating: 4.8,
    price: 399,
    featured: false,
    isNew: true,
    spineColor: '#6D3549',
    spineHeight: 316,
    coverImage: 'https://covers.openlibrary.org/b/id/12824691-L.jpg',
    artwork: 'wave',
    palette: {
      bgTop: '#4A2131',
      bgBottom: '#783B52',
      accent: '#F0CA86',
      glow: 'rgba(148, 72, 100, 0.34)',
      ink: '#FFF8F3',
      detail: '#D999B0',
    },
    moods: ['romantic', 'hopeful', 'heartache', 'warm', 'comforting'],
    emotionalReason:
      'Tender coastal romance filled with second chances, warmth, and gentle emotional healing.',
    description:
      'Two bookshop owners in neighboring harbor towns exchange annotated paperbacks across a rainy summer.',
    chapters: [
      {
        title: 'Chapter 1 · Margin Notes in Pencil',
        paragraphs: [
          'Every second Tuesday, a battered parcel of secondhand novels arrived at Harbor Books carrying gentle pencil notes tucked beside favorite paragraphs.',
          'At first Maya assumed the handwriting belonged to an eccentric collector; soon she began leaving quiet replies inside returned editions.',
          'Rain streaked the corner bow window while customers lingered over warm tea and dry poetry.',
          'By mid-July, finding a fresh pencil note felt brighter than clearing skies.',
        ],
      },
      {
        title: 'Chapter 2 · The Ferry Pier',
        paragraphs: [
          'When coastal mist lifted over the wooden pier on Friday afternoon, recognizing each other took nothing more than a half-read hardcover tucked under one arm.',
        ],
      },
      {
        title: 'Chapter 3 · Shared Shelves',
        paragraphs: [
          'Autumn arrived with two names painted freshly above the oak storefront.',
        ],
      },
    ],
  },
  {
    id: 'still-mind',
    title: 'The Quiet Hour',
    author: 'Arjun Mehta',
    spineAuthor: 'MEHTA',
    category: 'Self-Help',
    edition: 'Mindful Practice',
    year: 2026,
    pages: 238,
    readTime: '4h 30m',
    rating: 4.9,
    price: 359,
    featured: false,
    isNew: true,
    spineColor: '#3A5E4B',
    spineHeight: 308,
    coverImage: 'https://covers.openlibrary.org/b/id/7988607-L.jpg',
    artwork: 'wave',
    palette: {
      bgTop: '#243D30',
      bgBottom: '#3D6852',
      accent: '#E8C57B',
      glow: 'rgba(61, 104, 82, 0.35)',
      ink: '#FAF8F2',
      detail: '#98C4AD',
    },
    moods: ['anxious', 'overwhelmed', 'stressed', 'calm', 'burned out'],
    emotionalReason:
      'Practical, compassionate daily rituals designed specifically to calm burnout and anxious overwhelm.',
    description:
      'Gentle daily practices for reclaiming quiet focus, emotional steadiness, and deeper rest.',
    chapters: [
      {
        title: 'Chapter 1 · Before the Noise Begins',
        paragraphs: [
          'Most exhaustion comes not from meaningful effort, but from carrying fifty unfinished worries simultaneously before breakfast.',
          'Giving the first twenty minutes of morning to quiet paper instead of urgent alerts changes the entire emotional temperature of a day.',
          'You do not have to fix an entire year by noon; you only need to meet the next single hour with calm steadiness.',
          'Notice how breathing slows the moment your hands set down distraction and turn a single unhurried page.',
          'Peace is rarely found by running faster; it waits inside deliberate stillness.',
        ],
      },
      {
        title: 'Chapter 2 · Gentle Boundaries',
        paragraphs: [
          'Saying no kindly protects the energy required to show up wholeheartedly for the people and craft you love.',
          'Rest is not a prize earned only after collapse—it is the soil everything steady grows from.',
        ],
      },
      {
        title: 'Chapter 3 · Evening Closure',
        paragraphs: [
          'Write three small gratitude notes before midnight so tomorrow opens clear rather than crowded.',
        ],
      },
    ],
  },
  {
    id: 'sunlit-geometry',
    title: 'Sunlit Courtyard',
    author: 'Kiran Rao',
    spineAuthor: 'RAO',
    category: 'Architecture & Travel',
    edition: 'Collector Edition',
    year: 2025,
    pages: 312,
    readTime: '6h 05m',
    rating: 4.7,
    price: 469,
    featured: false,
    isNew: false,
    spineColor: '#8B5A32',
    spineHeight: 332,
    coverImage: 'https://covers.openlibrary.org/b/id/12674014-L.jpg',
    artwork: 'arch',
    palette: {
      bgTop: '#633C1D',
      bgBottom: '#986135',
      accent: '#F0CA85',
      glow: 'rgba(152, 97, 53, 0.35)',
      ink: '#FFF8F0',
      detail: '#E0AA79',
    },
    moods: ['warm', 'inspired', 'happy', 'curious'],
    emotionalReason:
      'Bright sandstone courtyards and sunlit travel sketches lift low spirits and spark wanderlust.',
    description:
      'A visual journey through sandstone stepwells, sunlit verandas, and breezy courtyard homes across India.',
    chapters: [
      {
        title: 'Chapter 1 · Veranda Shadows',
        paragraphs: [
          'Across Jaipur and Chettinad, deep verandas cool fierce noon heat before it ever crosses an indoor threshold, turning bright sun into calm geometric shadow.',
          'Cool red oxide floors hold morning coolness well into late afternoon while brass bells sway softly near carved wooden pillars.',
          'Great domestic architecture does not fight climate—it dances patiently with wind, shade, and monsoon rain.',
        ],
      },
      {
        title: 'Chapter 2 · Stepwells at Dawn',
        paragraphs: [
          'Descending geometric stone steps at sunrise reveals still turquoise water reflecting swallow wings sixty feet below street level.',
        ],
      },
    ],
  },
  {
    id: 'meridian-hours',
    title: 'Meridian Hours',
    author: 'Alistair Vance',
    spineAuthor: 'VANCE',
    category: 'Philosophy',
    edition: 'Classic Linen Edition',
    year: 2025,
    pages: 224,
    readTime: '4h 15m',
    rating: 4.8,
    price: 389,
    featured: false,
    isNew: false,
    spineColor: '#4E442F',
    spineHeight: 314,
    coverImage: 'https://covers.openlibrary.org/b/id/11248037-L.jpg',
    artwork: 'compass',
    palette: {
      bgTop: '#332C1E',
      bgBottom: '#574C35',
      accent: '#EAC47A',
      glow: 'rgba(130, 112, 74, 0.34)',
      ink: '#FCF7ED',
      detail: '#C9B891',
    },
    moods: ['reflective', 'calm', 'focused', 'nostalgic'],
    emotionalReason:
      'Calm philosophical reflections on attention and slowness restore clarity after noisy days.',
    description:
      'Reflections on attention, solitude, and the art of deep reading in an era of relentless distraction.',
    chapters: [
      {
        title: 'Chapter 1 · Quiet Attention',
        paragraphs: [
          'Attention is the rarest gift of a modern afternoon. To give a single paragraph your undivided quiet is a gentle act of self-possession.',
          'Long before pocket watches divided towns into rushed minutes, shadows across stone sundials invited thoughtful conversation rather than haste.',
          'What we pay attention to quietly constructs the home our mind inhabits.',
        ],
      },
      {
        title: 'Chapter 2 · Afternoon Light',
        paragraphs: [
          'Every library chair faces a window for a reason: thought needs horizon just as much as print.',
        ],
      },
    ],
  },
  {
    id: 'northern-lanterns',
    title: 'Winter Lanterns',
    author: 'Henrik Solberg',
    spineAuthor: 'SOLBERG',
    category: 'Essays & Memoir',
    edition: 'Winter Edition',
    year: 2026,
    pages: 256,
    readTime: '5h 00m',
    rating: 4.7,
    price: 419,
    featured: false,
    isNew: true,
    spineColor: '#2B424E',
    spineHeight: 320,
    coverImage: 'https://covers.openlibrary.org/b/id/10552615-L.jpg',
    artwork: 'lantern',
    palette: {
      bgTop: '#1D2E38',
      bgBottom: '#314D5C',
      accent: '#EAC57B',
      glow: 'rgba(49, 77, 92, 0.35)',
      ink: '#FAF8F4',
      detail: '#92B4C7',
    },
    moods: ['cozy', 'lonely', 'sad', 'comforting', 'warm'],
    emotionalReason:
      'Warm fireside essays written in winter harbors bring deep coziness when feeling low or alone.',
    description:
      'Cozy essays gathered beside harbor stoves and snow-lit pine forests during northern winter evenings.',
    chapters: [
      {
        title: 'Chapter 1 · Harbor Lamps at Three',
        paragraphs: [
          'At three in the afternoon, lanterns along the wooden pier turn from pale honey to warm amber as blue twilight gathers over calm harbor water.',
          'Inside the timber reading room, cast-iron stoves hiss softly while wool mittens dry over brass rails.',
          'Cold outside makes indoor warmth feel twice as generous: a shared mug of spiced tea, dry wool socks, and three uninterrupted chapters.',
        ],
      },
      {
        title: 'Chapter 2 · Pine and Frost',
        paragraphs: [
          'Walking home beneath quiet stars crunches cleanly underfoot, leaving yesterday’s heaviness miles behind.',
        ],
      },
    ],
  },
];

const BOOK_OFFERS = {
  'velvet-reverie': { originalPrice: 629, offerLabel: 'Limited Offer' },
  'gilded-odyssey': { originalPrice: 799, offerLabel: 'Festival Offer' },
  'emerald-sanctuary': { originalPrice: 559, offerLabel: 'Member Offer' },
  'amber-solstice': { originalPrice: 499, offerLabel: 'Special Offer' },
  'sapphire-monolith': { originalPrice: 649, offerLabel: 'Limited Offer' },
  'plum-atelier': { originalPrice: 529, offerLabel: 'Collector Deal' },
  'quiet-orchard': { originalPrice: 449, offerLabel: 'Reader Offer' },
  'cosmos-within': { originalPrice: 649, offerLabel: 'Special Offer' },
  'ember-crown': { originalPrice: 539, offerLabel: 'Best Offer' },
  'code-and-craft': { originalPrice: 749, offerLabel: 'Studio Offer' },
  'midnight-vale': { originalPrice: 449, offerLabel: 'Limited Offer' },
  'harbor-letters': { originalPrice: 499, offerLabel: 'Special Offer' },
  'still-mind': { originalPrice: 479, offerLabel: 'Reader Offer' },
  'sunlit-geometry': { originalPrice: 589, offerLabel: 'Member Offer' },
  'meridian-hours': { originalPrice: 489, offerLabel: 'Classic Offer' },
  'northern-lanterns': { originalPrice: 549, offerLabel: 'Winter Offer' },
};

const BOOK_METADATA_EXTRAS = {
  'velvet-reverie': {
    ratingsCount: 1240,
    reviewsCount: 318,
    isbn: '978-81-94820-01-7',
    digitalFormat: 'ePub · PDF (4.2 MB)',
    reviewer: 'Aarav Mehta',
    reviewQuote:
      'Measured, luminous prose paired with vivid coastal stillness. Every chapter feels like stepping into a lamp-lit drawing room at dusk.',
  },
  'gilded-odyssey': {
    ratingsCount: 1580,
    reviewsCount: 412,
    isbn: '978-81-94820-02-4',
    digitalFormat: 'ePub · PDF (5.1 MB)',
    reviewer: 'Nandini Rao',
    reviewQuote:
      'High-altitude stillness and delicate celestial plates turn every evening page into a quiet museum gallery experience.',
  },
  'emerald-sanctuary': {
    ratingsCount: 1120,
    reviewsCount: 289,
    isbn: '978-81-94820-03-1',
    digitalFormat: 'ePub · PDF (4.6 MB)',
    reviewer: 'Kabir Sen',
    reviewQuote:
      'Rare botanical detail and serene architectural essays that slow a busy evening right down into peaceful green clarity.',
  },
  'amber-solstice': {
    ratingsCount: 890,
    reviewsCount: 214,
    isbn: '978-81-94820-04-8',
    digitalFormat: 'ePub · PDF (3.6 MB)',
    reviewer: 'Diya Kulkarni',
    reviewQuote:
      'Sun-warmed coastal letters written with unhurried intimacy—a book you finish slowly and keep within arm’s reach.',
  },
  'sapphire-monolith': {
    ratingsCount: 1030,
    reviewsCount: 267,
    isbn: '978-81-94820-05-5',
    digitalFormat: 'ePub · PDF (4.9 MB)',
    reviewer: 'Rohan Malhotra',
    reviewQuote:
      'Deeply atmospheric from the first harbor descent—an unforgettable archive of moonlight, stone vaults, and silver ink.',
  },
  'plum-atelier': {
    ratingsCount: 940,
    reviewsCount: 230,
    isbn: '978-81-94820-06-2',
    digitalFormat: 'ePub · PDF (4.4 MB)',
    reviewer: 'Meera Iyer',
    reviewQuote:
      'Every page honors patient handcraft. Reading it beside morning coffee makes even ordinary work feel deliberate and calm.',
  },
  'quiet-orchard': {
    ratingsCount: 1320,
    reviewsCount: 342,
    isbn: '978-81-94820-07-9',
    digitalFormat: 'ePub · PDF (3.9 MB)',
    reviewer: 'Ananya Verma',
    reviewQuote:
      'Tender, restorative storytelling anchored in autumn harvests and handwritten notebooks that mend decades of silence.',
  },
  'cosmos-within': {
    ratingsCount: 1640,
    reviewsCount: 405,
    isbn: '978-81-94820-08-6',
    digitalFormat: 'ePub · PDF (5.3 MB)',
    reviewer: 'Siddharth Menon',
    reviewQuote:
      'Brings the vast majesty of astronomy close enough to feel personal—lucid, human, and endlessly inspiring.',
  },
  'ember-crown': {
    ratingsCount: 1890,
    reviewsCount: 476,
    isbn: '978-81-94820-09-3',
    digitalFormat: 'ePub · PDF (5.0 MB)',
    reviewer: 'Vikramaditya Nair',
    reviewQuote:
      'A sweeping chronicle of courage and stewardship over forgotten manuscripts—impossible to set down after midnight.',
  },
  'code-and-craft': {
    ratingsCount: 1180,
    reviewsCount: 295,
    isbn: '978-81-94820-10-9',
    digitalFormat: 'ePub · PDF (4.1 MB)',
    reviewer: 'Karthik Hegde',
    reviewQuote:
      'Treats software architecture as humane craft rather than rush—full of lucid structure and crisp typographic clarity.',
  },
  'midnight-vale': {
    ratingsCount: 1410,
    reviewsCount: 358,
    isbn: '978-81-94820-11-6',
    digitalFormat: 'ePub · PDF (4.3 MB)',
    reviewer: 'Tara Kapoor',
    reviewQuote:
      'Snowbound suspense wrapped in warm hearth light and clever library clues—pure winter reading comfort.',
  },
  'harbor-letters': {
    ratingsCount: 1290,
    reviewsCount: 329,
    isbn: '978-81-94820-12-3',
    digitalFormat: 'ePub · PDF (3.8 MB)',
    reviewer: 'Ishaan Chatterjee',
    reviewQuote:
      'Annotated secondhand books and salty harbor afternoons make this one of the gentlest stories of the season.',
  },
  'still-mind': {
    ratingsCount: 1750,
    reviewsCount: 441,
    isbn: '978-81-94820-13-0',
    digitalFormat: 'ePub · PDF (3.5 MB)',
    reviewer: 'Priyanka Joshi',
    reviewQuote:
      'Practical daily rituals without fluff or noise—ideal whenever work feels overwhelming and attention scatters.',
  },
  'sunlit-geometry': {
    ratingsCount: 920,
    reviewsCount: 224,
    isbn: '978-81-94820-14-7',
    digitalFormat: 'ePub · PDF (4.8 MB)',
    reviewer: 'Aditi Sharma',
    reviewQuote:
      'Captures stone stepwells, breezy verandas, and quiet sunlight with rare warmth and architectural precision.',
  },
  'meridian-hours': {
    ratingsCount: 860,
    reviewsCount: 198,
    isbn: '978-81-94820-15-4',
    digitalFormat: 'ePub · PDF (3.4 MB)',
    reviewer: 'Devansh Bhatia',
    reviewQuote:
      'Concise philosophical essays on solitude and slow reading that linger long after you finish the final chapter.',
  },
  'northern-lanterns': {
    ratingsCount: 1090,
    reviewsCount: 271,
    isbn: '978-81-94820-16-1',
    digitalFormat: 'ePub · PDF (3.9 MB)',
    reviewer: 'Sanya Khanna',
    reviewQuote:
      'Warm pine stoves, winter twilight, and thoughtful essays that feel like wrapping up in wool beside a window.',
  },
};

// Enrich every edition with excerpt fallback + curated offer, Book Detail & Explore filter metadata
const TRENDING_BOOK_IDS = new Set([
  'velvet-reverie',
  'gilded-odyssey',
  'emerald-sanctuary',
  'ember-crown',
  'still-mind',
]);

BOOKS.forEach((book, idx) => {
  book.excerpt = book.chapters[0]?.paragraphs || [];
  const offer = BOOK_OFFERS[book.id] || {
    originalPrice: Math.round(book.price * 1.25),
    offerLabel: 'Special Offer',
  };
  book.originalPrice = offer.originalPrice;
  book.discountPercent = Math.round(
    ((book.originalPrice - book.price) / book.originalPrice) * 100
  );
  book.offerLabel = offer.offerLabel;

  const extra = BOOK_METADATA_EXTRAS[book.id] || {};
  book.ratingsCount = extra.ratingsCount || 960 + idx * 45;
  book.reviewsCount = extra.reviewsCount || 210 + idx * 14;
  book.publisher = 'BookNova Press';
  book.language = 'English';
  book.isbn = extra.isbn || `978-81-94820-${String(idx + 1).padStart(2, '0')}-7`;
  book.digitalFormat = extra.digitalFormat || 'ePub · PDF (4.2 MB)';
  book.isTrending = TRENDING_BOOK_IDS.has(book.id);
  book.isStaffPick = Boolean(book.featured || book.rating >= 4.8);
  book.formats = [
    'Digital eBook · PDF',
    'Instant Download',
    'Read Online',
    ...(book.pages >= 280 ? ['Hardcover · Print Copy'] : []),
  ];
  book.aboutNotes =
    book.emotionalReason ||
    `Prepared in BOOKNOVA's signature archival digital typography, pairing clean reading rhythm with unhurried chapter structure.`;
  book.readerReview = {
    quote: extra.reviewQuote || book.emotionalReason,
    reviewer: extra.reviewer || 'Aarav Mehta',
    rating: '5.0',
  };
});

export const CATEGORIES = [
  'All Editions',
  'Literary Fiction',
  'Art & Design',
  'Architecture & Travel',
  'Essays & Memoir',
  'Philosophy',
  'Science',
  'History',
  'Mystery',
  'Romance',
  'Self-Help',
  'Design & Craft',
];
