import { runHandSubjectImport } from "./lib/import-hand-subjects-to-db";

const HAND_SUBJECT_LIST_SLUGS = [
  "americana-roadtrip-albums",
  "best-asian-pastries",
  "best-french-pastries",
  "best-houses-in-europe",
  "best-houses-in-usa",
  "best-italian-pastries",
  "best-pastries-in-the-world",
  "best-usa-pastries",
  "british-and-irish-stadium-icons",
  "culinary-weirdest-specialities",
  "global-group-icons",
  "guitar-gods-and-arena-monsters",
  "millennial-rnb-and-pop-crossover",
  "miss-france-2017",
  "miss-france-2018",
  "miss-france-2019",
  "miss-france-2020",
  "miss-france-2021",
  "miss-france-2022",
  "miss-france-2023",
  "miss-france-2024",
  "miss-france-2025",
  "miss-universe-2025",
  "miss-usa-2015",
  "miss-usa-2016",
  "miss-usa-2017",
  "miss-usa-2018",
  "miss-usa-2019",
  "miss-usa-2020",
  "miss-usa-2021",
  "miss-usa-2022",
  "miss-usa-2023",
  "miss-usa-2024",
  "miss-usa-2025",
  "most-expensive-houses-in-the-world",
  "most-famous-actors-in-the-world",
  "most-famous-female-actresses-in-the-world",
  "most-famous-french-actors",
  "most-famous-male-actors-in-the-world",
  "rap-blockbusters-and-night-drives",
  "richest-people-in-the-world",
  "winter-pop-and-holiday-albums",
  "women-who-owned-modern-pop",
] as const;

async function main(): Promise<void> {
  await runHandSubjectImport({
    folderNames: [...HAND_SUBJECT_LIST_SLUGS],
    publicFolderNames: [...HAND_SUBJECT_LIST_SLUGS],
  });
}

main().catch((error) => {
  console.error("[hand-subjects:add] Failed:", error);
  process.exit(1);
});
