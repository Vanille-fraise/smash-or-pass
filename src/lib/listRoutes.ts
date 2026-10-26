export const PUBLIC_LISTS_API_PATH = '/api/smash-lists';

export const PUBLIC_LISTS_CRAWLER_PATHS = [
    `${PUBLIC_LISTS_API_PATH}$`,
    `${PUBLIC_LISTS_API_PATH}?`,
    `${PUBLIC_LISTS_API_PATH}/`,
];

export function listApiPath(listId?: string): string {
    return listId ? `${PUBLIC_LISTS_API_PATH}/${encodeURIComponent(listId)}` : PUBLIC_LISTS_API_PATH;
}
