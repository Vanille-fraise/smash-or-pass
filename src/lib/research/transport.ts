import { JWT } from 'google-auth-library';
import { RESEARCH_LIMITS } from './config';

export const isRecord = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);

const clients = new Map<string, JWT>();
export function googleServiceClient(scope: string): JWT {
    let client = clients.get(scope);
    if (!client) {
        client = new JWT({
            email: process.env.SEARCH_CONSOLE_CLIENT_EMAIL,
            key: process.env.SEARCH_CONSOLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
            scopes: [scope],
            transporterOptions: {
                timeout: RESEARCH_LIMITS.requestMs,
                retry: false,
            },
        });
        clients.set(scope, client);
    }
    return client;
}
export function googleServiceHeaders(scope: string): Promise<Headers> {
    return googleServiceClient(scope).getRequestHeaders();
}

export async function fetchResearchJson(
    url: string | URL,
    options?: RequestInit,
    errorFactory?: (response: Response, payload: unknown) => Error,
    fetcher: typeof fetch = fetch,
): Promise<unknown> {
    const response = await fetcher(url, {
        ...options,
        cache: 'no-store',
        signal: options?.signal
            ? AbortSignal.any([
                  options.signal,
                  AbortSignal.timeout(RESEARCH_LIMITS.requestMs),
              ])
            : AbortSignal.timeout(RESEARCH_LIMITS.requestMs),
    });
    if (!response.ok) {
        const payload = errorFactory
            ? await response.json().catch(() => null)
            : null;
        throw errorFactory
            ? errorFactory(response, payload)
            : new Error(`Source returned HTTP ${response.status}.`);
    }
    return response.json();
}
