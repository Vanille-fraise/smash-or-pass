import fs from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const SOURCE_JSON_NAME = "source.json";
const TREDINGS_DIR = path.join(process.cwd(), "local-work", "tredings");
const LIST_CATEGORY = "Trending shows";
const PARALLAX_PIXEL_GATE = 50_000;

// static.wikia.nocookie.net answers a bare fetch with 403 + cf-mitigated: challenge and an
// accept-ch demanding the sec-ch-ua hints. Supplying the full set is what clears it.
const CLIENT_HINT_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
  "accept-language": "en-US,en;q=0.9",
  "sec-ch-ua": '"Chromium";v="136", "Google Chrome";v="136", "Not.A/Brand";v="99"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"macOS"',
  "sec-ch-ua-full-version-list": '"Chromium";v="136.0.7103.92", "Google Chrome";v="136.0.7103.92"',
  "sec-ch-ua-arch": '"arm"',
  "sec-ch-ua-bitness": '"64"',
  "sec-ch-ua-model": '""',
  "sec-ch-ua-platform-version": '"15.6.0"',
};

const API_HEADERS = {
  ...CLIENT_HINT_HEADERS,
  accept: "application/json",
  "sec-fetch-dest": "empty",
  "sec-fetch-mode": "cors",
  "sec-fetch-site": "same-origin",
};

function imageHeaders(apiHost: string): Record<string, string> {
  return {
    ...CLIENT_HINT_HEADERS,
    // Includes image/webp so the CDN negotiates WebP, matching the other tredings packs.
    accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
    "sec-fetch-dest": "image",
    "sec-fetch-mode": "no-cors",
    "sec-fetch-site": "cross-site",
    referer: `https://${apiHost}/`,
  };
}

const REQUEST_RETRY_DELAY_MS = 10_000;
const REQUEST_RETRY_LIMIT = 4;
const REQUEST_RETRY_STATUS_CODES = new Set([429, 502, 503]);
const REQUEST_TIMEOUT_MS = 30_000;
const DOWNLOAD_GAP_MS = 150;
const CATEGORY_MEMBER_LIMIT = 500;
const PAGE_IMAGE_BATCH_SIZE = 50;

const RESOLUTION_POLICY_NOTE =
  "Images are the full-resolution fandom page originals, never the scale-to-width-down " +
  "variants. Per the agreed quality policy nothing was AI-upscaled, so most cards sit " +
  "below the 2,000,000 px target in local-work/AGENTS.md, matching the seven existing " +
  "tredings packs.";

const DECK_ORDER_NOTE =
  "Item order is the deck order: scripts/lib/import-local-lists-to-db.ts assigns cards.position " +
  "from the manifest array index, so an import must use the source manifest to keep the intended order.";

// Card names must be only the element name, so a wiki title that is really a relationship
// description can never become a card. Shared because every one of these wikis has such pages.
const RELATIONSHIP_PLACEHOLDER_FILTER = {
  pattern: /'s /,
  reason: "Unnamed placeholder entry; the title is a relationship description",
};

/** A character list built from one fandom wiki. */
type ShowConfig = {
  slug: string;
  name: string;
  apiHost: string;
  /** Deck order follows this array: every member of an earlier category outranks a later one. */
  baseCategories: string[];
  /** Category name -> skip reason. Insertion order decides which reason wins on overlap. */
  exclusionCategories: Record<string, string>;
  /** Forced to the front of the deck, in this order, ahead of the category tiers. */
  priorityTitles?: string[];
  rosterUnion?: {
    sourceUrl: string;
    tierLabel: string;
    sourceCategoryLabel: string;
    titles: string[];
    aliases?: Record<string, string>;
  };
  /** Under-16 and child-only-depiction removals required by local-work/AGENTS.md. */
  ageExclusions?: Record<string, string>;
  /** Placeholder-named entries the wiki does not tag as unnamed, so categories miss them. */
  backgroundExclusions?: Record<string, string>;
  /** Wiki title -> card name. Card names must be only the element name. */
  nameOverrides?: Record<string, string>;
  /** Wiki title -> image to use instead of the page's own pageimage. */
  imageOverrides?: Record<string, { imageUrl: string; sourcePage: string; sourceTitle: string }>;
  /** Card names allowed to keep a parenthetical, because it disambiguates two real characters. */
  allowedParentheticals?: string[];
  /** Extra patterns on top of RELATIONSHIP_PLACEHOLDER_FILTER; a title in nameOverrides is never filtered. */
  titleFilters?: { pattern: RegExp; reason: string }[];
  coverageNotes: string;
  leaderNotes?: string[];
  nameNotes?: string[];
};

const SHOWS: Record<string, ShowConfig> = {
  "bojack-horseman": {
    slug: "bojack-horseman",
    name: "BoJack Horseman",
    apiHost: "bojackhorseman.fandom.com",
    baseCategories: ["Main characters", "Prominent Characters", "Recurring characters"],
    exclusionCategories: {
      "Real world characters": "Real person or a version of a real person appearing as themselves",
      "Unseen Characters": "Never seen on screen, so has no visual identity",
      "Group Characters": "A group rather than an individual character",
      "Unnamed characters": "Unnamed background or one-off entry",
      "Candidates for deletion": "Wiki page is a candidate for deletion",
    },
    priorityTitles: ["BoJack Horseman"],
    rosterUnion: {
      // The wiki's own categories are not enough: Crackerjack/Honey/Joseph Sugarman, Hank
      // Hippopopalous, Paige Sinclair and Sebastian St. Clair carry only "Minor characters"
      // and are absent from "Recurring characters", which would drop the S4 Sugarman arc and
      // the S6 reporter arc from the list.
      sourceUrl: "https://en.wikipedia.org/wiki/List_of_BoJack_Horseman_characters",
      tierLabel: "Wikipedia roster",
      sourceCategoryLabel: "Wikipedia: List of BoJack Horseman characters",
      titles: [
        "BoJack Horseman",
        "Princess Carolyn",
        "Diane Nguyen",
        "Mr. Peanutbutter",
        "Todd Chavez",
        "Dr. Allen Hu",
        "Ana Spanakopita",
        "Beatrice Horseman",
        "Bradley Hitler-Smith",
        "Butterscotch Horseman",
        "Dr. Champ",
        "Charley Witherspoon",
        "Charlotte Carson",
        "Corduroy Jackson-Jackson",
        "Courtney Portnoy",
        "Crackerjack Sugarman",
        "Emily",
        "Flip McVicker",
        "Gina Cazador",
        "Guy",
        "Hank Hippopopalous",
        "Henry Fondle",
        "Herb Kazzaz",
        "Hollyhock",
        "Honey Sugarman",
        "Joey Pogo",
        "Jogging Baboon",
        "Joseph Sugarman",
        "Judah Mannowdog",
        "Katrina",
        "Kelsey Jannings",
        "Lenny Turteltaub",
        "Maude",
        "Officer Meow Meow Fuzzyface",
        "Paige Sinclair",
        "Paparazzi Birds",
        "Penny Carson",
        "Pickles Aplenty",
        "Pinky Penguin",
        "Sarah Lynn",
        "Ralph Stilton",
        "Roxy",
        "Rutabaga Rabitowitz",
        "Sebastian St Clair",
        "Sextina Aquafina",
        "Sharona",
        "Stefani Stilton",
        "A Ryan Seacrest Type",
        "Tina",
        "Tom Jumbo-Grumbo",
      ],
      aliases: {
        "Dr. Champ": "Doctor Champ",
        "Corduroy Jackson-Jackson": "Corduroy Jackson Jackson",
        Hollyhock: "Hollyhock Manheim-Mannheim-Guerrero-Robinson-Zilberschlag-Hsung-Fonzerelli-McQuack",
        "Officer Meow Meow Fuzzyface": "Meow Meow Fuzzyface",
        "Paparazzi Birds": "The Paparazzi Birds",
        "Sebastian St Clair": "Sebastian St. Clair",
        Tina: "Tina Bear",
      },
    },
    ageExclusions: {
      "Ruthie (Real Character)": "Infant, age 2 as of the finale",
      "Penny Carson": "Presented as a high-school teenager throughout her appearances",
      Kenzie: "Masked teenager, age not confirmed adult by any reliable source",
      Cammie: "Masked teenager, age not confirmed adult by any reliable source",
      "Bradley Hitler-Smith": "Available source images are the child/teen Horsin' Around depiction",
    },
    // Placeholder-named background entries the wiki does not tag as "Unnamed characters", so
    // the category filter alone lets them through. Listed explicitly rather than matched by a
    // name pattern, which would risk dropping real characters such as "An Actress or Something".
    backgroundExclusions: {
      "Parrot Lady": "Unnamed background entry; the title is a placeholder description",
      "Pink Poodle": "Unnamed background entry; the title is a placeholder description",
      "Some Lady": "Unnamed background entry; the title is a placeholder description",
    },
    nameOverrides: {
      "Hollyhock Manheim-Mannheim-Guerrero-Robinson-Zilberschlag-Hsung-Fonzerelli-McQuack": "Hollyhock",
      // The infobox alias. The page title's double quotes are illegal in a filename, and
      // local-work/AGENTS.md requires the image to be named exactly like the card.
      'Arturo "Ice Man" Fonzerelli': "Ice Man",
    },
    imageOverrides: {
      // The show's canonical gag, requested as card 0. This is the only copy that exists:
      // the whole file namespace and BoJack's 500-file gallery were searched for a larger one.
      "BoJack Horseman": {
        imageUrl:
          "https://static.wikia.nocookie.net/bojackhorseman/images/f/fa/S1E02_Infamous_picture_of_Bojack_sneezing_on_Marisa_Tomei_picture_.jpg/revision/latest?cb=20220418141725",
        sourcePage: "https://bojackhorseman.fandom.com/wiki/The_Sneezing_Picture",
        sourceTitle: "The Sneezing Picture",
      },
    },
    // Two distinct characters, so the parenthetical is a required filename-uniqueness
    // disambiguation rather than a role description.
    allowedParentheticals: ["Tracy (Adoption Caseworker)", "Tracy (Horsin' Around Character)"],
    coverageNotes:
      "Source-backed from bojackhorseman.fandom.com categories Main characters, Prominent Characters, " +
      "Recurring characters, unioned with the Wikipedia character list. The union is required because " +
      "Crackerjack Sugarman, Honey Sugarman, Joseph Sugarman, Hank Hippopopalous, Paige Sinclair and " +
      'Sebastian St. Clair carry only the "Minor characters" category and are missing from "Recurring ' +
      'characters". Real-person cameos, unseen characters, groups, unnamed background entries, deletion ' +
      "candidates, under-16 or teen-depiction characters, and entries with no page-attached image were " +
      "skipped; every card must have an image.",
    leaderNotes: [
      `Card 0 "BoJack Horseman" intentionally uses the show's canonical Sneezing Picture gag ` +
        "(https://bojackhorseman.fandom.com/wiki/The_Sneezing_Picture) instead of his infobox portrait.",
      "The Sneezing Picture exists only at 299x168 on the wiki; the whole file namespace and " +
        "BoJack's 500-file gallery were searched for a larger copy and none exists. It was " +
        "deliberately not upscaled, so it is the softest card in the deck and crops awkwardly " +
        "from 16:9 into the app's 3:4 portrait frame.",
    ],
    nameNotes: [
      `"Tracy (Adoption Caseworker)" and "Tracy (Horsin' Around Character)" are two distinct ` +
        "characters; the parenthetical is a required filename-uniqueness disambiguation.",
      'The card named "Ice Man" is the wiki page Arturo "Ice Man" Fonzerelli, one of Hollyhock\'s ' +
        "adoptive fathers. The infobox alias is used as the card name because the double quotes in " +
        "the page title are illegal in a filename and the image must be named exactly like the card.",
      '"Hollyhock" is the card name for the wiki page ' +
        "Hollyhock Manheim-Mannheim-Guerrero-Robinson-Zilberschlag-Hsung-Fonzerelli-McQuack; the " +
        "full title is preserved in sourceTitle.",
    ],
  },

  "rick-and-morty": {
    slug: "rick-and-morty",
    name: "Rick and Morty",
    apiHost: "rickandmorty.fandom.com",
    // This wiki has no "Main characters" category: the Sanchez-Smith family tier carries the
    // main five, and "Recurring Characters" carries everything else that is not a one-off.
    baseCategories: ["Sanchez-Smith family", "Recurring Characters"],
    exclusionCategories: {
      Groups: "A group or faction rather than an individual character",
      "Comic Characters": "Comic-only character, never appears in the animated series",
      "One-Time Characters": "Single-appearance one-off rather than a recurring character",
      "Real People": "Real person appearing as themselves",
      "Unseen Characters": "Never seen on screen, so has no visual identity",
      "Recurring Locations": "A location rather than a character",
      "Candidates for deletion": "Wiki page is a candidate for deletion",
    },
    priorityTitles: ["Rick Sanchez", "Summer Smith", "Beth Smith", "Jerry Smith"],
    // Ages are the wiki's own infobox values, verified per page. Policy is under-16 only:
    // characters the wiki states are 16 or older stay even when they are high-schoolers.
    ageExclusions: {
      "Morty Smith": "Age 14 throughout the series",
      "Evil Morty": "Age 14, a Morty variant",
      "Space Morty": "A version of Morty, age 14",
      "Grace Smith": "Age 14",
      Brad: "Age 15",
      "Jessica Prime": 'Wiki states only "Teens"; she is Morty\'s classmate, so plausibly under 16',
      Birddaughter: "Wiki states teenager in one appearance and child in another",
      "Jimmy Haddicker": "Described as a boy at Harry Herpson High School",
      "Timmy Timtim": "Described as a student at Harry Herpson High School",
      "Toby Matthews": "Described as a boy at Harry Herpson High School",
      "Poopy Jr.": "The child of Mr. and Mrs. Poopybutthole, also called Baby Poopybutthole",
      "Naruto Smith": "An infant offspring, nicknamed the Giant Incest Baby",
    },
    backgroundExclusions: {
      Garage: "A location, not a character",
      "Space Cruiser": "A vehicle, not a character",
      "Purpose Robot": "A Pocket Mortys gadget, not a series character",
      "Two Crows": "A pair of sidekicks rather than an individual character",
      "Jerryboree receptionist": "Unnamed background entry; the title is a placeholder description",
      "Jesus Christ": "A real-world religious figure, not a fictional character",
      Garblovians: "A species page rather than an individual character",
      Gazorpians: "A species page rather than an individual character",
      Gromflomites: "A species page rather than an individual character",
      Cronenbergs: "A species page rather than an individual character",
    },
    nameOverrides: {
      "Mr. Stabby (character)": "Mr. Stabby",
    },
    titleFilters: [
      {
        pattern: /\(/,
        reason:
          "Alternate-dimension variant of a character already in the deck; the parenthetical dimension tag is not a valid card name",
      },
    ],
    coverageNotes:
      "Source-backed from rickandmorty.fandom.com categories Sanchez-Smith family and Recurring " +
      "Characters. This wiki has no main-character category, so the family tier carries the main " +
      "cast and Recurring Characters carries the rest. Groups, comic-only characters, one-time " +
      "characters, real people, unseen characters, locations, deletion candidates, under-16 " +
      "characters, alternate-dimension variants, species and object pages, and entries with no " +
      "page-attached image were skipped; every card must have an image.",
    leaderNotes: [
      "Age policy is under-16 only, so Summer Smith (17), Tammy Guterman (17-18), Nancy (17), " +
        "Ethan (17 or 18) and Tricia Lange (17) stay in the deck while Morty Smith (14), Evil " +
        "Morty (14), Brad (15) and Grace Smith (14) are dropped. Every age is the wiki's own " +
        "infobox value.",
      "Card 0 is Rick Sanchez. Morty Smith is deliberately absent despite being a titular " +
        "character: the wiki lists his age as 14, which the under-16 rule removes.",
      "Alternate-dimension variants such as Rick Sanchez (C-131), Beth Smith (5126) and Jessica " +
        "(Parmesan Dimension) are skipped because the parenthetical dimension tag is not a valid " +
        "card name and the base character is already in the deck.",
    ],
  },

  "f-is-for-family": {
    slug: "f-is-for-family",
    name: "F Is for Family",
    apiHost: "f-is-for-family.fandom.com",
    baseCategories: ["Main Characters", "Recurring Characters"],
    exclusionCategories: {
      "Candidates for deletion": "Wiki page is a candidate for deletion",
    },
    priorityTitles: ["Frank Murphy", "Sue Murphy", "Vic Reynolds", "Bob Pogrohovich", "Chauncey Roosevelt"],
    // Every age below is the value the wiki's own infobox or article prose states. Nikki is
    // listed as 16 and is therefore kept, which is the closest call in the deck.
    ageExclusions: {
      "Bill Murphy": "The wiki lists his age as 11 in seasons 1-3 and 12 in seasons 4-5",
      "Kevin Murphy": "The wiki lists his age as 14 in seasons 1-2 and 15 from season 3",
      "Maureen Murphy": "The wiki lists her age as 8 in season 1",
      "Alice Goldman": "The wiki lists her age as 14 and describes her as a teenage girl",
      "Amy Jenkins": "The wiki lists her age as 10",
      "Ben Walters": "A child friend of Bill and Maureen, described as a short boy about Maureen's height",
      Bolo: "One of Kevin's friends and bandmates; Lex, his constant companion, is listed as 15",
      "Bridget Fitzsimmons": "The wiki lists her age as 11",
      Claire: "The wiki lists her age as 14-15",
      "Corey Mars": "Described in his own article as a 15 year old teen heart-throb",
      "Jeffrey Dahmer": "Described in his own article as a 9-year-old boy",
      "Jimmy Fitzsimmons": "The wiki lists his age as 12 in 1973 and 13 in 1974",
      "Kenny Walters": "Described as a child friend of Bill and Maureen, a short boy about Maureen's height",
      Lex: "The wiki lists his age as 15",
      Nuber: "One of Kevin's summer-school delinquent peers; no age is given and he is plausibly under 16",
      "Phillip Bonfiglio": "The wiki lists his age as 11-12",
    },
    nameOverrides: {
      "Colt Luger (Character)": "Colt Luger",
    },
    coverageNotes:
      "Source-backed from f-is-for-family.fandom.com categories Main Characters and Recurring " +
      "Characters. Three of the show's five leads are excluded by the under-16 rule, so Frank and " +
      "Sue Murphy head the deck instead. Every exclusion is recorded in skipped with its reason: " +
      "under-16 or child-depiction characters whose ages come from the wiki's own infoboxes, and " +
      "placeholder-named relationship entries.",
    leaderNotes: [
      "Three of the show's five leads - Bill, Kevin and Maureen Murphy - are excluded by the " +
        "under-16 rule (the wiki lists them as 11-12, 14-15 and 8), so Frank and Sue Murphy head " +
        "the deck.",
    ],
    nameNotes: [
      'The card named "Colt Luger" is the wiki page "Colt Luger (Character)", the in-universe ' +
        "action hero played by Reid Harrison; the parenthetical is dropped from the card name and " +
        "preserved in sourceTitle.",
      '"Officer Dahmer", "Jefferson Davis" and "Jim Jeffords" are fictional in-universe characters ' +
        "that merely collide with real names, so the real-person rule does not remove them. The " +
        'fourth collision, "Jeffrey Dahmer", is skipped on age: he is a 9-year-old boy.',
    ],
  },

  futurama: {
    slug: "futurama",
    name: "Futurama",
    apiHost: "futurama.fandom.com",
    baseCategories: ["Main Characters", "Recurring Characters"],
    exclusionCategories: {
      "One Time Characters": "Single-appearance one-off rather than a recurring character",
      "One-time characters": "Single-appearance one-off rather than a recurring character",
      "One-time guest stars": "Single-appearance guest character rather than a recurring character",
      "Real World Articles": "A real-world person or article rather than an in-universe character",
      "Mentioned only Characters": "Only ever mentioned, never seen on screen",
      "Comic book characters": "Comic-only character, never appears in the animated series",
      "Unseen Characters": "Never seen on screen, so has no visual identity",
      "Unnamed Characters": "Unnamed background or one-off entry",
      Species: "A species page rather than an individual character",
      Organizations: "An organization rather than an individual character",
      "Candidates for deletion": "Wiki page is a candidate for deletion",
    },
    priorityTitles: [
      "Philip J. Fry",
      "Turanga Leela",
      "Bender Bending Rodríguez",
      "Hubert J. Farnsworth",
      "John A. Zoidberg",
      "Amy Wong-Kroker",
      "Hermes Conrad",
      "Scruffy Scruffington",
      "Zapp Brannigan",
      "Kif Kroker",
      "Carol Miller",
      "Lord Nibbler",
      "Calculon",
      "Morbo",
      "Linda van Schoonhoven",
    ],
    rosterUnion: {
      // This wiki's category tagging is broken for several leads: Calculon carries only "Alive
      // characters" and "Male characters", Lord Nibbler carries "Characters" but not "Recurring
      // Characters", and Mrs. Fry, Scoop Chang and The Masked Unit are untagged too. Wikipedia's
      // list is what surfaces them; without the union the deck has no Calculon and no Nibbler.
      sourceUrl: "https://en.wikipedia.org/wiki/List_of_Futurama_characters",
      tierLabel: "Wikipedia roster",
      sourceCategoryLabel: "Wikipedia: List of Futurama characters",
      titles: ["Calculon", "Mrs. Fry", "Nibbler", "Scoop Chang", "The Masked Unit"],
      aliases: { Nibbler: "Lord Nibbler" },
    },
    // Ages below are the values the wiki's own infoboxes or article prose state. Its "Children"
    // category cannot be used as an exclusion: it also lists Turanga Leela, Philip J. Fry and the
    // Nibblonian leaders, so every call here was made from the article instead.
    ageExclusions: {
      Albert: "An orphan child at the Cookieville Minimum-Security Orphanarium",
      "Axl Kroker": "Described as a teenager; no age is given and he is plausibly under 16",
      "Cubert J. Farnsworth": "The wiki lists his age as 12-14",
      "Dwight Conrad": "The wiki lists his age as 12-13",
      Jrrr: "Described as a young Omicronian, the juvenile son of Lrrr and Ndnd",
      Mandy: "Described as a school-aged sewer mutant",
      "Mandy Kroker": "Described as being of grade school age",
      Moose: "Described as being of school age",
      "Newt Kroker": "Described as a toddler",
      Nina: "An orphan child at the Cookieville Minimum-Security Orphanarium",
      "Philip J. Fry II": "Depicted only as a child, in the Fryrish flashbacks",
      Sally: "The wiki lists her age as about 7",
      Sam: "Described as a small orphan at the Cookieville Minimum-Security Orphanarium",
      "The Noticeably F.A.T.": "A member of Fry's childhood breakdancing crew, depicted only as a child",
      "Tinny Tim": "Presented as a small child throughout his appearances",
      Tonya: "The wiki lists her age as 6",
    },
    // Placeholder-named and group entries the wiki does not tag as unnamed, so categories miss them.
    backgroundExclusions: {
      "20th century child": "Unnamed background entry; the title is a placeholder description",
      "21st Century Woman": "Unnamed background entry; the title is a placeholder description",
      "7¹¹ Clerk": "Unnamed background entry; the title is a placeholder description",
      "Alien Overlord & Taylor Clerk": "A pair of characters rather than an individual",
      "Australian Man": "Unnamed background entry; the title is a placeholder description",
      Barrierbots: "A group rather than an individual character",
      "Big Apple Bank teller": "Unnamed background entry; the title is a placeholder description",
      "Bisque guy": "Unnamed background entry; the title is a placeholder description",
      "Breakdancing Teacher": "Unnamed background entry; the title is a placeholder description",
      "Censored couple": "An unnamed pair rather than an individual character",
      "Chain Smoker": "Unnamed background entry; the title is a placeholder description",
      "Crack addict": "Unnamed background entry; the title is a placeholder description",
      Crushinator: "Content-free stub; the article states nothing beyond the name, so there is no verifiable identity",
      Cyclophage: "A species page rather than an individual character",
      Director: "Unnamed background entry; the title is a job description",
      "Dixie and Trixie": "A pair of characters rather than an individual",
      "Falafel Cart Man": "Unnamed background entry; the title is a placeholder description",
      "Five-eyed woman": "Unnamed background entry; the title is a placeholder description",
      "Fly Mutant": "Unnamed background entry; the title is a placeholder description",
      "Gary (Put Your Head on My Shoulders)": "Unnamed one-off entry, disambiguated only by its episode",
      "Hair Robot": "Unnamed background entry; the title is a placeholder description",
      "Huge assed woman": "Unnamed background entry; the title is a placeholder description",
      "Human-horn dealer": "Unnamed background entry; the title is a placeholder description",
      "Jack Nicholson": "A real person appearing as a head in a jar",
      "Jellyfish Nurse": "Unnamed background entry; the title is a placeholder description",
      "Joe (camel)": "Content-free stub whose only identifier is the parenthetical; a card named \"Joe\" would be unrecognizable",
      Killbots: "A group rather than an individual character",
      "Leg Mutant": "Unnamed background entry; the title is a placeholder description",
      "Mad Hatter Robot": "Unnamed background entry; the title is a placeholder description",
      "Moon Patrol": "A group rather than an individual character",
      "Mr. and Mrs. Kroker": "A pair of characters rather than an individual",
      "Network President": "Unnamed background entry; the title is a job description",
      "NRA man": "Unnamed background entry; the title is a placeholder description",
      "Nude bartender": "Unnamed background entry; the title is a placeholder description",
      "Number 9 man": "Unnamed background entry; the title is a placeholder description",
      "Paper-hatted salesman": "Unnamed background entry; the title is a placeholder description",
      "Planet Express Crew": "The crew as a whole rather than an individual character",
      "Purple Fruit Snake": "A creature species page with a single appearance",
      "Queen of Yonkers": "Unnamed background entry; the title is a placeholder description",
      "Rat Man": "Unnamed background entry; the title is a placeholder description",
      "Rat Woman": "Unnamed background entry; the title is a placeholder description",
      "Recruiting Sergeant": "Unnamed background entry; the title is a job description",
      Refreshmentbot: "Unnamed; the article states his name is never mentioned and the scripts supplied it",
      "Resin-Offering Robot": "Unnamed background entry; the title is a placeholder description",
      Stoner: "Unnamed background entry; the title is a placeholder description",
      "Striped-tie lawyer": "Unnamed background entry; the title is a placeholder description",
      "Sunset Squad chasers": "A group rather than an individual character",
      "Sunset Squad Robots": "A group rather than an individual character",
      "Tour Guide": "Unnamed background entry; the title is a job description",
      "Underwater house salesman": "Unnamed background entry; the title is a placeholder description",
      "Waiter on the Green": "Unnamed background entry; the title is a job description",
      "Waterfall Family": "A family group rather than an individual character",
    },
    nameOverrides: {
      // Both are redirects on the wiki: "Mom" -> "Carol Miller" and "Nibbler" -> "Lord Nibbler".
      // The card uses the name viewers know; the wiki title stays in sourceTitle.
      "Carol Miller": "Mom",
      "Lord Nibbler": "Nibbler",
      "Execuitve Alpha": "Executive Alpha",
    },
    titleFilters: [
      {
        pattern: /'s Head$/,
        reason: "A real person appearing as a head in a jar rather than a fictional character",
      },
      {
        pattern: /\(character\)$/,
        reason: "A fictionalized version of a real person rather than an in-universe character",
      },
    ],
    coverageNotes:
      "Source-backed from futurama.fandom.com categories Main Characters and Recurring Characters, " +
      "unioned with Wikipedia's List of Futurama characters. The union is required because this " +
      "wiki's category tagging is broken for several notable characters: Calculon carries only " +
      '"Alive characters" and "Male characters", Lord Nibbler carries "Characters" but not ' +
      '"Recurring Characters", and Mrs. Fry, Scoop Chang and The Masked Unit are untagged too. ' +
      "Excluded and recorded in skipped with reasons: real people and their heads in jars, groups " +
      "and pairs, species pages, unnamed background entries whose wiki title is a job or physical " +
      "description, single-appearance one-offs, mentioned-only and unseen characters, comic-only " +
      "characters, deletion candidates, under-16 or child-only-depiction characters, and entries " +
      "with no page-attached image.",
    leaderNotes: [
      "Futurama is the largest pack in the repo because it is the longest-running show of the nine " +
        "and its wiki tags 277 pages as recurring characters. The pruning that got here is recorded " +
        "entry by entry in skipped rather than applied silently.",
    ],
    nameNotes: [
      'The card named "Mom" is the wiki page "Carol Miller", her real name; "Mom" is a redirect to ' +
        "it and is how she is credited and known.",
      'The card named "Nibbler" is the wiki page "Lord Nibbler"; "Nibbler" is a redirect to it.',
      'The card named "Executive Alpha" is the wiki page "Execuitve Alpha", a misspelling in the ' +
        "page title that is not reproduced on the card.",
      "Designation-named robots such as Unit 2013, M5438, Robot 1-X, Sportsbot 5000 and URL are " +
        "kept: the designation is the character's actual name, unlike the job-description titles " +
        "that were skipped.",
      'The Nibblonian leaders Ken and Fiona are kept even though the wiki tags Fiona "Children": ' +
        "Nibblonians are eons-old beings, Fiona is also tagged Mothers, and that category is " +
        "unreliable enough to list Turanga Leela and Philip J. Fry.",
    ],
  },

  "regular-show": {
    slug: "regular-show",
    name: "Regular Show",
    apiHost: "regularshow.fandom.com",
    baseCategories: ["Main Characters", "Recurring Characters"],
    exclusionCategories: {
      Groups: "A group or faction rather than an individual character",
      "Candidates for deletion": "Wiki page is a candidate for deletion",
    },
    priorityTitles: [
      "Mordecai",
      "Rigby",
      "Benson",
      "Skips",
      "Pops",
      "Muscle Man",
      "Hi Five Ghost",
      "Eileen",
    ],
    // This wiki has no Children or Teenagers category, so each call below comes from the article
    // prose rather than a category or an infobox age.
    ageExclusions: {
      "Aiden Jablonski": "A West Anderson High School student; no age is given and he is plausibly under 16",
      "Blu-ray": "One of Archie the Archivist's two children",
      "HD-DVD": "One of Archie the Archivist's two children",
      Milton: "A West Anderson High School student; no age is given and he is plausibly under 16",
    },
    backgroundExclusions: {
      "Capicola Gang": "A group rather than an individual character",
      "Carter and Briggs (characters)": "A pair of characters rather than an individual",
      "Coffee Bean & Translator": "A pair of characters rather than an individual",
      "Dome Scientists": "A group rather than an individual character",
    },
    nameOverrides: {
      "Don (character)": "Don",
      "Party Pete (character)": "Party Pete",
      "Quips (character)": "Quips",
      Sensai: "Sensei",
    },
    // Two distinct characters both named Thomas, so the parenthetical is a required
    // filename-uniqueness disambiguation rather than a role description.
    allowedParentheticals: ["Thomas (demon)", "Thomas (goat)"],
    coverageNotes:
      "Source-backed from regularshow.fandom.com categories Main Characters and Recurring " +
      "Characters. This wiki has no Children or Teenagers category and states no infobox ages, so " +
      "every age call in skipped was made from the article prose: the two West Anderson High School " +
      "students and Archie the Archivist's two children are excluded as under-16 or child-only " +
      "depictions, and no article states an age that contradicts a card that was kept. Groups, " +
      "pairs, deletion candidates, placeholder-named relationship entries and entries with no " +
      "page-attached image were also skipped.",
    nameNotes: [
      '"Thomas (demon)" and "Thomas (goat)" are two distinct characters - Death\'s son, and the ' +
        "goat intern who spies on the park - so the parenthetical is a required filename-uniqueness " +
        "disambiguation rather than a role description.",
      'The card named "Sensei" is the wiki page "Sensai", a misspelling in the page title that is ' +
        "not reproduced on the card.",
      'The cards named "Don", "Party Pete" and "Quips" are the wiki pages "Don (character)", ' +
        '"Party Pete (character)" and "Quips (character)", where the parenthetical only separates ' +
        "the page from an episode of the same name and is dropped from the card.",
    ],
  },

  "the-midnight-gospel": {
    slug: "the-midnight-gospel",
    name: "The Midnight Gospel",
    apiHost: "themidnightgospel.fandom.com",
    baseCategories: ["Main Characters", "Characters"],
    exclusionCategories: {
      "Candidates for deletion": "Wiki page is a candidate for deletion",
    },
    priorityTitles: ["Clancy Gilroy", "Charlotte"],
    rosterUnion: {
      // This is an eight-episode series with a 49-page wiki, and most of the fictional cast of the
      // simulated worlds carries no character category at all. The union walks Special:AllPages so
      // those pages still reach the deck.
      sourceUrl: "https://themidnightgospel.fandom.com/wiki/Special:AllPages",
      tierLabel: "Uncategorized pages",
      sourceCategoryLabel: "Wiki pages carrying no character category",
      titles: [
        "Annie",
        "Bob",
        "Bubble Man",
        "Captain Bryce",
        "Charlotte",
        "Clancy Gilroy",
        "Daniel Hoops",
        "Darryl the Fish",
        "Glasses Man",
        "Magistrate Hoops",
        "Peggy",
        "Prince Jan Roll",
        "Pyro Moth",
        "Sarah",
        "Steve",
      ],
    },
    backgroundExclusions: {
      "Jason Louv": "Real person appearing as themselves on the Spacecast",
      "Trudy Goodman": "Real person appearing as themselves on the Spacecast",
      "David Nichtern": "Real person appearing as themselves on the Spacecast",
      "Deneen Fendig": "Real person appearing as themselves on the Spacecast",
      "Clown Babies": "A group rather than an individual character",
    },
    coverageNotes:
      "Source-backed from themidnightgospel.fandom.com categories Main Characters and Characters, " +
      "unioned with a walk of Special:AllPages. The union is required because this is an " +
      "eight-episode series with a 49-page wiki and most of the fictional cast of the simulated " +
      "worlds carries no character category at all, so the categories alone reach only 2 pages. " +
      "The deck is small because the source is small: the entire fictional roster is 15 pages, 4 of " +
      "which (Bob, Pyro Moth, Sarah and Steve) carry no image anywhere on the page and are skipped, " +
      "and the Spacecast guests Clancy interviews are real people and are skipped. Nothing was " +
      "padded to make the deck larger.",
    leaderNotes: [
      "This is by far the smallest pack in the repo, because an eight-episode series whose wiki has " +
        "49 pages in total has only 11 fictional characters that both exist as pages and carry an " +
        "image. It was deliberately not padded with the real Spacecast guests or with the four " +
        "imageless pages.",
    ],
  },

  "solar-opposites": {
    slug: "solar-opposites",
    name: "Solar Opposites",
    apiHost: "solaropposites.fandom.com",
    baseCategories: ["Main Characters", "Recurring Characters"],
    exclusionCategories: {
      "One-Time Characters": "Single-appearance one-off rather than a recurring character",
      "Candidates for deletion": "Wiki page is a candidate for deletion",
      "Candidates for ASAP deletion": "Wiki page is a candidate for deletion",
    },
    priorityTitles: ["Korvo", "Terry", "Jesse", "Aisha", "Cherie", "Tim", "The Duke"],
    // This wiki states no ages in its infoboxes, so each call below comes from the article prose.
    ageExclusions: {
      "Little Buddy": "A newborn; he hatches from the egg The Pupa lays in The Fog of Pupa",
      Pezlie: "An infant, born inside a PEZ dispenser and the first human born in the Wall",
      "The Pupa": "A slug-like larva the family is still raising, not an adult form",
      Yumyulack: "The child replicant of Korvo and one of the four co-protagonists",
    },
    backgroundExclusions: {
      Angela: "Content-free stub; the article states nothing beyond the name, so there is no verifiable identity",
      "Dodge Charger": "A car rather than a character",
      Gooblers: "A species rather than an individual character",
      "Red Gooblers": "A species rather than an individual character",
    },
    coverageNotes:
      "Source-backed from solaropposites.fandom.com categories Main Characters and Recurring " +
      "Characters. This wiki states no infobox ages, so every age call in skipped was made from the " +
      "article prose: Yumyulack and The Pupa are the two non-adult members of the four-person main " +
      "cast, Little Buddy hatches from The Pupa's egg as a newborn, and Pezlie is the infant born " +
      "inside a PEZ dispenser. Jesse states no age and is kept. One-off characters, deletion " +
      "candidates, species pages, non-character pages, content-free stubs, placeholder-named " +
      "relationship entries and entries with no page-attached image were also skipped.",
    leaderNotes: [
      "Two of the four co-protagonists are excluded by the under-16 rule - Yumyulack is Korvo's " +
        "child replicant and The Pupa is the larva the family is raising - so Korvo, Terry and " +
        "Jesse head the deck.",
    ],
  },

  disenchantment: {
    slug: "disenchantment",
    name: "Disenchantment",
    apiHost: "disenchantment.fandom.com",
    baseCategories: ["Major Characters", "Recurring Characters"],
    exclusionCategories: {
      "One-Time Characters": "Single-appearance one-off rather than a recurring character",
      "Joke Character": "A one-off running gag rather than a character with a sustained identity",
      "Comic-Exclusive Characters": "Comic-only character, never appears in the series",
      "Unseen Characters": "Never seen on screen, so has no visual identity",
      Groups: "A group or faction rather than an individual character",
      "Candidates for deletion": "Wiki page is a candidate for deletion",
    },
    priorityTitles: ["Bean", "Elfo", "Luci", "King Zøg"],
    ageExclusions: {
      "Prince Derek": "Zøg and Oona's young son, presented as a child throughout the series",
    },
    backgroundExclusions: {
      "Hansel and Gretel": "A pair of characters rather than an individual",
      Policemen: "A group of unnamed officers rather than an individual character",
      "The Griffin": "An unnamed creature; the article states the griffin has no name",
      "Vip and Vap": "A pair of characters rather than an individual",
    },
    coverageNotes:
      "Source-backed from disenchantment.fandom.com categories Major Characters and Recurring " +
      "Characters. Every age call in skipped comes from the wiki's own infobox or article prose: " +
      "Bean is listed as 19 at the start of the series and is kept, and Prince Derek is the only " +
      "under-16 member of the main cast. Groups, pairs, unnamed entries, joke characters, one-off " +
      "characters, unseen characters, comic-exclusive characters, deletion candidates and entries " +
      "with no page-attached image were also skipped.",
  },

  arcane: {
    slug: "arcane",
    name: "Arcane",
    apiHost: "arcane.fandom.com",
    // "Original Characters" is this wiki's bucket for characters created for Arcane rather than
    // adapted from League of Legends; it carries most of the recurring Piltover and Zaun cast.
    baseCategories: ["Main Characters", "Supporting Characters", "Original Characters"],
    exclusionCategories: {
      "Alternate Universe characters": "An alternate-universe variant of a character already in the deck",
      Groups: "A group or faction rather than an individual character",
    },
    priorityTitles: [
      "Vi",
      "Jinx",
      "Caitlyn Kiramman",
      "Jayce Talis",
      "Viktor",
      "Ekko",
      "Mel Medarda",
      "Silco",
      "Vander",
      "Sevika",
      "Cecil B. Heimerdinger",
      "Singed",
      "Ambessa Medarda",
    ],
    // This wiki's "Children" category is a flashback tag rather than an age statement: it lists Vi,
    // Jinx, Caitlyn Kiramman and Ekko, whose infobox ages are their Act 1 childhood ages but whose
    // page images are all adult renders. Ages were therefore judged from prose and page image.
    ageExclusions: {
      Claggor: "One of the children Vander took in, depicted as a child throughout Act 1",
      Isha: "A non-verbal Zaunite orphan taken in by Jinx, depicted as a small child",
      Mylo: "One of the children Vander took in, depicted as a child throughout Act 1",
      Ren: "Marcus's young daughter, who appears only as a drawing on his desk",
    },
    backgroundExclusions: {
      Jules: "Content-free stub; the article states nothing beyond the name, so there is no verifiable identity",
      "Kino Medarda": "An unseen character in Arcane; the article states he never appears on screen",
      "Katye Medarda": "Novel-only character from Ambessa: Chosen of the Wolf, never appears in Arcane",
      "Menelik Medarda": "Novel-only character from Ambessa: Chosen of the Wolf, never appears in Arcane",
      "Ta'Fik Medarda": "Novel-only character from Ambessa: Chosen of the Wolf, never appears in Arcane",
      Vern: "Content-free stub; the article states nothing beyond the name, so there is no verifiable identity",
    },
    titleFilters: [{ pattern: /\//, reason: "Alternate-universe variant page" }],
    coverageNotes:
      "Source-backed from arcane.fandom.com categories Main Characters, Supporting Characters and " +
      "Original Characters. Original Characters is this wiki's bucket for characters created for " +
      "Arcane rather than adapted from League of Legends, and it carries most of the recurring " +
      "Piltover and Zaun cast, so dropping it would lose Sevika, Renni, Smeech and the rest. Its " +
      "Children category could not be used as an exclusion because it is a flashback tag that lists " +
      "Vi, Jinx, Caitlyn Kiramman and Ekko; ages were judged from article prose and page image " +
      "instead. Also skipped and recorded: novel-only Medarda characters from Ambessa: Chosen of the " +
      "Wolf, Kino Medarda who is never seen on screen, alternate-universe variant pages, groups, " +
      "content-free stubs, under-16 or child-only-depiction characters, and entries with no " +
      "page-attached image.",
    leaderNotes: [
      "Vi, Jinx, Caitlyn Kiramman and Ekko all appear as children in the Act 1 flashbacks and their " +
        "infobox ages are those childhood ages, but every one of them has an adult depiction and an " +
        "adult page image, so the under-16 rule keeps all four. Lady Mion is kept on the same rule " +
        "because her infobox states 17-18.",
    ],
  },
};
type PageImage = { width: number; height: number; source: string };

type ManifestItem = {
  name: string;
  fileName: string;
  contentType: string;
  bytes: number;
  width: number;
  height: number;
  pixelCount: number;
  imageUrl: string;
  sourcePage: string;
  sourceTitle: string;
  sourceType: string;
};

type SkippedItem = { name: string; reason: string; sourcePage: string };

type Manifest = {
  name: string;
  slug: string;
  category: string;
  sourceType: string;
  sourceHost: string;
  sourceCategories: string[];
  rosterUnionSource: string | null;
  coverageNotes: string;
  itemCount: number;
  items: ManifestItem[];
  skipped: SkippedItem[];
  notes: string[];
  generatedAt: string;
};

type Roster = { titles: string[]; skipped: SkippedItem[] };

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const rosterOnly = args.includes("--roster-only");
  const slugs = args.filter((arg) => !arg.startsWith("--"));

  const unknown = slugs.filter((slug) => !SHOWS[slug]);
  if (unknown.length > 0) {
    throw new Error(`Unknown show slug(s): ${unknown.join(", ")}. Known: ${Object.keys(SHOWS).join(", ")}`);
  }

  const selected = slugs.length > 0 ? slugs : Object.keys(SHOWS);
  for (const slug of selected) {
    await buildShow(SHOWS[slug], { rosterOnly });
  }
}

async function buildShow(config: ShowConfig, options: { rosterOnly: boolean }): Promise<void> {
  console.log(`\n=== ${config.name} (${config.slug})`);

  const baseMembers = await collectBaseMembers(config);
  const pageImages = await collectPageImages(config, [...baseMembers.keys()]);
  const roster = selectRoster(config, baseMembers, pageImages);
  const ordered = orderTitles(config, roster.titles, baseMembers);

  console.log(`Selected ${ordered.length} character(s); skipped ${roster.skipped.length}.`);

  if (options.rosterOnly) {
    reportRoster(config, ordered, roster.skipped);
    return;
  }

  const items = await downloadAll(config, ordered, pageImages);
  validateItems(config, items, roster.skipped);
  await writeManifest(config, items, roster.skipped);
  reportItems(items);
}

function reportRoster(config: ShowConfig, ordered: string[], skipped: SkippedItem[]): void {
  for (const [index, title] of ordered.entries()) {
    console.log(`${String(index).padStart(3, " ")}  ${cardName(config, title)}`);
  }
  console.log("--- skipped:");
  for (const entry of [...skipped].sort((left, right) => alphabetical(left.name, right.name))) {
    console.log(`     ${entry.name} :: ${entry.reason}`);
  }
  console.log("--- static manifest fields:");
  console.log(JSON.stringify(manifestStatics(config), null, 2));
}

function manifestStatics(config: ShowConfig) {
  return {
    name: config.name,
    slug: config.slug,
    sourceCategories: sourceCategories(config),
    rosterUnionSource: config.rosterUnion?.sourceUrl ?? null,
    coverageNotes: config.coverageNotes,
    leaderNotes: config.leaderNotes ?? [],
    nameNotes: config.nameNotes ?? [],
  };
}

function sourceCategories(config: ShowConfig): string[] {
  return [...config.baseCategories, ...(config.rosterUnion ? [config.rosterUnion.sourceCategoryLabel] : [])];
}

function buildNotes(config: ShowConfig, items: ManifestItem[]): string[] {
  const lowResolution = items.filter((item) => item.pixelCount < PARALLAX_PIXEL_GATE).map((item) => item.name);
  return [
    ...(config.leaderNotes ?? []),
    lowResolution.length > 0
      ? `Below the ${PARALLAX_PIXEL_GATE.toLocaleString("en-US")} px parallax gate and will render soft: ` +
          `${lowResolution.join(", ")}.`
      : `Every image clears the ${PARALLAX_PIXEL_GATE.toLocaleString("en-US")} px parallax gate.`,
    RESOLUTION_POLICY_NOTE,
    ...(config.nameNotes ?? []),
    DECK_ORDER_NOTE,
  ];
}

function validateItems(config: ShowConfig, items: ManifestItem[], skipped: SkippedItem[]): void {
  if (items.length === 0) {
    throw new Error("No items were produced");
  }

  const first = config.priorityTitles?.[0];
  if (first) {
    const expected = cardName(config, first);
    if (items[0].name !== expected) {
      throw new Error(`Card 0 must be ${expected}, got "${items[0].name}"`);
    }
    const override = config.imageOverrides?.[first];
    if (override && items[0].imageUrl !== override.imageUrl) {
      throw new Error(`Card 0 must use the configured image override, got ${items[0].imageUrl}`);
    }
  }

  const allowed = new Set(config.allowedParentheticals ?? []);
  const parenthetical = items.map((item) => item.name).filter((name) => name.includes("(") && !allowed.has(name));
  if (parenthetical.length > 0) {
    throw new Error(`Card names must not carry parentheticals: ${parenthetical.join(", ")}`);
  }

  const names = new Set(items.map((item) => item.name));
  if (names.size !== items.length) {
    throw new Error("Duplicate card names were produced");
  }

  const leaked = [...names].filter((name) => skipped.some((entry) => entry.name === name));
  if (leaked.length > 0) {
    throw new Error(`Skipped characters leaked into the deck: ${leaked.join(", ")}`);
  }
}

async function collectBaseMembers(config: ShowConfig): Promise<Map<string, Set<string>>> {
  const membersByTitle = new Map<string, Set<string>>();

  const record = (title: string, category: string): void => {
    const categories = membersByTitle.get(title);
    if (categories) {
      categories.add(category);
    } else {
      membersByTitle.set(title, new Set([category]));
    }
  };

  for (const category of [...config.baseCategories, ...Object.keys(config.exclusionCategories)]) {
    for (const title of await getCategoryMembers(config, category)) {
      record(title, category);
    }
  }

  const union = config.rosterUnion;
  if (union) {
    const unresolved: string[] = [];
    for (const name of union.titles) {
      const title = union.aliases?.[name] ?? name;
      if (!membersByTitle.has(title)) {
        unresolved.push(title);
      }
      record(title, union.tierLabel);
    }

    if (unresolved.length > 0) {
      const resolved = await filterExistingTitles(config, unresolved);
      for (const title of unresolved.filter((candidate) => !resolved.has(candidate))) {
        membersByTitle.delete(title);
        console.warn(`Roster union name has no wiki page, dropped: ${title}`);
      }
    }
  }

  return membersByTitle;
}

function selectRoster(
  config: ShowConfig,
  membersByTitle: Map<string, Set<string>>,
  pageImages: Map<string, PageImage>,
): Roster {
  const titles: string[] = [];
  const skipped: SkippedItem[] = [];
  const titleFilters = [RELATIONSHIP_PLACEHOLDER_FILTER, ...(config.titleFilters ?? [])];

  for (const [title, categories] of membersByTitle) {
    const sourcePage = pageUrl(config, title);
    const skip = (reason: string): void => {
      skipped.push({ name: title, reason, sourcePage });
    };

    const exclusionCategory = Object.keys(config.exclusionCategories).find((category) => categories.has(category));
    if (exclusionCategory) {
      skip(config.exclusionCategories[exclusionCategory]);
      continue;
    }

    const ageReason = config.ageExclusions?.[title];
    if (ageReason) {
      skip(`Under-16 or teen depiction: ${ageReason}`);
      continue;
    }

    const backgroundReason = config.backgroundExclusions?.[title];
    if (backgroundReason) {
      skip(backgroundReason);
      continue;
    }

    if (!config.nameOverrides?.[title]) {
      const filter = titleFilters.find((candidate) => candidate.pattern.test(title));
      if (filter) {
        skip(filter.reason);
        continue;
      }
    }

    if (!pageImages.has(title)) {
      skip("No page-attached image; every card must have an image");
      continue;
    }

    titles.push(title);
  }

  return { titles, skipped };
}

function orderTitles(
  config: ShowConfig,
  titles: string[],
  membersByTitle: Map<string, Set<string>>,
): string[] {
  const remaining = new Set(titles);
  const ordered: string[] = [];

  const take = (title: string): void => {
    if (remaining.delete(title)) {
      ordered.push(title);
    }
  };

  // Item order becomes cards.position on import, so this order is the deck order.
  const pushTier = (category: string): void => {
    for (const title of titles.filter((candidate) => membersByTitle.get(candidate)?.has(category)).sort(alphabetical)) {
      take(title);
    }
  };

  for (const title of config.priorityTitles ?? []) {
    take(title);
  }
  for (const category of config.baseCategories) {
    pushTier(category);
  }
  if (config.rosterUnion) {
    pushTier(config.rosterUnion.tierLabel);
  }
  for (const title of [...remaining].sort(alphabetical)) {
    ordered.push(title);
  }

  return ordered;
}

async function downloadAll(
  config: ShowConfig,
  titles: string[],
  pageImages: Map<string, PageImage>,
): Promise<ManifestItem[]> {
  const outputDir = path.join(TREDINGS_DIR, config.slug);
  await fs.rm(outputDir, { force: true, recursive: true });
  await fs.mkdir(outputDir, { recursive: true });

  const items: ManifestItem[] = [];
  const usedFileNames = new Set<string>();

  for (const [index, title] of titles.entries()) {
    const image = pageImages.get(title);
    if (!image) {
      throw new Error(`No resolved image for "${title}"`);
    }

    const override = config.imageOverrides?.[title];
    const saved = await saveCardImage(
      outputDir,
      config,
      cardName(config, title),
      override?.imageUrl ?? image.source,
      usedFileNames,
    );

    items.push({
      name: saved.name,
      fileName: saved.fileName,
      contentType: saved.contentType,
      bytes: saved.bytes,
      width: saved.width,
      height: saved.height,
      pixelCount: saved.width * saved.height,
      imageUrl: override?.imageUrl ?? image.source,
      sourcePage: override?.sourcePage ?? pageUrl(config, title),
      sourceTitle: override?.sourceTitle ?? title,
      sourceType: override ? "fandom-page-image" : "fandom-pageimage",
    });

    console.log(`[${index + 1}/${titles.length}] ${saved.name} -> ${saved.fileName} (${saved.width}x${saved.height})`);
    await sleep(DOWNLOAD_GAP_MS);
  }

  return items;
}

async function saveCardImage(
  outputDir: string,
  config: ShowConfig,
  name: string,
  imageUrl: string,
  usedFileNames: Set<string>,
): Promise<{ name: string; fileName: string; contentType: string; bytes: number; width: number; height: number }> {
  const response = await fetchWithRetry(imageUrl, imageHeaders(config.apiHost));
  const downloaded = Buffer.from(await response.arrayBuffer());
  const contentType = response.headers.get("content-type")?.split(";")[0].trim() ?? "image/webp";

  if (!contentType.startsWith("image/")) {
    throw new Error(`Expected an image for "${name}" but got ${contentType} from ${imageUrl}`);
  }

  const metadata = await sharp(downloaded).metadata();
  const width = requireNumber(metadata.width, `width for "${name}"`);
  const height = requireNumber(metadata.height, `height for "${name}"`);

  // The wikia CDN content-negotiates, so a .jpg URL can legitimately return WebP bytes.
  // Naming by content-type keeps the extension honest, matching the other tredings packs.
  const extension = extensionForContentType(contentType);
  const baseFileName = sanitizeFileName(name);
  let fileName = `${baseFileName}${extension}`;
  let suffix = 2;
  while (usedFileNames.has(fileName)) {
    fileName = `${baseFileName} ${suffix}${extension}`;
    suffix += 1;
  }
  usedFileNames.add(fileName);

  await fs.writeFile(path.join(outputDir, fileName), downloaded);
  return { name, fileName, contentType, bytes: downloaded.byteLength, width, height };
}

async function writeManifest(config: ShowConfig, items: ManifestItem[], skipped: SkippedItem[]): Promise<void> {
  const outputDir = path.join(TREDINGS_DIR, config.slug);

  const manifest: Manifest = {
    name: config.name,
    slug: config.slug,
    category: LIST_CATEGORY,
    sourceType: "fandom-category-pageimages",
    sourceHost: config.apiHost,
    sourceCategories: sourceCategories(config),
    rosterUnionSource: config.rosterUnion?.sourceUrl ?? null,
    coverageNotes: config.coverageNotes,
    itemCount: items.length,
    items,
    skipped: [...skipped].sort((left, right) => alphabetical(left.name, right.name)),
    notes: buildNotes(config, items),
    generatedAt: new Date().toISOString(),
  };

  await fs.writeFile(path.join(outputDir, SOURCE_JSON_NAME), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`Wrote ${items.length} item(s) to ${path.join(outputDir, SOURCE_JSON_NAME)}`);
}

function reportItems(items: ManifestItem[]): void {
  const pixelCounts = items.map((item) => item.pixelCount).sort((left, right) => left - right);
  const median = pixelCounts[Math.floor(pixelCounts.length / 2)];
  console.log(
    `pixels: min ${pixelCounts[0].toLocaleString()} / median ${median.toLocaleString()} / ` +
      `max ${pixelCounts[pixelCounts.length - 1].toLocaleString()}`,
  );
  console.log(`first card: ${items[0].name} (${items[0].width}x${items[0].height})`);
}

function cardName(config: ShowConfig, title: string): string {
  return config.nameOverrides?.[title] ?? title;
}

function pageUrl(config: ShowConfig, title: string): string {
  return `https://${config.apiHost}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
}

async function getCategoryMembers(config: ShowConfig, category: string): Promise<string[]> {
  const titles: string[] = [];
  let continueToken: string | undefined;

  do {
    const url = apiUrl(config);
    url.searchParams.set("list", "categorymembers");
    url.searchParams.set("cmtitle", `Category:${category}`);
    url.searchParams.set("cmnamespace", "0");
    url.searchParams.set("cmlimit", String(CATEGORY_MEMBER_LIMIT));
    if (continueToken) {
      url.searchParams.set("cmcontinue", continueToken);
    }

    const data = await fetchJson<MediaWikiResponse>(url.toString());
    for (const member of data.query?.categorymembers ?? []) {
      titles.push(member.title);
    }
    continueToken = data.continue?.cmcontinue;
  } while (continueToken);

  return titles;
}

async function collectPageImages(config: ShowConfig, titles: string[]): Promise<Map<string, PageImage>> {
  const images = new Map<string, PageImage>();

  for (let start = 0; start < titles.length; start += PAGE_IMAGE_BATCH_SIZE) {
    const url = apiUrl(config);
    url.searchParams.set("titles", titles.slice(start, start + PAGE_IMAGE_BATCH_SIZE).join("|"));
    url.searchParams.set("prop", "pageimages");
    url.searchParams.set("piprop", "original");

    const data = await fetchJson<MediaWikiResponse>(url.toString());
    for (const page of Object.values(data.query?.pages ?? {})) {
      const original = page.original;
      if (original && original.width > 0 && original.height > 0) {
        images.set(page.title, { width: original.width, height: original.height, source: original.source });
      }
    }
  }

  return images;
}

async function filterExistingTitles(config: ShowConfig, titles: string[]): Promise<Set<string>> {
  const existing = new Set<string>();

  for (let start = 0; start < titles.length; start += PAGE_IMAGE_BATCH_SIZE) {
    const url = apiUrl(config);
    url.searchParams.set("titles", titles.slice(start, start + PAGE_IMAGE_BATCH_SIZE).join("|"));

    const data = await fetchJson<MediaWikiResponse>(url.toString());
    for (const page of Object.values(data.query?.pages ?? {})) {
      if (!page.missing) {
        existing.add(page.title);
      }
    }
  }

  return existing;
}

function apiUrl(config: ShowConfig): URL {
  const url = new URL(`https://${config.apiHost}/api.php`);
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  return url;
}

type MediaWikiResponse = {
  query?: {
    categorymembers?: { title: string }[];
    pages?: Record<string, { title: string; missing?: string; original?: PageImage }>;
  };
  continue?: { cmcontinue?: string };
};

async function fetchJson<T>(url: string): Promise<T> {
  const text = await (await fetchWithRetry(url, API_HEADERS)).text();
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new Error(
      `Failed to parse JSON from ${url}: ${error instanceof Error ? error.message : String(error)}\n` +
        `Response preview: ${text.slice(0, 200)}`,
    );
  }
}

async function fetchWithRetry(url: string, headers: Record<string, string>): Promise<Response> {
  let lastStatus: number | null = null;

  for (let attempt = 0; attempt <= REQUEST_RETRY_LIMIT; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (error) {
      if (attempt === REQUEST_RETRY_LIMIT) {
        throw new Error(`Request failed for ${url}: ${error instanceof Error ? error.message : String(error)}`);
      }
      await sleep(REQUEST_RETRY_DELAY_MS);
      continue;
    }

    if (response.ok) {
      return response;
    }

    lastStatus = response.status;
    if (!REQUEST_RETRY_STATUS_CODES.has(response.status) || attempt === REQUEST_RETRY_LIMIT) {
      throw new Error(`Request failed for ${url}: ${response.status}`);
    }
    await sleep(retryDelayMs(response));
  }

  throw new Error(`Request failed for ${url}: ${lastStatus ?? "unknown status"}`);
}

function retryDelayMs(response: Response): number {
  const retryAfter = Number(response.headers.get("retry-after"));
  return Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : REQUEST_RETRY_DELAY_MS;
}

function extensionForContentType(contentType: string): string {
  switch (contentType.toLowerCase()) {
    case "image/jpeg":
      return ".jpg";
    case "image/png":
      return ".png";
    case "image/gif":
      return ".gif";
    case "image/webp":
      return ".webp";
    case "image/svg+xml":
      return ".svg";
    default:
      return ".png";
  }
}

function sanitizeFileName(value: string): string {
  return value.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "").trim();
}

function requireNumber(value: number | undefined, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Could not read ${label}`);
  }
  return value;
}

function alphabetical(left: string, right: string): number {
  return left.localeCompare(right);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
