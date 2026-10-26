import { parse } from 'csv-parse/sync';
import { isLocale, type Locale } from '@/i18n-config';
import { RESEARCH_LIMITS } from './config';
import { normalizeQuery } from './report';
import type { ResearchEvidence, Volume } from './types';

export interface ImportSettings {
    language: Locale;
    geography: string;
    startDate: string;
    endDate: string;
}
const KEYWORD_HEADERS = [
    'keyword',
    'keywords',
    'mot clé',
    'mot cle',
    'mots clés',
    'palabra clave',
    'palavra chave',
];
const VOLUME_HEADERS = [
    'avg monthly searches',
    'average monthly searches',
    'moyenne des recherches mensuelles',
    'moy recherches mensuelles',
    'promedio de búsquedas mensuales',
    'promedio de busquedas mensuales',
    'média de pesquisas mensais',
    'media de pesquisas mensais',
];
const MONTH_NAMES = [
    ['jan', 'january', 'janvier', 'enero', 'janeiro', 'ene'],
    ['feb', 'february', 'février', 'fev', 'fevereiro', 'febrero'],
    ['mar', 'march', 'mars', 'marzo', 'março'],
    ['apr', 'april', 'avr', 'avril', 'abril', 'abr'],
    ['may', 'mai', 'mayo', 'maio'],
    ['jun', 'june', 'juin', 'junio', 'junho'],
    ['jul', 'july', 'juil', 'juillet', 'julio', 'julho'],
    ['aug', 'august', 'août', 'agosto', 'ago'],
    ['sep', 'sept', 'september', 'septembre', 'septiembre', 'set', 'setembro'],
    ['oct', 'october', 'octobre', 'octubre', 'out', 'outubro'],
    ['nov', 'november', 'novembre', 'noviembre', 'novembro'],
    ['dec', 'december', 'déc', 'décembre', 'diciembre', 'dez', 'dezembro'],
];
const MAX_VOLUME = 1_000_000_000_000;

function validDate(value: unknown): value is string {
    return (
        typeof value === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(Date.parse(value)) &&
        new Date(value).toISOString().slice(0, 10) === value
    );
}
export function importSettings(input: Record<string, unknown>): ImportSettings {
    const { language, geography, startDate, endDate } = input;
    if (typeof language !== 'string' || !isLocale(language))
        throw new Error('Choose a supported export language.');
    if (
        typeof geography !== 'string' ||
        !geography.trim() ||
        geography.length > 100
    )
        throw new Error(
            'Enter the export’s geographic targeting (for example, Worldwide).',
        );
    if (!validDate(startDate) || !validDate(endDate) || startDate > endDate)
        throw new Error('Enter a valid start and end date for the export.');
    return { language, geography: geography.trim(), startDate, endDate };
}

function count(raw: string): number | null {
    const value = raw
        .trim()
        .replace(/[\s\u00a0\u202f]/g, '')
        .toLowerCase();
    if (!value || /^(?:--?|—|n\/a|null)$/i.test(value)) return null;
    const match = value.match(/^(\d[\d.,]*)([km])?$/);
    if (!match) throw new Error(`Invalid search volume: ${raw}`);
    const numeric = /^\d{1,3}(?:[.,]\d{3})+$/.test(match[1])
        ? match[1].replace(/[.,]/g, '')
        : match[1].replace(',', '.');
    const multipliers = { k: 1_000, m: 1_000_000 };
    const result =
        Number(numeric) *
        (match[2] ? multipliers[match[2] as keyof typeof multipliers] : 1);
    if (!Number.isSafeInteger(result) || result < 0 || result > MAX_VOLUME)
        throw new Error(`Invalid search volume: ${raw}`);
    return result;
}

export function parseVolume(raw: string): Volume | null {
    const cleaned = raw.trim();
    if (cleaned.startsWith('<')) {
        const upper = count(cleaned.slice(1));
        return upper === null
            ? null
            : { min: 0, max: Math.max(0, upper - 1), monthly: {} };
    }
    const parts = cleaned.split(/\s*[-–—]\s*/);
    const min = count(parts[0]);
    if (min === null) return null;
    const max = parts.length === 1 ? min : count(parts[1]);
    if (parts.length > 2 || max === null || max < min)
        throw new Error(`Invalid search-volume range: ${raw}`);
    return { min, max, monthly: {} };
}

function monthKey(header: string): string | null {
    const normalized = normalizeQuery(header);
    const year = normalized.match(/\b(20\d{2})\b/)?.[1];
    if (!year) return null;
    const month = MONTH_NAMES.findIndex((names) =>
        names.some((name) => normalized.split(' ').includes(name)),
    );
    return month < 0 ? null : `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function parseKeywordExport(
    bytes: Uint8Array,
    settings: ImportSettings,
    now = new Date(),
): ResearchEvidence[] {
    if (!bytes.length || bytes.length > RESEARCH_LIMITS.importBytes)
        throw new Error('Choose a non-empty export smaller than 5 MB.');
    const UTF16_LE_BOM = [0xff, 0xfe];
    const UTF16_BE_BOM = [0xfe, 0xff];
    const startsWith = (bom: number[]) =>
        bom.every((byte, index) => bytes[index] === byte);
    const encoding =
        startsWith(UTF16_LE_BOM) || bytes[1] === 0
            ? 'utf-16le'
            : startsWith(UTF16_BE_BOM) || bytes[0] === 0
              ? 'utf-16be'
              : 'utf-8';
    const text = new TextDecoder(encoding, { fatal: true })
        .decode(bytes)
        .replace(/^\uFEFF/, '');
    // Google exports may include a report title/date before the actual table.
    const lines = text.split(/\r?\n/);
    const headerIndex = lines.findIndex((line) =>
        KEYWORD_HEADERS.some((header) =>
            line
                .split(/[\t,;]/)
                .some(
                    (cell) =>
                        normalizeQuery(cell.replace(/^"|"$/g, '')) === header,
                ),
        ),
    );
    if (headerIndex < 0)
        throw new Error(
            'No Keyword column found. Export the Keyword Planner ideas table.',
        );
    const headerLine = lines[headerIndex];
    const delimiter = headerLine.includes('\t')
        ? '\t'
        : headerLine.includes(';')
          ? ';'
          : ',';
    const records: string[][] = parse(lines.slice(headerIndex).join('\n'), {
        delimiter,
        skip_empty_lines: true,
        bom: true,
        relax_column_count: true,
    });
    const headers = records.shift()!.map(normalizeQuery);
    const keywordIndex = headers.findIndex((header) =>
        KEYWORD_HEADERS.includes(header),
    );
    const volumeIndex = headers.findIndex((header) =>
        VOLUME_HEADERS.includes(header),
    );
    if (volumeIndex < 0)
        throw new Error(
            'No average monthly searches column found. Include it in the export.',
        );
    if (!records.length || records.length > RESEARCH_LIMITS.importRows)
        throw new Error(
            `Import between 1 and ${RESEARCH_LIMITS.importRows.toLocaleString()} keyword rows.`,
        );
    const months = headers.map(monthKey);
    const rows = new Map<string, ResearchEvidence>();
    for (const [index, record] of records.entries()) {
        const query = record[keywordIndex]?.trim();
        if (!query) continue;
        if (query.length > RESEARCH_LIMITS.queryLength)
            throw new Error(`Keyword too long on row ${index + 2}.`);
        try {
            const volume = parseVolume(record[volumeIndex] ?? '');
            const monthlyHistory: Record<string, number | null> = {};
            for (const [column, month] of months.entries()) {
                if (month) monthlyHistory[month] = count(record[column] ?? '');
            }
            if (volume) volume.monthly = monthlyHistory;
            rows.set(normalizeQuery(query), {
                query,
                source: 'keyword-planner',
                ...settings,
                collectedAt: now.toISOString(),
                volume,
                monthlyHistory,
            });
        } catch (error) {
            throw new Error(
                `Row ${index + 2}: ${error instanceof Error ? error.message : 'Invalid data'}`,
            );
        }
    }
    if (!rows.size) throw new Error('The export contains no keyword rows.');
    return [...rows.values()];
}
