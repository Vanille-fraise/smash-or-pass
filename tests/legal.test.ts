import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { i18n } from '../src/i18n-config';
import {
    LEGAL_DOCUMENTS,
    LEGAL_DOCUMENT_IDS,
    LEGAL_UPDATED_AT,
    legalPath,
} from '../src/lib/legal';
import type { UserProfile } from '../src/lib/users';
import { withModuleStubs } from './helpers/moduleStubs';

const PRIVATE_EMAIL = 'private-owner@example.test';
let profile: (UserProfile & { internalNote: string }) | null = {
    uid: 'public-creator',
    username: 'Public pseudonym',
    email: PRIVATE_EMAIL,
    imageURL: null,
    language: 'fr',
    isGuest: false,
    soundsEnabled: false,
    motionEnabled: false,
    createdAt: '2026-10-27T00:00:00.000Z',
    internalNote: 'Future private field',
};
const loadModule = createRequire(__filename);
const modules = withModuleStubs(
    (request) => {
        if (request.endsWith('/lib/users'))
            return { getUser: async () => profile };
        if (request.endsWith('/lib/smashLists'))
            return { getIndexableListEntries: async () => [] };
    },
    () => ({
        profile: loadModule(
            '../src/app/api/users/[uid]/route',
        ) as typeof import('../src/app/api/users/[uid]/route'),
        privacy: loadModule(
            '../src/app/[lang]/privacy-policy/page',
        ) as typeof import('../src/app/[lang]/privacy-policy/page'),
        terms: loadModule(
            '../src/app/[lang]/terms-of-service/page',
        ) as typeof import('../src/app/[lang]/terms-of-service/page'),
        sitemap: loadModule(
            '../src/app/sitemap',
        ) as typeof import('../src/app/sitemap'),
    }),
);

test('public profile omits email and future private fields while preserving profile restoration fields', async () => {
    const response = await modules.profile.GET(
        new NextRequest('https://smashmaker.test/api/users/public-creator'),
        { params: Promise.resolve({ uid: 'public-creator' }) },
    );
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.username, profile!.username);
    assert.equal(body.language, 'fr');
    assert.equal(body.soundsEnabled, false);
    assert.equal(body.motionEnabled, false);
    assert.equal(Object.hasOwn(body, 'email'), false);
    assert.equal(Object.hasOwn(body, 'internalNote'), false);
    assert.equal(JSON.stringify(body).includes(PRIVATE_EMAIL), false);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('x-robots-tag'), 'noindex');
});

test('missing profiles retain a private, non-indexable 404 response', async () => {
    profile = null;
    const response = await modules.profile.GET(
        new NextRequest('https://smashmaker.test/api/users/missing'),
        { params: Promise.resolve({ uid: 'missing' }) },
    );
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('x-robots-tag'), 'noindex');
});

for (const [page, document] of [
    [modules.privacy, 'privacy-policy'],
    [modules.terms, 'terms-of-service'],
] as const) {
    test(`${document} is readable without scripts or authentication and exposes only the public contact`, () => {
        const $ = load(renderToStaticMarkup(page.default()));
        $('script,noscript').remove();
        assert.equal($('main[lang="en"]').length, 1);
        assert.equal($('h1').length, 1);
        assert.ok($('article section').length > 0);
        assert.equal(
            $(`header a[href="mailto:${LEGAL_DOCUMENTS[document].contactEmail}"]`).length,
            1,
        );
        assert.equal($('time').attr('datetime'), LEGAL_UPDATED_AT);
        assert.equal($('body').text().includes(PRIVATE_EMAIL), false);
        for (const id of LEGAL_DOCUMENT_IDS)
            assert.equal($(`a[href="${legalPath(id)}"]`).length, 1);
        assert.equal(
            new URL(String(page.metadata.alternates?.canonical)).pathname,
            legalPath(document),
        );
    });
}

test('legal URLs remain on the application origin and the sitemap lists the English canonical documents', async () => {
    const sitemap = await modules.sitemap.default();
    for (const document of LEGAL_DOCUMENT_IDS) {
        const entries = sitemap.filter(
            (entry) => new URL(entry.url).pathname === legalPath(document),
        );
        assert.equal(entries.length, 1);
        assert.equal(
            new Date(entries[0].lastModified!).toISOString().slice(0, 10),
            LEGAL_UPDATED_AT,
        );
        for (const locale of i18n.locales)
            assert.equal(legalPath(document, locale), `/${locale}/${document}`);
    }
});
