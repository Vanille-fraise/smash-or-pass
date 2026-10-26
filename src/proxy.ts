import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { i18n, isLocale } from './i18n-config';
import { isDevOnlyPath } from './lib/devOnlyRoutes';
import { match as matchLocale } from '@formatjs/intl-localematcher';
import Negotiator from 'negotiator';

function getLocale(request: NextRequest): string | undefined {
    // Negotiator expects plain object so we need to transform headers
    const negotiatorHeaders: Record<string, string> = {};
    request.headers.forEach((value, key) => (negotiatorHeaders[key] = value));

    // @ts-expect-error locales are readonly
    const locales: string[] = i18n.locales;

    // Use negotiator and intl-localematcher to get best locale
    const languages = new Negotiator({ headers: negotiatorHeaders }).languages(
        locales
    );

    const locale = matchLocale(languages, locales, i18n.defaultLocale);

    return locale;
}

export function proxy(request: NextRequest) {
    const pathname = request.nextUrl.pathname;

    // Dev-only routes (/[lang]/preview/*, /preview/*, /api/preview/*) are never
    // served outside `next dev`. Checked before locale negotiation so a bare
    // /preview/x 404s instead of redirecting to /en/preview/x.
    if (process.env.NODE_ENV !== 'development' && isDevOnlyPath(pathname)) {
        return new NextResponse(null, { status: 404 });
    }

    // Legacy 'sp' URLs. 'sp' is no longer a configured locale, so without this
    // they fall through to negotiation below and become /en/sp/home. Permanent
    // 301 so links already shared onto the old prefix pass their equity on.
    if (pathname === '/sp' || pathname.startsWith('/sp/')) {
        const url = request.nextUrl.clone();
        url.pathname = `/es${pathname.slice('/sp'.length)}`;
        return NextResponse.redirect(url, 301);
    }

    // API routes never carry a locale prefix. Required now that the matcher
    // admits /api/preview/*: without this, dev would 307 every preview API call
    // to /en/api/preview/... and break it.
    if (pathname.startsWith('/api/')) return;

    const localeSegment = pathname.slice(1);
    if (isLocale(localeSegment)) {
        const url = request.nextUrl.clone();
        url.pathname = `/${localeSegment}/home`;
        return NextResponse.redirect(url, 308);
    }

    // Check if there is any supported locale in the pathname
    const pathnameIsMissingLocale = i18n.locales.every(
        (locale) => !pathname.startsWith(`/${locale}/`) && pathname !== `/${locale}`
    );

    // Redirect if there is no locale
    if (pathnameIsMissingLocale) {
        const locale = getLocale(request);

        const url = request.nextUrl.clone();
        url.pathname = pathname === '/' ? `/${locale}/home` : `/${locale}${pathname}`;
        return NextResponse.redirect(url);
    }
}

export const config = {
    // Ignore API, Next internals, and file requests from /public.
    matcher: [
        '/((?!api|_next/static|_next/image|favicon.ico|sounds|.*\\..*).*)',
        // Dev-only preview APIs must reach the proxy so production can 404 them.
        '/api/preview/:path*',
    ],
};
