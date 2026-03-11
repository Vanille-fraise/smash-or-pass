import * as fs from "node:fs/promises";
import path from "node:path";

type MusicItem = {
  sourcePath: string;
};

type MusicList = {
  label: string;
  slug: string;
  items: MusicItem[];
};

type MusicManifestItem = {
  fileName: string;
  name: string;
  originalPath: string;
};

type MusicManifest = {
  itemCount: number;
  items: MusicManifestItem[];
  label: string;
  sourceType: "local-music-copy";
  sourceRoot: string;
};

const HAND_SUBJECTS_DIR = path.join(
  process.cwd(),
  "local-work",
  "data-prep",
  "hand-subjects",
);
const MUSIC_DIR = path.join(process.cwd(), "local-work", "data-prep", "music");

const MUSIC_LISTS: MusicList[] = [
  {
    slug: "women-who-owned-modern-pop",
    label: "Women Who Owned Modern Pop",
    items: [
      { sourcePath: "Taylor Swift/Lover.jpg" },
      { sourcePath: "Billie Eilish/HIT ME HARD AND SOFT.jpg" },
      { sourcePath: "Dua Lipa/Dua Lipa (Deluxe).jpg" },
      { sourcePath: "Ariana Grande/thank u, next.jpg" },
      { sourcePath: "Beyoncé/I AM...SASHA FIERCE (Deluxe Version).jpg" },
      { sourcePath: "Lady Gaga/Chromatica.jpg" },
      { sourcePath: "Rihanna/Good Girl Gone Bad Reloaded.jpg" },
      { sourcePath: "Miley Cyrus/Something Beautiful.jpg" },
      { sourcePath: "Adele/30.jpg" },
      { sourcePath: "Britney Spears/In the Zone.jpg" },
      { sourcePath: "Katy Perry/PRISM (Deluxe Version).jpg" },
      { sourcePath: "Selena Gomez/Stars Dance (Bonus Track Version).jpg" },
      { sourcePath: "P!nk/Can't Take Me Home (Expanded Edition).jpg" },
      { sourcePath: "Madonna/Confessions on a Dance Floor.jpg" },
    ],
  },
  {
    slug: "guitar-gods-and-arena-monsters",
    label: "Guitar Gods and Arena Monsters",
    items: [
      { sourcePath: "ACDC/Back In Black.jpg" },
      { sourcePath: "Aerosmith/Toys In the Attic.jpg" },
      { sourcePath: "Bon Jovi/Slippery When Wet.jpg" },
      { sourcePath: "Led Zeppelin/Led Zeppelin IV (Remastered).jpg" },
      { sourcePath: "Metallica/Metallica (Remastered).jpg" },
      { sourcePath: "Nirvana/In Utero (20th Anniversary Edition).jpg" },
      { sourcePath: "Pearl Jam/Pearl Jam.jpg" },
      { sourcePath: "Green Day/¡Tré!.jpg" },
      { sourcePath: "Queen/A Night at the Opera.jpg" },
      { sourcePath: "Van Halen/1984.jpg" },
      { sourcePath: "Nickelback/All the Right Reasons.jpg" },
      { sourcePath: "Linkin Park/Meteora.jpg" },
    ],
  },
  {
    slug: "rap-blockbusters-and-night-drives",
    label: "Rap Blockbusters and Night Drives",
    items: [
      { sourcePath: "2Pac/All Eyez On Me.jpg" },
      { sourcePath: "50 Cent/Get Rich or Die Tryin' (Bonus Track Version).jpg" },
      { sourcePath: "Eminem/The Eminem Show.jpg" },
      { sourcePath: "Drake/Views.jpg" },
      { sourcePath: "Lil Wayne/Tha Carter III.jpg" },
      { sourcePath: "Jay-Z/The Blueprint.jpg" },
      { sourcePath: "Kanye West/808s & Heartbreak.jpg" },
      { sourcePath: "Kendrick Lamar/good kid, m.A.A.d city (Deluxe Version).jpg" },
      { sourcePath: "Snoop Dogg/R&G (Rhythm & Gangsta) - The Masterpiece.jpg" },
      { sourcePath: "The Notorious B.I.G./Ready To Die the Remaster.jpg" },
      { sourcePath: "Post Malone/Hollywood's Bleeding.jpg" },
    ],
  },
  {
    slug: "global-group-icons",
    label: "Global Group Icons",
    items: [
      { sourcePath: "ABBA/Arrival (Bonus Track Version).jpg" },
      { sourcePath: "Bee Gees/Spirits Having Flown.jpg" },
      { sourcePath: "Black Eyed Peas/TRANSLATION.jpg" },
      { sourcePath: "Boyz II Men/II.jpg" },
      { sourcePath: "Coldplay/Viva La Vida or Death and All His Friends.jpg" },
      { sourcePath: "Maroon 5/V (Deluxe).jpg" },
      { sourcePath: "One Direction/Midnight Memories (Deluxe Edition).jpg" },
      { sourcePath: "The Beatles/Abbey Road (Remastered).jpg" },
      { sourcePath: "The Rolling Stones/Sticky Fingers (2015 Remaster).jpg" },
      { sourcePath: "U2/The Joshua Tree.jpg" },
    ],
  },
  {
    slug: "winter-pop-and-holiday-albums",
    label: "Winter Pop and Holiday Albums",
    items: [
      { sourcePath: "Ariana Grande/Christmas & Chill - EP.jpg" },
      { sourcePath: "Backstreet Boys/A Very Backstreet Christmas.jpg" },
      { sourcePath: "Barbra Streisand/A Christmas Album (2024 Remaster).jpg" },
      { sourcePath: "Christina Aguilera/My Kind Of Christmas.jpg" },
      { sourcePath: "Elvis Presley/Elvis' Christmas Album.jpg" },
      { sourcePath: "Frank Sinatra/A Jolly Christmas from Frank Sinatra (50th Anniversary Edition).jpg" },
      { sourcePath: "George Strait/Merry Christmas Strait to You.jpg" },
      { sourcePath: "Kenny Rogers/Christmas In America.jpg" },
      { sourcePath: "Mariah Carey/Merry Christmas.jpg" },
      { sourcePath: "Whitney Houston/One Wish (The Holiday Album) [Deluxe Version].jpg" },
    ],
  },
  {
    slug: "british-and-irish-stadium-icons",
    label: "British and Irish Stadium Icons",
    items: [
      { sourcePath: "Adele/21.jpg" },
      { sourcePath: "Coldplay/Parachutes.jpg" },
      { sourcePath: "David Bowie/Hunky Dory (2015 Remaster).jpg" },
      { sourcePath: "Elton John/Goodbye Yellow Brick Road (2014 Remaster).jpg" },
      { sourcePath: "George Michael/Faith (2010 Remastered).jpg" },
      { sourcePath: "One Direction/FOUR (The Ultimate Edition).jpg" },
      { sourcePath: "Pink Floyd/The Wall.jpg" },
      { sourcePath: "Queen/A Night at the Opera.jpg" },
      { sourcePath: "The Beatles/Sgt. Pepper's Lonely Hearts Club Band (2017 Mix).jpg" },
      { sourcePath: "U2/Achtung Baby.jpg" },
    ],
  },
  {
    slug: "millennial-rnb-and-pop-crossover",
    label: "Millennial RnB and Pop Crossover",
    items: [
      { sourcePath: "Justin Timberlake/FutureSexLoveSounds (Deluxe Edition).jpg" },
      { sourcePath: "Britney Spears/Oops!...I Did It Again.jpg" },
      { sourcePath: "Christina Aguilera/Stripped.jpg" },
      { sourcePath: "Beyoncé/Dangerously in Love.jpg" },
      { sourcePath: "Usher/Confessions (Expanded Edition).jpg" },
      { sourcePath: "Jennifer Lopez/This Is Me...Then.jpg" },
      { sourcePath: "Alicia Keys/The Diary of Alicia Keys.jpg" },
      { sourcePath: "Bruno Mars/Unorthodox Jukebox.jpg" },
      { sourcePath: "Rihanna/Unapologetic (Deluxe Version).jpg" },
      { sourcePath: "Janet Jackson/janet. (Deluxe Edition).jpg" },
    ],
  },
  {
    slug: "americana-roadtrip-albums",
    label: "Americana Roadtrip Albums",
    items: [
      { sourcePath: "Bruce Springsteen/Born In the U.S.A..jpg" },
      { sourcePath: "Eagles/Hotel California.jpg" },
      { sourcePath: "George Strait/Strait Country.jpg" },
      { sourcePath: "Kenny Rogers/The Best of Kenny Rogers.jpg" },
      { sourcePath: "Shania Twain/Come On Over.jpg" },
      { sourcePath: "Taylor Swift/Taylor Swift (Bonus Track Version).jpg" },
      { sourcePath: "Tim McGraw/Everywhere.jpg" },
      { sourcePath: "Tom Petty/Full Moon Fever.jpg" },
    ],
  },
];

async function main(): Promise<void> {
  for (const list of MUSIC_LISTS) {
    const listDir = path.join(HAND_SUBJECTS_DIR, list.slug);
    const imageDir = path.join(listDir, "img");
    const manifestPath = path.join(listDir, "source.json");

    await fs.rm(listDir, { force: true, recursive: true });
    await fs.mkdir(imageDir, { recursive: true });

    const usedNames = new Set<string>();
    const manifestItems: MusicManifestItem[] = [];

    for (const item of list.items) {
      const sourceFile = path.join(MUSIC_DIR, item.sourcePath);
      const fileExtension = path.extname(item.sourcePath);
      const stem = path.basename(item.sourcePath, fileExtension);
      const artist = item.sourcePath.split(path.sep)[0];
      const targetName = ensureUniqueFileName(
        `${sanitizePathSegment(`${artist} - ${stem}`)}${fileExtension}`,
        usedNames,
      );

      await fs.copyFile(sourceFile, path.join(imageDir, targetName));

      manifestItems.push({
        fileName: targetName,
        name: `${artist} - ${stem}`,
        originalPath: sourceFile,
      });
    }

    const manifest: MusicManifest = {
      itemCount: manifestItems.length,
      items: manifestItems,
      label: list.label,
      sourceRoot: MUSIC_DIR,
      sourceType: "local-music-copy",
    };

    await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    console.log(`[music-hand-subjects] saved ${list.slug} (${manifestItems.length} items)`);
  }
}

function ensureUniqueFileName(fileName: string, usedNames: Set<string>): string {
  if (!usedNames.has(fileName)) {
    usedNames.add(fileName);
    return fileName;
  }

  const extension = path.extname(fileName);
  const base = fileName.slice(0, -extension.length);

  let index = 2;
  while (true) {
    const candidate = `${base} (${index})${extension}`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
    index += 1;
  }
}

function sanitizePathSegment(value: string): string {
  return value
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
