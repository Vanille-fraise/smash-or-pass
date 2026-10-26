const RESOURCE_HEADERS = {
    'X-Robots-Tag': 'noindex',
    'Cache-Control': 'private, no-store',
};

/** Allow rendering resources to be fetched without indexing or sharing viewer data. */
export function withNoIndex<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
    return async (...args: Args): Promise<Response> => {
        const response = await handler(...args);
        for (const [name, value] of Object.entries(RESOURCE_HEADERS)) {
            response.headers.set(name, value);
        }
        return response;
    };
}
