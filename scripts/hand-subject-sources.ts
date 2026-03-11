export type ParserId =
  | "journal-des-femmes"
  | "pageant-update-profiles"
  | "tpmum-2025"
  | "love-amp-gallery"
  | "the-famous-people-category"
  | "the-famous-people-list"
  | "voila-chef-pastries"
  | "desserts-hive-pastries"
  | "mashed-pastries"
  | "webstaurant-french-pastries"
  | "world-travel-connector-pastries"
  | "icon-polls-rich-list";

export type HandSubjectSource = {
  slug: string;
  label: string;
  parser: ParserId;
  sourceUrl: string;
  minimumItemCount: number;
};

const MISS_FRANCE_SOURCES: HandSubjectSource[] = [
  {
    slug: "miss-france-2015",
    label: "Miss France 2015",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/magazine/1194629-miss-france-2015-decouvrez-les-33-candidates/",
    minimumItemCount: 30,
  },
  {
    slug: "miss-france-2016",
    label: "Miss France 2016",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/magazine/1440354-miss-france-2016-candidates/",
    minimumItemCount: 30,
  },
  {
    slug: "miss-france-2017",
    label: "Miss France 2017",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/actus/1713186-miss-france-30-candidates-photos/",
    minimumItemCount: 30,
  },
  {
    slug: "miss-france-2018",
    label: "Miss France 2018",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/evenements/1961759-miss-france-2018-candidates-photos/",
    minimumItemCount: 30,
  },
  {
    slug: "miss-france-2019",
    label: "Miss France 2019",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/evenements/2416698-miss-france-2019-candidates/",
    minimumItemCount: 30,
  },
  {
    slug: "miss-france-2020",
    label: "Miss France 2020",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/magazine/2585772-candidates-miss-france-2020/",
    minimumItemCount: 30,
  },
  {
    slug: "miss-france-2021",
    label: "Miss France 2021",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/magazine/2679403-photos-officielles-candidates-miss-france-2021/",
    minimumItemCount: 29,
  },
  {
    slug: "miss-france-2022",
    label: "Miss France 2022",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/magazine/2758981-29-candidates-miss-france-2022-photos-officielles/",
    minimumItemCount: 29,
  },
  {
    slug: "miss-france-2023",
    label: "Miss France 2023",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/actus/2858139-miss-france-2023-qui-sont-les-candidates-photos/",
    minimumItemCount: 30,
  },
  {
    slug: "miss-france-2024",
    label: "Miss France 2024",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/evenements/3146418-photos-officielles-des-candidates-miss-france-2024-en-maillot-de-bain/",
    minimumItemCount: 30,
  },
  {
    slug: "miss-france-2025",
    label: "Miss France 2025",
    parser: "journal-des-femmes",
    sourceUrl:
      "https://www.journaldesfemmes.fr/people/evenements/3207688-candidates-miss-france-2025-photos-maillot-de-bain/",
    minimumItemCount: 30,
  },
];

const MISS_USA_SOURCES: HandSubjectSource[] = Array.from(
  { length: 11 },
  (_, index) => {
    const year = 2015 + index;

    return {
      slug: `miss-usa-${year}`,
      label: `Miss USA ${year}`,
      parser: "pageant-update-profiles",
      sourceUrl: `https://www.pageantupdate.info/coverage/miss-usa-${year}/profiles/`,
      minimumItemCount: 50,
    };
  },
);

export const HAND_SUBJECT_SOURCES: HandSubjectSource[] = [
  ...MISS_FRANCE_SOURCES,
  {
    slug: "miss-universe-2025",
    label: "Miss Universe 2025",
    parser: "tpmum-2025",
    sourceUrl: "https://tpmum.com/2025.html",
    minimumItemCount: 50,
  },
  ...MISS_USA_SOURCES,
  {
    slug: "best-houses-in-europe",
    label: "Best houses in Europe",
    parser: "love-amp-gallery",
    sourceUrl:
      "https://www.loveproperty.com/galleries/amp/351433/step-inside-europes-most-expensive-homes",
    minimumItemCount: 8,
  },
  {
    slug: "best-houses-in-usa",
    label: "Best houses in USA",
    parser: "love-amp-gallery",
    sourceUrl:
      "https://www.loveproperty.com/galleries/amp/75608/9-of-the-most-expensive-homes-in-america",
    minimumItemCount: 7,
  },
  {
    slug: "most-expensive-houses-in-the-world",
    label: "Most expensive houses in the world",
    parser: "love-amp-gallery",
    sourceUrl:
      "https://www.loveproperty.com/galleries/amp/92846/the-most-expensive-homes-for-sale-on-the-planet",
    minimumItemCount: 8,
  },
  {
    slug: "best-pastries-in-the-world",
    label: "Best pastry in the world",
    parser: "voila-chef-pastries",
    sourceUrl: "https://voilachef.com/en/blogs/top-10-world-pastries",
    minimumItemCount: 10,
  },
  {
    slug: "best-asian-pastries",
    label: "Best ASIAN pastry",
    parser: "desserts-hive-pastries",
    sourceUrl: "https://dessertshive.com/asian-pastries/",
    minimumItemCount: 10,
  },
  {
    slug: "best-usa-pastries",
    label: "Best USA pastry",
    parser: "mashed-pastries",
    sourceUrl: "https://www.mashed.com/831624/the-absolute-best-pastries-in-the-us/",
    minimumItemCount: 10,
  },
  {
    slug: "best-italian-pastries",
    label: "Best Italian pastry",
    parser: "world-travel-connector-pastries",
    sourceUrl: "https://www.worldtravelconnector.com/best-italian-pastries/",
    minimumItemCount: 10,
  },
  {
    slug: "best-french-pastries",
    label: "Best French pastry",
    parser: "webstaurant-french-pastries",
    sourceUrl:
      "https://www.webstaurantstore.com/blog/3972/french-pastries.html",
    minimumItemCount: 10,
  },
  {
    slug: "most-famous-french-actors",
    label: "Most famous Fench actors",
    parser: "the-famous-people-category",
    sourceUrl: "https://www.thefamouspeople.com/french-actors.php",
    minimumItemCount: 20,
  },
  {
    slug: "most-famous-actors-in-the-world",
    label: "Most famous ators in the world",
    parser: "the-famous-people-category",
    sourceUrl: "https://www.thefamouspeople.com/film-theater-personalities.php",
    minimumItemCount: 20,
  },
  {
    slug: "most-famous-female-actresses-in-the-world",
    label: "Most famous female actress in the world",
    parser: "the-famous-people-list",
    sourceUrl:
      "https://lists.thefamouspeople.com/who-is-the-most-famous-actress-in-the-world-right-now.php",
    minimumItemCount: 5,
  },
  {
    slug: "most-famous-male-actors-in-the-world",
    label: "Most famous male actors in the world",
    parser: "the-famous-people-category",
    sourceUrl: "https://www.thefamouspeople.com/actors.php",
    minimumItemCount: 20,
  },
  {
    slug: "richest-people-in-the-world",
    label: "Richest person in the owrld",
    parser: "icon-polls-rich-list",
    sourceUrl:
      "https://iconpolls.com/public/blogs/top-10-richest-people-in-the-world-2026",
    minimumItemCount: 10,
  },
  {
    slug: "culinary-weirdest-specialities",
    label: "Culinary weirdest specialities",
    parser: "love-amp-gallery",
    sourceUrl:
      "https://www.lovefood.com/galleries/amp/202540/ranked-the-worlds-weirdestlooking-foods-that-taste-fantastic",
    minimumItemCount: 10,
  },
];
