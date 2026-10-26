import { i18n, type Locale } from '@/i18n-config';
import { DAY_MS } from './config';
import type {
    DeckOpportunity,
    ResearchDeck,
    ResearchEvidence,
    ResearchReport,
    ResearchWindow,
    SeoBrief,
    SourceStatuses,
} from './types';

export function normalizeQuery(value: string): string {
    return value
        .normalize('NFKC')
        .toLocaleLowerCase()
        .replace(/[’']/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
}

const ALIASES: Record<string, string> = {
    pokemon: 'Pokémon',
    pokémon: 'Pokémon',
    lol: 'League of Legends',
    'league of legends': 'League of Legends',
    fnaf: "Five Nights at Freddy's",
    'five nights at freddys': "Five Nights at Freddy's",
};
const FORMAT =
    /\b(?:smash\s+(?:or|ou|o)\s+pass?[ae]?|(?:do|would)\s+you\s+smash|pego\s+ou\s+passo)\b/gi;
const GENERIC =
    /\b(?:game|games|quiz|online|en ligne|jeu|jeux|jogo|jogos|juego|juegos|characters|character|personnages|personajes|personagens|about|with|sur|avec|sobre|com|con|de|des|the)\b/gi;
const INFORMATIONAL =
    /\b(?:meaning|means|definition|significado|significa|tradução|traducao|traduction|traduccion|traducción|youtube|video|vidéo|markiplier|tutorial|how to|comment faire)\b/i;
const UNRELATED = /\b(?:smash bros|super smash|badminton|tennis|volleyball)\b/i;

export function queryTopic(query: string): {
    topic: string;
    intent: DeckOpportunity['intent'];
} {
    const normalized = normalizeQuery(query);
    const hasFormat = new RegExp(FORMAT.source, 'i').test(normalized);
    const topicKey = normalized
        .replace(FORMAT, ' ')
        .replace(GENERIC, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const intent =
        INFORMATIONAL.test(normalized) ||
        UNRELATED.test(normalized) ||
        !hasFormat
            ? 'informational'
            : topicKey
              ? 'deck'
              : 'general';
    const topic =
        ALIASES[topicKey] ??
        (topicKey
            ? topicKey[0].toUpperCase() + topicKey.slice(1)
            : 'General smash or pass');
    return { topic, intent };
}

function brief(topic: string, keyword: string, language: Locale): SeoBrief {
    const heading = `${topic} — Smash or Pass`;
    const copy = {
        en: {
            title: `${topic} Smash or Pass — Play Online`,
            description: `Play ${topic} smash or pass online. Make your picks and compare your choices with other players.`,
            focus: `Build a clearly scoped ${topic} deck that answers “${keyword}”, with accurate card names and a useful introduction.`,
        },
        fr: {
            title: `${topic} Smash or Pass — Jouer en ligne`,
            description: `Jouez au smash or pass ${topic} en ligne. Faites vos choix et comparez-les avec ceux des autres joueurs.`,
            focus: `Créer un deck ${topic} bien délimité pour « ${keyword} », avec des noms de cartes exacts et une introduction utile.`,
        },
        es: {
            title: `${topic} Smash or Pass — Juega online`,
            description: `Juega a smash or pass de ${topic} online. Elige tus favoritos y compara tus elecciones con otros jugadores.`,
            focus: `Crear un deck de ${topic} centrado en « ${keyword} », con nombres de cartas precisos y una introducción útil.`,
        },
        pt: {
            title: `${topic} Smash or Pass — Jogue online`,
            description: `Jogue smash or pass de ${topic} online. Faça suas escolhas e compare com as de outros jogadores.`,
            focus: `Criar um deck de ${topic} para « ${keyword} », com nomes de cartas corretos e uma introdução útil.`,
        },
    }[language];
    return { language, heading, ...copy };
}

export function buildResearchReport(
    evidence: ResearchEvidence[],
    decks: ResearchDeck[],
    window: ResearchWindow,
    sources: SourceStatuses,
    now = new Date(),
): ResearchReport {
    const cutoff = new Date(now.getTime() - window * DAY_MS)
        .toISOString()
        .slice(0, 10);
    const groups = new Map<
        string,
        {
            topic: string;
            intent: DeckOpportunity['intent'];
            rows: ResearchEvidence[];
        }
    >();
    const canonicalTopics = new Map<string, ReturnType<typeof queryTopic>>();
    for (const row of [...evidence]
        .filter((row) => row.source === 'google-ads')
        .sort((a, b) => a.collectedAt.localeCompare(b.collectedAt))) {
        for (const query of [row.query, ...(row.closeVariants ?? [])])
            canonicalTopics.set(normalizeQuery(query), queryTopic(row.query));
    }
    for (const row of evidence) {
        // A newly collected historical import is fresh evidence even when its measurement period is older.
        const observationDate =
            row.source === 'search-console'
                ? row.endDate
                : row.collectedAt.slice(0, 10);
        // Monthly Ads estimates have their own period and remain useful beyond a site-observation window.
        if (row.source !== 'google-ads' && observationDate < cutoff) continue;
        const original = queryTopic(row.query);
        const canonical = canonicalTopics.get(normalizeQuery(row.query));
        const { topic, intent } =
            canonical?.intent === original.intent ? canonical : original;
        const key = `${intent}:${normalizeQuery(topic)}`;
        const group = groups.get(key) ?? { topic, intent, rows: [] };
        group.rows.push(row);
        groups.set(key, group);
    }
    const opportunities: DeckOpportunity[] = [];
    for (const [id, { topic, intent, rows }] of groups) {
        const unique = [
            ...new Map(
                [...rows]
                    .sort((a, b) => a.collectedAt.localeCompare(b.collectedAt))
                    .map((row) => [
                        JSON.stringify([
                            row.source,
                            row.query,
                            row.language,
                            row.geography,
                            row.startDate,
                            row.endDate,
                            row.page ?? '',
                        ]),
                        row,
                    ]),
            ).values(),
        ];
        // Page-level impressions can overlap; only property/query rows contribute to totals.
        const observed = unique.filter(
            (row) => row.source === 'search-console' && !row.page,
        );
        const volumes = unique
            .filter((row) => row.volume != null)
            .sort(
                (a, b) =>
                    Number(b.geography.toLowerCase() === 'worldwide') -
                        Number(a.geography.toLowerCase() === 'worldwide') ||
                    b.endDate.localeCompare(a.endDate) ||
                    b.startDate.localeCompare(a.startDate) ||
                    Number(b.source === 'google-ads') -
                        Number(a.source === 'google-ads') ||
                    b.collectedAt.localeCompare(a.collectedAt) ||
                    b.volume!.min - a.volume!.min ||
                    a.query.localeCompare(b.query),
            );
        const keywordRows = [...unique].sort(
            (a, b) =>
                (b.volume?.min ?? -1) - (a.volume?.min ?? -1) ||
                (b.impressions ?? -1) - (a.impressions ?? -1) ||
                a.query.localeCompare(b.query),
        );
        const primaryKeyword = volumes[0]?.query ?? keywordRows[0].query;
        const topicKey = normalizeQuery(topic);
        const matches = decks.filter((deck) => {
            const name = normalizeQuery(deck.name);
            return (
                name === topicKey ||
                normalizeQuery(queryTopic(deck.name).topic) === topicKey ||
                Object.entries(ALIASES).some(
                    ([alias, canonical]) =>
                        normalizeQuery(canonical) === topicKey &&
                        name === alias,
                )
            );
        });
        // URLs support matches without inferring a query's language from the page's UI locale.
        for (const deck of decks)
            if (
                !matches.some((match) => match.id === deck.id) &&
                unique.some((row) => row.page?.split(/[/?#]/).includes(deck.id))
            )
                matches.push(deck);
        const impressions = observed.length
            ? observed.reduce((sum, row) => sum + (row.impressions ?? 0), 0)
            : null;
        const clicks = observed.length
            ? observed.reduce((sum, row) => sum + (row.clicks ?? 0), 0)
            : null;
        const languages = [...new Set(unique.map((row) => row.language))];
        const briefLanguages = languages.filter(
            (language): language is Locale => language !== 'shared',
        );
        opportunities.push({
            id,
            topic,
            primaryKeyword,
            keywords: [
                ...new Set(
                    unique.flatMap((row) => [
                        row.query,
                        ...(row.closeVariants ?? []),
                    ]),
                ),
            ].sort(),
            languages,
            group: volumes.length
                ? 'volume'
                : unique.some((row) => row.source === 'search-console')
                  ? 'observed'
                  : 'discovery',
            intent,
            matches,
            matchAmbiguous: matches.length > 1,
            volume: volumes[0]?.volume ?? null,
            volumeGeography: volumes[0]?.geography ?? null,
            ...(volumes[0]
                ? {
                      volumeSource: volumes[0].source,
                      volumeStartDate: volumes[0].startDate,
                      volumeEndDate: volumes[0].endDate,
                      volumeCollectedAt: volumes[0].collectedAt,
                  }
                : {}),
            impressions,
            clicks,
            ctr: impressions ? clicks! / impressions : null,
            position: impressions
                ? observed.reduce(
                      (sum, row) =>
                          sum + (row.position ?? 0) * (row.impressions ?? 0),
                      0,
                  ) / impressions
                : null,
            freshAt: unique.reduce(
                (latest, row) =>
                    row.collectedAt > latest ? row.collectedAt : latest,
                '',
            ),
            evidence: unique,
            briefs: (briefLanguages.length
                ? briefLanguages
                : [...i18n.locales]
            ).map((language) => brief(topic, primaryKeyword, language)),
        });
    }
    const order = { volume: 0, observed: 1, discovery: 2 };
    opportunities.sort(
        (a, b) =>
            order[a.group] - order[b.group] ||
            (b.group === 'volume'
                ? (b.volume?.min ?? 0) - (a.volume?.min ?? 0)
                : b.group === 'observed'
                  ? (b.impressions ?? 0) - (a.impressions ?? 0)
                  : 0) ||
            a.topic.localeCompare(b.topic),
    );
    return {
        generatedAt: now.toISOString(),
        window,
        opportunities,
        sources,
        running: false,
    };
}

export function filterResearchOpportunities(
    rows: DeckOpportunity[],
    filters: {
        language?: string;
        source?: string;
        kind?: string;
        query?: string;
        includeOtherIntent?: boolean;
    },
): DeckOpportunity[] {
    const query = normalizeQuery(filters.query ?? '');
    return rows.filter(
        (row) =>
            (filters.includeOtherIntent !== false || row.intent === 'deck') &&
            (!filters.language ||
                row.languages.some(
                    (language) => language === filters.language,
                )) &&
            (!filters.source ||
                row.evidence.some((item) => item.source === filters.source)) &&
            (!filters.kind ||
                (filters.kind === 'existing') === !!row.matches.length) &&
            (!query ||
                normalizeQuery(
                    `${row.topic} ${row.keywords.join(' ')}`,
                ).includes(query)),
    );
}
