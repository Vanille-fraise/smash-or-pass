import { load } from 'cheerio';
import { BRANDING_LIMITS } from './config';
import { boundedBody, boundedJson, isPageId, record, retryAfterMs } from './http';
import { DiscoveryFailure, requestSignal } from './state';
import type { Provenance } from './types';

const API = 'https://commons.wikimedia.org/w/api.php';
const CONTACT = 'SmashmakerTitleBranding/1.0 (https://smashmaker.cards; contact@smashmaker.cards)';
const FILE_NAMESPACE = 6;
const TRUSTED_TEMPLATES = {
    'public-domain': new Set(['pd-textlogo', 'pd-ineligible', 'pd-self', 'pd-author', 'pd-old-100-expired']),
    cc0: new Set(['cc-zero', 'cc0']),
};
const DISQUALIFYING_NOTICE = /trademark|non[ -]commercial|copyright violation|copyrighted|no permission|no source|no (?:machine-readable )?licen[cs]e|delet(?:ion|ed)|speedy|disput|license review|licen[cs]e? (?:unclear|missing)|personality right|non[ -]free|fair use|adult content|sexual content|bad image/i;
const OTHER_LICENSE = /^(?:cc-by(?:-|$)|gfdl(?:-|$)|fair[ -]use)/;
const IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const FONT_EXTENSION = /\.(ttf|otf)$/i;
const FONT_MIME = new Set(['font/ttf', 'font/otf', 'application/font-sfnt', 'application/x-font-ttf', 'application/x-font-opentype', 'application/octet-stream']);
const METADATA_KEYS = ['LicenseShortName', 'LicenseUrl', 'UsageTerms', 'Copyrighted', 'Restrictions', 'Artist', 'ImageDescription'];
const FILE_SHA1 = /^[a-f0-9]{40}$/i;
const MAX_METADATA_CHARS = 500;
const MIN_WORDMARK_WIDTH = 48;
const MIN_WORDMARK_HEIGHT = 12;
const MIN_WORDMARK_ASPECT = 1.1;
const UPLOAD_ORIGIN = 'https://upload.wikimedia.org';
const THUMBNAIL_ORIGIN = 'https://thumb.wikimedia.org';

export interface CommonsFile {
    kind: 'wordmark' | 'font';
    download: URL;
    mime: string;
    description: string;
    filename: string;
    source: Omit<Provenance, 'outputSha256' | 'validation' | 'verifiedAt'>;
}

function plainText(value: unknown) {
    if (typeof value !== 'string') return '';
    const $ = load(value.slice(0, MAX_METADATA_CHARS * 8));
    $('script,style,template').remove();
    return $.root().text().replace(/\s+/g, ' ').trim().slice(0, MAX_METADATA_CHARS);
}

function property(metadata: Record<string, unknown>, key: string) {
    return record(metadata[key])?.value;
}

function names(value: unknown) {
    if (!Array.isArray(value)) return [];
    return value.map(entry => record(entry)?.title)
        .filter((name): name is string => typeof name === 'string')
        .map(name => name.slice(name.indexOf(':') + 1).replaceAll('_', ' ').toLowerCase());
}

export function commonsDownloadUrl(value: unknown): URL | null {
    if (typeof value !== 'string' || !value.startsWith('https://') || /[\\\x00-\x20]/.test(value)) return null;
    try {
        const url = new URL(value);
        const commonsFilePath = /^\/wikipedia\/commons\/(?:thumb\/)?[a-f0-9]\/[a-f0-9]{2}\/[^/]+(?:\/[^/]+)?$/;
        if (url.origin !== UPLOAD_ORIGIN || url.username || url.password ||
            url.search || url.hash || !commonsFilePath.test(url.pathname) || /%(?:2f|5c|00)/i.test(url.pathname)) return null;
        return url;
    } catch { return null; }
}

function renditionUrl(value: unknown, thumbnail: boolean): URL | null {
    if (typeof value !== 'string' || !value.startsWith('https://') || /[\\\x00-\x20]/.test(value)) return null;
    try {
        const url = new URL(value);
        if (url.username || url.password || url.hash || (url.origin !== UPLOAD_ORIGIN &&
            !(thumbnail && url.origin === THUMBNAIL_ORIGIN))) return null;
        if (thumbnail !== url.pathname.startsWith('/wikipedia/commons/thumb/')) return null;
        // Commons now emits its thumbnail alias and adds tracking parameters.
        // Keep the API's path, but use the fixed upload host and no query string.
        return commonsDownloadUrl(UPLOAD_ORIGIN + url.pathname);
    } catch { return null; }
}

function verifiedLicense(metadata: Record<string, unknown>, templates: string[], categories: string[]) {
    const restrictions = plainText(property(metadata, 'Restrictions'));
    if (restrictions || [...templates, ...categories].some(name => DISQUALIFYING_NOTICE.test(name)) ||
        templates.some(name => OTHER_LICENSE.test(name))) return null;
    const licenseLabel = record(metadata.LicenseShortName);
    if (licenseLabel?.source !== 'commons-desc-page') return null;
    const name = plainText(licenseLabel.value).toLowerCase();
    const usage = plainText(property(metadata, 'UsageTerms')).toLowerCase();
    const url = plainText(property(metadata, 'LicenseUrl'));
    const copyright = plainText(property(metadata, 'Copyrighted')).toLowerCase();
    if (DISQUALIFYING_NOTICE.test(usage) || copyright === 'true') return null;
    if (name === 'public domain' && copyright === 'false' && (!usage || usage === 'public domain') &&
        (!url || /^https?:\/\/creativecommons\.org\/publicdomain\/mark\/1\.0\/?$/.test(url))) {
        const markers = templates.filter(template => TRUSTED_TEMPLATES['public-domain'].has(template));
        return markers.length ? { license: 'public-domain' as const, licenseTemplates: markers } : null;
    }
    if ((name === 'cc0' || name === 'cc0 1.0') && /^https?:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/?$/.test(url) &&
        (!usage || /^(?:creative commons zero|cc0|public domain)/.test(usage))) {
        const markers = templates.filter(template => TRUSTED_TEMPLATES.cc0.has(template));
        return markers.length ? { license: 'cc0' as const, licenseTemplates: markers } : null;
    }
    return null;
}

export function parseCommonsFile(value: unknown, kind: CommonsFile['kind']): CommonsFile | null {
    const page = record(value);
    if (!page || page.ns !== FILE_NAMESPACE || !isPageId(page.pageid) || page.missing || page.invalid ||
        page.imagerepository !== 'local' || typeof page.title !== 'string') return null;
    const media = Array.isArray(page.imageinfo) ? record(page.imageinfo[0]) : undefined;
    const revision = Array.isArray(page.revisions) ? record(page.revisions[0]) : undefined;
    const metadata = record(media?.extmetadata);
    if (!media || !metadata || !isPageId(revision?.revid) || media.badfile || media.filehidden ||
        typeof media.mime !== 'string' || typeof media.sha1 !== 'string' || !FILE_SHA1.test(media.sha1)) return null;
    const license = verifiedLicense(metadata, names(page.templates), names(page.categories));
    if (!license) return null;
    const original = renditionUrl(media.url, false);
    if (!original) return null;

    let download: URL | null;
    let mime: string;
    if (kind === 'font') {
        if (!FONT_EXTENSION.test(page.title) || !FONT_MIME.has(media.mime) ||
            typeof media.size !== 'number' || media.size <= 0 || media.size > BRANDING_LIMITS.fontBytes) return null;
        download = original;
        if (!FONT_EXTENSION.test(download.pathname)) return null;
        mime = media.mime;
    } else {
        const isSvg = media.mime === 'image/svg+xml';
        if (!isSvg && !IMAGE_MIME.has(media.mime)) return null;
        const width = Number(media.thumbwidth ?? media.width);
        const height = Number(media.thumbheight ?? media.height);
        if (!Number.isFinite(width) || !Number.isFinite(height) || width < MIN_WORDMARK_WIDTH ||
            height < MIN_WORDMARK_HEIGHT || width / height < MIN_WORDMARK_ASPECT ||
            width * height > BRANDING_LIMITS.imagePixels) return null;
        if (isSvg) {
            download = renditionUrl(media.thumburl, true);
            if (!download || media.thumbmime !== 'image/png' || !download.pathname.toLowerCase().endsWith('.png')) return null;
            mime = 'image/png';
        } else {
            download = media.thumburl ? renditionUrl(media.thumburl, true) : original;
            mime = typeof media.thumbmime === 'string' ? media.thumbmime : media.mime;
            if (!IMAGE_MIME.has(mime)) return null;
        }
        if (!download) return null;
        if (download !== original && download.pathname.slice(0, download.pathname.lastIndexOf('/'))
            .replace('/wikipedia/commons/thumb/', '/wikipedia/commons/') !== original.pathname) return null;
    }
    return {
        kind, download, mime, filename: page.title.slice(0, MAX_METADATA_CHARS),
        description: plainText(property(metadata, 'ImageDescription')),
        source: {
            pageId: page.pageid, revisionId: revision.revid, fileSha1: media.sha1.toLowerCase(),
            source: `https://commons.wikimedia.org/wiki/Special:PermanentLink/${revision.revid}`,
            credit: plainText(property(metadata, 'Artist')), ...license,
        },
    };
}

async function api(params: Record<string, string>, signal: AbortSignal) {
    const url = new URL(API);
    url.search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', maxlag: '5', ...params }).toString();
    const response = await fetch(url, {
        headers: { 'User-Agent': CONTACT, Accept: 'application/json' },
        signal: requestSignal(signal, BRANDING_LIMITS.wikimediaMs), redirect: 'error', cache: 'no-store',
    });
    const body = record(await boundedJson(response, BRANDING_LIMITS.jsonBytes, 'commons_api'));
    if (!body || body.error) throw new DiscoveryFailure('commons_api', retryAfterMs(response.headers));
    return body;
}

async function fileInfo(id: number, kind: CommonsFile['kind'], signal: AbortSignal) {
    const body = await api({
        pageids: String(id), prop: 'imageinfo|revisions|templates|categories', rvprop: 'ids', rvlimit: '1',
        iilocalonly: '1', iilimit: '1', iiprop: 'url|mime|thumbmime|size|sha1|badfile|extmetadata',
        iiextmetadatafilter: METADATA_KEYS.join('|'), iiextmetadatalanguage: 'en',
        iiurlwidth: String(BRANDING_LIMITS.previewWidth), tllimit: 'max', cllimit: 'max',
    }, signal);
    // An incomplete metadata listing can omit a restriction.
    const continuation = record(body.continue);
    if (continuation && Object.keys(continuation).some(key => !['continue', 'iistart', 'rvcontinue'].includes(key))) return null;
    const pages = record(body.query)?.pages;
    const file = Array.isArray(pages) ? parseCommonsFile(pages[0], kind) : null;
    return file?.source.pageId === id ? file : null;
}

export async function searchCommons(topic: string, kind: CommonsFile['kind'], signal: AbortSignal) {
    const literal = topic.replace(/["\\]/g, ' ').trim();
    if (!literal) return [];
    const qualifier = kind === 'wordmark' ? 'logo' : 'font (filetype:ttf OR filetype:otf)';
    const body = await api({
        list: 'search', srnamespace: String(FILE_NAMESPACE), srlimit: String(BRANDING_LIMITS.searchCandidates),
        srsearch: `"${literal}" ${qualifier}`, srprop: '',
    }, signal);
    const search = record(body.query)?.search;
    if (!Array.isArray(search)) throw new DiscoveryFailure('commons_search');
    const ids = [...new Set(search.map(entry => record(entry)?.pageid).filter(isPageId))].slice(0, BRANDING_LIMITS.searchCandidates);
    const files: CommonsFile[] = [];
    for (const id of ids) {
        const candidate = await fileInfo(id, kind, signal);
        if (candidate) files.push(candidate);
        if (files.length >= BRANDING_LIMITS.shortlistPerKind) break;
    }
    return files;
}

export async function downloadCommonsFile(file: CommonsFile, signal: AbortSignal) {
    const url = commonsDownloadUrl(file.download.href);
    if (!url) return null;
    const response = await fetch(url, {
        headers: { 'User-Agent': CONTACT },
        signal: requestSignal(signal, BRANDING_LIMITS.wikimediaMs), redirect: 'error', cache: 'no-store',
    });
    if (!response.ok) {
        await response.body?.cancel();
        if (response.status === 404 || response.status === 410) return null;
        throw new DiscoveryFailure('commons_download', retryAfterMs(response.headers));
    }
    const MIME = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() ?? '';
    if (file.kind === 'font' ? !FONT_MIME.has(MIME) : MIME !== file.mime) {
        await response.body?.cancel();
        return null;
    }
    return boundedBody(response, file.kind === 'font' ? BRANDING_LIMITS.fontBytes : BRANDING_LIMITS.imageBytes);
}

export async function commonsFileIsCurrent(file: CommonsFile, signal: AbortSignal) {
    const current = await fileInfo(file.source.pageId, file.kind, signal);
    return current?.source.revisionId === file.source.revisionId && current.source.fileSha1 === file.source.fileSha1 &&
        current.download.href === file.download.href;
}
