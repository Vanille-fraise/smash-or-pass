import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const WORKDIR = "/Users/doud/Documents/Projects/Code/smash-or-pass";
const LOCAL_WORK_ROOT = path.join(WORKDIR, "local-work");
const OLD_TRENDINGS_ROOT = path.join(LOCAL_WORK_ROOT, "tredings");
const NEW_TRENDINGS_ROOT = path.join(
  LOCAL_WORK_ROOT,
  "gpt-5.4-high",
  "tredings",
);

const JSON_INDENT = 2;
const ROOT_NOTE =
  "Image files are downloaded from remote reference URLs at build time. Canonical source metadata is stored per item for review.";
const REQUEST_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
  accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
};

const CATEGORY_SHOWS = "Trending shows";
const CATEGORY_MEMES = "Trending memes / formats";

const UNCHOSEN_SOURCE = {
  url: "https://www.netflix.com/tudum/articles/unchosen-plot-cast-news",
  title: "Unchosen: Plot, Cast, Trailer and Release Date - Netflix Tudum",
};

const RUNNING_POINT_SOURCE = {
  url: "https://www.netflix.com/tudum/articles/running-point-cast-guide",
  title: "Running Point Cast Guide - Netflix Tudum",
};

const IF_WISHES_SOURCE = {
  url: "https://about.netflix.com/en/news/if-wishes-could-kill-premieres-on-april-24",
  title: "If Wishes Could Kill Premieres on April 24 - Netflix",
};

const THE_BOYS_SOURCE = {
  url: "https://editorial.rottentomatoes.com/article/everything-we-know-about-the-boys-season-5/",
  title: "Everything We Know About The Boys Season 5 - Rotten Tomatoes",
};

const EUPHORIA_SOURCE = {
  url: "https://www.radiotimes.com/tv/drama/euphoria-season-3-cast/",
  title: "Euphoria season 3 cast: confirmed and rumoured characters - Radio Times",
};

const DAREDEVIL_SOURCE = {
  url: "https://www.marvel.com/articles/tv-shows/daredevil-born-again-season-2-every-vigilante-character-posters",
  title:
    "Daredevil: Born Again Season 2 character posters - Marvel.com",
};

const INVINCIBLE_SOURCE = {
  url: "https://en.wikipedia.org/wiki/Invincible_(TV_series)",
  title: "Invincible (TV series) - Wikipedia",
};

const ABBOTT_SOURCE = {
  url: "https://en.wikipedia.org/wiki/List_of_Abbott_Elementary_characters",
  title: "List of Abbott Elementary characters - Wikipedia",
};

const NEIGHBORS_SOURCE = {
  url: "https://www.apple.com/tv-pr/originals/your-friends-and-neighbors/",
  title: "Your Friends & Neighbors - Apple TV+ press",
};

const MALCOLM_SOURCE = {
  url: "https://www.disneyplus.com/browse/entity-3ce925e9-e441-44af-8888-a655c9e88109",
  title:
    "Malcolm in the Middle: Life's Still Unfair - Disney+ / Hulu listing",
};

const REMEMBER_SOURCE = {
  url: "https://knowyourmeme.com/memes/remember-who-you-are",
  title: "Remember Who You Are - Know Your Meme",
};

const SAXOPHONES_SOURCE = {
  url: "https://knowyourmeme.com/memes/the-saxophones-are-getting-louder",
  title: "The Saxophones Are Getting Louder - Know Your Meme",
};

const HALLELUJAH_SOURCE = {
  url: "https://knowyourmeme.com/memes/everything-hallelujah",
  title: "Everything Hallelujah - Know Your Meme",
};

const PROCESS_SOURCE = {
  url: "https://knowyourmeme.com/memes/process-vs-results",
  title: "Process vs Results - Know Your Meme",
};

const LOVING_LIFE_SOURCE = {
  url: "https://knowyourmeme.com/memes/loving-life-again",
  title: "Loving Life Again - Know Your Meme",
};

const TOP_FIVE_HORROR_SOURCE = {
  url: "https://knowyourmeme.com/memes/my-top-five-horror-movies",
  title: "My Top Five Horror Movies - Know Your Meme",
};

const FRUIT_LOVE_ISLAND_SOURCE = {
  url: "https://www.forbes.com/sites/danidiplacido/2026/04/22/fruit-love-island-is-tiktoks-latest-absurd-ai-obsession/",
  title: "Fruit Love Island Is TikTok's Latest Absurd AI Obsession - Forbes",
};

const MISS_CONGENIALITY_SOURCE = {
  url: "https://knowyourmeme.com/memes/the-perfect-date-april-25th",
  title: "The Perfect Date / April 25th - Know Your Meme",
};

const MAY_SOURCE = {
  url: "https://knowyourmeme.com/memes/its-gonna-be-may",
  title: "It's Gonna Be May - Know Your Meme",
};

const AI_SLOPAGANDA_SOURCE = {
  url: "https://www.imedd.org/en/2026/03/26/ai-slopaganda-how-politics-got-lost-in-the-slop/",
  title: "AI Slopaganda: How politics got lost in the slop - iMEdD",
};

const REMEMBER_BOK_IMAGE = {
  fileName: "Bok Punchline.jpg",
  imageUrl: "https://i.kym-cdn.com/entries/icons/facebook/000/054/002/bok.jpg",
  sourcePage: REMEMBER_SOURCE.url,
  sourceTitle: REMEMBER_SOURCE.title,
};

const manifest = [
  {
    name: "Unchosen",
    slug: "unchosen",
    category: CATEGORY_SHOWS,
    notes:
      "Netflix cult-thriller list trimmed to the publicly named leads and the core community anchor discussed in early coverage and fan speculation.",
    defaultSource: UNCHOSEN_SOURCE,
    supportingSources: [
      UNCHOSEN_SOURCE,
      {
        url: "https://www.whats-on-netflix.com/news/unchosen-netflix-drama-thriller-series-first-look-at-cast-revealed/",
        title:
          "'Unchosen' Netflix Psychological Thriller Series: First Look at Cast Revealed - What's on Netflix",
      },
    ],
    items: [
      { from: "Asa Butterfield", name: "Adam" },
      { from: "Molly Windsor", name: "Rosie" },
      { from: "Fra Fee", name: "Sam" },
      { from: "Siobhan Finneran", name: "Mrs. Phillips" },
      { from: "Christopher Eccleston", name: "Mr. Phillips" },
      { from: "The Cult Compound", name: "The Community" },
    ],
  },
  {
    name: "Running Point",
    slug: "running-point",
    category: CATEGORY_SHOWS,
    notes:
      "Netflix basketball-comedy list centered on the Gordon family power structure, the most discussed supporting players, and the LA Waves.",
    defaultSource: RUNNING_POINT_SOURCE,
    supportingSources: [
      RUNNING_POINT_SOURCE,
      {
        url: "https://ew.com/running-point-cast-and-character-guide-11688378",
        title: "Running Point cast and character guide - Entertainment Weekly",
      },
    ],
    items: [
      { from: "Isla Gordon", name: "Isla Gordon" },
      { from: "Ali Lee", name: "Ali Lee" },
      { from: "Cam Gordon", name: "Cam Gordon" },
      { from: "Sandy Gordon", name: "Sandy Gordon" },
      { from: "Ness Gordon", name: "Ness Gordon" },
      { from: "Jackie Moreno", name: "Jackie Moreno" },
      { from: "Marcus Winfield", name: "Marcus Winfield" },
      { from: "The LA Waves", name: "The LA Waves" },
    ],
  },
  {
    name: "If Wishes Could Kill",
    slug: "if-wishes-could-kill",
    category: CATEGORY_SHOWS,
    notes:
      "Wish-app thriller list rebuilt around the publicly named Seorin High teens and the Girigo app instead of actor-only placeholders.",
    defaultSource: IF_WISHES_SOURCE,
    supportingSources: [
      IF_WISHES_SOURCE,
      {
        url: "https://www.whats-on-netflix.com/news/k-dramas/if-wishes-could-kill-ya-horror-k-drama-everything-we-know-so-far/",
        title:
          "'If Wishes Could Kill' YA Horror K-Drama: Everything We Know So Far - What's on Netflix",
      },
    ],
    items: [
      {
        from: "Jeon So-Young",
        name: "Yoo Se-ah",
        remoteImageUrl:
          "https://www.whats-on-netflix.com/wp-content/uploads/2025/03/jeon-so-young-wish-your-death-season-1-k-drama.jpg",
        imageSourceOverride: {
          url: "https://www.whats-on-netflix.com/news/k-dramas/if-wishes-could-kill-ya-horror-k-drama-everything-we-know-so-far/",
          title:
            "'If Wishes Could Kill' YA Horror K-Drama: Everything We Know So Far - What's on Netflix",
        },
      },
      {
        from: "Kang Mi-Na",
        name: "Lim Na-ri",
        remoteImageUrl:
          "https://www.whats-on-netflix.com/wp-content/uploads/2025/03/kang-mi-na-wish-your-death-season-1-k-drama.jpg",
        imageSourceOverride: {
          url: "https://www.whats-on-netflix.com/news/k-dramas/if-wishes-could-kill-ya-horror-k-drama-everything-we-know-so-far/",
          title:
            "'If Wishes Could Kill' YA Horror K-Drama: Everything We Know So Far - What's on Netflix",
        },
      },
      {
        from: "Baek Sun-Ho",
        name: "Kim Geon-woo",
        remoteImageUrl:
          "https://www.whats-on-netflix.com/wp-content/uploads/2025/03/baek-sun-ho-wish-your-death-season-1-k-drama.jpg",
        imageSourceOverride: {
          url: "https://www.whats-on-netflix.com/news/k-dramas/if-wishes-could-kill-ya-horror-k-drama-everything-we-know-so-far/",
          title:
            "'If Wishes Could Kill' YA Horror K-Drama: Everything We Know So Far - What's on Netflix",
        },
      },
      { from: "Hyeon Woo-Seok", name: "Kang Ha-joon" },
      {
        from: "Lee Hyo-Je",
        name: "Choi Hyeong-wook",
        remoteImageUrl:
          "https://www.whats-on-netflix.com/wp-content/uploads/2025/03/lee-hyo-je-wish-your-death-season-1-k-drama.jpg",
        imageSourceOverride: {
          url: "https://www.whats-on-netflix.com/news/k-dramas/if-wishes-could-kill-ya-horror-k-drama-everything-we-know-so-far/",
          title:
            "'If Wishes Could Kill' YA Horror K-Drama: Everything We Know So Far - What's on Netflix",
        },
      },
      { from: "The Girigo App", name: "Girigo" },
    ],
  },
  {
    name: "The Boys",
    slug: "the-boys",
    category: CATEGORY_SHOWS,
    notes:
      "Season-five chatter list focused on the characters and one corporate faction that dominate current fan threads and preview coverage.",
    defaultSource: THE_BOYS_SOURCE,
    supportingSources: [
      THE_BOYS_SOURCE,
      {
        url: "https://www.reddit.com/r/TheBoys/",
        title: "r/TheBoys - Reddit",
      },
    ],
    items: [
      { from: "Homelander", name: "Homelander" },
      { from: "Billy Butcher", name: "Billy Butcher" },
      { from: "Hughie Campbell", name: "Hughie Campbell" },
      { from: "Starlight", name: "Starlight" },
      { from: "A-Train", name: "A-Train" },
      { from: "The Deep", name: "The Deep" },
      { from: "Soldier Boy", name: "Soldier Boy" },
      { from: "Vought International", name: "Vought International" },
    ],
  },
  {
    name: "Euphoria",
    slug: "euphoria",
    category: CATEGORY_SHOWS,
    notes:
      "Season-three buzz list narrowed to the characters still driving HBO cast coverage, TikTok edits, and recurring Reddit threads.",
    defaultSource: EUPHORIA_SOURCE,
    supportingSources: [
      EUPHORIA_SOURCE,
      {
        url: "https://www.reddit.com/r/euphoria/",
        title: "r/euphoria - Reddit",
      },
    ],
    items: [
      { from: "Rue Bennett", name: "Rue Bennett" },
      { from: "Jules Vaughn", name: "Jules Vaughn" },
      { from: "Maddy Perez", name: "Maddy Perez" },
      { from: "Cassie Howard", name: "Cassie Howard" },
      { from: "Nate Jacobs", name: "Nate Jacobs" },
      { from: "Lexi Howard", name: "Lexi Howard" },
      { from: "Fezco", name: "Fezco" },
      { from: "East Highland", name: "East Highland" },
    ],
  },
  {
    name: "Daredevil: Born Again",
    slug: "daredevil-born-again",
    category: CATEGORY_SHOWS,
    notes:
      "Current Marvel discussion list built from the returning core cast plus the vigilantes and antagonists most visible in season-two coverage.",
    defaultSource: DAREDEVIL_SOURCE,
    supportingSources: [
      DAREDEVIL_SOURCE,
      {
        url: "https://www.reddit.com/r/Daredevil/",
        title: "r/Daredevil - Reddit",
      },
    ],
    items: [
      { from: "Matt Murdock", name: "Matt Murdock" },
      { from: "Wilson Fisk", name: "Wilson Fisk" },
      { from: "Karen Page", name: "Karen Page" },
      { from: "Foggy Nelson", name: "Foggy Nelson" },
      { from: "Bullseye", name: "Bullseye" },
      { from: "Frank Castle", name: "Frank Castle" },
      { from: "White Tiger", name: "White Tiger" },
      { from: "Muse", name: "Muse" },
    ],
  },
  {
    name: "Invincible",
    slug: "invincible",
    category: CATEGORY_SHOWS,
    notes:
      "Watch-thread list centered on the characters and one empire-level faction that keep resurfacing in current Invincible discussion.",
    defaultSource: INVINCIBLE_SOURCE,
    supportingSources: [
      INVINCIBLE_SOURCE,
      {
        url: "https://www.reddit.com/r/Invincible/",
        title: "r/Invincible - Reddit",
      },
    ],
    items: [
      { from: "Invincible", name: "Mark Grayson" },
      { from: "Omni-Man", name: "Omni-Man" },
      { from: "Atom Eve", name: "Atom Eve" },
      { from: "Allen the Alien", name: "Allen the Alien" },
      { from: "Cecil Stedman", name: "Cecil Stedman" },
      { from: "Robot", name: "Robot" },
      { from: "Battle Beast", name: "Battle Beast" },
      { from: "The Viltrumites", name: "Viltrumites" },
    ],
  },
  {
    name: "Abbott Elementary",
    slug: "abbott-elementary",
    category: CATEGORY_SHOWS,
    notes:
      "School sitcom list kept to the staff core and the school itself, which remain the center of season-five social chatter.",
    defaultSource: ABBOTT_SOURCE,
    supportingSources: [
      ABBOTT_SOURCE,
      {
        url: "https://www.reddit.com/r/AbbottElementary/",
        title: "r/AbbottElementary - Reddit",
      },
    ],
    items: [
      { from: "Janine Teagues", name: "Janine Teagues" },
      { from: "Gregory Eddie", name: "Gregory Eddie" },
      { from: "Ava Coleman", name: "Ava Coleman" },
      { from: "Barbara Howard", name: "Barbara Howard" },
      { from: "Melissa Schemmenti", name: "Melissa Schemmenti" },
      { from: "Jacob Hill", name: "Jacob Hill" },
      { from: "Mr. Johnson", name: "Mr. Johnson" },
      { from: "Abbott Elementary", name: "Abbott Elementary" },
    ],
  },
  {
    name: "Your Friends & Neighbors",
    slug: "your-friends-and-neighbors",
    category: CATEGORY_SHOWS,
    notes:
      "Apple TV+ suburb-crime list rebuilt around the named leads and the Westmont setting instead of vague hook phrases.",
    defaultSource: NEIGHBORS_SOURCE,
    supportingSources: [
      NEIGHBORS_SOURCE,
      {
        url: "https://www.soapcentral.com/entertainment/cast-of-your-friends-and-neighbors",
        title:
          "Cast of Your Friends and Neighbors: full list of actors and characters - SoapCentral",
      },
    ],
    items: [
      { from: "Coop", name: "Andrew Cooper" },
      { from: "Mel", name: "Mel Cooper" },
      { from: "Sam", name: "Sam Levitt" },
      { from: "Elena", name: "Elena Benavides" },
      { from: "Nick", name: "Nick Brandes" },
      { from: "The Westmont Village", name: "Westmont Village" },
    ],
  },
  {
    name: "Malcolm in the Middle: Life's Still Unfair",
    slug: "malcolm-in-the-middle-lifes-still-unfair",
    category: CATEGORY_SHOWS,
    notes:
      "Revival list focused on the returning family core, Stevie, and the family-chaos anchor driving most reunion coverage.",
    defaultSource: MALCOLM_SOURCE,
    supportingSources: [
      MALCOLM_SOURCE,
      {
        url: "https://www.primetimer.com/features/malcolm-in-the-middle-life-s-still-unfair-release-date-cast-characters-where-to-watch-and-more",
        title:
          "Malcolm in the Middle: Life's Still Unfair release date, cast, characters and more - Primetimer",
      },
    ],
    items: [
      { from: "Malcolm", name: "Malcolm" },
      { from: "Lois", name: "Lois" },
      { from: "Hal", name: "Hal" },
      { from: "Francis", name: "Francis" },
      { from: "Reese", name: "Reese" },
      { from: "Dewey", name: "Dewey" },
      { from: "Stevie Kenarban", name: "Stevie Kenarban" },
      { from: "The Family Chaos", name: "Family Chaos" },
    ],
  },
  {
    name: "Remember who you are",
    slug: "remember-who-you-are",
    category: CATEGORY_MEMES,
    notes:
      "Canonical format-beat list for the TikTok animal-identity trend: present self, ancestor reveal, Mufasa cue, and the chicken 'bok' payoff.",
    defaultSource: REMEMBER_SOURCE,
    supportingSources: [
      REMEMBER_SOURCE,
      {
        url: "https://www.tiktok.com/tag/rememberwhoyouare",
        title: "#rememberwhoyouare - TikTok",
      },
    ],
    items: [
      { from: "Childhood Photo", name: "Modern Animal" },
      { from: "Identity Crisis Cut", name: "Prehistoric Ancestor" },
      { from: "Old Username", name: "Loss Caption" },
      { from: "Lion King Callback", name: "Mufasa Voiceover" },
      { from: "Main Character Walk", name: "Skyward Stare" },
      {
        name: "Bok Punchline",
        download: REMEMBER_BOK_IMAGE,
      },
    ],
  },
  {
    name: "The saxophones are getting louder",
    slug: "the-saxophones-are-getting-louder",
    category: CATEGORY_MEMES,
    notes:
      "Ominous TikTok format list built from the recurring escalation beats that make the saxophone payoff recognizable.",
    defaultSource: SAXOPHONES_SOURCE,
    supportingSources: [
      SAXOPHONES_SOURCE,
      {
        url: "https://www.tiktok.com/tag/thesaxophonesaregettinglouder",
        title: "#thesaxophonesaregettinglouder - TikTok",
      },
    ],
    items: [
      { from: "Distant Saxophone", name: "Distant Saxophone" },
      { from: "Louder Saxophones", name: "Louder Saxophones" },
      { from: "Impending Doom Zoom", name: "Impending Doom Zoom" },
      { from: "Sudden Realization", name: "Sudden Realization" },
      { from: "Final Freeze Frame", name: "Final Freeze Frame" },
      { from: "The Suspicious Hallway", name: "Suspicious Hallway" },
    ],
  },
  {
    name: "Everything Hallelujah",
    slug: "everything-hallelujah",
    category: CATEGORY_MEMES,
    notes:
      "Gratitude-joke format list focused on the small-win beats and caption style people keep repeating in Reels and TikTok posts.",
    defaultSource: HALLELUJAH_SOURCE,
    supportingSources: [
      HALLELUJAH_SOURCE,
      {
        url: "https://www.instagram.com/explore/tags/everythinghallelujah/",
        title: "#everythinghallelujah - Instagram",
      },
    ],
    items: [
      { from: "Hallelujah Caption", name: "Hallelujah Caption" },
      { from: "Tiny Win", name: "Tiny Win" },
      { from: "Unexpected Refund", name: "Unexpected Refund" },
      { from: "Blessed Checkout Total", name: "Blessed Checkout Total" },
      { from: "Found Parking Spot", name: "Found Parking Spot" },
      { from: "Overdramatic Gratitude", name: "Overdramatic Gratitude" },
    ],
  },
  {
    name: "Process vs Results",
    slug: "process-vs-results",
    category: CATEGORY_MEMES,
    notes:
      "Messy-setup to polished-payoff format list using the recurring frame slots most creators follow in the trend.",
    defaultSource: PROCESS_SOURCE,
    supportingSources: [
      PROCESS_SOURCE,
      {
        url: "https://www.tiktok.com/tag/processvsresults",
        title: "#processvsresults - TikTok",
      },
    ],
    items: [
      { from: "Before Frame", name: "Before Frame" },
      { from: "The Process Shot", name: "Process Shot" },
      { from: "Halfway Panic", name: "Halfway Panic" },
      { from: "Chaotic Workspace", name: "Chaotic Workspace" },
      { from: "After Frame", name: "After Frame" },
      { from: "Final Reveal", name: "Final Reveal" },
      { from: "Polished Payoff", name: "Polished Payoff" },
    ],
  },
  {
    name: "Loving life again",
    slug: "loving-life-again",
    category: CATEGORY_MEMES,
    notes:
      "Soft-reset audio trend list built from the glow-up and reset beats creators reuse around the 'loving life again' audio.",
    defaultSource: LOVING_LIFE_SOURCE,
    supportingSources: [
      LOVING_LIFE_SOURCE,
      {
        url: "https://www.tiktok.com/tag/lovinglifeagain",
        title: "#lovinglifeagain - TikTok",
      },
    ],
    items: [
      { from: "New Haircut", name: "New Haircut" },
      { from: "Clean Room Reset", name: "Clean Room Reset" },
      { from: "Solo Coffee Walk", name: "Solo Coffee Walk" },
      { from: "Morning Sunlight", name: "Morning Sunlight" },
      { from: "Soft Launch Smile", name: "Soft Launch Smile" },
      { from: "Life Is Back Montage", name: "Life Is Back Montage" },
    ],
  },
  {
    name: "My top five horror movies",
    slug: "my-top-five-horror-movies",
    category: CATEGORY_MEMES,
    notes:
      "Ranking-format list that keeps the slot structure itself as the reusable meme: five picks, honorable mention, and controversy bait.",
    defaultSource: TOP_FIVE_HORROR_SOURCE,
    supportingSources: [
      TOP_FIVE_HORROR_SOURCE,
      {
        url: "https://www.tiktok.com/tag/mytopfivehorrormovies",
        title: "#mytopfivehorrormovies - TikTok",
      },
    ],
    items: [
      { from: "Number Five Pick", name: "Number Five Pick" },
      { from: "Number Four Pick", name: "Number Four Pick" },
      { from: "Number Three Pick", name: "Number Three Pick" },
      { from: "Number Two Pick", name: "Number Two Pick" },
      { from: "Number One Pick", name: "Number One Pick" },
      { from: "Honorable Mention", name: "Honorable Mention" },
      { from: "Controversial Ranking", name: "Controversial Ranking" },
    ],
  },
  {
    name: "Fruit Love Island",
    slug: "fruit-love-island",
    category: CATEGORY_MEMES,
    notes:
      "Absurdist dating-show trend list built from the recurring contestant and villa roles that define the format, not one-off jokes.",
    defaultSource: FRUIT_LOVE_ISLAND_SOURCE,
    supportingSources: [
      FRUIT_LOVE_ISLAND_SOURCE,
      {
        url: "https://www.tiktok.com/tag/fruitloveisland",
        title: "#fruitloveisland - TikTok",
      },
    ],
    items: [
      { from: "Strawberry Bombshell", name: "Strawberry Bombshell" },
      { from: "Banana Bachelor", name: "Banana Bachelor" },
      { from: "Mango Recoupling", name: "Mango Recoupling" },
      { from: "Pineapple Confessional", name: "Pineapple Confessional" },
      { from: "Kiwi Text Alert", name: "Kiwi Text Alert" },
      { from: "Grape Drama", name: "Grape Drama" },
      { from: "Watermelon Villa", name: "Watermelon Villa" },
    ],
  },
  {
    name: 'Miss Congeniality "perfect date"',
    slug: "miss-congeniality-perfect-date",
    category: CATEGORY_MEMES,
    notes:
      "Annual April 25 revival list built from the exact quote and the recurring props people reuse every year.",
    defaultSource: MISS_CONGENIALITY_SOURCE,
    supportingSources: [
      MISS_CONGENIALITY_SOURCE,
      {
        url: "https://www.instagram.com/explore/tags/april25th/",
        title: "#april25th - Instagram",
      },
    ],
    items: [
      { from: "Cheryl Frasier", name: "Cheryl Frasier" },
      { from: "April 25th", name: "April 25" },
      { from: "Light Jacket", name: "Light Jacket" },
      { from: "The Perfect Date", name: "Perfect Date" },
      { from: "Pageant Answer", name: "Pageant Answer" },
      { from: "Calendar Reminder", name: "Calendar Reminder" },
    ],
  },
  {
    name: "It's Gonna Be May",
    slug: "its-gonna-be-may",
    category: CATEGORY_MEMES,
    notes:
      "Annual NSYNC meme list built from the caption, countdown, and Justin Timberlake still that recur every year on April 30 and May 1.",
    defaultSource: MAY_SOURCE,
    supportingSources: [
      MAY_SOURCE,
      {
        url: "https://www.instagram.com/explore/tags/itsgonnabemay/",
        title: "#itsgonnabemay - Instagram",
      },
    ],
    items: [
      {
        from: "Justin Timberlake Ramen Hair",
        name: "Justin Timberlake Ramen Hair",
      },
      {
        from: "It’s Gonna Be May Caption",
        name: "It's Gonna Be May Caption",
      },
      { from: "NSYNC Callback", name: "NSYNC Callback" },
      { from: "April 30 Countdown", name: "April 30 Countdown" },
      { from: "May Calendar Flip", name: "May Calendar Flip" },
      { from: "Boy Band Pose", name: "Boy Band Pose" },
    ],
  },
  {
    name: "AI slopaganda / institutional shitposting",
    slug: "ai-slopaganda-institutional-shitposting",
    category: CATEGORY_MEMES,
    notes:
      "AI political-shitpost format list built from the repeatable visual tropes institutions and meme pages keep reusing, without one-off joke captions.",
    defaultSource: AI_SLOPAGANDA_SOURCE,
    supportingSources: [
      AI_SLOPAGANDA_SOURCE,
      {
        url: "https://www.axios.com/2026/04/18/ai-slop-political-memes-campaigns",
        title: "AI slop political memes and campaign posting - Axios",
      },
    ],
    items: [
      { from: "Synthetic Eagle", name: "Synthetic Eagle" },
      { from: "Overcooked Flag Graphic", name: "Overcooked Flag Graphic" },
      { from: "Institutional Meme Account", name: "Institutional Meme Account" },
      { from: "Fake Inspirational Poster", name: "Fake Inspirational Poster" },
      { from: "Patriotic Stock Photo Hands", name: "Patriotic Stock Photo Hands" },
      { from: "Uncanny Campaign Mascot", name: "Uncanny Campaign Mascot" },
      { from: "Policy Goblin", name: "Hyperreal Savior Poster" },
    ],
  },
];

async function readJson(filePath) {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw);
}

async function writeJson(filePath, value) {
  const content = `${JSON.stringify(value, null, JSON_INDENT)}\n`;
  await writeFile(filePath, content, "utf8");
}

function getExtension(fileName) {
  return path.extname(fileName);
}

function makeFileName(name, ext) {
  return `${name}${ext}`;
}

function buildImageSourceMetadata(oldItem) {
  return {
    imageSourcePage: oldItem.sourcePage,
    imageSourceTitle: oldItem.sourceTitle,
  };
}

function buildOverrideImageSourceMetadata(itemConfig, oldItem) {
  if (itemConfig.imageSourceOverride) {
    return {
      imageSourcePage: itemConfig.imageSourceOverride.url,
      imageSourceTitle: itemConfig.imageSourceOverride.title,
    };
  }

  return buildImageSourceMetadata(oldItem);
}

async function ensureDirectory(dirPath) {
  await mkdir(dirPath, { recursive: true });
}

async function downloadToFile(url, destinationPath) {
  const response = await fetch(url, {
    headers: REQUEST_HEADERS,
    redirect: "follow",
  });
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(destinationPath, buffer);
}

async function downloadWithFallback(urls, destinationPath) {
  let lastError;

  for (const url of urls) {
    if (!url) {
      continue;
    }

    try {
      await downloadToFile(url, destinationPath);
      return url;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error(`No downloadable image URL for ${destinationPath}`);
}

async function buildList(listConfig) {
  const oldListPath = path.join(OLD_TRENDINGS_ROOT, listConfig.slug, "source.json");
  const oldList = await readJson(oldListPath);
  const oldItemMap = new Map(oldList.items.map((item) => [item.name, item]));
  const destinationDir = path.join(NEW_TRENDINGS_ROOT, listConfig.slug);

  await ensureDirectory(destinationDir);

  const items = [];

  for (const itemConfig of listConfig.items) {
    if (itemConfig.download) {
      const destinationPath = path.join(destinationDir, itemConfig.download.fileName);
      await downloadToFile(itemConfig.download.imageUrl, destinationPath);

      items.push({
        name: itemConfig.name,
        fileName: itemConfig.download.fileName,
        imageUrl: itemConfig.download.imageUrl,
        sourcePage: itemConfig.download.sourcePage,
        sourceTitle: itemConfig.download.sourceTitle,
      });
      continue;
    }

    const oldItem = oldItemMap.get(itemConfig.from);

    if (!oldItem) {
      throw new Error(
        `Could not find source item "${itemConfig.from}" in ${listConfig.slug}`,
      );
    }

    const fileExtension = getExtension(oldItem.fileName);
    const fileName = makeFileName(itemConfig.name, fileExtension);
    const destinationFilePath = path.join(destinationDir, fileName);
    const imageUrl = await downloadWithFallback(
      [itemConfig.remoteImageUrl, oldItem.imageUrl, oldItem.thumbnailUrl],
      destinationFilePath,
    );

    items.push({
      name: itemConfig.name,
      fileName,
      imageUrl,
      sourcePage: listConfig.defaultSource.url,
      sourceTitle: listConfig.defaultSource.title,
      ...buildOverrideImageSourceMetadata(itemConfig, oldItem),
    });
  }

  const listPayload = {
    name: listConfig.name,
    slug: listConfig.slug,
    category: listConfig.category,
    notes: listConfig.notes,
    supportingSources: listConfig.supportingSources,
    itemCount: items.length,
    items,
  };

  await writeJson(path.join(destinationDir, "source.json"), listPayload);
  return listPayload;
}

async function main() {
  await rm(NEW_TRENDINGS_ROOT, { recursive: true, force: true });
  await ensureDirectory(NEW_TRENDINGS_ROOT);

  const builtLists = [];

  for (const listConfig of manifest) {
    const builtList = await buildList(listConfig);
    builtLists.push(builtList);
  }

  const rootPayload = {
    generatedAt: new Date().toISOString(),
    root: "local-work/gpt-5.4-high/tredings",
    note: ROOT_NOTE,
    listCount: builtLists.length,
    lists: builtLists,
  };

  await writeJson(path.join(NEW_TRENDINGS_ROOT, "trending-lists.json"), rootPayload);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
